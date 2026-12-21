import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_ID = 'gemini-helium';
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const AISTUDIO_ASSETS_DIR = path.join(PUBLIC_DIR, 'assets', 'aistudio');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads', 'ai-catalog');
const DIST_DIR = path.resolve(__dirname, 'dist');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function resolveSafePublicAsset(urlPath: string): string | null {
  if (!urlPath || typeof urlPath !== 'string') return null;
  if (!urlPath.startsWith('/assets/aistudio/') && !urlPath.startsWith('/uploads/ai-catalog/')) {
    return null;
  }
  const cleanRel = path.normalize(urlPath.replace(/^\/+/, ''));
  if (cleanRel.includes('..')) return null;
  const resolved = path.resolve(PUBLIC_DIR, cleanRel);
  if (!resolved.startsWith(PUBLIC_DIR)) return null;
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
  return resolved;
}

function parseDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 6 * 1024 * 1024) return null;
  return { mimeType, buffer };
}

function validateImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('timeout');
      if (!isTransient || attempt === maxRetries) break;
      await new Promise((r) => setTimeout(r, 900 * Math.pow(2, attempt)));
    }
  }
  throw lastErr;
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function clampMrpAndSelling(rawMrp?: number, rawSelling?: number): { price: number; discountedPrice: number; discountPercent: number } {
  let price = Math.round(Number(rawMrp) || 2599);
  if (price < 2500 || price > 2700) {
    price = 2500 + ((Math.abs(price) % 5) * 50 || 99);
    if (price > 2700) price = 2699;
  }
  let discountedPrice = Math.round(Number(rawSelling) || 1599);
  if (discountedPrice < 1500 || discountedPrice > 1600) {
    discountedPrice = 1500 + ((Math.abs(discountedPrice) % 3) * 50 || 99);
    if (discountedPrice > 1600) discountedPrice = 1599;
  }
  if (discountedPrice >= price) {
    discountedPrice = 1599;
    price = 2599;
  }
  const discountPercent = Math.round(((price - discountedPrice) / price) * 100);
  return { price, discountedPrice, discountPercent };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const statusCode = (err as { statusCode?: number; status?: number })?.statusCode || (err as { status?: number })?.status;
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED') || statusCode === 403) {
    return {
      status: 403,
      message: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || statusCode === 429) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Wait a moment and retry the failed batch.',
    };
  }
  if (statusCode === 503 || rawMsg.includes('not configured')) {
    return { status: 503, message: rawMsg };
  }
  return { status: 500, message: rawMsg || 'Unexpected server error while analyzing images.' };
}

interface ImageInput {
  id: string;
  fileName: string;
  url?: string;
  dataUrl?: string;
  mimeType?: string;
}

function loadImageAsInlinePart(img: ImageInput): { mime_type: string; data: string } {
  if (img.dataUrl) {
    const parsed = parseDataUrl(img.dataUrl);
    if (!parsed) throw new Error(`Invalid image data for ${img.fileName}`);
    return { mime_type: parsed.mimeType, data: parsed.buffer.toString('base64') };
  }
  if (img.url) {
    const filePath = resolveSafePublicAsset(img.url);
    if (!filePath) throw new Error(`Image file not found for ${img.fileName}`);
    const buffer = fs.readFileSync(filePath);
    if (buffer.length > 6 * 1024 * 1024) throw new Error(`Image too large for analysis: ${img.fileName}`);
    return { mime_type: img.mimeType || getMimeFromExt(filePath), data: buffer.toString('base64') };
  }
  throw new Error(`No image payload or URL provided for ${img.fileName}`);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '40mb' }));

  // Serve permanent AI-uploaded product photos
  app.use('/uploads/ai-catalog', express.static(UPLOADS_DIR, { maxAge: '30d' }));

  app.get('/api/ai-catalog/status', (_req, res) => {
    const configured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      configured,
      model: MODEL_ID,
      pricingRange: { mrpMin: 2500, mrpMax: 2700, sellingMin: 1500, sellingMax: 1600 },
    });
  });

  // List uncatalogued workspace assets so admin can also batch-analyze newly attached images
  app.get('/api/ai-catalog/workspace-assets', (req, res) => {
    try {
      const excludeRaw = typeof req.query.exclude === 'string' ? req.query.exclude : '';
      const excludedUrls = new Set(
        excludeRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );
      if (!fs.existsSync(AISTUDIO_ASSETS_DIR)) {
        res.json({ assets: [] });
        return;
      }
      const files = fs.readdirSync(AISTUDIO_ASSETS_DIR);
      const imageExts = new Set(['.jpg', '.jpeg', '.png', '.webp']);
      const assets = files
        .filter((fileName) => {
          const ext = path.extname(fileName).toLowerCase();
          if (!imageExts.has(ext)) return false;
          const lower = fileName.toLowerCase();
          if (lower.includes('amulya_logo') || lower.includes('wa0005')) return false;
          const url = `/assets/aistudio/${fileName}`;
          return !excludedUrls.has(url);
        })
        .map((fileName) => {
          const stat = fs.statSync(path.join(AISTUDIO_ASSETS_DIR, fileName));
          return {
            id: `ws-${crypto.createHash('sha1').update(fileName).digest('hex').slice(0, 12)}`,
            fileName,
            url: `/assets/aistudio/${fileName}`,
            sizeBytes: stat.size,
            mimeType: getMimeFromExt(fileName),
            isNewBatch: fileName.startsWith('17977754'),
            mtimeMs: stat.mtimeMs,
          };
        })
        .sort((a, b) => {
          if (a.isNewBatch !== b.isNewBatch) return a.isNewBatch ? -1 : 1;
          return b.mtimeMs - a.mtimeMs || a.fileName.localeCompare(b.fileName);
        });
      res.json({ assets });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Save a compressed client-uploaded image permanently to public/uploads/ai-catalog
  app.post('/api/ai-catalog/upload-image', (req, res) => {
    try {
      const { dataUrl, fileName } = req.body as { dataUrl?: string; fileName?: string };
      const parsed = parseDataUrl(dataUrl || '');
      if (!parsed) {
        res.status(400).json({ error: 'Invalid image format. Only JPG, PNG, and WEBP up to 6MB are supported.' });
        return;
      }
      if (!validateImageMagicBytes(parsed.buffer, parsed.mimeType)) {
        res.status(400).json({ error: 'Uploaded file content does not match a valid image format.' });
        return;
      }
      const ext = parsed.mimeType === 'image/png' ? 'png' : parsed.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const safeBase = String(fileName || 'product')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'product';
      const hash = crypto.createHash('sha256').update(parsed.buffer).digest('hex').slice(0, 12);
      const storedName = `${safeBase}-${hash}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, storedName);
      if (!fs.existsSync(targetPath)) {
        fs.writeFileSync(targetPath, parsed.buffer);
      }
      res.json({
        url: `/uploads/ai-catalog/${storedName}`,
        fileName: storedName,
        contentHash: hash,
        sizeBytes: parsed.buffer.length,
        mimeType: parsed.mimeType,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Stage 1: Analyze a chunk of images visually using Gemini Vision (gemini-helium)
  app.post('/api/ai-catalog/analyze-images', async (req, res) => {
    try {
      const ai = getAiClient();
      const { images } = req.body as { images?: ImageInput[] };
      if (!Array.isArray(images) || images.length === 0) {
        res.status(400).json({ error: 'At least one image is required.' });
        return;
      }
      if (images.length > 8) {
        res.status(400).json({ error: 'Maximum 8 images per analysis chunk.' });
        return;
      }

      const contentBlocks: Array<{ type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }> = [
        {
          type: 'text',
          text:
            'Inspect each Indian ethnic fashion garment photograph below carefully. Ignore filenames and upload order completely. ' +
            'For EACH image (in exact order shown, matching its provided imageId), extract accurate ONLY-VISIBLE characteristics without guessing fabric purity, origin, or certifications. ' +
            'Be extra careful about:\n' +
            '1) Exact primary color & secondary colors.\n' +
            '2) Distinct embroidery/print/border/yoke/dupatta details (so two different outfits of a similar color are NOT conflated).\n' +
            '3) Whether the photo is a skewed/framed white double-border collage duplicate (isFramedDuplicate: true if surrounded by an artificial decorative white frame border).\n' +
            '4) Exact background/room cues (staircase, mirror wall, checkered floor, grey panel wall, balcony, night marigold lights, etc.) to assist grouping.\n' +
            '5) Front suitability score (0-100) for primary storefront thumbnail (clean, full/three-quarter front view, unframed scores highest; back view or close-up scores lower).',
        },
      ];

      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        const part = loadImageAsInlinePart(img);
        contentBlocks.push({ type: 'text', text: `IMAGE #${i + 1} — imageId: "${img.id}"` });
        contentBlocks.push({ type: 'image', mime_type: part.mime_type, data: part.data });
      }

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: MODEL_ID,
          input: contentBlocks,
          system_instruction:
            'You are a senior Indian ethnic fashion merchandiser and computer-vision catalog analyst for Amulya Clothing. ' +
            'Return strict JSON adhering to the requested schema. Describe ONLY what is visually verifiable in each photo. Never invent silk/cotton purity claims or brand histories.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                analyses: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      imageId: { type: 'string' },
                      garmentType: { type: 'string' },
                      primaryColor: { type: 'string' },
                      secondaryColors: { type: 'array', items: { type: 'string' } },
                      patternAndWork: { type: 'string' },
                      necklineAndSleeves: { type: 'string' },
                      dupattaDetails: { type: 'string' },
                      silhouette: { type: 'string' },
                      viewAngle: {
                        type: 'string',
                        enum: ['front_full', 'front_detail', 'side_angle', 'back_view', 'closeup_work', 'other'],
                      },
                      frontSuitabilityScore: { type: 'number' },
                      isFramedDuplicate: { type: 'boolean' },
                      backgroundCue: { type: 'string' },
                      visualSignature: { type: 'string' },
                      confidence: { type: 'number' },
                    },
                    required: [
                      'imageId',
                      'garmentType',
                      'primaryColor',
                      'secondaryColors',
                      'patternAndWork',
                      'necklineAndSleeves',
                      'dupattaDetails',
                      'silhouette',
                      'viewAngle',
                      'frontSuitabilityScore',
                      'isFramedDuplicate',
                      'backgroundCue',
                      'visualSignature',
                      'confidence',
                    ],
                  },
                },
              },
              required: ['analyses'],
            },
          },
        })
      );

      const parsed = extractJsonObject(interaction.output_text || '{"analyses":[]}') as {
        analyses?: Array<Record<string, unknown>>;
      };
      res.json({ analyses: parsed.analyses || [] });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Stage 2: Group analyzed images into distinct products, detect catalog duplicates, generate names, descriptions, pricing, and categories
  app.post('/api/ai-catalog/group-and-generate', async (req, res) => {
    try {
      const ai = getAiClient();
      const {
        analyses,
        existingCategories,
        existingProducts,
      } = req.body as {
        analyses?: Array<Record<string, unknown>>;
        existingCategories?: Array<{ id: string; name: string; slug: string; description?: string }>;
        existingProducts?: Array<{
          id: string;
          productCode: string;
          name: string;
          category: string;
          colors: string[];
          tags: string[];
          description: string;
        }>;
      };

      if (!Array.isArray(analyses) || analyses.length === 0) {
        res.status(400).json({ error: 'Analyzed image attributes are required.' });
        return;
      }

      const categoriesList = Array.isArray(existingCategories) ? existingCategories : [];
      const productsList = Array.isArray(existingProducts) ? existingProducts.slice(0, 60) : [];

      const promptPayload = {
        existingCategories: categoriesList.map((c) => ({ name: c.name, slug: c.slug, description: c.description || '' })),
        existingProducts: productsList.map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          colors: p.colors,
          tags: p.tags,
          summary: (p.description || '').slice(0, 140),
        })),
        analyzedImages: analyses,
      };

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: MODEL_ID,
          input:
            'Group the analyzed garment photographs below into DISTINCT physical products and generate complete luxury e-commerce catalog records for Amulya Clothing.\n\n' +
            'STRICT RULES:\n' +
            '1. Every imageId in analyzedImages MUST appear in EXACTLY ONE group (zero lost images, zero duplicates across groups).\n' +
            '2. Group ONLY images that clearly depict the EXACT same physical garment (matching garmentType, exact color shade, embroidery/border pattern, neckline, dupatta, and often consistent shoot location/background). NEVER merge two different outfits just because both are red/ivory/yellow or both are Anarkalis.\n' +
            '3. If a match is uncertain (e.g., ambiguous close-up or mixed angle), set needsConfirmation: true and explain clearly in confirmationReason.\n' +
            '4. Put the highest frontSuitabilityScore UNFRAMED image first as primaryImageId, followed by secondary views ordered cleanly (front_full, front_detail, side_angle, back_view, closeup_work). Any image with isFramedDuplicate: true should be listed in framedDuplicateImageIds and placed last in imageIds.\n' +
            '5. Compare each group against existingProducts. If it likely matches an existing product already in the catalog, set duplicateWarning with matchedProductId, matchedProductName, similarityLevel ("exact" | "high" | "possible"), and reason.\n' +
            '6. Generate a UNIQUE, luxury, keyword-rich Indian ethnic fashion name for each product (e.g. "Crimson Zari Border Festive Anarkali Set" — never generic names like "Product 1" or "Kurti 2"). No two groups may share a name.\n' +
            '7. Generate a UNIQUE, structured description (120–200 words) covering: short luxury introduction, visible design details, color and appearance, styling details, and concise bullet highlights separated by newlines. Do NOT claim unverified fabric purity (e.g. "100% pure silk"), handloom origins, or certifications.\n' +
            '8. Generate a conservative visible-finish "fabric" label (e.g. "Embroidered Festive Blend · Sheer Dupatta").\n' +
            '9. PRICING: Assign regular MRP (`price`) strictly between 2500 and 2700 (choose realistic retail endings like 2699, 2650, 2649, 2599, 2550, 2549, 2500). Assign selling price (`discountedPrice`) strictly between 1500 and 1600 (like 1599, 1550, 1549, 1500, 1575).\n' +
            '10. CATEGORIES: Map each product to existingCategories by EXACT name (primaryCategory + secondary categories array). Only suggest a new category in `suggestedNewCategories` if NO existing category reasonably fits — never duplicate existing categories.\n' +
            '11. COLLECTIONS: Set `newArrival: true` for all new uploads, `featured: true` only for top 3–5 hero-worthy statement ensembles, `trending: true` for modern/vibrant festive pieces, `bestSeller: false` (since they are newly uploaded).\n\n' +
            'DATA:\n' +
            JSON.stringify(promptPayload),
          system_instruction:
            'You are Amulya Clothing’s luxury merchandising director. Output strictly valid JSON matching the schema. Be conservative and precise when grouping garments — precision over recall.',
          generation_config: { thinking_level: 'medium' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                groups: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      groupKey: { type: 'string' },
                      name: { type: 'string' },
                      description: { type: 'string' },
                      fabric: { type: 'string' },
                      primaryColor: { type: 'string' },
                      colors: { type: 'array', items: { type: 'string' } },
                      primaryCategory: { type: 'string' },
                      categories: { type: 'array', items: { type: 'string' } },
                      suggestedNewCategoryName: { type: 'string' },
                      tags: { type: 'array', items: { type: 'string' } },
                      price: { type: 'number' },
                      discountedPrice: { type: 'number' },
                      primaryImageId: { type: 'string' },
                      imageIds: { type: 'array', items: { type: 'string' } },
                      framedDuplicateImageIds: { type: 'array', items: { type: 'string' } },
                      newArrival: { type: 'boolean' },
                      featured: { type: 'boolean' },
                      trending: { type: 'boolean' },
                      needsConfirmation: { type: 'boolean' },
                      confirmationReason: { type: 'string' },
                      duplicateMatchedProductId: { type: 'string' },
                      duplicateMatchedProductName: { type: 'string' },
                      duplicateSimilarity: { type: 'string', enum: ['none', 'possible', 'high', 'exact'] },
                      duplicateReason: { type: 'string' },
                    },
                    required: [
                      'groupKey',
                      'name',
                      'description',
                      'fabric',
                      'primaryColor',
                      'colors',
                      'primaryCategory',
                      'categories',
                      'tags',
                      'price',
                      'discountedPrice',
                      'primaryImageId',
                      'imageIds',
                      'framedDuplicateImageIds',
                      'newArrival',
                      'featured',
                      'trending',
                      'needsConfirmation',
                      'duplicateSimilarity',
                    ],
                  },
                },
                suggestedNewCategories: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      description: { type: 'string' },
                      representativeImageId: { type: 'string' },
                    },
                    required: ['name', 'description', 'representativeImageId'],
                  },
                },
              },
              required: ['groups', 'suggestedNewCategories'],
            },
          },
        })
      );

      const raw = extractJsonObject(interaction.output_text || '{"groups":[],"suggestedNewCategories":[]}') as {
        groups?: Array<Record<string, unknown>>;
        suggestedNewCategories?: Array<{ name: string; description: string; representativeImageId: string }>;
      };

      const seenNames = new Set<string>();
      const groups = (raw.groups || []).map((g, idx) => {
        const { price, discountedPrice, discountPercent } = clampMrpAndSelling(
          Number(g.price),
          Number(g.discountedPrice)
        );
        let name = String(g.name || `Amulya Ensemble ${idx + 1}`).trim();
        if (seenNames.has(name.toLowerCase())) {
          name = `${name} (${String(g.primaryColor || `Edition ${idx + 1}`)})`;
        }
        seenNames.add(name.toLowerCase());
        return {
          ...g,
          name,
          price,
          discountedPrice,
          discountPercent,
        };
      });

      res.json({
        groups,
        suggestedNewCategories: raw.suggestedNewCategories || [],
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Visual verification of a single product group directly comparing its actual pixels
  app.post('/api/ai-catalog/verify-group', async (req, res) => {
    try {
      const ai = getAiClient();
      const { images, groupName } = req.body as { images?: ImageInput[]; groupName?: string };
      if (!Array.isArray(images) || images.length < 2) {
        res.status(400).json({ error: 'Provide at least 2 images to visually verify a group.' });
        return;
      }

      const contentBlocks: Array<{ type: 'text'; text: string } | { type: 'image'; mime_type: string; data: string }> = [
        {
          type: 'text',
          text:
            `Visually inspect all photos assigned to "${groupName || 'this product group'}". ` +
            'Determine whether EVERY photo depicts the exact same physical garment. ' +
            'Identify any outlier imageIds that belong to a different garment, any framed/white-border duplicate imageIds, and the single best unframed front-facing primaryImageId.',
        },
      ];

      for (const img of images.slice(0, 10)) {
        const part = loadImageAsInlinePart(img);
        contentBlocks.push({ type: 'text', text: `imageId: "${img.id}"` });
        contentBlocks.push({ type: 'image', mime_type: part.mime_type, data: part.data });
      }

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: MODEL_ID,
          input: contentBlocks,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                allMatchSameProduct: { type: 'boolean' },
                bestPrimaryImageId: { type: 'string' },
                outlierImageIds: { type: 'array', items: { type: 'string' } },
                framedDuplicateImageIds: { type: 'array', items: { type: 'string' } },
                reasoning: { type: 'string' },
              },
              required: [
                'allMatchSameProduct',
                'bestPrimaryImageId',
                'outlierImageIds',
                'framedDuplicateImageIds',
                'reasoning',
              ],
            },
          },
        })
      );

      res.json(extractJsonObject(interaction.output_text || '{}'));
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Mount Vite middleware in dev, serve dist/ in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR);
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amulya Clothing server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
