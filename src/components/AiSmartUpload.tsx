import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  FolderPlus,
  ImagePlus,
  Layers,
  Loader2,
  RefreshCw,
  Scissors,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { formatINR } from '../data/brandCatalog';
import {
  calculateDiscountPercent,
  compressAndHashFile,
  computeDHashForUrl,
  hammingDistanceHex,
} from '../lib/imageUtils';
import { publishAiCatalogBatch, sanitizeId, slugify } from '../lib/storeService';
import { Category, MediaAsset, Product } from '../types';
import { SafeImage } from './SafeImage';

interface QueueImage {
  id: string;
  fileName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  dHash: string;
  exactHash: string;
  source: 'upload' | 'workspace';
  status: 'ready' | 'analyzing' | 'analyzed' | 'failed';
  error?: string;
  duplicateOfQueueId?: string;
  duplicateOfProduct?: { id: string; name: string; distance: number };
  analysis?: ImageAnalysis;
}

interface ImageAnalysis {
  imageId: string;
  garmentType: string;
  primaryColor: string;
  secondaryColors: string[];
  patternAndWork: string;
  necklineAndSleeves: string;
  dupattaDetails: string;
  silhouette: string;
  viewAngle: 'front_full' | 'front_detail' | 'side_angle' | 'back_view' | 'closeup_work' | 'other';
  frontSuitabilityScore: number;
  isFramedDuplicate: boolean;
  backgroundCue: string;
  visualSignature: string;
  confidence: number;
}

type ReviewStatus = 'pending' | 'approved' | 'rejected';
type DuplicateAction = 'create_separate' | 'skip' | 'update_existing';

interface SuggestedCategoryDraft {
  id: string;
  name: string;
  description: string;
  representativeImageId: string;
  approved: boolean;
}

interface ReviewGroup {
  id: string;
  productCode: string;
  name: string;
  description: string;
  fabric: string;
  primaryColor: string;
  colors: string[];
  primaryCategory: string;
  categories: string[];
  tags: string[];
  price: number;
  discountedPrice: number;
  primaryImageId: string;
  imageIds: string[];
  framedDuplicateImageIds: string[];
  newArrival: boolean;
  featured: boolean;
  trending: boolean;
  bestSeller: boolean;
  stockQuantity: number;
  sizes: string[];
  needsConfirmation: boolean;
  confirmationReason?: string;
  duplicateMatchedProductId?: string;
  duplicateMatchedProductName?: string;
  duplicateSimilarity: 'none' | 'possible' | 'high' | 'exact';
  duplicateReason?: string;
  duplicateAction: DuplicateAction;
  reviewStatus: ReviewStatus;
  verifying?: boolean;
  verifyNote?: string;
}

interface WorkspaceAsset {
  id: string;
  fileName: string;
  url: string;
  sizeBytes: number;
  mimeType: string;
  isNewBatch: boolean;
}

interface AiSmartUploadProps {
  existingProducts: Product[];
  existingCategories: Category[];
  onPublished: (summary: string) => Promise<void>;
}

const DEFAULT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const CHUNK_SIZE = 6;
const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export const AiSmartUpload: React.FC<AiSmartUploadProps> = ({
  existingProducts,
  existingCategories,
  onPublished,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [serverStatus, setServerStatus] = useState<{ configured: boolean; model: string } | null>(null);
  const [queue, setQueue] = useState<QueueImage[]>([]);
  const [workspaceAssets, setWorkspaceAssets] = useState<WorkspaceAsset[]>([]);
  const [selectedWorkspaceIds, setSelectedWorkspaceIds] = useState<Set<string>>(new Set());
  const [showWorkspacePicker, setShowWorkspacePicker] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  const [dragActive, setDragActive] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });

  const [pipelineStage, setPipelineStage] = useState<
    'idle' | 'hashing' | 'analyzing' | 'grouping' | 'review'
  >('idle');
  const [analysisProgress, setAnalysisProgress] = useState<{ done: number; total: number; label: string }>({
    done: 0,
    total: 0,
    label: '',
  });
  const [errorBanner, setErrorBanner] = useState('');
  const [successBanner, setSuccessBanner] = useState('');

  const [groups, setGroups] = useState<ReviewGroup[]>([]);
  const [suggestedCategories, setSuggestedCategories] = useState<SuggestedCategoryDraft[]>([]);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'needs-review' | 'duplicates' | 'approved' | 'rejected'>('all');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const existingCatalogHashes = useRef<Array<{ id: string; name: string; dHash: string }>>([]);
  const existingImageUrlSet = useMemo(() => {
    const s = new Set<string>();
    for (const p of existingProducts) {
      if (p.thumbnailUrl) s.add(p.thumbnailUrl);
      for (const img of p.images || []) s.add(img);
    }
    for (const c of existingCategories) {
      if (c.imageUrl) s.add(c.imageUrl);
    }
    return s;
  }, [existingProducts, existingCategories]);

  useEffect(() => {
    fetch('/api/ai-catalog/status')
      .then((r) => r.json())
      .then((data) => setServerStatus({ configured: Boolean(data.configured), model: String(data.model || 'gemini-helium') }))
      .catch(() => setServerStatus({ configured: false, model: 'gemini-helium' }));
  }, []);

  const loadWorkspaceAssets = async () => {
    setLoadingWorkspace(true);
    setErrorBanner('');
    try {
      const excludeParam = encodeURIComponent(Array.from(existingImageUrlSet).join(','));
      const res = await fetch(`/api/ai-catalog/workspace-assets?exclude=${excludeParam}`);
      const data = (await res.json()) as { assets?: WorkspaceAsset[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not list attached product photos.');
      setWorkspaceAssets(data.assets || []);
      setShowWorkspacePicker(true);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to load workspace images.');
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const ensureExistingCatalogHashes = async () => {
    if (existingCatalogHashes.current.length > 0) return existingCatalogHashes.current;
    const computed: Array<{ id: string; name: string; dHash: string }> = [];
    for (const p of existingProducts) {
      if (!p.thumbnailUrl) continue;
      const dHash = await computeDHashForUrl(p.thumbnailUrl);
      if (dHash) computed.push({ id: p.id, name: p.name, dHash });
    }
    existingCatalogHashes.current = computed;
    return computed;
  };

  const flagQueueDuplicates = (items: QueueImage[], catalogHashes: Array<{ id: string; name: string; dHash: string }>): QueueImage[] => {
    const seenExact = new Map<string, string>();
    const seenDHash: Array<{ id: string; dHash: string }> = [];
    return items.map((item) => {
      let duplicateOfQueueId: string | undefined;
      if (item.exactHash && seenExact.has(item.exactHash)) {
        duplicateOfQueueId = seenExact.get(item.exactHash);
      } else if (item.dHash) {
        const near = seenDHash.find((s) => hammingDistanceHex(s.dHash, item.dHash) <= 5);
        if (near) duplicateOfQueueId = near.id;
      }
      if (item.exactHash && !seenExact.has(item.exactHash)) seenExact.set(item.exactHash, item.id);
      if (item.dHash) seenDHash.push({ id: item.id, dHash: item.dHash });

      let duplicateOfProduct: QueueImage['duplicateOfProduct'];
      if (item.dHash) {
        for (const catItem of catalogHashes) {
          const dist = hammingDistanceHex(item.dHash, catItem.dHash);
          if (dist <= 6) {
            duplicateOfProduct = { id: catItem.id, name: catItem.name, distance: dist };
            break;
          }
        }
      }
      return { ...item, duplicateOfQueueId, duplicateOfProduct };
    });
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorBanner('');
    setSuccessBanner('');
    const validFiles = Array.from(fileList).filter((f) => SUPPORTED_TYPES.has(f.type.toLowerCase()));
    if (validFiles.length === 0) {
      setErrorBanner('Please choose JPG, JPEG, PNG, or WEBP photographs.');
      return;
    }

    setUploadingFiles(true);
    setUploadProgress({ done: 0, total: validFiles.length });
    const catalogHashes = await ensureExistingCatalogHashes();
    const added: QueueImage[] = [];

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      try {
        const compressed = await compressAndHashFile(file, 1024, 0.82);
        const uploadRes = await fetch('/api/ai-catalog/upload-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dataUrl: compressed.dataUrl,
            fileName: file.name,
            mimeType: compressed.mimeType,
          }),
        });
        const uploaded = (await uploadRes.json()) as { url?: string; fileName?: string; contentHash?: string; error?: string };
        if (!uploadRes.ok || !uploaded.url) {
          throw new Error(uploaded.error || `Upload failed for ${file.name}`);
        }
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fileName: file.name,
          url: uploaded.url,
          mimeType: compressed.mimeType,
          sizeBytes: compressed.sizeBytes,
          dHash: compressed.dHash,
          exactHash: compressed.exactHash,
          source: 'upload',
          status: 'ready',
        });
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : `Failed to process ${file.name}`);
      } finally {
        setUploadProgress({ done: i + 1, total: validFiles.length });
      }
    }

    setQueue((prev) => flagQueueDuplicates([...prev, ...added], catalogHashes));
    setUploadingFiles(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const addSelectedWorkspaceAssets = async () => {
    const chosen = workspaceAssets.filter((a) => selectedWorkspaceIds.has(a.id));
    if (chosen.length === 0) return;
    setUploadingFiles(true);
    setUploadProgress({ done: 0, total: chosen.length });
    const existingUrls = new Set(queue.map((q) => q.url));
    const catalogHashes = await ensureExistingCatalogHashes();
    const added: QueueImage[] = [];

    for (let i = 0; i < chosen.length; i++) {
      const asset = chosen[i];
      if (!existingUrls.has(asset.url)) {
        const dHash = await computeDHashForUrl(asset.url);
        added.push({
          id: asset.id,
          fileName: asset.fileName,
          url: asset.url,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
          dHash,
          exactHash: `${asset.fileName}-${asset.sizeBytes}`,
          source: 'workspace',
          status: 'ready',
        });
      }
      setUploadProgress({ done: i + 1, total: chosen.length });
    }

    setQueue((prev) => flagQueueDuplicates([...prev, ...added], catalogHashes));
    setShowWorkspacePicker(false);
    setSelectedWorkspaceIds(new Set());
    setUploadingFiles(false);
  };

  const removeQueueImage = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const removeFlaggedDuplicatesFromQueue = () => {
    setQueue((prev) => prev.filter((item) => !item.duplicateOfQueueId));
  };

  const runChunkAnalysis = async (itemsToAnalyze: QueueImage[]): Promise<QueueImage[]> => {
    const updatedMap = new Map<string, QueueImage>(queue.map((q) => [q.id, q]));
    for (const item of itemsToAnalyze) {
      updatedMap.set(item.id, { ...item, status: 'analyzing', error: undefined });
    }
    setQueue(Array.from(updatedMap.values()));

    let done = 0;
    setAnalysisProgress({
      done: 0,
      total: itemsToAnalyze.length,
      label: `Analyzing photos with Gemini Vision (${CHUNK_SIZE} per batch)...`,
    });

    for (let i = 0; i < itemsToAnalyze.length; i += CHUNK_SIZE) {
      const chunk = itemsToAnalyze.slice(i, i + CHUNK_SIZE);
      try {
        const res = await fetch('/api/ai-catalog/analyze-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            images: chunk.map((c) => ({
              id: c.id,
              fileName: c.fileName,
              url: c.url,
              mimeType: c.mimeType,
            })),
          }),
        });
        const data = (await res.json()) as { analyses?: ImageAnalysis[]; error?: string };
        if (!res.ok) throw new Error(data.error || 'Vision analysis chunk failed.');
        const byId = new Map((data.analyses || []).map((a) => [a.imageId, a]));

        for (const c of chunk) {
          const analysis = byId.get(c.id);
          if (analysis) {
            updatedMap.set(c.id, { ...c, status: 'analyzed', analysis, error: undefined });
          } else {
            updatedMap.set(c.id, { ...c, status: 'failed', error: 'No analysis returned for this photo.' });
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Batch analysis failed.';
        setErrorBanner(msg);
        for (const c of chunk) {
          updatedMap.set(c.id, { ...c, status: 'failed', error: msg });
        }
      }
      done += chunk.length;
      setQueue(Array.from(updatedMap.values()));
      setAnalysisProgress({
        done,
        total: itemsToAnalyze.length,
        label: `Analyzed ${done} of ${itemsToAnalyze.length} photographs...`,
      });
    }

    return Array.from(updatedMap.values());
  };

  const runGroupingAndGeneration = async (currentQueue: QueueImage[]) => {
    const analyzedItems = currentQueue.filter((q) => q.status === 'analyzed' && q.analysis);
    if (analyzedItems.length === 0) {
      setPipelineStage('idle');
      setErrorBanner('No analyzed images available to group. Retry failed images and try again.');
      return;
    }

    setPipelineStage('grouping');
    setAnalysisProgress({
      done: analyzedItems.length,
      total: analyzedItems.length,
      label: 'Grouping identical garments, generating luxury copy, pricing (₹2,500–₹2,700 / ₹1,500–₹1,600), and matching categories...',
    });

    try {
      const res = await fetch('/api/ai-catalog/group-and-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analyses: analyzedItems.map((q) => q.analysis),
          existingCategories: existingCategories.map((c) => ({
            id: c.id,
            name: c.name,
            slug: c.slug,
            description: c.description || '',
          })),
          existingProducts: existingProducts.map((p) => ({
            id: p.id,
            productCode: p.productCode,
            name: p.name,
            category: p.category,
            colors: p.colors,
            tags: p.tags,
            description: p.description,
          })),
        }),
      });

      const data = (await res.json()) as {
        groups?: Array<Record<string, unknown>>;
        suggestedNewCategories?: Array<{ name: string; description: string; representativeImageId: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Grouping failed.');

      const validIds = new Set(analyzedItems.map((q) => q.id));
      const queueById = new Map(currentQueue.map((q) => [q.id, q]));
      const assignedIds = new Set<string>();
      const startNum = existingProducts.length + 1;

      const builtGroups: ReviewGroup[] = (data.groups || []).map((g, idx) => {
        const rawIds = (Array.isArray(g.imageIds) ? g.imageIds : [])
          .map((id) => String(id))
          .filter((id) => validIds.has(id) && !assignedIds.has(id));
        rawIds.forEach((id) => assignedIds.add(id));

        const primaryImageId = rawIds.includes(String(g.primaryImageId))
          ? String(g.primaryImageId)
          : rawIds[0] || '';
        const orderedIds = primaryImageId
          ? [primaryImageId, ...rawIds.filter((id) => id !== primaryImageId)]
          : rawIds;

        const framedIds = (Array.isArray(g.framedDuplicateImageIds) ? g.framedDuplicateImageIds : [])
          .map((id) => String(id))
          .filter((id) => orderedIds.includes(id));

        // Cross-check perceptual hash duplicate warning from existing catalog
        const hashDup = orderedIds
          .map((id) => queueById.get(id)?.duplicateOfProduct)
          .find(Boolean);

        const aiDupSim = (g.duplicateSimilarity as ReviewGroup['duplicateSimilarity']) || 'none';
        const finalDupSim: ReviewGroup['duplicateSimilarity'] =
          hashDup && aiDupSim === 'none' ? 'high' : aiDupSim;
        const dupMatchedId = String(g.duplicateMatchedProductId || hashDup?.id || '');
        const dupMatchedName = String(g.duplicateMatchedProductName || hashDup?.name || '');
        const dupReason = String(
          g.duplicateReason ||
            (hashDup ? `Visual fingerprint matches existing catalog photo of "${hashDup.name}".` : '')
        );

        const price = Number(g.price) || 2599;
        const discountedPrice = Number(g.discountedPrice) || 1599;
        const primaryCat = String(g.primaryCategory || existingCategories[0]?.name || 'Ethnic Wear');
        const cats = Array.from(
          new Set([primaryCat, ...(Array.isArray(g.categories) ? g.categories.map(String) : [])])
        ).filter(Boolean);

        return {
          id: `grp-${Date.now()}-${idx}`,
          productCode: `AML-${String(startNum + idx).padStart(3, '0')}`,
          name: String(g.name || `Amulya Ensemble ${startNum + idx}`),
          description: String(g.description || ''),
          fabric: String(g.fabric || 'Embroidered Festive Blend'),
          primaryColor: String(g.primaryColor || ''),
          colors: Array.isArray(g.colors) && g.colors.length > 0 ? g.colors.map(String) : [String(g.primaryColor || 'Multi')],
          primaryCategory: primaryCat,
          categories: cats,
          tags: Array.isArray(g.tags) ? g.tags.map(String).slice(0, 12) : [],
          price,
          discountedPrice,
          primaryImageId,
          imageIds: orderedIds,
          framedDuplicateImageIds: framedIds,
          newArrival: Boolean(g.newArrival ?? true),
          featured: Boolean(g.featured ?? false),
          trending: Boolean(g.trending ?? false),
          bestSeller: false,
          stockQuantity: 15,
          sizes: [...DEFAULT_SIZES],
          needsConfirmation: Boolean(g.needsConfirmation),
          confirmationReason: g.confirmationReason ? String(g.confirmationReason) : undefined,
          duplicateMatchedProductId: dupMatchedId || undefined,
          duplicateMatchedProductName: dupMatchedName || undefined,
          duplicateSimilarity: finalDupSim,
          duplicateReason: dupReason || undefined,
          duplicateAction: finalDupSim === 'exact' || finalDupSim === 'high' ? 'skip' : 'create_separate',
          reviewStatus: finalDupSim === 'exact' || Boolean(g.needsConfirmation) ? 'pending' : 'pending',
        };
      });

      // Ensure zero orphaned images — surface any unassigned analyzed image for manual confirmation
      const unassigned = analyzedItems.filter((q) => !assignedIds.has(q.id));
      unassigned.forEach((item, idx) => {
        builtGroups.push({
          id: `grp-unassigned-${Date.now()}-${idx}`,
          productCode: `AML-${String(startNum + builtGroups.length).padStart(3, '0')}`,
          name: `${item.analysis?.primaryColor || ''} ${item.analysis?.garmentType || 'Ethnic Ensemble'}`.trim(),
          description: item.analysis?.visualSignature || 'Please review and edit this ensemble description before publishing.',
          fabric: 'Festive Embroidered Blend',
          primaryColor: item.analysis?.primaryColor || '',
          colors: [item.analysis?.primaryColor || 'Multi'],
          primaryCategory: existingCategories[0]?.name || 'Ethnic Wear',
          categories: [existingCategories[0]?.name || 'Ethnic Wear'],
          tags: [],
          price: 2599,
          discountedPrice: 1599,
          primaryImageId: item.id,
          imageIds: [item.id],
          framedDuplicateImageIds: item.analysis?.isFramedDuplicate ? [item.id] : [],
          newArrival: true,
          featured: false,
          trending: false,
          bestSeller: false,
          stockQuantity: 12,
          sizes: [...DEFAULT_SIZES],
          needsConfirmation: true,
          confirmationReason: 'AI could not confidently merge this photo into another group — verify or move manually.',
          duplicateSimilarity: item.duplicateOfProduct ? 'high' : 'none',
          duplicateMatchedProductId: item.duplicateOfProduct?.id,
          duplicateMatchedProductName: item.duplicateOfProduct?.name,
          duplicateReason: item.duplicateOfProduct
            ? `Visual hash closely matches existing product "${item.duplicateOfProduct.name}".`
            : undefined,
          duplicateAction: item.duplicateOfProduct ? 'skip' : 'create_separate',
          reviewStatus: 'pending',
        });
      });

      const existingCatKeys = new Set(
        existingCategories.flatMap((c) => [c.name.toLowerCase().trim(), slugify(c.slug || c.name)])
      );
      const filteredNewCats: SuggestedCategoryDraft[] = (data.suggestedNewCategories || [])
        .filter((sc) => {
          const k = sc.name.toLowerCase().trim();
          return k && !existingCatKeys.has(k) && !existingCatKeys.has(slugify(sc.name));
        })
        .map((sc, i) => ({
          id: `newcat-${Date.now()}-${i}`,
          name: sc.name,
          description: sc.description,
          representativeImageId: sc.representativeImageId,
          approved: true,
        }));

      setGroups(builtGroups.filter((g) => g.imageIds.length > 0));
      setSuggestedCategories(filteredNewCats);
      setPipelineStage('review');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Grouping failed.');
      setPipelineStage('idle');
    }
  };

  const handleStartAnalysis = async () => {
    setErrorBanner('');
    setSuccessBanner('');
    if (queue.length === 0) {
      setErrorBanner('Add product photographs first.');
      return;
    }
    setPipelineStage('analyzing');
    const pendingItems = queue.filter((q) => q.status !== 'analyzed');
    const analyzedQueue = pendingItems.length > 0 ? await runChunkAnalysis(pendingItems) : queue;
    await runGroupingAndGeneration(analyzedQueue);
  };

  const handleRetryFailed = async () => {
    const failed = queue.filter((q) => q.status === 'failed');
    if (failed.length === 0) return;
    setErrorBanner('');
    setPipelineStage('analyzing');
    const updated = await runChunkAnalysis(failed);
    await runGroupingAndGeneration(updated);
  };

  const handleRetrySingleImage = async (id: string) => {
    const item = queue.find((q) => q.id === id);
    if (!item) return;
    setErrorBanner('');
    await runChunkAnalysis([item]);
  };

  const queueById = useMemo(() => new Map(queue.map((q) => [q.id, q])), [queue]);

  const updateGroup = (id: string, patch: Partial<ReviewGroup>) => {
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const handleVerifyGroupVisually = async (group: ReviewGroup) => {
    if (group.imageIds.length < 2) return;
    updateGroup(group.id, { verifying: true, verifyNote: undefined });
    try {
      const images = group.imageIds
        .map((id) => queueById.get(id))
        .filter((x): x is QueueImage => Boolean(x))
        .map((x) => ({ id: x.id, fileName: x.fileName, url: x.url, mimeType: x.mimeType }));
      const res = await fetch('/api/ai-catalog/verify-group', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images, groupName: group.name }),
      });
      const data = (await res.json()) as {
        allMatchSameProduct?: boolean;
        bestPrimaryImageId?: string;
        outlierImageIds?: string[];
        framedDuplicateImageIds?: string[];
        reasoning?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Visual verification failed.');

      const bestPrimary = group.imageIds.includes(data.bestPrimaryImageId || '')
        ? data.bestPrimaryImageId!
        : group.primaryImageId;
      const reordered = [bestPrimary, ...group.imageIds.filter((id) => id !== bestPrimary)];
      updateGroup(group.id, {
        verifying: false,
        primaryImageId: bestPrimary,
        imageIds: reordered,
        framedDuplicateImageIds: data.framedDuplicateImageIds || group.framedDuplicateImageIds,
        needsConfirmation: !data.allMatchSameProduct,
        confirmationReason: !data.allMatchSameProduct
          ? `Outliers flagged: ${(data.outlierImageIds || []).length}. ${data.reasoning || ''}`
          : undefined,
        verifyNote: data.allMatchSameProduct
          ? `Verified match: ${data.reasoning || 'All photos depict the same garment.'}`
          : `Attention: ${data.reasoning || 'Review flagged images before approving.'}`,
      });
    } catch (err) {
      updateGroup(group.id, {
        verifying: false,
        verifyNote: err instanceof Error ? err.message : 'Verification failed.',
      });
    }
  };

  const moveImageWithinGroup = (groupId: string, idx: number, dir: -1 | 1) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const target = idx + dir;
        if (target < 0 || target >= g.imageIds.length) return g;
        const copy = [...g.imageIds];
        [copy[idx], copy[target]] = [copy[target], copy[idx]];
        return { ...g, imageIds: copy, primaryImageId: copy[0] };
      })
    );
  };

  const removeImageFromGroup = (groupId: string, imageId: string) => {
    setGroups((prev) =>
      prev
        .map((g) => {
          if (g.id !== groupId) return g;
          const remaining = g.imageIds.filter((id) => id !== imageId);
          return {
            ...g,
            imageIds: remaining,
            primaryImageId: remaining.includes(g.primaryImageId) ? g.primaryImageId : remaining[0] || '',
            framedDuplicateImageIds: g.framedDuplicateImageIds.filter((id) => id !== imageId),
          };
        })
        .filter((g) => g.imageIds.length > 0)
    );
  };

  const splitImageToNewGroup = (sourceGroupId: string, imageId: string) => {
    const img = queueById.get(imageId);
    setGroups((prev) => {
      const next = prev
        .map((g) => {
          if (g.id !== sourceGroupId) return g;
          const remaining = g.imageIds.filter((id) => id !== imageId);
          return {
            ...g,
            imageIds: remaining,
            primaryImageId: remaining.includes(g.primaryImageId) ? g.primaryImageId : remaining[0] || '',
          };
        })
        .filter((g) => g.imageIds.length > 0);
      next.push({
        id: `grp-split-${Date.now()}`,
        productCode: `AML-${String(existingProducts.length + next.length + 1).padStart(3, '0')}`,
        name: `${img?.analysis?.primaryColor || 'New'} ${img?.analysis?.garmentType || 'Ethnic Ensemble'}`.trim(),
        description: img?.analysis?.visualSignature || 'Split manually for review — please refine description.',
        fabric: 'Festive Embroidered Blend',
        primaryColor: img?.analysis?.primaryColor || '',
        colors: [img?.analysis?.primaryColor || 'Multi'],
        primaryCategory: existingCategories[0]?.name || 'Ethnic Wear',
        categories: [existingCategories[0]?.name || 'Ethnic Wear'],
        tags: [],
        price: 2599,
        discountedPrice: 1599,
        primaryImageId: imageId,
        imageIds: [imageId],
        framedDuplicateImageIds: [],
        newArrival: true,
        featured: false,
        trending: false,
        bestSeller: false,
        stockQuantity: 12,
        sizes: [...DEFAULT_SIZES],
        needsConfirmation: true,
        confirmationReason: 'Manually split from another product group.',
        duplicateSimilarity: 'none',
        duplicateAction: 'create_separate',
        reviewStatus: 'pending',
      });
      return next;
    });
  };

  const moveImageToGroup = (sourceGroupId: string, imageId: string, targetGroupId: string) => {
    if (!targetGroupId || targetGroupId === sourceGroupId) return;
    setGroups((prev) =>
      prev
        .map((g) => {
          if (g.id === sourceGroupId) {
            const remaining = g.imageIds.filter((id) => id !== imageId);
            return {
              ...g,
              imageIds: remaining,
              primaryImageId: remaining.includes(g.primaryImageId) ? g.primaryImageId : remaining[0] || '',
            };
          }
          if (g.id === targetGroupId) {
            return {
              ...g,
              imageIds: Array.from(new Set([...g.imageIds, imageId])),
            };
          }
          return g;
        })
        .filter((g) => g.imageIds.length > 0)
    );
  };

  const approveAllNonFlagged = () => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.reviewStatus === 'rejected') return g;
        if (g.duplicateSimilarity === 'exact' || g.duplicateSimilarity === 'high' || g.needsConfirmation) {
          return g;
        }
        return { ...g, reviewStatus: 'approved' };
      })
    );
  };

  const validateGroup = (g: ReviewGroup): string[] => {
    const errs: string[] = [];
    if (!g.name.trim()) errs.push('Missing product name');
    if (!g.description.trim()) errs.push('Missing description');
    if (g.imageIds.length === 0) errs.push('Needs at least 1 image');
    if (!g.primaryCategory.trim()) errs.push('Missing category');
    if (g.price <= 0) errs.push('Invalid MRP');
    if (g.discountedPrice < 0 || g.discountedPrice >= g.price) errs.push('Selling price must be below MRP');
    return errs;
  };

  const handlePublishApproved = async () => {
    const approvedGroups = groups.filter(
      (g) => g.reviewStatus === 'approved' && !(g.duplicateSimilarity !== 'none' && g.duplicateAction === 'skip')
    );
    if (approvedGroups.length === 0) {
      setErrorBanner('Approve at least one product before publishing.');
      return;
    }

    for (const g of approvedGroups) {
      const errs = validateGroup(g);
      if (errs.length > 0) {
        setErrorBanner(`Cannot publish "${g.name || g.productCode}": ${errs.join(', ')}.`);
        setEditingGroupId(g.id);
        return;
      }
    }

    setPublishing(true);
    setErrorBanner('');
    setSuccessBanner('');
    try {
      const newCategories: Category[] = suggestedCategories
        .filter((sc) => sc.approved)
        .map((sc, idx) => ({
          id: sanitizeId(slugify(sc.name)),
          name: sc.name.trim(),
          slug: slugify(sc.name),
          description: sc.description.trim(),
          imageUrl: queueById.get(sc.representativeImageId)?.url || approvedGroups[0]?.imageIds.map((id) => queueById.get(id)?.url).find(Boolean) || '',
          order: existingCategories.length + idx + 1,
          active: true,
        }));

      const productsToCreate: Product[] = [];
      const productsToUpdate: Product[] = [];
      const mediaRecords: MediaAsset[] = [];

      for (const g of approvedGroups) {
        const urls = g.imageIds
          .map((id) => queueById.get(id)?.url || '')
          .filter(Boolean)
          .slice(0, 20);
        const primaryUrl = queueById.get(g.primaryImageId)?.url || urls[0] || '';
        const orderedUrls = primaryUrl ? [primaryUrl, ...urls.filter((u) => u !== primaryUrl)] : urls;

        const targetExisting =
          g.duplicateAction === 'update_existing' && g.duplicateMatchedProductId
            ? existingProducts.find((p) => p.id === g.duplicateMatchedProductId)
            : undefined;

        const id = targetExisting
          ? targetExisting.id
          : sanitizeId(`${slugify(g.productCode)}-${slugify(g.name).slice(0, 24)}`);

        const prodPayload: Product = {
          id,
          productCode: targetExisting?.productCode || g.productCode,
          name: g.name.trim(),
          slug: slugify(g.name),
          category: g.primaryCategory,
          categories: Array.from(new Set([g.primaryCategory, ...g.categories])).filter(Boolean),
          description: g.description.trim(),
          fabric: g.fabric.trim() || 'Festive Embroidered Blend',
          price: g.price,
          discountedPrice: g.discountedPrice,
          discountPercent: calculateDiscountPercent(g.price, g.discountedPrice),
          sizes: g.sizes.length > 0 ? g.sizes : DEFAULT_SIZES,
          colors: g.colors.length > 0 ? g.colors : [g.primaryColor || 'Multi'],
          images: orderedUrls,
          thumbnailUrl: orderedUrls[0] || '',
          videoUrl: targetExisting?.videoUrl || '',
          stockQuantity: Math.max(0, g.stockQuantity),
          availability: g.stockQuantity === 0 ? 'out_of_stock' : g.stockQuantity <= 4 ? 'low_stock' : 'in_stock',
          status: 'active',
          featured: g.featured,
          newArrival: g.newArrival,
          bestSeller: g.bestSeller,
          trending: g.trending,
          tags: Array.from(new Set([...g.tags, g.primaryCategory.toLowerCase()])).slice(0, 15),
          aiGenerated: true,
        };

        if (targetExisting) {
          productsToUpdate.push(prodPayload);
        } else {
          productsToCreate.push(prodPayload);
        }

        orderedUrls.forEach((url, idx) => {
          const matchedQueueItem = queue.find((q) => q.url === url);
          mediaRecords.push({
            id: sanitizeId(`med-${id}-${idx + 1}`),
            fileName: matchedQueueItem?.fileName || `${id}-${idx + 1}.jpg`,
            url,
            mediaType: 'image',
            assignedProductId: id,
            altText: `${g.name} — view ${idx + 1}`.slice(0, 240),
            sortOrder: idx + 1,
            needsConfirmation: g.needsConfirmation,
          });
        });
      }

      const result = await publishAiCatalogBatch({
        newCategories,
        existingCategories,
        productsToCreate,
        productsToUpdate,
        mediaRecords,
      });

      const summary = `Published ${result.productsCreated} new product(s), updated ${result.productsUpdated}, created ${result.categoriesCreated} new category(ies), and linked ${result.mediaSaved} image asset(s).`;
      setSuccessBanner(summary);
      setGroups((prev) =>
        prev.filter((g) => g.reviewStatus !== 'approved' || (g.duplicateSimilarity !== 'none' && g.duplicateAction === 'skip'))
      );
      await onPublished(summary);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to publish products to Firestore.');
    } finally {
      setPublishing(false);
    }
  };

  const failedCount = queue.filter((q) => q.status === 'failed').length;
  const dupQueueCount = queue.filter((q) => Boolean(q.duplicateOfQueueId)).length;
  const approvedCount = groups.filter(
    (g) => g.reviewStatus === 'approved' && !(g.duplicateSimilarity !== 'none' && g.duplicateAction === 'skip')
  ).length;
  const needsReviewCount = groups.filter((g) => g.needsConfirmation).length;
  const dupGroupsCount = groups.filter((g) => g.duplicateSimilarity !== 'none').length;
  const rejectedCount = groups.filter((g) => g.reviewStatus === 'rejected').length;

  const filteredGroups = groups.filter((g) => {
    if (reviewFilter === 'needs-review') return g.needsConfirmation;
    if (reviewFilter === 'duplicates') return g.duplicateSimilarity !== 'none';
    if (reviewFilter === 'approved') return g.reviewStatus === 'approved';
    if (reviewFilter === 'rejected') return g.reviewStatus === 'rejected';
    return true;
  });

  const allCategoryNames = useMemo(() => {
    const names = existingCategories.map((c) => c.name);
    for (const sc of suggestedCategories) {
      if (sc.approved && sc.name.trim()) names.push(sc.name.trim());
    }
    return Array.from(new Set(names));
  }, [existingCategories, suggestedCategories]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="cream-surface border hairline-rose rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#A95F59]">
              <Sparkles size={14} /> AI Catalog Studio · Gemini Vision
            </p>
            <h2 className="font-serif text-[32px] font-semibold text-[#34231E] leading-tight mt-1">
              Smart Bulk Product Upload &amp; Auto-Categorization
            </h2>
            <p className="text-[14px] text-[#6C534A] mt-1 max-w-2xl">
              Upload 10–15+ products (75+ photographs) in one batch. Gemini Vision analyzes every photo, groups exact
              garments regardless of filenames, flags framed duplicates &amp; catalog matches, generates luxury names
              and descriptions, assigns MRP ₹2,500–₹2,700 / Selling ₹1,500–₹1,600, and routes everything to your
              categories for final approval.
            </p>
          </div>
          {serverStatus && (
            <div className="shrink-0 text-right">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold border ${
                  serverStatus.configured
                    ? 'bg-[#EAF3EA] text-[#285328] border-[#BBD5BB]'
                    : 'bg-[#FBEAEA] text-[#8B2B2B] border-[#E8BABA]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    serverStatus.configured ? 'bg-[#3C873C]' : 'bg-[#B53D3D]'
                  }`}
                />
                {serverStatus.configured ? `AI Ready · ${serverStatus.model}` : 'AI Key Not Configured'}
              </span>
            </div>
          )}
        </div>
      </div>

      {errorBanner && (
        <div className="p-4 rounded-xl bg-[#FCEAEA] border border-[#E5B0B0] text-[#7D2424] text-[14px] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
          <button type="button" onClick={() => setErrorBanner('')} className="cursor-pointer">
            <X size={16} />
          </button>
        </div>
      )}

      {successBanner && (
        <div className="p-4 rounded-xl bg-[#EAF4EA] border border-[#B3D4B3] text-[#225222] text-[14px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} />
            <span>{successBanner}</span>
          </div>
          <button type="button" onClick={() => setSuccessBanner('')} className="cursor-pointer">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Stage 1: Upload & Queue */}
      {pipelineStage !== 'review' && (
        <div className="space-y-5">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFilesSelected(e.dataTransfer.files);
            }}
            className={`cream-surface border-2 border-dashed rounded-2xl p-8 text-center transition ${
              dragActive ? 'border-[#A95F59] bg-[#F5DDD9]/45' : 'border-[#C9A89C]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <div className="mx-auto w-14 h-14 rounded-2xl gloss-peach flex items-center justify-center mb-4">
              <Upload size={26} className="text-[#49362E]" />
            </div>
            <h3 className="font-serif text-[26px] font-semibold text-[#34231E]">
              Drop Product Photographs Here
            </h3>
            <p className="text-[14px] text-[#6C534A] mt-1">
              Supports JPG, JPEG, PNG &amp; WEBP · Automatically compressed for fast storefront loading · Upload 75+ photos at once
            </p>
            <div className="flex flex-wrap justify-center gap-3 mt-5">
              <button
                type="button"
                disabled={uploadingFiles}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 gloss-rose px-6 py-3 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer disabled:opacity-60"
              >
                <ImagePlus size={17} />
                {queue.length > 0 ? 'Add More Photographs' : 'Select Photographs from Device'}
              </button>
              <button
                type="button"
                disabled={loadingWorkspace || uploadingFiles}
                onClick={loadWorkspaceAssets}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border hairline-rose bg-[#FAF4EC] text-[14px] font-semibold text-[#49362E] hover:bg-[#EBC9C5]/40 cursor-pointer disabled:opacity-60"
              >
                {loadingWorkspace ? <Loader2 size={16} className="animate-spin" /> : <FolderPlus size={16} />}
                Load Newly Uploaded Brand Photos
              </button>
            </div>

            {uploadingFiles && (
              <div className="mt-5 max-w-md mx-auto">
                <div className="flex justify-between text-[12px] font-medium text-[#6C534A] mb-1">
                  <span>Compressing &amp; hashing photos...</span>
                  <span>
                    {uploadProgress.done} / {uploadProgress.total}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E5D2C4] overflow-hidden">
                  <div
                    className="h-full bg-[#A95F59] transition-all"
                    style={{
                      width: `${uploadProgress.total > 0 ? (uploadProgress.done / uploadProgress.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Workspace Picker Modal/Panel */}
          {showWorkspacePicker && (
            <div className="cream-surface border hairline-rose rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-serif text-[22px] font-semibold text-[#34231E]">
                    Uncatalogued Uploaded Photos ({workspaceAssets.length})
                  </h4>
                  <p className="text-[13px] text-[#6C534A]">
                    Select a batch to send directly into the AI grouping &amp; cataloging pipeline (existing catalog photos are automatically excluded).
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'First 18', count: 18 },
                    { label: 'First 45', count: 45 },
                    { label: 'First 75', count: 75 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setSelectedWorkspaceIds(new Set(workspaceAssets.slice(0, preset.count).map((a) => a.id)))
                      }
                      className="px-3 py-1.5 rounded-lg border hairline-rose bg-[#FAF4EC] text-[12px] font-medium cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedWorkspaceIds(new Set(workspaceAssets.map((a) => a.id)))}
                    className="px-3 py-1.5 rounded-lg border hairline-rose bg-[#FAF4EC] text-[12px] font-medium cursor-pointer"
                  >
                    Select All ({workspaceAssets.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedWorkspaceIds(new Set())}
                    className="px-3 py-1.5 rounded-lg text-[12px] text-[#7D4F4B] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 max-h-[340px] overflow-y-auto p-1">
                {workspaceAssets.map((asset) => {
                  const selected = selectedWorkspaceIds.has(asset.id);
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() =>
                        setSelectedWorkspaceIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(asset.id)) next.delete(asset.id);
                          else next.add(asset.id);
                          return next;
                        })
                      }
                      className={`relative aspect-[3/4] rounded-lg overflow-hidden border-2 transition cursor-pointer ${
                        selected ? 'border-[#A95F59] ring-2 ring-[#A95F59]/30' : 'border-transparent'
                      }`}
                    >
                      <SafeImage src={asset.url} alt={asset.fileName} className="w-full h-full object-cover" />
                      {selected && (
                        <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#A95F59] text-white flex items-center justify-center">
                          <Check size={12} />
                        </span>
                      )}
                      {asset.isNewBatch && (
                        <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-[#34231E]/75 text-[#F5EBDD] text-[9px] font-medium">
                          NEW
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t hairline-rose">
                <button
                  type="button"
                  onClick={() => setShowWorkspacePicker(false)}
                  className="px-4 py-2 rounded-xl border hairline-rose text-[13px] font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedWorkspaceIds.size === 0 || uploadingFiles}
                  onClick={addSelectedWorkspaceAssets}
                  className="gloss-rose px-5 py-2 rounded-xl text-[13px] font-semibold text-[#34231E] cursor-pointer disabled:opacity-50"
                >
                  Add {selectedWorkspaceIds.size} Selected to Queue
                </button>
              </div>
            </div>
          )}

          {/* Queue Preview & Actions */}
          {queue.length > 0 && (
            <div className="cream-surface border hairline-rose rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-serif text-[24px] font-semibold text-[#34231E]">
                    Upload Queue ({queue.length} photos)
                  </h4>
                  <p className="text-[13px] text-[#6C534A]">
                    {dupQueueCount > 0 && (
                      <span className="text-[#9E4220] font-semibold mr-3">
                        {dupQueueCount} duplicate(s) detected inside batch
                      </span>
                    )}
                    {failedCount > 0 && (
                      <span className="text-[#8B2B2B] font-semibold mr-3">
                        {failedCount} failed — retry individually or together
                      </span>
                    )}
                    Estimated ~{Math.max(1, Math.round(queue.length / 5))} product listings
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {dupQueueCount > 0 && (
                    <button
                      type="button"
                      onClick={removeFlaggedDuplicatesFromQueue}
                      className="px-3.5 py-2 rounded-xl border border-[#E0A98A] bg-[#FDF1E8] text-[13px] font-medium text-[#8C3B1A] cursor-pointer"
                    >
                      Remove {dupQueueCount} Duplicates
                    </button>
                  )}
                  {failedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleRetryFailed}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2A5A5] bg-[#FCEAEA] text-[13px] font-semibold text-[#8B2B2B] cursor-pointer"
                    >
                      <RefreshCw size={14} /> Retry Failed ({failedCount})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={pipelineStage === 'analyzing' || pipelineStage === 'grouping'}
                    onClick={() => setQueue([])}
                    className="px-3.5 py-2 rounded-xl border hairline-rose text-[13px] font-medium text-[#6C534A] cursor-pointer"
                  >
                    Clear Queue
                  </button>
                  <button
                    type="button"
                    disabled={
                      pipelineStage === 'analyzing' ||
                      pipelineStage === 'grouping' ||
                      queue.length === 0 ||
                      serverStatus?.configured === false
                    }
                    onClick={handleStartAnalysis}
                    className="inline-flex items-center gap-2 gloss-rose px-5 py-2.5 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer disabled:opacity-60"
                  >
                    {pipelineStage === 'analyzing' || pipelineStage === 'grouping' ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    {groups.length > 0 ? 'Re-Analyze & Group' : 'Start AI Analysis & Grouping'}
                  </button>
                </div>
              </div>

              {(pipelineStage === 'analyzing' || pipelineStage === 'grouping') && (
                <div className="p-4 rounded-xl bg-[#FAF4EC] border hairline-rose space-y-2">
                  <div className="flex items-center justify-between text-[13px] font-semibold text-[#49362E]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 size={15} className="animate-spin text-[#A95F59]" />
                      {analysisProgress.label}
                    </span>
                    <span>
                      {analysisProgress.done} / {analysisProgress.total}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E5D2C4] overflow-hidden">
                    <div
                      className="h-full bg-[#A95F59] transition-all duration-300"
                      style={{
                        width: `${
                          pipelineStage === 'grouping'
                            ? 96
                            : analysisProgress.total > 0
                              ? Math.round((analysisProgress.done / analysisProgress.total) * 85)
                              : 10
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 gap-2.5 max-h-[420px] overflow-y-auto p-1">
                {queue.map((item) => (
                  <div
                    key={item.id}
                    className={`relative group rounded-xl overflow-hidden border bg-[#FAF4EC] ${
                      item.status === 'failed'
                        ? 'border-[#C94B4B]'
                        : item.duplicateOfQueueId
                          ? 'border-[#D98245]'
                          : item.status === 'analyzed'
                            ? 'border-[#549154]'
                            : 'hairline-rose'
                    }`}
                  >
                    <div className="aspect-[3/4] relative">
                      <SafeImage src={item.url} alt={item.fileName} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeQueueImage(item.id)}
                        title="Remove image"
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#34231E]/80 text-[#F5EBDD] flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>

                      {item.status === 'analyzing' && (
                        <div className="absolute inset-0 bg-[#34231E]/45 flex items-center justify-center">
                          <Loader2 size={20} className="animate-spin text-white" />
                        </div>
                      )}
                      {item.status === 'analyzed' && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#285328]/85 text-white text-[9px] font-semibold">
                          ✓ AI
                        </span>
                      )}
                      {item.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => handleRetrySingleImage(item.id)}
                          className="absolute inset-0 bg-[#8B2B2B]/65 text-white text-[10px] font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCw size={14} /> Retry
                        </button>
                      )}
                      {item.duplicateOfQueueId && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#C96428] text-white text-[9px] font-semibold">
                          DUP
                        </span>
                      )}
                      {item.duplicateOfProduct && !item.duplicateOfQueueId && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#A95F59] text-white text-[9px] font-semibold">
                          CATALOG
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {groups.length > 0 && (
                <div className="flex justify-end pt-2 border-t hairline-rose">
                  <button
                    type="button"
                    onClick={() => setPipelineStage('review')}
                    className="inline-flex items-center gap-2 gloss-peach px-5 py-2.5 rounded-xl text-[14px] font-semibold text-[#34231E] cursor-pointer"
                  >
                    Return to Review Dashboard ({groups.length} products)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Stage 2: AI Product Review Dashboard */}
      {pipelineStage === 'review' && (
        <div className="space-y-6 pb-24">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Detected Products', value: groups.length, filter: 'all' as const },
              { label: 'Needs Confirmation', value: needsReviewCount, filter: 'needs-review' as const },
              { label: 'Duplicate Warnings', value: dupGroupsCount, filter: 'duplicates' as const },
              { label: 'Approved to Publish', value: approvedCount, filter: 'approved' as const },
              { label: 'Rejected', value: rejectedCount, filter: 'rejected' as const },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => setReviewFilter(stat.filter)}
                className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                  reviewFilter === stat.filter
                    ? 'gloss-rose border-[#A95F59] text-[#34231E]'
                    : 'cream-surface hairline-rose text-[#49362E]'
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] opacity-80">{stat.label}</p>
                <p className="font-serif text-[30px] font-semibold leading-none mt-1">{stat.value}</p>
              </button>
            ))}
          </div>

          {/* Review Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPipelineStage('idle')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border hairline-rose bg-[#FAF4EC] text-[13px] font-medium cursor-pointer"
            >
              <ArrowLeft size={15} /> Back to Upload Queue ({queue.length} photos)
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={approveAllNonFlagged}
                className="inline-flex items-center gap-1.5 gloss-peach px-4 py-2 rounded-xl text-[13px] font-semibold text-[#34231E] cursor-pointer"
              >
                <Check size={15} /> Approve All Verified Products
              </button>
            </div>
          </div>

          {/* Suggested New Categories */}
          {suggestedCategories.length > 0 && (
            <div className="cream-surface border hairline-rose rounded-2xl p-5 space-y-3">
              <h4 className="font-serif text-[22px] font-semibold flex items-center gap-2 text-[#34231E]">
                <Layers size={18} className="text-[#A95F59]" /> Suggested New Categories ({suggestedCategories.length})
              </h4>
              <p className="text-[13px] text-[#6C534A]">
                These categories do not currently exist on your storefront. Approve only the ones you want created permanently alongside your products.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {suggestedCategories.map((sc) => {
                  const rep = queueById.get(sc.representativeImageId);
                  return (
                    <div key={sc.id} className="flex gap-3 p-3 rounded-xl bg-[#FAF4EC] border hairline-rose items-start">
                      {rep && (
                        <SafeImage src={rep.url} alt={sc.name} className="w-16 h-20 rounded-lg object-cover shrink-0" />
                      )}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <input
                          value={sc.name}
                          onChange={(e) =>
                            setSuggestedCategories((prev) =>
                              prev.map((item) => (item.id === sc.id ? { ...item, name: e.target.value } : item))
                            )
                          }
                          className="w-full px-2.5 py-1 rounded-lg bg-white border hairline-rose text-[14px] font-semibold"
                        />
                        <input
                          value={sc.description}
                          onChange={(e) =>
                            setSuggestedCategories((prev) =>
                              prev.map((item) => (item.id === sc.id ? { ...item, description: e.target.value } : item))
                            )
                          }
                          className="w-full px-2.5 py-1 rounded-lg bg-white border hairline-rose text-[12px] text-[#6C534A]"
                        />
                        <label className="inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sc.approved}
                            onChange={(e) =>
                              setSuggestedCategories((prev) =>
                                prev.map((item) => (item.id === sc.id ? { ...item, approved: e.target.checked } : item))
                              )
                            }
                          />
                          Create this category when publishing
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Product Review Cards */}
          <div className="space-y-5">
            {filteredGroups.map((group) => {
              const primaryItem = queueById.get(group.primaryImageId) || queueById.get(group.imageIds[0]);
              const isEditing = editingGroupId === group.id;
              const discountPct = calculateDiscountPercent(group.price, group.discountedPrice);
              const validationErrors = validateGroup(group);

              return (
                <div
                  key={group.id}
                  className={`cream-surface rounded-2xl border-2 p-5 space-y-4 transition ${
                    group.reviewStatus === 'approved'
                      ? 'border-[#549154]'
                      : group.reviewStatus === 'rejected'
                        ? 'border-[#C94B4B]/60 opacity-65'
                        : group.duplicateSimilarity !== 'none' || group.needsConfirmation
                          ? 'border-[#D98245]'
                          : 'hairline-rose'
                  }`}
                >
                  {/* Warning Banners */}
                  {group.duplicateSimilarity !== 'none' && (
                    <div className="p-3 rounded-xl bg-[#FDF1E8] border border-[#E6B38E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#7D3A1A]">
                      <div className="flex items-start gap-2">
                        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold uppercase text-[11px] mr-1.5">
                            {group.duplicateSimilarity} Duplicate Warning
                          </span>
                          {group.duplicateMatchedProductName && (
                            <span className="font-semibold">({group.duplicateMatchedProductName}) — </span>
                          )}
                          <span>{group.duplicateReason || 'Similar product already exists in your catalog.'}</span>
                        </div>
                      </div>
                      <select
                        value={group.duplicateAction}
                        onChange={(e) =>
                          updateGroup(group.id, { duplicateAction: e.target.value as DuplicateAction })
                        }
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#E6B38E] text-[12px] font-semibold shrink-0"
                      >
                        <option value="skip">Skip (do not overwrite)</option>
                        <option value="update_existing">Update Existing Product</option>
                        <option value="create_separate">Create Separate Listing</option>
                      </select>
                    </div>
                  )}

                  {group.needsConfirmation && (
                    <div className="p-3 rounded-xl bg-[#FFF6E5] border border-[#E6CB8E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-[#6E4F12]">
                      <div className="flex items-start gap-2">
                        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                        <span>
                          <strong>Needs Manual Confirmation:</strong>{' '}
                          {group.confirmationReason || 'Please confirm all grouped photos belong to the exact same garment.'}
                        </span>
                      </div>
                      {group.imageIds.length >= 2 && (
                        <button
                          type="button"
                          disabled={group.verifying}
                          onClick={() => handleVerifyGroupVisually(group)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-[#E6CB8E] text-[12px] font-semibold cursor-pointer shrink-0"
                        >
                          {group.verifying ? <Loader2 size={13} className="animate-spin" /> : <Eye size={13} />}
                          Verify Visually
                        </button>
                      )}
                    </div>
                  )}

                  {group.verifyNote && (
                    <p className="text-[12px] text-[#49362E] bg-[#FAF4EC] px-3 py-2 rounded-lg border hairline-rose">
                      {group.verifyNote}
                    </p>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left: Primary Thumbnail + Ordered Gallery */}
                    <div className="lg:col-span-5 space-y-3">
                      <div className="aspect-[3/4] rounded-xl overflow-hidden border hairline-rose bg-[#EFE4D7] relative">
                        {primaryItem && (
                          <SafeImage
                            src={primaryItem.url}
                            alt={group.name}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-2 left-2 px-2.5 py-1 rounded-lg bg-[#34231E]/80 text-[#F5EBDD] text-[11px] font-semibold">
                          PRIMARY · {group.productCode}
                        </span>
                        {discountPct > 0 && (
                          <span className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-[#A95F59] text-white text-[11px] font-semibold">
                            {discountPct}% OFF
                          </span>
                        )}
                      </div>

                      {/* Ordered Gallery Strip */}
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6C534A]">
                          Grouped Images ({group.imageIds.length}) — click star to set primary
                        </p>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                          {group.imageIds.map((imgId, idx) => {
                            const item = queueById.get(imgId);
                            if (!item) return null;
                            const isPrimary = imgId === group.primaryImageId;
                            const isFramed = group.framedDuplicateImageIds.includes(imgId);
                            return (
                              <div
                                key={imgId}
                                className={`rounded-lg overflow-hidden border bg-[#FAF4EC] ${
                                  isPrimary ? 'border-[#A95F59] ring-2 ring-[#A95F59]/30' : 'hairline-rose'
                                }`}
                              >
                                <div className="aspect-[3/4] relative">
                                  <SafeImage src={item.url} alt={item.fileName} className="w-full h-full object-cover" />
                                  {isFramed && (
                                    <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-[#C96428] text-white text-[8px] font-semibold">
                                      FRAMED
                                    </span>
                                  )}
                                  <div className="absolute top-1 left-1 right-1 flex justify-between">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateGroup(group.id, {
                                          primaryImageId: imgId,
                                          imageIds: [imgId, ...group.imageIds.filter((id) => id !== imgId)],
                                        })
                                      }
                                      title="Set as primary thumbnail"
                                      className={`w-5 h-5 rounded-full flex items-center justify-center cursor-pointer ${
                                        isPrimary ? 'bg-[#A95F59] text-white' : 'bg-[#34231E]/70 text-white'
                                      }`}
                                    >
                                      <Star size={10} fill={isPrimary ? 'currentColor' : 'none'} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeImageFromGroup(group.id, imgId)}
                                      title="Remove image"
                                      className="w-5 h-5 rounded-full bg-[#34231E]/70 text-white flex items-center justify-center cursor-pointer"
                                    >
                                      <X size={10} />
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center justify-between px-1 py-1 bg-[#F5EBDD] border-t hairline-rose">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveImageWithinGroup(group.id, idx, -1)}
                                    className="disabled:opacity-30 cursor-pointer"
                                    title="Move left"
                                  >
                                    <ArrowLeft size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => splitImageToNewGroup(group.id, imgId)}
                                    title="Split into separate product"
                                    className="text-[#7D4F4B] cursor-pointer"
                                  >
                                    <Scissors size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === group.imageIds.length - 1}
                                    onClick={() => moveImageWithinGroup(group.id, idx, 1)}
                                    className="disabled:opacity-30 cursor-pointer"
                                    title="Move right"
                                  >
                                    <ArrowRight size={11} />
                                  </button>
                                </div>
                                {groups.length > 1 && isEditing && (
                                  <select
                                    value=""
                                    onChange={(e) => moveImageToGroup(group.id, imgId, e.target.value)}
                                    className="w-full text-[9px] bg-white px-1 py-0.5 border-t hairline-rose"
                                  >
                                    <option value="">Move to…</option>
                                    {groups
                                      .filter((other) => other.id !== group.id)
                                      .map((other) => (
                                        <option key={other.id} value={other.id}>
                                          {other.productCode}
                                        </option>
                                      ))}
                                  </select>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Right: Product Info, Pricing, Categories & Actions */}
                    <div className="lg:col-span-7 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex-1 min-w-[200px]">
                            {isEditing ? (
                              <input
                                value={group.name}
                                onChange={(e) => updateGroup(group.id, { name: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl bg-[#FAF4EC] border hairline-rose font-serif text-[22px] font-semibold"
                              />
                            ) : (
                              <h3 className="font-serif text-[26px] font-semibold text-[#34231E] leading-tight">
                                {group.name}
                              </h3>
                            )}
                            <p className="text-[12px] text-[#7D4F4B] mt-0.5">
                              {group.productCode} · {group.fabric} · {group.colors.join(', ')}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="flex items-baseline justify-end gap-2">
                              <span className="text-[14px] line-through text-[#8D7166]">
                                {formatINR(group.price)}
                              </span>
                              <span className="font-serif text-[24px] font-semibold text-[#34231E]">
                                {formatINR(group.discountedPrice)}
                              </span>
                            </div>
                            <p className="text-[11px] font-semibold text-[#A95F59]">{discountPct}% Instant Savings</p>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-3 bg-[#FAF4EC] p-4 rounded-xl border hairline-rose">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                              <label className="text-[11px] font-semibold text-[#6C534A]">
                                Product Code
                                <input
                                  value={group.productCode}
                                  onChange={(e) => updateGroup(group.id, { productCode: e.target.value })}
                                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white border hairline-rose text-[13px]"
                                />
                              </label>
                              <label className="text-[11px] font-semibold text-[#6C534A]">
                                Original MRP (₹)
                                <input
                                  type="number"
                                  value={group.price}
                                  onChange={(e) => updateGroup(group.id, { price: Number(e.target.value) })}
                                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white border hairline-rose text-[13px]"
                                />
                              </label>
                              <label className="text-[11px] font-semibold text-[#6C534A]">
                                Selling Price (₹)
                                <input
                                  type="number"
                                  value={group.discountedPrice}
                                  onChange={(e) => updateGroup(group.id, { discountedPrice: Number(e.target.value) })}
                                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white border hairline-rose text-[13px]"
                                />
                              </label>
                              <label className="text-[11px] font-semibold text-[#6C534A]">
                                Stock Qty
                                <input
                                  type="number"
                                  min={0}
                                  value={group.stockQuantity}
                                  onChange={(e) => updateGroup(group.id, { stockQuantity: Number(e.target.value) })}
                                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white border hairline-rose text-[13px]"
                                />
                              </label>
                            </div>
                            <label className="block text-[11px] font-semibold text-[#6C534A]">
                              Description
                              <textarea
                                rows={4}
                                value={group.description}
                                onChange={(e) => updateGroup(group.id, { description: e.target.value })}
                                className="mt-1 w-full px-3 py-2 rounded-lg bg-white border hairline-rose text-[13px] font-normal"
                              />
                            </label>
                            <label className="block text-[11px] font-semibold text-[#6C534A]">
                              Visible Fabric &amp; Work Label
                              <input
                                value={group.fabric}
                                onChange={(e) => updateGroup(group.id, { fabric: e.target.value })}
                                className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-white border hairline-rose text-[13px] font-normal"
                              />
                            </label>
                          </div>
                        ) : (
                          <p className="text-[14px] text-[#49352F] whitespace-pre-line leading-relaxed bg-[#FAF4EC] p-3.5 rounded-xl border hairline-rose">
                            {group.description}
                          </p>
                        )}

                        {/* Categories Assignment */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6C534A]">
                            Categories (multi-assign supported)
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {allCategoryNames.map((catName) => {
                              const checked = group.categories.includes(catName);
                              const isPrimaryCat = group.primaryCategory === catName;
                              return (
                                <button
                                  key={catName}
                                  type="button"
                                  onClick={() => {
                                    const nextCats = checked
                                      ? group.categories.filter((c) => c !== catName)
                                      : [...group.categories, catName];
                                    const ensured = nextCats.length > 0 ? nextCats : [catName];
                                    updateGroup(group.id, {
                                      categories: ensured,
                                      primaryCategory: ensured.includes(group.primaryCategory)
                                        ? group.primaryCategory
                                        : ensured[0],
                                    });
                                  }}
                                  className={`px-3 py-1 rounded-lg text-[12px] font-medium border transition cursor-pointer ${
                                    checked
                                      ? isPrimaryCat
                                        ? 'gloss-rose border-[#A95F59] text-[#34231E]'
                                        : 'bg-[#EBC9C5]/60 border-[#C98278] text-[#34231E]'
                                      : 'bg-[#FAF4EC] hairline-rose text-[#6C534A]'
                                  }`}
                                >
                                  {checked ? '✓ ' : ''}
                                  {catName}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Collection Visibility */}
                        <div className="flex flex-wrap gap-3 text-[12px] font-medium text-[#49362E]">
                          <span className="px-2.5 py-1 rounded-lg bg-[#EAE0D2] text-[#49362E]">
                            ✓ All Products
                          </span>
                          {[
                            { key: 'newArrival' as const, label: 'New Arrivals' },
                            { key: 'featured' as const, label: 'Featured' },
                            { key: 'trending' as const, label: 'Trending' },
                            { key: 'bestSeller' as const, label: 'Best Sellers' },
                          ].map((col) => (
                            <label key={col.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={group[col.key]}
                                onChange={(e) => updateGroup(group.id, { [col.key]: e.target.checked })}
                              />
                              {col.label}
                            </label>
                          ))}
                        </div>

                        {validationErrors.length > 0 && (
                          <p className="text-[12px] font-medium text-[#8B2B2B]">
                            Needs fix: {validationErrors.join(' · ')}
                          </p>
                        )}
                      </div>

                      {/* Approve / Edit / Reject Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t hairline-rose">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => updateGroup(group.id, { reviewStatus: 'approved', needsConfirmation: false })}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold cursor-pointer ${
                              group.reviewStatus === 'approved'
                                ? 'bg-[#3A753A] text-white'
                                : 'gloss-rose text-[#34231E]'
                            }`}
                          >
                            <Check size={15} /> {group.reviewStatus === 'approved' ? 'Approved' : 'Approve Product'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingGroupId(isEditing ? null : group.id)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border hairline-rose bg-[#FAF4EC] text-[13px] font-medium cursor-pointer"
                          >
                            <Edit3 size={14} /> {isEditing ? 'Done Editing' : 'Edit Product'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateGroup(group.id, { reviewStatus: 'rejected' })}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium cursor-pointer ${
                              group.reviewStatus === 'rejected'
                                ? 'bg-[#A63A3A] text-white'
                                : 'border border-[#E2B5B5] text-[#8B2B2B] bg-[#FCEAEA]'
                            }`}
                          >
                            <XCircle size={15} /> {group.reviewStatus === 'rejected' ? 'Rejected' : 'Reject'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sticky Bottom Publish Bar */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,920px)] gloss-peach border hairline-rose rounded-2xl px-5 py-3.5 shadow-xl flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13px] text-[#34231E]">
              <strong>{approvedCount}</strong> approved product(s) ready to publish
              {suggestedCategories.filter((s) => s.approved).length > 0 && (
                <span> · +{suggestedCategories.filter((s) => s.approved).length} new category(ies)</span>
              )}
            </div>
            <button
              type="button"
              disabled={publishing || approvedCount === 0}
              onClick={handlePublishApproved}
              className="inline-flex items-center gap-2 bg-[#49362E] text-[#F5EBDD] px-6 py-2.5 rounded-xl text-[14px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {publishing ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              Publish All Approved Products ({approvedCount})
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
