import type { CompressConfig, CompressSpecId } from '../types';
import { COMPRESS_SPECS } from './presets';

export interface TargetDimensions {
  width: number;
  height: number;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
}

export interface BinarySearchResult<T> {
  payload: T;
  bytes: number;
  quality: number;
  iterations: number;
  hitTarget: boolean;
}

export function computeTargetDimensions(
  srcW: number,
  srcH: number,
  specId: CompressSpecId,
  customWidth: number,
  customHeight: number
): TargetDimensions {
  const safeSrcW = Math.max(1, Math.round(srcW));
  const safeSrcH = Math.max(1, Math.round(srcH));

  if (specId === 'original') {
    return {
      width: safeSrcW,
      height: safeSrcH,
      cropX: 0,
      cropY: 0,
      cropW: safeSrcW,
      cropH: safeSrcH,
    };
  }

  const spec = COMPRESS_SPECS.find((s) => s.id === specId);
  const targetW =
    specId === 'custom'
      ? Math.max(64, Math.min(4096, Math.round(customWidth || safeSrcW)))
      : (spec?.width ?? safeSrcW);
  const targetH =
    specId === 'custom'
      ? Math.max(64, Math.min(4096, Math.round(customHeight || safeSrcH)))
      : (spec?.height ?? safeSrcH);

  // Center cover crop preserving target aspect ratio without distortion
  const srcRatio = safeSrcW / safeSrcH;
  const dstRatio = targetW / targetH;

  let cropW = safeSrcW;
  let cropH = safeSrcH;
  let cropX = 0;
  let cropY = 0;

  if (srcRatio > dstRatio) {
    cropW = Math.round(safeSrcH * dstRatio);
    cropX = Math.round((safeSrcW - cropW) / 2);
  } else if (srcRatio < dstRatio) {
    cropH = Math.round(safeSrcW / dstRatio);
    cropY = Math.round((safeSrcH - cropH) / 2);
  }

  return {
    width: targetW,
    height: targetH,
    cropX,
    cropY,
    cropW,
    cropH,
  };
}

export async function solveTargetQuality<T>(
  targetBytes: number,
  encodeAtQuality: (quality: number) => Promise<{ payload: T; bytes: number }>,
  options: { minQuality?: number; maxQuality?: number; maxIterations?: number } = {}
): Promise<BinarySearchResult<T>> {
  const minQ = options.minQuality ?? 0.12;
  const maxQ = options.maxQuality ?? 0.94;
  const maxIter = options.maxIterations ?? 8;

  // Fast check at max quality first
  const highAttempt = await encodeAtQuality(maxQ);
  if (highAttempt.bytes <= targetBytes) {
    return {
      payload: highAttempt.payload,
      bytes: highAttempt.bytes,
      quality: maxQ,
      iterations: 1,
      hitTarget: true,
    };
  }

  let lo = minQ;
  let hi = maxQ;
  let bestUnder: { payload: T; bytes: number; quality: number } | null = null;
  let smallestSeen: { payload: T; bytes: number; quality: number } = {
    payload: highAttempt.payload,
    bytes: highAttempt.bytes,
    quality: maxQ,
  };
  let iterations = 1;

  for (let i = 0; i < maxIter; i += 1) {
    const mid = Number(((lo + hi) / 2).toFixed(3));
    const attempt = await encodeAtQuality(mid);
    iterations += 1;

    if (attempt.bytes < smallestSeen.bytes) {
      smallestSeen = { payload: attempt.payload, bytes: attempt.bytes, quality: mid };
    }

    if (attempt.bytes <= targetBytes) {
      bestUnder = { payload: attempt.payload, bytes: attempt.bytes, quality: mid };
      lo = mid;
      if (targetBytes - attempt.bytes <= targetBytes * 0.03) {
        break;
      }
    } else {
      hi = mid;
    }
  }

  if (bestUnder) {
    return {
      payload: bestUnder.payload,
      bytes: bestUnder.bytes,
      quality: bestUnder.quality,
      iterations,
      hitTarget: true,
    };
  }

  const lowAttempt = await encodeAtQuality(minQ);
  iterations += 1;
  if (lowAttempt.bytes <= targetBytes) {
    return {
      payload: lowAttempt.payload,
      bytes: lowAttempt.bytes,
      quality: minQ,
      iterations,
      hitTarget: true,
    };
  }

  const chosen = lowAttempt.bytes < smallestSeen.bytes ? { ...lowAttempt, quality: minQ } : smallestSeen;
  return {
    payload: chosen.payload,
    bytes: chosen.bytes,
    quality: chosen.quality,
    iterations,
    hitTarget: false,
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas encoding failed'));
      },
      mime,
      quality
    );
  });
}

export interface CompressedOutput {
  blob: Blob;
  bytes: number;
  quality: number;
  width: number;
  height: number;
  hitTarget: boolean;
}

export async function compressCanvasToTargetKb(
  sourceCanvas: HTMLCanvasElement,
  config: CompressConfig
): Promise<CompressedOutput> {
  const dims = computeTargetDimensions(
    sourceCanvas.width,
    sourceCanvas.height,
    config.specId,
    config.customWidth,
    config.customHeight
  );

  const renderScaled = (scaleFactor: number): HTMLCanvasElement => {
    const out = document.createElement('canvas');
    out.width = Math.max(64, Math.round(dims.width * scaleFactor));
    out.height = Math.max(64, Math.round(dims.height * scaleFactor));
    const ctx = out.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        sourceCanvas,
        dims.cropX,
        dims.cropY,
        dims.cropW,
        dims.cropH,
        0,
        0,
        out.width,
        out.height
      );
    }
    return out;
  };

  const targetBytes = Math.max(8, config.targetKb) * 1024;
  const mime = config.format;

  if (!config.enabled) {
    const baseCanvas = renderScaled(1);
    const blob = await canvasToBlob(baseCanvas, mime, 0.92);
    return {
      blob,
      bytes: blob.size,
      quality: 0.92,
      width: baseCanvas.width,
      height: baseCanvas.height,
      hitTarget: true,
    };
  }

  let scale = 1;
  let lastResult: CompressedOutput | null = null;

  // If a fixed ID photo pixel spec is selected, avoid shrinking its pixel dimensions unless impossible
  const allowDownscale = config.specId === 'original' || config.specId === 'custom';
  const maxScaleSteps = allowDownscale ? 5 : 1;

  for (let step = 0; step < maxScaleSteps; step += 1) {
    const workingCanvas = renderScaled(scale);
    const solved = await solveTargetQuality(targetBytes, async (quality) => {
      const blob = await canvasToBlob(workingCanvas, mime, quality);
      return { payload: blob, bytes: blob.size };
    });

    lastResult = {
      blob: solved.payload,
      bytes: solved.bytes,
      quality: solved.quality,
      width: workingCanvas.width,
      height: workingCanvas.height,
      hitTarget: solved.hitTarget,
    };

    if (solved.hitTarget) {
      return lastResult;
    }

    scale *= 0.82;
  }

  return lastResult!;
}
