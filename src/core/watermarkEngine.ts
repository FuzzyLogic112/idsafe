import type { WatermarkConfig } from '../types';

export interface WatermarkStamp {
  x: number;
  y: number;
  angleDeg: number;
  text: string;
  secondary?: boolean;
  fontPxOverride?: number;
}

export function buildWatermarkText(config: WatermarkConfig): string {
  const purpose = config.purpose.trim() || '指定业务核验';
  const tpl = config.templateText?.trim() || '仅供 {purpose} 使用，他用无效';
  const base = tpl.includes('{purpose}')
    ? tpl.replace(/\{purpose\}/g, purpose)
    : `${tpl} ${purpose}`.trim();
  if (config.includeDate && config.expiryDate.trim()) {
    return `${base} · 有效期至 ${config.expiryDate.trim()}`;
  }
  return base;
}

function estimateTextWidthPx(text: string, fontPx: number): number {
  let units = 0;
  for (const ch of text) {
    units += ch.charCodeAt(0) > 255 ? 1.02 : 0.56;
  }
  return Math.max(fontPx * 4, units * fontPx);
}

export function computeWatermarkStamps(
  width: number,
  height: number,
  config: WatermarkConfig
): WatermarkStamp[] {
  if (!config.enabled || width <= 0 || height <= 0) return [];

  const text = buildWatermarkText(config);
  const density = Math.min(5, Math.max(1, config.density));
  const scale = Math.max(0.6, Math.min(width, height) / 680);
  const baseFontPx = Math.max(12, config.fontSize * scale);

  if (config.pattern === 'border') {
    const padX = Math.max(24, width * 0.048);
    const padY = Math.max(22, height * 0.058);
    const usableW = Math.max(80, width - padX * 2);
    const usableH = Math.max(80, height - padY * 2);

    // Auto-clamp border font size so at least 1 complete stamp fits cleanly inside top/bottom and left/right edges without clipping or overlapping
    const unitWidthAt1Px = estimateTextWidthPx(text, 1);
    const maxFontHoriz = (usableW * 0.92) / unitWidthAt1Px;
    const maxFontVert = (usableH * 0.84) / unitWidthAt1Px;
    const borderFontPx = Math.max(10, Math.min(baseFontPx, maxFontHoriz, maxFontVert));
    const stampW = estimateTextWidthPx(text, borderFontPx);

    const maxNonOverlappingCols = Math.max(1, Math.floor(usableW / (stampW * 1.12)));
    const cols = Math.min(Math.max(1, density), maxNonOverlappingCols);

    const maxNonOverlappingRows = Math.max(1, Math.floor((usableH * 0.86) / (stampW * 1.12)));
    const sideRows = Math.min(Math.max(1, Math.ceil(density / 2)), maxNonOverlappingRows);

    const stamps: WatermarkStamp[] = [];
    const minCenterX = padX + stampW / 2;
    const maxCenterX = width - padX - stampW / 2;

    for (let i = 0; i < cols; i += 1) {
      const x =
        cols === 1 || maxCenterX <= minCenterX
          ? width / 2
          : minCenterX + (i / (cols - 1)) * (maxCenterX - minCenterX);
      stamps.push({ x, y: padY, angleDeg: 0, text, fontPxOverride: borderFontPx });
      stamps.push({ x, y: height - padY, angleDeg: 0, text, fontPxOverride: borderFontPx });
    }

    const minCenterY = padY * 1.8 + stampW / 2;
    const maxCenterY = height - padY * 1.8 - stampW / 2;
    for (let j = 0; j < sideRows; j += 1) {
      const y =
        sideRows === 1 || maxCenterY <= minCenterY
          ? height / 2
          : minCenterY + (j / (sideRows - 1)) * (maxCenterY - minCenterY);
      stamps.push({ x: padX, y, angleDeg: -90, text, fontPxOverride: borderFontPx });
      stamps.push({ x: width - padX, y, angleDeg: 90, text, fontPxOverride: borderFontPx });
    }
    return stamps;
  }

  const approxTextWidth = estimateTextWidthPx(text, baseFontPx);
  const spacingFactor = 1.55 - (density - 1) * 0.12;
  const stepX = Math.max(120, approxTextWidth * spacingFactor);
  const stepY = Math.max(54, baseFontPx * (4.8 - density * 0.52));

  const diag = Math.hypot(width, height);
  const half = diag * 0.72;
  const cx = width / 2;
  const cy = height / 2;

  const generatePlane = (angleDeg: number, secondary: boolean): WatermarkStamp[] => {
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const results: WatermarkStamp[] = [];

    let rowIdx = 0;
    for (let ly = -half; ly <= half; ly += stepY) {
      const rowOffset = (rowIdx % 2) * (stepX * 0.5) + (secondary ? stepX * 0.25 : 0);
      for (let lx = -half + rowOffset; lx <= half; lx += stepX) {
        const x = cx + lx * cos - ly * sin;
        const y = cy + lx * sin + ly * cos;
        if (
          x >= -approxTextWidth * 0.5 &&
          x <= width + approxTextWidth * 0.5 &&
          y >= -stepY &&
          y <= height + stepY
        ) {
          results.push({ x, y, angleDeg, text, secondary });
        }
      }
      rowIdx += 1;
    }
    return results;
  };

  if (config.pattern === 'grid') {
    return generatePlane(config.angle * 0.35, false);
  }

  if (config.pattern === 'cross') {
    const primary = generatePlane(config.angle, false);
    const secondary = generatePlane(-config.angle, true);
    return [...primary, ...secondary];
  }

  return generatePlane(config.angle, false);
}

export function renderWatermarkLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: WatermarkConfig
): void {
  if (!config.enabled) return;

  const stamps = computeWatermarkStamps(width, height, config);
  if (stamps.length === 0) return;

  const scale = Math.max(0.6, Math.min(width, height) / 680);
  const defaultFontPx = Math.max(12, Math.round(config.fontSize * scale));

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let currentFontPx = -1;
  for (const stamp of stamps) {
    const fontPx = Math.round(stamp.fontPxOverride ?? defaultFontPx);
    if (fontPx !== currentFontPx) {
      ctx.font = `600 ${fontPx}px -apple-system, "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif`;
      currentFontPx = fontPx;
    }

    ctx.save();
    ctx.translate(stamp.x, stamp.y);
    ctx.rotate((stamp.angleDeg * Math.PI) / 180);

    const alpha = stamp.secondary ? config.opacity * 0.62 : config.opacity;

    if (config.dualTone) {
      ctx.globalAlpha = Math.min(0.85, alpha * 0.72);
      ctx.lineWidth = Math.max(1.5, fontPx * 0.11);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.strokeText(stamp.text, 0, 0);
    }

    ctx.globalAlpha = alpha;
    ctx.fillStyle = config.color || '#1d4ed8';
    ctx.fillText(stamp.text, 0, 0);

    ctx.restore();
  }

  ctx.restore();
}
