import type { DocItem } from '../types';
import { createDemoExifFindings } from './exifAudit';

function drawRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSecurityGuilloche(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 128, 210, 0.09)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y = h * 0.14 + i * 38 + Math.sin(x * 0.015 + i * 0.55) * 14;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawFictionalFrontCard(): { dataUrl: string; width: number; height: number } {
  // Exact 85.6 : 54.0 ISO ID-1 aspect ratio at crisp high DPI
  const width = 1028;
  const height = 648;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width, height };

  // Soft pale card stock gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#f4f8fc');
  bg.addColorStop(0.55, '#e8f2fb');
  bg.addColorStop(1, '#dcebf7');
  ctx.fillStyle = bg;
  drawRounded(ctx, 0, 0, width, height, 28);
  ctx.fill();

  drawSecurityGuilloche(ctx, width, height);

  // Subtle decorative rosette watermark
  ctx.save();
  ctx.translate(width * 0.34, height * 0.48);
  ctx.strokeStyle = 'rgba(29, 114, 214, 0.08)';
  ctx.lineWidth = 2;
  for (let r = 42; r <= 185; r += 26) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Outer fine border
  ctx.strokeStyle = 'rgba(42, 96, 160, 0.22)';
  ctx.lineWidth = 3;
  drawRounded(ctx, 10, 10, width - 20, height - 20, 22);
  ctx.stroke();

  // Specimen header banner (explicitly fictional)
  ctx.fillStyle = '#0e5ab5';
  ctx.font = '700 22px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('虚构证件演示样卡 · 人像面（非真实证件）', 52, 68);

  // Field labels and fictional values
  const labelColor = '#2563a6';
  const valueColor = '#111827';
  const labelFont = '600 23px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  const valueFont = '600 28px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';

  const drawRow = (label: string, value: string, y: number) => {
    ctx.fillStyle = labelColor;
    ctx.font = labelFont;
    ctx.fillText(label, 54, y);
    ctx.fillStyle = valueColor;
    ctx.font = valueFont;
    ctx.fillText(value, 164, y);
  };

  drawRow('姓  名', '林清河', 142);

  ctx.fillStyle = labelColor;
  ctx.font = labelFont;
  ctx.fillText('性  别', 54, 206);
  ctx.fillStyle = valueColor;
  ctx.font = valueFont;
  ctx.fillText('女', 164, 206);

  ctx.fillStyle = labelColor;
  ctx.font = labelFont;
  ctx.fillText('民  族', 278, 206);
  ctx.fillStyle = valueColor;
  ctx.font = valueFont;
  ctx.fillText('汉', 380, 206);

  drawRow('出  生', '1996 年 05 月 18 日', 272);

  ctx.fillStyle = labelColor;
  ctx.font = labelFont;
  ctx.fillText('住  址', 54, 342);
  ctx.fillStyle = valueColor;
  ctx.font = '500 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('云雾市冰川区清风路 88 号', 164, 342);
  ctx.fillText('示范花园社区 3 栋 1202 室', 164, 384);

  // Portrait placeholder frame on right
  const px = 678;
  const py = 104;
  const pw = 286;
  const ph = 358;
  const pGrad = ctx.createLinearGradient(px, py, px, py + ph);
  pGrad.addColorStop(0, '#eef5fc');
  pGrad.addColorStop(1, '#d8e7f6');
  ctx.fillStyle = pGrad;
  drawRounded(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(37, 99, 166, 0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Clean minimalist portrait silhouette
  ctx.save();
  drawRounded(ctx, px, py, pw, ph, 18);
  ctx.clip();
  ctx.fillStyle = '#335c85';
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 132, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(px + pw / 2, py + 330, 114, 118, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 18px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('演示人像占位', px + pw / 2, py + ph - 22);
  ctx.restore();

  // ID Number bottom bar (fictional all-zero prefix)
  ctx.fillStyle = labelColor;
  ctx.font = labelFont;
  ctx.fillText('公民身份号码', 54, 558);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 35px "SF Mono", Consolas, Menlo, monospace';
  ctx.fillText('000000 19960518 000X', 252, 560);

  // Specimen stamp pill
  ctx.fillStyle = 'rgba(0, 113, 227, 0.12)';
  drawRounded(ctx, 730, 520, 240, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#005ec4';
  ctx.font = '600 18px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPECIMEN · 虚构样本', 850, 548);

  return { dataUrl: canvas.toDataURL('image/png'), width, height };
}

function drawFictionalBackCard(): { dataUrl: string; width: number; height: number } {
  const width = 1028;
  const height = 648;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', width, height };

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#f4f8fc');
  bg.addColorStop(0.55, '#e8f2fb');
  bg.addColorStop(1, '#dcebf7');
  ctx.fillStyle = bg;
  drawRounded(ctx, 0, 0, width, height, 28);
  ctx.fill();

  drawSecurityGuilloche(ctx, width, height);

  ctx.strokeStyle = 'rgba(42, 96, 160, 0.22)';
  ctx.lineWidth = 3;
  drawRounded(ctx, 10, 10, width - 20, height - 20, 22);
  ctx.stroke();

  // Clean shield emblem placeholder (fictional)
  ctx.save();
  ctx.translate(180, 198);
  ctx.fillStyle = 'rgba(0, 113, 227, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0071e3';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(48, -36);
  ctx.lineTo(48, 8);
  ctx.quadraticCurveTo(48, 48, 0, 66);
  ctx.quadraticCurveTo(-48, 48, -48, 8);
  ctx.lineTo(-48, -36);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#0071e3';
  ctx.font = '700 22px -apple-system, "SF Pro Display", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DEMO', 0, 8);
  ctx.restore();

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 44px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('虚构证件演示样本', 320, 174);
  ctx.fillStyle = '#2563a6';
  ctx.font = '600 28px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('背面 · 签发机关与有效期示意', 320, 232);

  ctx.fillStyle = '#2563a6';
  ctx.font = '600 26px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('签发机关', 120, 448);
  ctx.fillText('有效期限', 120, 520);

  ctx.fillStyle = '#111827';
  ctx.font = '600 29px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('云雾市演示信息核验中心（虚构）', 268, 448);
  ctx.fillText('2026.01.01 - 2036.01.01', 268, 520);

  ctx.fillStyle = 'rgba(0, 113, 227, 0.12)';
  drawRounded(ctx, 730, 530, 240, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#005ec4';
  ctx.font = '600 18px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1:1 ISO ID-1 演示', 850, 558);

  return { dataUrl: canvas.toDataURL('image/png'), width, height };
}

export function createFictionalDemoPair(): DocItem[] {
  const front = drawFictionalFrontCard();
  const back = drawFictionalBackCard();

  const estimateBytes = (dataUrl: string) => Math.round((dataUrl.length * 3) / 4);

  return [
    {
      id: `demo-front-${Date.now().toString(36)}`,
      name: '虚构样本-身份证正面.png',
      role: 'front',
      originalUrl: front.dataUrl,
      // Simulate typical un-optimized smartphone camera photo size so users feel compression power
      originalBytes: Math.max(estimateBytes(front.dataUrl), 1_684_000),
      mimeType: 'image/png',
      width: front.width,
      height: front.height,
      rotation: 0,
      crop: null,
      exifFindings: createDemoExifFindings('front'),
      redactions: [
        {
          id: 'demo-red-idnum',
          x: 0.445,
          y: 0.81,
          w: 0.225,
          h: 0.088,
          style: 'frosted',
          strength: 12,
          label: '身份证号尾段脱敏',
        },
      ],
      isDemo: true,
    },
    {
      id: `demo-back-${Date.now().toString(36)}`,
      name: '虚构样本-身份证反面.png',
      role: 'back',
      originalUrl: back.dataUrl,
      originalBytes: Math.max(estimateBytes(back.dataUrl), 1_426_000),
      mimeType: 'image/png',
      width: back.width,
      height: back.height,
      rotation: 0,
      crop: null,
      exifFindings: createDemoExifFindings('back'),
      redactions: [],
      isDemo: true,
    },
  ];
}
