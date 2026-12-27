import { PDFDocument, rgb } from 'pdf-lib';
import type { A4Config, A4LayoutMode } from '../types';

/** Exact millimeter to PostScript point factor (72 pt / 25.4 mm) */
export const MM_TO_PT = 72 / 25.4;

/** ISO 216 A4 exact dimensions */
export const A4_WIDTH_MM = 210.0;
export const A4_HEIGHT_MM = 297.0;
export const A4_WIDTH_PT = A4_WIDTH_MM * MM_TO_PT;
export const A4_HEIGHT_PT = A4_HEIGHT_MM * MM_TO_PT;

/** ISO/IEC 7810 ID-1 (Chinese 2nd-Gen Resident ID Card) exact physical size */
export const ID1_WIDTH_MM = 85.6;
export const ID1_HEIGHT_MM = 54.0;
export const ID1_WIDTH_PT = ID1_WIDTH_MM * MM_TO_PT;
export const ID1_HEIGHT_PT = ID1_HEIGHT_MM * MM_TO_PT;

export interface CardPlacement {
  pageIndex: number;
  itemIndex: number;
  xMm: number;
  /** Distance from TOP of A4 page in mm */
  topMm: number;
  widthMm: number;
  heightMm: number;
  xPt: number;
  /** PDF coordinate origin is bottom-left */
  yPt: number;
  widthPt: number;
  heightPt: number;
}

export function computeA4Placements(
  layout: A4LayoutMode,
  itemCount: number,
  aspectRatios?: number[]
): CardPlacement[] {
  const count = Math.max(0, itemCount);
  if (count === 0) return [];

  const placements: CardPlacement[] = [];

  if (layout === 'id-pair') {
    const centerXMm = (A4_WIDTH_MM - ID1_WIDTH_MM) / 2; // 62.2 mm
    const topSlotMm = 66.0;
    const bottomSlotMm = 158.0; // 38mm crisp gap between front and back cards

    for (let i = 0; i < count; i += 1) {
      const pageIndex = Math.floor(i / 2);
      const isSecond = i % 2 === 1;
      const topMm = isSecond ? bottomSlotMm : topSlotMm;
      const yPt = (A4_HEIGHT_MM - topMm - ID1_HEIGHT_MM) * MM_TO_PT;

      placements.push({
        pageIndex,
        itemIndex: i,
        xMm: centerXMm,
        topMm,
        widthMm: ID1_WIDTH_MM,
        heightMm: ID1_HEIGHT_MM,
        xPt: centerXMm * MM_TO_PT,
        yPt,
        widthPt: ID1_WIDTH_PT,
        heightPt: ID1_HEIGHT_PT,
      });
    }
    return placements;
  }

  if (layout === 'single-card') {
    const centerXMm = (A4_WIDTH_MM - ID1_WIDTH_MM) / 2;
    const topMm = (A4_HEIGHT_MM - ID1_HEIGHT_MM) / 2;
    const yPt = (A4_HEIGHT_MM - topMm - ID1_HEIGHT_MM) * MM_TO_PT;

    for (let i = 0; i < count; i += 1) {
      placements.push({
        pageIndex: i,
        itemIndex: i,
        xMm: centerXMm,
        topMm,
        widthMm: ID1_WIDTH_MM,
        heightMm: ID1_HEIGHT_MM,
        xPt: centerXMm * MM_TO_PT,
        yPt,
        widthPt: ID1_WIDTH_PT,
        heightPt: ID1_HEIGHT_PT,
      });
    }
    return placements;
  }

  // grid-2x2 for household register / multi-page proofs
  const marginX = 16;
  const marginTop = 20;
  const gapX = 10;
  const gapY = 12;
  const cellW = (A4_WIDTH_MM - marginX * 2 - gapX) / 2; // 84mm
  const cellH = (A4_HEIGHT_MM - marginTop * 2 - gapY) / 2; // 122.5mm

  for (let i = 0; i < count; i += 1) {
    const pageIndex = Math.floor(i / 4);
    const localIdx = i % 4;
    const col = localIdx % 2;
    const row = Math.floor(localIdx / 2);

    const cellX = marginX + col * (cellW + gapX);
    const cellTop = marginTop + row * (cellH + gapY);

    const ratio = aspectRatios?.[i] && aspectRatios[i] > 0 ? aspectRatios[i] : ID1_WIDTH_MM / ID1_HEIGHT_MM;
    let drawW = cellW;
    let drawH = drawW / ratio;
    if (drawH > cellH) {
      drawH = cellH;
      drawW = drawH * ratio;
    }

    const xMm = cellX + (cellW - drawW) / 2;
    const topMm = cellTop + (cellH - drawH) / 2;
    const yPt = (A4_HEIGHT_MM - topMm - drawH) * MM_TO_PT;

    placements.push({
      pageIndex,
      itemIndex: i,
      xMm,
      topMm,
      widthMm: drawW,
      heightMm: drawH,
      xPt: xMm * MM_TO_PT,
      yPt,
      widthPt: drawW * MM_TO_PT,
      heightPt: drawH * MM_TO_PT,
    });
  }

  return placements;
}

export interface PdfImageInput {
  bytes: Uint8Array;
  mimeType: 'image/jpeg' | 'image/png';
  width: number;
  height: number;
}

export async function generateA4PdfBytes(
  images: PdfImageInput[],
  config: A4Config
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('IDSafe 1:1 A4 Print');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('Offline Privacy Protected Document');
  pdfDoc.setProducer('IDSafe Offline Engine');
  pdfDoc.setCreator('IDSafe');

  const ratios = images.map((img) => (img.height > 0 ? img.width / img.height : ID1_WIDTH_MM / ID1_HEIGHT_MM));
  const placements = computeA4Placements(config.layout, images.length, ratios);

  const pageCount = placements.reduce((max, p) => Math.max(max, p.pageIndex + 1), 1);
  const pages = Array.from({ length: pageCount }, () =>
    pdfDoc.addPage([A4_WIDTH_PT, A4_HEIGHT_PT])
  );

  for (const placement of placements) {
    const imgInput = images[placement.itemIndex];
    if (!imgInput) continue;

    const page = pages[placement.pageIndex];
    const embedded =
      imgInput.mimeType === 'image/png'
        ? await pdfDoc.embedPng(imgInput.bytes)
        : await pdfDoc.embedJpg(imgInput.bytes);

    page.drawImage(embedded, {
      x: placement.xPt,
      y: placement.yPt,
      width: placement.widthPt,
      height: placement.heightPt,
    });

    if (config.showCutGuides) {
      const guideColor = rgb(0.58, 0.64, 0.72);
      const tick = 3.2 * MM_TO_PT;
      const offset = 1.6 * MM_TO_PT;
      const { xPt: x, yPt: y, widthPt: w, heightPt: h } = placement;

      const corners: Array<[number, number, number, number]> = [
        // Bottom-left
        [x - offset - tick, y, x - offset, y],
        [x, y - offset - tick, x, y - offset],
        // Bottom-right
        [x + w + offset, y, x + w + offset + tick, y],
        [x + w, y - offset - tick, x + w, y - offset],
        // Top-left
        [x - offset - tick, y + h, x - offset, y + h],
        [x, y + h + offset, x, y + h + offset + tick],
        // Top-right
        [x + w + offset, y + h, x + w + offset + tick, y + h],
        [x + w, y + h + offset, x + w, y + h + offset + tick],
      ];

      for (const [x1, y1, x2, y2] of corners) {
        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: 0.55,
          color: guideColor,
        });
      }
    }
  }

  return pdfDoc.save({ useObjectStreams: false });
}
