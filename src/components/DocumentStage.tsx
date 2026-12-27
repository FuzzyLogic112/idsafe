import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crop,
  Eye,
  Layers,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  computeA4Placements,
  getItemsPerA4Page,
  getPhysicalSpecMm,
} from '../core/a4PdfLayout';
import { clamp01, normalizeRedactionRect } from '../core/redactionEngine';
import { getEffectiveDocDimensions, renderDocToCanvas } from '../core/renderPipeline';
import type {
  A4Config,
  DocCropRect,
  DocItem,
  RedactionBox,
  RedactionStyle,
  WatermarkConfig,
  WorkspaceTab,
} from '../types';

interface DocumentStageProps {
  docs: DocItem[];
  activeDoc: DocItem;
  activeTab: WorkspaceTab;
  watermark: WatermarkConfig;
  a4Config: A4Config;
  redactionStyle: RedactionStyle;
  redactionStrength: number;
  preserveAlphaPreview: boolean;
  onAddRedaction: (box: RedactionBox) => void;
  onRemoveRedaction: (boxId: string) => void;
  onRotateDoc: (docId: string) => void;
  onSetDocCrop: (docId: string, crop: DocCropRect | null) => void;
}

export function DocumentStage({
  docs,
  activeDoc,
  activeTab,
  watermark,
  a4Config,
  redactionStyle,
  redactionStrength,
  preserveAlphaPreview,
  onAddRedaction,
  onRemoveRedaction,
  onRotateDoc,
  onSetDocCrop,
}: DocumentStageProps) {
  const [holdOriginal, setHoldOriginal] = useState(false);
  const [cropMode, setCropMode] = useState(false);
  const [a4PageIndex, setA4PageIndex] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>(activeDoc.originalUrl);
  const [a4ThumbMap, setA4ThumbMap] = useState<Record<string, { url: string; rotatedUrl: string }>>({});
  const [rendering, setRendering] = useState(false);

  // Interactive drag state (used for either redaction boxes or edge cropping)
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurr, setDragCurr] = useState<{ x: number; y: number } | null>(null);

  const itemsPerPage = getItemsPerA4Page(a4Config.layout);
  const totalA4Pages = Math.max(1, Math.ceil(docs.length / itemsPerPage));

  useEffect(() => {
    setA4PageIndex((prev) => Math.min(prev, totalA4Pages - 1));
  }, [totalA4Pages]);

  // Turn off crop mode when switching tabs or docs
  useEffect(() => {
    setCropMode(false);
    setDragStart(null);
    setDragCurr(null);
  }, [activeTab, activeDoc.id]);

  // Render active single document preview
  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    const timer = window.setTimeout(async () => {
      try {
        const useAlpha = preserveAlphaPreview && activeDoc.mimeType === 'image/png';
        const canvas = await renderDocToCanvas(activeDoc, watermark, {
          showOriginal: holdOriginal || cropMode,
          ignoreCrop: cropMode,
          grayscalePhotocopy: activeTab === 'a4-pdf' && a4Config.grayscalePhotocopy,
          preserveAlpha: useAlpha,
          maxEdge: 1400,
        });
        if (!cancelled) {
          setPreviewUrl(
            useAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9)
          );
        }
      } catch {
        if (!cancelled) setPreviewUrl(activeDoc.originalUrl);
      } finally {
        if (!cancelled) setRendering(false);
      }
    }, 36);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    activeDoc,
    watermark,
    holdOriginal,
    cropMode,
    activeTab,
    a4Config.grayscalePhotocopy,
    preserveAlphaPreview,
  ]);

  // Render A4 live composite thumbnails for the currently visible page
  useEffect(() => {
    if (activeTab !== 'a4-pdf') return;
    let cancelled = false;

    const startIdx = a4PageIndex * itemsPerPage;
    const pageDocs = docs.slice(startIdx, startIdx + itemsPerPage);

    const buildThumbs = async () => {
      const nextMap: Record<string, { url: string; rotatedUrl: string }> = {};
      for (const doc of pageDocs) {
        try {
          const canvas = await renderDocToCanvas(doc, watermark, {
            grayscalePhotocopy: a4Config.grayscalePhotocopy,
            maxEdge: 960,
          });
          const url = canvas.toDataURL('image/jpeg', 0.86);

          // Pre-render upright 90deg rotated version for portrait cards auto-fitted into landscape card slots
          const rotC = document.createElement('canvas');
          rotC.width = canvas.height;
          rotC.height = canvas.width;
          const rCtx = rotC.getContext('2d');
          let rotatedUrl = url;
          if (rCtx) {
            rCtx.translate(rotC.width / 2, rotC.height / 2);
            rCtx.rotate(Math.PI / 2);
            rCtx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
            rotatedUrl = rotC.toDataURL('image/jpeg', 0.86);
          }

          nextMap[doc.id] = { url, rotatedUrl };
        } catch {
          nextMap[doc.id] = { url: doc.originalUrl, rotatedUrl: doc.originalUrl };
        }
      }
      if (!cancelled) setA4ThumbMap(nextMap);
    };

    const t = window.setTimeout(() => void buildThumbs(), 40);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [activeTab, docs, a4PageIndex, itemsPerPage, watermark, a4Config.grayscalePhotocopy]);

  const toNormalized = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = overlayRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: clamp01((e.clientX - rect.left) / Math.max(1, rect.width)),
      y: clamp01((e.clientY - rect.top) / Math.max(1, rect.height)),
    };
  };

  const canDraw = (cropMode || (activeTab === 'redact' && !holdOriginal));

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!canDraw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e);
    setDragStart(pt);
    setDragCurr(pt);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    setDragCurr(toNormalized(e));
  };

  const handlePointerUp = () => {
    if (dragStart && dragCurr) {
      const left = clamp01(Math.min(dragStart.x, dragCurr.x));
      const top = clamp01(Math.min(dragStart.y, dragCurr.y));
      const w = clamp01(Math.max(dragStart.x, dragCurr.x)) - left;
      const h = clamp01(Math.max(dragStart.y, dragCurr.y)) - top;

      if (cropMode) {
        if (w >= 0.08 && h >= 0.08) {
          onSetDocCrop(activeDoc.id, {
            x: Number(left.toFixed(4)),
            y: Number(top.toFixed(4)),
            w: Number(w.toFixed(4)),
            h: Number(h.toFixed(4)),
          });
          setCropMode(false);
        }
      } else if (activeTab === 'redact') {
        const labelMap: Record<RedactionStyle, string> = {
          frosted: '毛玻璃模糊脱敏',
          mosaic: '像素马赛克脱敏',
          solid: '纯色安全遮挡条',
        };
        const box = normalizeRedactionRect(
          dragStart.x,
          dragStart.y,
          dragCurr.x,
          dragCurr.y,
          redactionStyle,
          redactionStrength,
          labelMap[redactionStyle]
        );
        if (box) onAddRedaction(box);
      }
    }
    setDragStart(null);
    setDragCurr(null);
  };

  // ================= A4 1:1 PHYSICAL PREVIEW STAGE =================
  if (activeTab === 'a4-pdf') {
    const startIdx = a4PageIndex * itemsPerPage;
    const visibleDocs = docs.slice(startIdx, startIdx + itemsPerPage);
    const ratios = visibleDocs.map((d) => {
      const eff = getEffectiveDocDimensions(d);
      return eff.height > 0 ? eff.width / eff.height : 85.6 / 54;
    });
    const placements = computeA4Placements(a4Config.layout, visibleDocs.length, ratios, {
      cardSpec: a4Config.cardSpec,
      autoRotatePortrait: a4Config.autoRotatePortrait,
    });
    const specMm = getPhysicalSpecMm(a4Config.cardSpec);

    const specBadgeText =
      a4Config.layout === 'full-page'
        ? 'A4 打印纸 满版自适应（210 × 297 mm）'
        : a4Config.layout === 'grid-2x2'
          ? 'A4 打印纸 2×2 四宫格（保持原图比例）'
          : `A4 打印纸 1:1 预览（严格 ${specMm.widthMm} × ${specMm.heightMm} mm）`;

    return (
      <div className="ice-surface relative flex min-h-[460px] flex-col items-center justify-center rounded-[28px] p-5 sm:p-7">
        <div className="mb-3.5 flex w-full flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-pill)] px-3 py-1 text-xs font-medium text-[var(--ink-2)]">
            <Layers className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span>{specBadgeText}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {totalA4Pages > 1 && (
              <button
                type="button"
                aria-label="上一页 A4"
                disabled={a4PageIndex <= 0}
                onClick={() => setA4PageIndex((p) => Math.max(0, p - 1))}
                className="btn-apple-glass h-7 w-7 rounded-full p-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            )}
            <span className="rounded-full border border-[var(--glass-border)] bg-[var(--glass-pill)] px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-2)]">
              第 {a4PageIndex + 1} 页 / 共 {totalA4Pages} 页
            </span>
            {totalA4Pages > 1 && (
              <button
                type="button"
                aria-label="下一页 A4"
                disabled={a4PageIndex >= totalA4Pages - 1}
                onClick={() => setA4PageIndex((p) => Math.min(totalA4Pages - 1, p + 1))}
                className="btn-apple-glass h-7 w-7 rounded-full p-0"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Exact 210:297 A4 Physical Aspect Sheet */}
        <div
          className="relative w-full max-w-[336px] overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_20px_48px_-14px_rgba(12,30,58,0.28)]"
          style={{ aspectRatio: '210 / 297' }}
        >
          {placements.map((p) => {
            const doc = visibleDocs[p.itemIndex];
            const thumbs = doc ? a4ThumbMap[doc.id] : undefined;
            const thumb = p.rotated90
              ? (thumbs?.rotatedUrl ?? doc?.originalUrl)
              : (thumbs?.url ?? doc?.originalUrl);

            const leftPct = (p.xMm / A4_WIDTH_MM) * 100;
            const topPct = (p.topMm / A4_HEIGHT_MM) * 100;
            const widthPct = (p.widthMm / A4_WIDTH_MM) * 100;
            const heightPct = (p.heightMm / A4_HEIGHT_MM) * 100;

            const slotLeftPct = (p.slotXMm / A4_WIDTH_MM) * 100;
            const slotTopPct = (p.slotTopMm / A4_HEIGHT_MM) * 100;
            const slotWidthPct = (p.slotWidthMm / A4_WIDTH_MM) * 100;
            const slotHeightPct = (p.slotHeightMm / A4_HEIGHT_MM) * 100;

            return (
              <div key={`${a4PageIndex}-${p.itemIndex}`}>
                {a4Config.showCutGuides && (
                  <div
                    className="pointer-events-none absolute border border-dashed border-slate-400/55"
                    style={{
                      left: `calc(${slotLeftPct}% - 4px)`,
                      top: `calc(${slotTopPct}% - 4px)`,
                      width: `calc(${slotWidthPct}% + 8px)`,
                      height: `calc(${slotHeightPct}% + 8px)`,
                    }}
                  />
                )}
                <div
                  className="absolute"
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                  }}
                >
                  <img
                    src={thumb}
                    alt={`A4 第 ${a4PageIndex + 1} 页元素 ${p.itemIndex + 1}`}
                    className="h-full w-full rounded-[2px] object-contain shadow-xs"
                  />
                </div>
              </div>
            );
          })}

          {a4Config.showFooterNote && a4Config.footerText.trim() && (
            <div className="absolute inset-x-3 bottom-2.5 truncate text-center text-[9px] text-slate-500">
              {a4Config.footerText}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ================= STANDARD INTERACTIVE DOCUMENT CANVAS =================
  const effDims = getEffectiveDocDimensions(activeDoc);
  const draftRect =
    dragStart && dragCurr
      ? {
          left: `${Math.min(dragStart.x, dragCurr.x) * 100}%`,
          top: `${Math.min(dragStart.y, dragCurr.y) * 100}%`,
          width: `${Math.abs(dragCurr.x - dragStart.x) * 100}%`,
          height: `${Math.abs(dragCurr.y - dragStart.y) * 100}%`,
        }
      : null;

  const showCheckerboard = preserveAlphaPreview && activeDoc.mimeType === 'image/png';

  return (
    <div className="ice-surface relative flex min-h-[420px] flex-col rounded-[28px] p-4 sm:p-6">
      {/* Top Floating Canvas Toolbar */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {activeDoc.isDemo && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--glass-border-strong)] bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-ink)]">
              <Sparkles className="h-3 w-3" />
              虚构演示样本
            </span>
          )}
          <span className="max-w-[160px] truncate text-xs font-medium text-[var(--ink-2)] sm:max-w-[230px]">
            {activeDoc.name}
          </span>
          <span className="shrink-0 text-[11px] tabular-nums text-[var(--ink-3)]">
            {effDims.width} × {effDims.height}
            {activeDoc.rotation ? ` · ${activeDoc.rotation}°` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            title="顺时针旋转 90°（纠正手机竖拍/歪拍）"
            onClick={() => onRotateDoc(activeDoc.id)}
            className="btn-apple-glass h-8 rounded-full px-2.5 text-xs"
          >
            <RotateCw className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span>旋转 90°</span>
          </button>

          <button
            type="button"
            title="框选证件边缘，去除周围桌面或杂乱背景"
            onClick={() => setCropMode((v) => !v)}
            className="h-8 rounded-full border px-2.5 text-xs font-medium transition-all active:scale-95"
            style={{
              borderColor: cropMode ? 'var(--brand)' : 'var(--glass-border-strong)',
              background: cropMode ? 'var(--brand)' : 'var(--glass-pill)',
              color: cropMode ? '#ffffff' : 'var(--ink-1)',
            }}
          >
            <span className="inline-flex items-center gap-1">
              <Crop className="h-3.5 w-3.5" />
              <span>{cropMode ? '拖拽框选证件区域' : activeDoc.crop ? '重新裁边' : '裁边去背景'}</span>
            </span>
          </button>

          {activeDoc.crop && !cropMode && (
            <button
              type="button"
              title="恢复未裁切原图画面"
              onClick={() => onSetDocCrop(activeDoc.id, null)}
              className="btn-apple-subtle h-8 rounded-full px-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>复原</span>
            </button>
          )}

          {!cropMode && (
            <button
              type="button"
              onPointerDown={() => setHoldOriginal(true)}
              onPointerUp={() => setHoldOriginal(false)}
              onPointerLeave={() => setHoldOriginal(false)}
              onBlur={() => setHoldOriginal(false)}
              className="btn-apple-glass h-8 rounded-full px-3 text-xs"
            >
              <Eye className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span>{holdOriginal ? '正在显示原图' : '按住对比原图'}</span>
            </button>
          )}
        </div>
      </div>

      {cropMode && (
        <div className="mb-3 flex items-center justify-between rounded-xl border border-[var(--brand)]/35 bg-[var(--brand-soft)] px-3 py-2 text-xs text-[var(--brand-ink)]">
          <span>在下方画面上按住拖动，框出证件实际四边即可自动裁去桌面背景（非破坏性，随时可复原）。</span>
          <button
            type="button"
            onClick={() => setCropMode(false)}
            className="ml-2 shrink-0 rounded-full bg-[var(--glass-pill)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-1)]"
          >
            取消
          </button>
        </div>
      )}

      {/* Main Centered Preview Stage */}
      <div className="ice-well relative flex flex-1 items-center justify-center overflow-hidden rounded-[20px] p-3 sm:p-5">
        <div
          ref={overlayRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`relative inline-block max-h-[420px] max-w-full select-none overflow-hidden rounded-2xl shadow-[0_18px_44px_-14px_rgba(12,30,58,0.28)] ${
            canDraw ? 'cursor-crosshair touch-none' : ''
          }`}
          style={
            showCheckerboard
              ? {
                  backgroundImage:
                    'linear-gradient(45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.22) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.22) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.22) 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                }
              : undefined
          }
        >
          <img
            src={previewUrl}
            alt={activeDoc.name}
            draggable={false}
            className="block max-h-[400px] w-auto max-w-full object-contain"
          />

          {/* Existing crop outline reference when re-cropping */}
          {cropMode && activeDoc.crop && !draftRect && (
            <div
              className="pointer-events-none absolute border-2 border-dashed border-[var(--brand)] bg-[var(--brand)]/10"
              style={{
                left: `${activeDoc.crop.x * 100}%`,
                top: `${activeDoc.crop.y * 100}%`,
                width: `${activeDoc.crop.w * 100}%`,
                height: `${activeDoc.crop.h * 100}%`,
              }}
            />
          )}

          {/* Existing redaction handles when in Redact tab (edge-safe delete pill never clipped!) */}
          {activeTab === 'redact' &&
            !holdOriginal &&
            !cropMode &&
            activeDoc.redactions.map((box) => {
              const nearTop = box.y < 0.07;
              const nearRight = box.x + box.w > 0.93;
              return (
                <div
                  key={box.id}
                  className="group absolute rounded-md border-2 border-[var(--brand)]/85 bg-transparent shadow-sm"
                  style={{
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.w * 100}%`,
                    height: `${box.h * 100}%`,
                  }}
                >
                  <button
                    type="button"
                    aria-label="删除该打码框"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveRedaction(box.id);
                    }}
                    className={`absolute flex h-5 w-5 items-center justify-center rounded-full bg-[var(--danger-ink)] text-white shadow-md transition-transform hover:scale-110 active:scale-95 ${
                      nearTop ? 'top-1' : '-top-2.5'
                    } ${nearRight ? 'right-1' : '-right-2.5'}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}

          {/* Live drawing rectangle (redaction or crop) */}
          {draftRect && (
            <div
              className="pointer-events-none absolute rounded-md border-2 border-dashed border-[var(--brand)] bg-[var(--brand)]/20 shadow-[0_0_0_9999px_rgba(12,24,42,0.28)]"
              style={draftRect}
            />
          )}

          {rendering && (
            <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] text-white backdrop-blur-md">
              正在本机重绘...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
