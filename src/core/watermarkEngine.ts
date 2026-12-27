import type { WatermarkConfig } from '../types';

export interface WatermarkStamp {
  x: number;
  y: number;
  angleDeg: number;
  text: string;
  secondary?: boolean;
}

export function buildWatermarkText(config: WatermarkConfig): string {
  const purpose = config.purpose.trim() || '指定业务核验';
  const base = (config.templateText || '仅供 {purpose} 使用，他用无效').replace(
    /\{purpose\}/g,
    purpose
  );
  if (config.includeDate && config.expiryDate.trim()) {
    return `${base} · 有效期至 ${config.expiryDate.trim()}`;
  }
  return base;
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
  const fontPx = Math.max(12, config.fontSize * scale);

  if (config.pattern === 'border') {
    const padX = Math.max(24, width * 0.05);
    const padY = Math.max(22, height * 0.065);
    const stamps: WatermarkStamp[] = [];
    const cols = Math.max(2, density);
    for (let i = 0; i < cols; i += 1) {
      const ratio = cols === 1 ? 0.5 : i / (cols - 1);
      const x = padX + ratio * (width - padX * 2);
      stamps.push({ x, y: padY, angleDeg: 0, text });
      stamps.push({ x, y: height - padY, angleDeg: 0, text });
    }
    stamps.push({ x: padX, y: height / 2, angleDeg: -90, text });
    stamps.push({ x: width - padX, y: height / 2, angleDeg: 90, text });
    return stamps;
  }

  // Approximate rendered width of CJK + ASCII characters
  const approxTextWidth = Math.max(fontPx * 8, text.length * fontPx * 0.72);
  const spacingFactor = 1.65 - (density - 1) * 0.16; // density 1 -> 1.65x, density 5 -> 1.01x
  const stepX = Math.max(110, approxTextWidth * spacingFactor);
  const stepY = Math.max(54, fontPx * (4.8 - density * 0.52));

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
        if (x >= -approxTextWidth * 0.5 && x <= width + approxTextWidth * 0.5 && y >= -stepY && y <= height + stepY) {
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
  const fontPx = Math.max(12, Math.round(config.fontSize * scale));

  ctx.save();
  ctx.font = `600 ${fontPx}px -apple-system, "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const stamp of stamps) {
    ctx.save();
    ctx.translate(stamp.x, stamp.y);
    ctx.rotate((stamp.angleDeg * Math.PI) / 180);

    const alpha = stamp.secondary ? config.opacity * 0.62 : config.opacity;

    if (config.dualTone) {
      // Soft light backing makes watermark legible over dark hair/portraits and harder to strip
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
