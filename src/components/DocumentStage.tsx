import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eye, Layers, Sparkles, Trash2 } from 'lucide-react';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  computeA4Placements,
} from '../core/a4PdfLayout';
import { normalizeRedactionRect } from '../core/redactionEngine';
import { renderDocToCanvas } from '../core/renderPipeline';
import type {
  A4Config,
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
  onAddRedaction: (box: RedactionBox) => void;
  onRemoveRedaction: (boxId: string) => void;
}

export function DocumentStage({
  docs,
  activeDoc,
  activeTab,
  watermark,
  a4Config,
  redactionStyle,
  redactionStrength,
  onAddRedaction,
  onRemoveRedaction,
}: DocumentStageProps) {
  const [holdOriginal, setHoldOriginal] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>(activeDoc.originalUrl);
  const [a4Thumbs, setA4Thumbs] = useState<string[]>([]);
  const [rendering, setRendering] = useState(false);

  // Interactive redaction drawing state (normalized 0..1)
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurr, setDragCurr] = useState<{ x: number; y: number } | null>(null);

  // Render active single document preview
  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    const timer = window.setTimeout(async () => {
      try {
        const canvas = await renderDocToCanvas(activeDoc, watermark, {
          showOriginal: holdOriginal,
          grayscalePhotocopy: activeTab === 'a4-pdf' && a4Config.grayscalePhotocopy,
          maxEdge: 1400,
        });
        if (!cancelled) {
          setPreviewUrl(canvas.toDataURL('image/jpeg', 0.9));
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
  }, [activeDoc, watermark, holdOriginal, activeTab, a4Config.grayscalePhotocopy]);

  // Render A4 live composite thumbnails when A4 tab is open
  useEffect(() => {
    if (activeTab !== 'a4-pdf') return;
    let cancelled = false;

    const buildThumbs = async () => {
      const urls: string[] = [];
      for (const doc of docs.slice(0, 4)) {
        try {
          const canvas = await renderDocToCanvas(doc, watermark, {
            grayscalePhotocopy: a4Config.grayscalePhotocopy,
            maxEdge: 900,
          });
          urls.push(canvas.toDataURL('image/jpeg', 0.86));
        } catch {
          urls.push(doc.originalUrl);
        }
      }
      if (!cancelled) setA4Thumbs(urls);
    };

    const t = window.setTimeout(() => void buildThumbs(), 40);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [activeTab, docs, watermark, a4Config.grayscalePhotocopy]);

  const toNormalized = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = overlayRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activeTab !== 'redact' || holdOriginal) return;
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
    setDragStart(null);
    setDragCurr(null);
  };

  // A4 1:1 Physical Preview Canvas
  if (activeTab === 'a4-pdf') {
    const visibleDocs = docs.slice(0, a4Config.layout === 'grid-2x2' ? 4 : a4Config.layout === 'id-pair' ? 2 : 1);
    const placements = computeA4Placements(
      a4Config.layout,
      visibleDocs.length,
      visibleDocs.map((d) => (d.height > 0 ? d.width / d.height : 85.6 / 54))
    );

    return (
      <div className="ice-surface relative flex min-h-[450px] flex-col items-center justify-center rounded-[28px] p-5 sm:p-7">
        <div className="mb-3 flex w-full items-center justify-between">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-pill)] px-3 py-1 text-xs font-medium text-[var(--ink-2)]">
            <Layers className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span>A4 打印纸 1:1 预览（210 × 297 mm · 卡片严格 85.6 × 54.0 mm）</span>
          </div>
          <span className="text-[11px] tabular-nums text-[var(--ink-3)]">
            第 1 页 / 共 {Math.max(1, Math.ceil(docs.length / (a4Config.layout === 'grid-2x2' ? 4 : a4Config.layout === 'id-pair' ? 2 : 1)))} 页
          </span>
        </div>

        {/* Exact 210:297 A4 Physical Aspect Sheet */}
        <div
          className="relative w-full max-w-[332px] overflow-hidden rounded-xl border border-black/10 bg-white shadow-[0_20px_48px_-14px_rgba(12,30,58,0.28)]"
          style={{ aspectRatio: '210 / 297' }}
        >
          {placements.map((p) => {
            const thumb = a4Thumbs[p.itemIndex] || visibleDocs[p.itemIndex]?.originalUrl;
            const leftPct = (p.xMm / A4_WIDTH_MM) * 100;
            const topPct = (p.topMm / A4_HEIGHT_MM) * 100;
            const widthPct = (p.widthMm / A4_WIDTH_MM) * 100;
            const heightPct = (p.heightMm / A4_HEIGHT_MM) * 100;
            return (
              <div
                key={p.itemIndex}
                className="absolute"
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                }}
              >
                {a4Config.showCutGuides && (
                  <div className="pointer-events-none absolute -inset-1.5 border border-dashed border-slate-400/55" />
                )}
                <img
                  src={thumb}
                  alt={`A4 页面元素 ${p.itemIndex + 1}`}
                  className="h-full w-full rounded-[2px] object-fill shadow-xs"
                />
              </div>
            );
          })}

          {a4Config.showFooterNote && (
            <div className="absolute inset-x-3 bottom-2.5 text-center text-[9px] text-slate-400">
              {a4Config.footerText}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Standard High-DPI Interactive Document Canvas
  const draftRect =
    dragStart && dragCurr
      ? {
          left: `${Math.min(dragStart.x, dragCurr.x) * 100}%`,
          top: `${Math.min(dragStart.y, dragCurr.y) * 100}%`,
          width: `${Math.abs(dragCurr.x - dragStart.x) * 100}%`,
          height: `${Math.abs(dragCurr.y - dragStart.y) * 100}%`,
        }
      : null;

  return (
    <div className="ice-surface relative flex min-h-[420px] flex-col rounded-[28px] p-4 sm:p-6">
      {/* Top Floating Canvas Bar */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {activeDoc.isDemo && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--glass-border-strong)] bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-ink)]">
              <Sparkles className="h-3 w-3" />
              虚构演示样本
            </span>
          )}
          <span className="max-w-[200px] truncate text-xs font-medium text-[var(--ink-2)] sm:max-w-[280px]">
            {activeDoc.name}
          </span>
          <span className="text-[11px] tabular-nums text-[var(--ink-3)]">
            {activeDoc.width} × {activeDoc.height}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'redact' && (
            <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-ink)]">
              在画面上拖拽框选打码区域
            </span>
          )}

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
        </div>
      </div>

      {/* Main Centered Preview Stage */}
      <div className="ice-well relative flex flex-1 items-center justify-center overflow-hidden rounded-[20px] p-3 sm:p-5">
        <div
          ref={overlayRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className={`relative inline-block max-h-[420px] max-w-full select-none overflow-hidden rounded-2xl shadow-[0_18px_44px_-14px_rgba(12,30,58,0.28)] ${
            activeTab === 'redact' && !holdOriginal ? 'cursor-crosshair touch-none' : ''
          }`}
        >
          <img
            src={previewUrl}
            alt={activeDoc.name}
            draggable={false}
            className="block max-h-[400px] w-auto max-w-full object-contain"
          />

          {/* Existing redaction handles when in Redact tab */}
          {activeTab === 'redact' &&
            !holdOriginal &&
            activeDoc.redactions.map((box) => (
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
                  className="absolute -right-2.5 -top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--danger-ink)] text-white shadow-md transition-transform hover:scale-110 active:scale-95"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}

          {/* Live drawing rectangle */}
          {draftRect && (
            <div
              className="pointer-events-none absolute rounded-md border-2 border-dashed border-[var(--brand)] bg-[var(--brand)]/18"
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
