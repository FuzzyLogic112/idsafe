import { PDFDocument, degrees, rgb } from 'pdf-lib';
import type { A4CardPhysicalSpec, A4Config, A4LayoutMode } from '../types';
import { A4_PHYSICAL_SPECS } from './presets';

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

export function getPhysicalSpecMm(spec: A4CardPhysicalSpec = 'id1-85x54'): {
  widthMm: number;
  heightMm: number;
} {
  const found = A4_PHYSICAL_SPECS.find((s) => s.id === spec);
  return found
    ? { widthMm: found.widthMm, heightMm: found.heightMm }
    : { widthMm: ID1_WIDTH_MM, heightMm: ID1_HEIGHT_MM };
}

export interface CardPlacement {
  pageIndex: number;
  itemIndex: number;
  xMm: number;
  /** Distance from TOP of A4 page in mm */
  topMm: number;
  widthMm: number;
  heightMm: number;
  /** Slot bounding box in mm (used for cut guides) */
  slotXMm: number;
  slotTopMm: number;
  slotWidthMm: number;
  slotHeightMm: number;
  /** True when a portrait photo was auto-rotated 90deg to fit a landscape physical card slot */
  rotated90: boolean;
  xPt: number;
  /** PDF coordinate origin is bottom-left */
  yPt: number;
  widthPt: number;
  heightPt: number;
}

export function getItemsPerA4Page(layout: A4LayoutMode): number {
  if (layout === 'grid-2x2') return 4;
  if (layout === 'id-pair') return 2;
  return 1;
}

function fitIntoPhysicalSlot(
  pageIndex: number,
  itemIndex: number,
  slotXMm: number,
  slotTopMm: number,
  slotWMm: number,
  slotHMm: number,
  aspectRatio: number | undefined,
  autoRotatePortrait: boolean
): CardPlacement {
  const slotRatio = slotWMm / slotHMm;
  let imgRatio = aspectRatio && aspectRatio > 0 ? aspectRatio : slotRatio;
  let rotated90 = false;

  // If image is clearly portrait (< 0.92) while card spec is landscape (> 1.15), auto-rotate 90deg so sideways phone photos print at true 1:1 card size without distortion!
  if (autoRotatePortrait && imgRatio < 0.92 && slotRatio > 1.15) {
    imgRatio = 1 / imgRatio;
    rotated90 = true;
  }

  // Fit inside slot without stretching; if within 6% of card aspect ratio (e.g. standard ID photo), snap to exact 1:1 physical card dimensions
  let drawW = slotWMm;
  let drawH = slotHMm;
  if (Math.abs(imgRatio - slotRatio) / slotRatio > 0.06) {
    if (imgRatio > slotRatio) {
      drawW = slotWMm;
      drawH = slotWMm / imgRatio;
    } else {
      drawH = slotHMm;
      drawW = slotHMm * imgRatio;
    }
  }

  const xMm = slotXMm + (slotWMm - drawW) / 2;
  const topMm = slotTopMm + (slotHMm - drawH) / 2;
  const yPt = (A4_HEIGHT_MM - topMm - drawH) * MM_TO_PT;

  return {
    pageIndex,
    itemIndex,
    xMm,
    topMm,
    widthMm: drawW,
    heightMm: drawH,
    slotXMm,
    slotTopMm,
    slotWidthMm: slotWMm,
    slotHeightMm: slotHMm,
    rotated90,
    xPt: xMm * MM_TO_PT,
    yPt,
    widthPt: drawW * MM_TO_PT,
    heightPt: drawH * MM_TO_PT,
  };
}

export function computeA4Placements(
  layout: A4LayoutMode,
  itemCount: number,
  aspectRatios?: number[],
  options: { cardSpec?: A4CardPhysicalSpec; autoRotatePortrait?: boolean } = {}
): CardPlacement[] {
  const count = Math.max(0, itemCount);
  if (count === 0) return [];

  const cardSpec = options.cardSpec ?? 'id1-85x54';
  const autoRotate = options.autoRotatePortrait ?? true;
  const { widthMm: specW, heightMm: specH } = getPhysicalSpecMm(cardSpec);
  const placements: CardPlacement[] = [];

  if (layout === 'id-pair') {
    const centerXMm = (A4_WIDTH_MM - specW) / 2;
    const gapMm = Math.max(22, Math.min(38, (A4_HEIGHT_MM - specH * 2) * 0.2));
    const totalPairH = specH * 2 + gapMm;
    const topSlotMm = (A4_HEIGHT_MM - totalPairH) / 2 - 4;
    const bottomSlotMm = topSlotMm + specH + gapMm;

    for (let i = 0; i < count; i += 1) {
      const pageIndex = Math.floor(i / 2);
      const isSecond = i % 2 === 1;
      const slotTop = isSecond ? bottomSlotMm : topSlotMm;
      placements.push(
        fitIntoPhysicalSlot(
          pageIndex,
          i,
          centerXMm,
          slotTop,
          specW,
          specH,
          aspectRatios?.[i],
          autoRotate
        )
      );
    }
    return placements;
  }

  if (layout === 'single-card') {
    const centerXMm = (A4_WIDTH_MM - specW) / 2;
    const topMm = (A4_HEIGHT_MM - specH) / 2;

    for (let i = 0; i < count; i += 1) {
      placements.push(
        fitIntoPhysicalSlot(
          i,
          i,
          centerXMm,
          topMm,
          specW,
          specH,
          aspectRatios?.[i],
          autoRotate
        )
      );
    }
    return placements;
  }

  if (layout === 'full-page') {
    // Full-page A4 certificate / business license / diploma with clean 14mm print margin
    const marginX = 14;
    const marginY = 16;
    const boxW = A4_WIDTH_MM - marginX * 2; // 182 mm
    const boxH = A4_HEIGHT_MM - marginY * 2; // 265 mm

    for (let i = 0; i < count; i += 1) {
      const ratio = aspectRatios?.[i] && aspectRatios[i] > 0 ? aspectRatios[i] : boxW / boxH;
      let drawW = boxW;
      let drawH = drawW / ratio;
      if (drawH > boxH) {
        drawH = boxH;
        drawW = drawH * ratio;
      }
      const xMm = marginX + (boxW - drawW) / 2;
      const topMm = marginY + (boxH - drawH) / 2;
      const yPt = (A4_HEIGHT_MM - topMm - drawH) * MM_TO_PT;
      placements.push({
        pageIndex: i,
        itemIndex: i,
        xMm,
        topMm,
        widthMm: drawW,
        heightMm: drawH,
        slotXMm: xMm,
        slotTopMm: topMm,
        slotWidthMm: drawW,
        slotHeightMm: drawH,
        rotated90: false,
        xPt: xMm * MM_TO_PT,
        yPt,
        widthPt: drawW * MM_TO_PT,
        heightPt: drawH * MM_TO_PT,
      });
    }
    return placements;
  }

  // grid-2x2 for household register / multi-page proofs
  const marginX = 16;
  const marginTop = 20;
  const gapX = 10;
  const gapY = 12;
  const cellW = (A4_WIDTH_MM - marginX * 2 - gapX) / 2;
  const cellH = (A4_HEIGHT_MM - marginTop * 2 - gapY) / 2;

  for (let i = 0; i < count; i += 1) {
    const pageIndex = Math.floor(i / 4);
    const localIdx = i % 4;
    const col = localIdx % 2;
    const row = Math.floor(localIdx / 2);

    const cellX = marginX + col * (cellW + gapX);
    const cellTop = marginTop + row * (cellH + gapY);

    const ratio =
      aspectRatios?.[i] && aspectRatios[i] > 0
        ? aspectRatios[i]
        : ID1_WIDTH_MM / ID1_HEIGHT_MM;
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
      slotXMm: xMm,
      slotTopMm: topMm,
      slotWidthMm: drawW,
      slotHeightMm: drawH,
      rotated90: false,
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
  config: A4Config,
  footerPngBytes?: Uint8Array | null
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle('IDSafe 1:1 A4 Print');
  pdfDoc.setAuthor('');
  pdfDoc.setSubject('Offline Privacy Protected Document');
  pdfDoc.setProducer('IDSafe Offline Engine');
  pdfDoc.setCreator('IDSafe');

  const ratios = images.map((img) =>
    img.height > 0 ? img.width / img.height : ID1_WIDTH_MM / ID1_HEIGHT_MM
  );
  const placements = computeA4Placements(config.layout, images.length, ratios, {
    cardSpec: config.cardSpec,
    autoRotatePortrait: config.autoRotatePortrait,
  });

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

    if (placement.rotated90) {
      // Rotate 90deg clockwise around top-left corner so sideways portrait phone shots stand upright
      page.drawImage(embedded, {
        x: placement.xPt,
        y: placement.yPt + placement.heightPt,
        width: placement.heightPt,
        height: placement.widthPt,
        rotate: degrees(-90),
      });
    } else {
      page.drawImage(embedded, {
        x: placement.xPt,
        y: placement.yPt,
        width: placement.widthPt,
        height: placement.heightPt,
      });
    }

    if (config.showCutGuides) {
      const guideColor = rgb(0.58, 0.64, 0.72);
      const tick = 3.2 * MM_TO_PT;
      const offset = 1.6 * MM_TO_PT;
      const x = placement.slotXMm * MM_TO_PT;
      const w = placement.slotWidthMm * MM_TO_PT;
      const h = placement.slotHeightMm * MM_TO_PT;
      const y = (A4_HEIGHT_MM - placement.slotTopMm - placement.slotHeightMm) * MM_TO_PT;

      const corners: Array<[number, number, number, number]> = [
        [x - offset - tick, y, x - offset, y],
        [x, y - offset - tick, x, y - offset],
        [x + w + offset, y, x + w + offset + tick, y],
        [x + w, y - offset - tick, x + w, y - offset],
        [x - offset - tick, y + h, x - offset, y + h],
        [x, y + h + offset, x, y + h + offset + tick],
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

  if (config.showFooterNote && footerPngBytes && footerPngBytes.byteLength > 0) {
    const footerImg = await pdfDoc.embedPng(footerPngBytes);
    const targetWMm = 150;
    const targetWPt = targetWMm * MM_TO_PT;
    const targetHPt = (footerImg.height / Math.max(1, footerImg.width)) * targetWPt;
    const fx = (A4_WIDTH_PT - targetWPt) / 2;
    const fy = 8.5 * MM_TO_PT;

    for (const page of pages) {
      page.drawImage(footerImg, {
        x: fx,
        y: fy,
        width: targetWPt,
        height: targetHPt,
      });
    }
  }

  return pdfDoc.save({ useObjectStreams: false });
}
