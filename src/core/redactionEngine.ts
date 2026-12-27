import type { RedactionBox, RedactionStyle } from '../types';

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function normalizeRedactionRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  style: RedactionStyle,
  strength = 12,
  label = '敏感信息打码'
): RedactionBox | null {
  const left = clamp01(Math.min(x1, x2));
  const top = clamp01(Math.min(y1, y2));
  const right = clamp01(Math.max(x1, x2));
  const bottom = clamp01(Math.max(y1, y2));
  const w = right - left;
  const h = bottom - top;

  if (w < 0.015 || h < 0.015) return null;

  return {
    id: `red-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    x: Number(left.toFixed(4)),
    y: Number(top.toFixed(4)),
    w: Number(w.toFixed(4)),
    h: Number(h.toFixed(4)),
    style,
    strength: Math.min(28, Math.max(4, Math.round(strength))),
    label,
  };
}

export function mapBoxToPixels(
  box: RedactionBox,
  width: number,
  height: number
): { px: number; py: number; pw: number; ph: number } {
  const px = Math.round(clamp01(box.x) * width);
  const py = Math.round(clamp01(box.y) * height);
  const pw = Math.max(4, Math.round(clamp01(box.w) * width));
  const ph = Math.max(4, Math.round(clamp01(box.h) * height));
  return {
    px: Math.min(width - 1, px),
    py: Math.min(height - 1, py),
    pw: Math.min(width - px, pw),
    ph: Math.min(height - py, ph),
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function renderRedactionRegions(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  boxes: RedactionBox[]
): void {
  if (boxes.length === 0) return;

  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  for (const box of boxes) {
    const { px, py, pw, ph } = mapBoxToPixels(box, width, height);
    const cornerRadius = Math.max(4, Math.min(12, Math.min(pw, ph) * 0.22));

    ctx.save();
    drawRoundedRectPath(ctx, px, py, pw, ph, cornerRadius);
    ctx.clip();

    if (box.style === 'solid') {
      ctx.fillStyle = '#18212f';
      ctx.fillRect(px, py, pw, ph);

      // Subtle diagonal security hatch
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.5;
      const step = Math.max(10, Math.round(ph * 0.35));
      for (let offset = -ph; offset < pw + ph; offset += step) {
        ctx.beginPath();
        ctx.moveTo(px + offset, py + ph);
        ctx.lineTo(px + offset + ph, py);
        ctx.stroke();
      }
    } else if (box.style === 'mosaic') {
      const blockSize = Math.max(5, Math.round((box.strength / 12) * Math.max(8, Math.min(width, height) * 0.016)));
      const tinyW = Math.max(2, Math.ceil(pw / blockSize));
      const tinyH = Math.max(2, Math.ceil(ph / blockSize));

      const off = document.createElement('canvas');
      off.width = tinyW;
      off.height = tinyH;
      const offCtx = off.getContext('2d');
      if (offCtx) {
        offCtx.imageSmoothingEnabled = true;
        offCtx.drawImage(sourceCanvas, px, py, pw, ph, 0, 0, tinyW, tinyH);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, tinyW, tinyH, px, py, pw, ph);
        ctx.imageSmoothingEnabled = true;
      }
    } else {
      // Apple optical frosted glass blur: multi-pass downscale/upscale + ice-mist tint + specular rim
      const blurDivisor = Math.max(6, Math.round(box.strength * 0.95));
      const smallW = Math.max(3, Math.ceil(pw / blurDivisor));
      const smallH = Math.max(3, Math.ceil(ph / blurDivisor));

      const off = document.createElement('canvas');
      off.width = smallW;
      off.height = smallH;
      const offCtx = off.getContext('2d');
      if (offCtx) {
        offCtx.imageSmoothingEnabled = true;
        offCtx.drawImage(sourceCanvas, px, py, pw, ph, 0, 0, smallW, smallH);
        ctx.imageSmoothingEnabled = true;
        ctx.filter = `blur(${Math.max(4, Math.round(box.strength * 0.7))}px)`;
        ctx.drawImage(off, 0, 0, smallW, smallH, px - 6, py - 6, pw + 12, ph + 12);
        ctx.filter = 'none';
      }

      ctx.fillStyle = 'rgba(232, 241, 252, 0.42)';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, px + 0.75, py + 0.75, pw - 1.5, ph - 1.5, cornerRadius);
      ctx.stroke();
    }

    ctx.restore();
  }
}
