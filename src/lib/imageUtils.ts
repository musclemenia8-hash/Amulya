export interface CompressedImageResult {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  width: number;
  height: number;
  sizeBytes: number;
  dHash: string;
  exactHash: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = src;
  });
}

function computeDHashFromImage(img: HTMLImageElement): string {
  const w = 9;
  const h = 8;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    gray.push(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
  }
  let bits = '';
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < 8; col++) {
      bits += gray[row * w + col] > gray[row * w + col + 1] ? '1' : '0';
    }
  }
  // Convert 64-bit string to 16-char hex
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

export function hammingDistanceHex(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    const xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    dist += ((xor >> 3) & 1) + ((xor >> 2) & 1) + ((xor >> 1) & 1) + (xor & 1);
  }
  return dist;
}

export async function computeDHashForUrl(url: string): Promise<string> {
  try {
    const img = await loadImageElement(url);
    return computeDHashFromImage(img);
  } catch {
    return '';
  }
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuf = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

export async function compressAndHashFile(file: File, maxDimension = 1024, quality = 0.82): Promise<CompressedImageResult> {
  const rawBuffer = await file.arrayBuffer();
  const exactHash = await sha256Hex(rawBuffer);
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const dHash = computeDHashFromImage(img);

    let targetW = img.naturalWidth || img.width;
    let targetH = img.naturalHeight || img.height;
    if (targetW > maxDimension || targetH > maxDimension) {
      const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
      targetW = Math.max(1, Math.round(targetW * ratio));
      targetH = Math.max(1, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer JPEG for compact universal e-commerce product photography, preserve PNG if transparent-friendly small PNG
    const mimeType: 'image/jpeg' | 'image/webp' = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const sizeBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

    return { dataUrl, mimeType, width: targetW, height: targetH, sizeBytes, dHash, exactHash };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function calculateDiscountPercent(mrp: number, selling: number): number {
  if (mrp <= 0 || selling <= 0 || selling >= mrp) return 0;
  return Math.round(((mrp - selling) / mrp) * 100);
}
