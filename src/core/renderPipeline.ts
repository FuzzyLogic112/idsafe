import type { CompressConfig, DocItem, WatermarkConfig } from '../types';
import { renderRedactionRegions } from './redactionEngine';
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

function applyPhotocopyGrayscale(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Slight photocopy contrast boost
    const boosted = Math.max(0, Math.min(255, (lum - 128) * 1.18 + 134));
    data[i] = boosted;
    data[i + 1] = boosted;
    data[i + 2] = boosted;
  }
  ctx.putImageData(imageData, 0, 0);
}

export async function renderDocToCanvas(
  doc: DocItem,
  watermark: WatermarkConfig,
  options: {
    showOriginal?: boolean;
    grayscalePhotocopy?: boolean;
    maxEdge?: number;
  } = {}
): Promise<HTMLCanvasElement> {
  const img = await loadHtmlImage(doc.originalUrl);
  let targetW = img.naturalWidth || doc.width || 1028;
  let targetH = img.naturalHeight || doc.height || 648;

  if (options.maxEdge && Math.max(targetW, targetH) > options.maxEdge) {
    const ratio = options.maxEdge / Math.max(targetW, targetH);
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  // Base source canvas (used for sampling clean pixels when drawing frosted/mosaic redactions)
  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = targetW;
  sourceCanvas.height = targetH;
  const sCtx = sourceCanvas.getContext('2d');
  if (!sCtx) throw new Error('浏览器未启用 2D Canvas 上下文');

  sCtx.fillStyle = '#ffffff';
  sCtx.fillRect(0, 0, targetW, targetH);
  sCtx.imageSmoothingEnabled = true;
  sCtx.imageSmoothingQuality = 'high';
  sCtx.drawImage(img, 0, 0, targetW, targetH);

  if (options.showOriginal) {
    return sourceCanvas;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) throw new Error('浏览器未启用 2D Canvas 上下文');

  ctx.drawImage(sourceCanvas, 0, 0);

  if (options.grayscalePhotocopy) {
    applyPhotocopyGrayscale(ctx, targetW, targetH);
  }

  // 1. Apply local redactions first
  renderRedactionRegions(ctx, sourceCanvas, doc.redactions);

  // 2. Apply anti-theft watermark on top
  renderWatermarkLayer(ctx, targetW, targetH, watermark);

  return outCanvas;
}

export async function exportCleanImage(
  doc: DocItem,
  watermark: WatermarkConfig,
  compress: CompressConfig
): Promise<CompressedOutput> {
  // Re-encoding through Canvas physically strips all EXIF, GPS, IPTC, and XMP segments
  const canvas = await renderDocToCanvas(doc, watermark);
  return compressCanvasToTargetKb(canvas, compress);
}

export async function renderDocForPdfBytes(
  doc: DocItem,
  watermark: WatermarkConfig,
  grayscalePhotocopy: boolean
): Promise<{ bytes: Uint8Array; mimeType: 'image/jpeg'; width: number; height: number }> {
  const canvas = await renderDocToCanvas(doc, watermark, {
    grayscalePhotocopy,
    maxEdge: 1800,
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
