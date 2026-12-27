import type { CompressConfig, DocCropRect, DocItem, DocRotation, WatermarkConfig } from '../types';
import { clamp01, renderRedactionRegions } from './redactionEngine';
import { compressCanvasToTargetKb, type CompressedOutput } from './sizeCompressor';
import { renderWatermarkLayer } from './watermarkEngine';

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('无法解码图片，请确认文件未损坏'));
    img.src = src;
  });
}

export function getEffectiveDocDimensions(doc: {
  width: number;
  height: number;
  rotation?: DocRotation;
  crop?: DocCropRect | null;
}): { width: number; height: number } {
  const rot = doc.rotation ?? 0;
  const rotW = rot === 90 || rot === 270 ? doc.height : doc.width;
  const rotH = rot === 90 || rot === 270 ? doc.width : doc.height;
  if (!doc.crop) {
    return { width: Math.max(1, rotW), height: Math.max(1, rotH) };
  }
  return {
    width: Math.max(1, Math.round(rotW * clamp01(doc.crop.w))),
    height: Math.max(1, Math.round(rotH * clamp01(doc.crop.h))),
  };
}

function applyPhotocopyGrayscale(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const boosted = Math.max(0, Math.min(255, (lum - 128) * 1.18 + 134));
    data[i] = boosted;
    data[i + 1] = boosted;
    data[i + 2] = boosted;
  }
  ctx.putImageData(imageData, 0, 0);
}

function renderRotatedAndCroppedSource(
  img: HTMLImageElement,
  rotation: DocRotation,
  crop: DocCropRect | null,
  options: { maxEdge?: number; preserveAlpha?: boolean; ignoreCrop?: boolean }
): HTMLCanvasElement {
  const rawW = img.naturalWidth || 1028;
  const rawH = img.naturalHeight || 648;
  const rotW = rotation === 90 || rotation === 270 ? rawH : rawW;
  const rotH = rotation === 90 || rotation === 270 ? rawW : rawH;

  // Step 1: Draw rotated image if rotation != 0
  let orientedSource: CanvasImageSource = img;
  if (rotation !== 0) {
    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = rotW;
    rotCanvas.height = rotH;
    const rCtx = rotCanvas.getContext('2d');
    if (rCtx) {
      rCtx.save();
      rCtx.translate(rotW / 2, rotH / 2);
      rCtx.rotate((rotation * Math.PI) / 180);
      rCtx.drawImage(img, -rawW / 2, -rawH / 2, rawW, rawH);
      rCtx.restore();
      orientedSource = rotCanvas;
    }
  }

  // Step 2: Compute crop box in rotated pixel coordinates
  const activeCrop = options.ignoreCrop ? null : crop;
  const sx = activeCrop ? Math.round(clamp01(activeCrop.x) * rotW) : 0;
  const sy = activeCrop ? Math.round(clamp01(activeCrop.y) * rotH) : 0;
  const sw = activeCrop
    ? Math.max(16, Math.min(rotW - sx, Math.round(clamp01(activeCrop.w) * rotW)))
    : rotW;
  const sh = activeCrop
    ? Math.max(16, Math.min(rotH - sy, Math.round(clamp01(activeCrop.h) * rotH)))
    : rotH;

  let targetW = sw;
  let targetH = sh;
  if (options.maxEdge && Math.max(targetW, targetH) > options.maxEdge) {
    const ratio = options.maxEdge / Math.max(targetW, targetH);
    targetW = Math.max(16, Math.round(targetW * ratio));
    targetH = Math.max(16, Math.round(targetH * ratio));
  }

  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = targetW;
  sourceCanvas.height = targetH;
  const sCtx = sourceCanvas.getContext('2d');
  if (!sCtx) throw new Error('浏览器未启用 2D Canvas 上下文');

  if (!options.preserveAlpha) {
    sCtx.fillStyle = '#ffffff';
    sCtx.fillRect(0, 0, targetW, targetH);
  } else {
    sCtx.clearRect(0, 0, targetW, targetH);
  }

  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  sCtx.drawImage(orientedSource, sx, sy, sw, sh, 0, 0, targetW, targetH);
  return sourceCanvas;
}

export async function renderDocToCanvas(
  doc: DocItem,
  watermark: WatermarkConfig,
  options: {
    showOriginal?: boolean;
    ignoreCrop?: boolean;
    grayscalePhotocopy?: boolean;
    preserveAlpha?: boolean;
    maxEdge?: number;
  } = {}
): Promise<HTMLCanvasElement> {
  const img = await loadHtmlImage(doc.originalUrl);
  const sourceCanvas = renderRotatedAndCroppedSource(
    img,
    doc.rotation ?? 0,
    doc.crop ?? null,
    {
      maxEdge: options.maxEdge,
      preserveAlpha: options.preserveAlpha,
      ignoreCrop: options.ignoreCrop,
    }
  );

  if (options.showOriginal) {
    return sourceCanvas;
  }

  const targetW = sourceCanvas.width;
  const targetH = sourceCanvas.height;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) throw new Error('浏览器未启用 2D Canvas 上下文');

  ctx.drawImage(sourceCanvas, 0, 0);

  if (options.grayscalePhotocopy) {
    applyPhotocopyGrayscale(ctx, targetW, targetH);
  }

  renderRedactionRegions(ctx, sourceCanvas, doc.redactions);
  renderWatermarkLayer(ctx, targetW, targetH, watermark);

  return outCanvas;
}

export async function exportCleanImage(
  doc: DocItem,
  watermark: WatermarkConfig,
  compress: CompressConfig,
  options: { maxEdge?: number } = {}
): Promise<CompressedOutput> {
  const preserveAlpha =
    compress.format === 'image/png' ||
    (compress.format === 'image/webp' && doc.mimeType === 'image/png');
  const canvas = await renderDocToCanvas(doc, watermark, {
    preserveAlpha,
    maxEdge: options.maxEdge,
  });
  return compressCanvasToTargetKb(canvas, compress);
}

export async function renderDocForPdfBytes(
  doc: DocItem,
  watermark: WatermarkConfig,
  grayscalePhotocopy: boolean
): Promise<{ bytes: Uint8Array; mimeType: 'image/jpeg'; width: number; height: number }> {
  const canvas = await renderDocToCanvas(doc, watermark, {
    grayscalePhotocopy,
    maxEdge: 2000,
  });
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PDF 图片编码失败'))),
      'image/jpeg',
      0.92
    );
  });
  const arr = new Uint8Array(await blob.arrayBuffer());
  return {
    bytes: arr,
    mimeType: 'image/jpeg',
    width: canvas.width,
    height: canvas.height,
  };
}

export async function renderFooterNotePngBytes(text: string): Promise<Uint8Array | null> {
  const clean = text.trim();
  if (!clean || typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clean, canvas.width / 2, canvas.height / 2);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return null;
  return new Uint8Array(await blob.arrayBuffer());
}
