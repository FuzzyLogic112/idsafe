import NumberFlow from '@number-flow/react';
import {
  AlertTriangle,
  Download,
  Eraser,
  FileKey2,
  FileText,
  FolderDown,
  Info,
  Layers,
  Lock,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  A4_PHYSICAL_SPECS,
  COMPRESS_SPECS,
  WATERMARK_PRESETS,
  WATERMARK_SENTENCE_TEMPLATES,
} from '../core/presets';
import { summarizeExifRisks } from '../core/exifAudit';
import type {
  A4Config,
  A4LayoutMode,
  CompressConfig,
  DocItem,
  ExportImageFormat,
  RedactionStyle,
  WatermarkConfig,
  WatermarkPattern,
  WatermarkPreset,
  WorkspaceTab,
} from '../types';
import { ExpiryDatePopover } from './ExpiryDatePopover';
import { IceTooltip } from './IceTooltip';
import { PresetCarousel } from './PresetCarousel';

interface InspectorPanelProps {
  activeTab: WorkspaceTab;
  activeDoc: DocItem | null;
  docCount: number;
  watermark: WatermarkConfig;
  compress: CompressConfig;
  a4Config: A4Config;
  redactionStyle: RedactionStyle;
  redactionStrength: number;
  estimatedOutputKb: number;
  estimatedQualityPct: number;
  estimatedHitTarget: boolean;
  exportingImage: boolean;
  exportingBatch: boolean;
  exportingPdf: boolean;
  onWatermarkChange: (patch: Partial<WatermarkConfig>) => void;
  onApplyWatermarkPreset: (preset: WatermarkPreset) => void;
  onCompressChange: (patch: Partial<CompressConfig>) => void;
  onA4Change: (patch: Partial<A4Config>) => void;
  onRedactionStyleChange: (style: RedactionStyle) => void;
  onRedactionStrengthChange: (strength: number) => void;
  onQuickRedact: (preset: 'id-tail' | 'address') => void;
  onUndoRedaction: () => void;
  onRemoveRedaction: (id: string) => void;
  onClearRedactions: () => void;
  onExportImage: () => void;
  onExportBatchImages: () => void;
  onExportPdf: () => void;
  onOpenVaultExport: () => void;
  onOpenVaultImport: () => void;
}

const WATERMARK_INK_COLORS = [
  { name: '公务蓝', hex: '#1d4ed8' },
  { name: '沉稳炭黑', hex: '#0f172a' },
  { name: '海渊青', hex: '#0369a1' },
  { name: '朱砂红', hex: '#b91c1c' },
  { name: '青瓷绿', hex: '#0f766e' },
  { name: '冷灰', hex: '#475569' },
];

export function InspectorPanel({
  activeTab,
  activeDoc,
  docCount,
  watermark,
  compress,
  a4Config,
  redactionStyle,
  redactionStrength,
  estimatedOutputKb,
  estimatedQualityPct,
  estimatedHitTarget,
  exportingImage,
  exportingBatch,
  exportingPdf,
  onWatermarkChange,
  onApplyWatermarkPreset,
  onCompressChange,
  onA4Change,
  onRedactionStyleChange,
  onRedactionStrengthChange,
  onQuickRedact,
  onUndoRedaction,
  onRemoveRedaction,
  onClearRedactions,
  onExportImage,
  onExportBatchImages,
  onExportPdf,
  onOpenVaultExport,
  onOpenVaultImport,
}: InspectorPanelProps) {
  const originalKb = activeDoc ? Math.round((activeDoc.originalBytes / 1024) * 10) / 10 : 0;
  const savedPct =
    activeDoc && originalKb > 0 && estimatedOutputKb > 0
      ? Math.max(0, Math.min(99, Math.round((1 - estimatedOutputKb / originalKb) * 100)))
      : 0;
  const exifSummary = summarizeExifRisks(activeDoc?.exifFindings ?? []);

  return (
    <aside className="ice-surface flex min-w-0 flex-col justify-between overflow-hidden rounded-[28px] p-5">
      <div className="min-w-0 space-y-5">
        {/* ================= WATERMARK TAB ================= */}
        {activeTab === 'watermark' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-1)]">防盗用专属水印</h3>
                <p className="text-[11.5px] text-[var(--ink-3)]">
                  限定用途、句式与截止日期，从源头防证件被二次挪用
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-2)]">
                <span>{watermark.enabled ? '已开启' : '已关闭'}</span>
                <input
                  type="checkbox"
                  checked={watermark.enabled}
                  onChange={(e) => onWatermarkChange({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
              </label>
            </div>

            <PresetCarousel
              presets={WATERMARK_PRESETS}
              activePurpose={watermark.purpose}
              onSelect={onApplyWatermarkPreset}
            />

            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--ink-2)]">
                  办理用途（自动嵌入防伪句式）
                </label>
                <input
                  type="text"
                  value={watermark.purpose}
                  onChange={(e) => onWatermarkChange({ purpose: e.target.value })}
                  placeholder="例如：XX小区租房备案 / 宽带实名开户"
                  className="ice-well h-10 w-full rounded-xl px-3.5 text-sm text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-3)] focus:border-[var(--brand)]"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--ink-2)]">防伪句式模板</span>
                  <div className="flex flex-wrap gap-1">
                    {WATERMARK_SENTENCE_TEMPLATES.map((tpl) => {
                      const active = watermark.templateText === tpl.template;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => onWatermarkChange({ templateText: tpl.template })}
                          className="rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-all"
                          style={{
                            borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                            background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                            color: active ? 'var(--brand-ink)' : 'var(--ink-3)',
                          }}
                        >
                          {tpl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <input
                  type="text"
                  aria-label="自定义水印句式模板"
                  value={watermark.templateText}
                  onChange={(e) => onWatermarkChange({ templateText: e.target.value })}
                  placeholder="支持使用 {purpose} 占位符，或直接填写任意固定文案"
                  className="ice-well h-8 w-full rounded-lg px-3 text-xs text-[var(--ink-2)] outline-none placeholder:text-[var(--ink-3)] focus:border-[var(--brand)]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-pill)] px-3.5 py-2.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-1)]">
                  <input
                    type="checkbox"
                    checked={watermark.includeDate}
                    onChange={(e) => onWatermarkChange({ includeDate: e.target.checked })}
                    className="h-4 w-4 accent-[var(--brand)]"
                  />
                  <span>附带授权截止日</span>
                </label>
                <ExpiryDatePopover
                  value={watermark.expiryDate}
                  disabled={!watermark.includeDate}
                  onChange={(ymd) => onWatermarkChange({ expiryDate: ymd })}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--ink-2)]">排布纹样</span>
                  <IceTooltip content="双斜防擦模式以正反交错角度叠加半透明高光底边，显著提升 AI 擦除水印的难度；四周边框会自动防碰撞适配长文案。">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-3)]">
                      <Info className="h-3.5 w-3.5" />
                      防擦除说明
                    </span>
                  </IceTooltip>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'diagonal', label: '满铺斜纹' },
                      { id: 'cross', label: '双斜防擦' },
                      { id: 'grid', label: '均匀平铺' },
                      { id: 'border', label: '四周边框' },
                    ] as Array<{ id: WatermarkPattern; label: string }>
                  ).map((p) => {
                    const active = watermark.pattern === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onWatermarkChange({ pattern: p.id })}
                        className="h-8 rounded-xl border text-xs font-medium transition-all active:scale-95"
                        style={{
                          borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                          background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                          color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
                        }}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <div className="mb-1 flex justify-between text-[11.5px]">
                    <span className="text-[var(--ink-2)]">透明度</span>
                    <span className="tabular-nums text-[var(--ink-3)]">
                      {Math.round(watermark.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={60}
                    value={Math.round(watermark.opacity * 100)}
                    onChange={(e) =>
                      onWatermarkChange({ opacity: Number(e.target.value) / 100 })
                    }
                    className="ice-slider"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11.5px]">
                    <span className="text-[var(--ink-2)]">倾斜角度</span>
                    <span className="tabular-nums text-[var(--ink-3)]">{watermark.angle}°</span>
                  </div>
                  <input
                    type="range"
                    min={-55}
                    max={55}
                    value={watermark.angle}
                    onChange={(e) => onWatermarkChange({ angle: Number(e.target.value) })}
                    className="ice-slider"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11.5px]">
                    <span className="text-[var(--ink-2)]">水印字号</span>
                    <span className="tabular-nums text-[var(--ink-3)]">{watermark.fontSize} px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={36}
                    value={watermark.fontSize}
                    onChange={(e) => onWatermarkChange({ fontSize: Number(e.target.value) })}
                    className="ice-slider"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-[11.5px]">
                    <span className="text-[var(--ink-2)]">排布密度</span>
                    <span className="tabular-nums text-[var(--ink-3)]">Lv.{watermark.density}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={watermark.density}
                    onChange={(e) => onWatermarkChange({ density: Number(e.target.value) })}
                    className="ice-slider"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {WATERMARK_INK_COLORS.map((c) => {
                    const active = watermark.color.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        title={c.name}
                        aria-label={c.name}
                        onClick={() => onWatermarkChange({ color: c.hex })}
                        className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 active:scale-95"
                        style={{
                          backgroundColor: c.hex,
                          borderColor: active ? 'var(--ink-1)' : 'rgba(255,255,255,0.75)',
                        }}
                      />
                    );
                  })}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--ink-2)]">
                  <input
                    type="checkbox"
                    checked={watermark.dualTone}
                    onChange={(e) => onWatermarkChange({ dualTone: e.target.checked })}
                    className="h-3.5 w-3.5 accent-[var(--brand)]"
                  />
                  <span>明暗双色描边</span>
                </label>
              </div>
            </div>
          </>
        )}

        {/* ================= REDACT TAB ================= */}
        {activeTab === 'redact' && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink-1)]">敏感号段交互式打码</h3>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                直接在左侧证件画面拖拽框选，支持 Ctrl+Z 撤销上一步
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'frosted', label: '光学毛玻璃', desc: '柔和冰雾虚化' },
                  { id: 'mosaic', label: '像素马赛克', desc: '高强度块状' },
                  { id: 'solid', label: '纯色安全条', desc: '100% 不可逆' },
                ] as Array<{ id: RedactionStyle; label: string; desc: string }>
              ).map((item) => {
                const active = redactionStyle === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onRedactionStyleChange(item.id)}
                    className="rounded-2xl border p-2.5 text-left transition-all active:scale-95"
                    style={{
                      borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                      background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                    }}
                  >
                    <div className="text-xs font-semibold text-[var(--ink-1)]">{item.label}</div>
                    <div className="mt-0.5 text-[10.5px] text-[var(--ink-3)]">{item.desc}</div>
                  </button>
                );
              })}
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[var(--ink-2)]">模糊 / 马赛克遮挡强度</span>
                <span className="tabular-nums text-[var(--ink-3)]">{redactionStrength} px</span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                value={redactionStrength}
                onChange={(e) => onRedactionStrengthChange(Number(e.target.value))}
                className="ice-slider"
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--ink-2)]">常用区域一键快捷打码</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!activeDoc}
                  onClick={() => onQuickRedact('id-tail')}
                  className="btn-apple-glass h-9 rounded-xl px-3 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--brand)]" />
                  遮挡身份证号尾段
                </button>
                <button
                  type="button"
                  disabled={!activeDoc}
                  onClick={() => onQuickRedact('address')}
                  className="btn-apple-glass h-9 rounded-xl px-3 text-xs"
                >
                  <Eraser className="h-3.5 w-3.5 text-[var(--brand)]" />
                  遮挡家庭详细住址
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--ink-2)]">
                  当前页已添加打码（{activeDoc?.redactions.length ?? 0} 处）
                </span>
                {(activeDoc?.redactions.length ?? 0) > 0 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={onUndoRedaction}
                      className="btn-apple-subtle rounded-full px-2 py-0.5 text-[11px]"
                    >
                      <Undo2 className="h-3 w-3" />
                      撤销
                    </button>
                    <button
                      type="button"
                      onClick={onClearRedactions}
                      className="btn-apple-subtle rounded-full px-2 py-0.5 text-[11px]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      清空
                    </button>
                  </div>
                )}
              </div>

              {(activeDoc?.redactions.length ?? 0) === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--glass-border-strong)] p-3.5 text-center text-xs text-[var(--ink-3)]">
                  暂未添加打码区域；在左侧图片上按住鼠标/手指拖动即可框选。
                </div>
              ) : (
                <div className="max-h-[156px] space-y-1.5 overflow-y-auto pr-1">
                  {activeDoc?.redactions.map((box, i) => (
                    <div
                      key={box.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--glass-border)] bg-[var(--glass-pill)] px-3 py-2 text-xs"
                    >
                      <span className="truncate text-[var(--ink-1)]">
                        #{i + 1} {box.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveRedaction(box.id)}
                        className="rounded-full p-1 text-[var(--ink-3)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-ink)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= A4 1:1 PDF TAB ================= */}
        {activeTab === 'a4-pdf' && (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-1)]">
                  1:1 物理真实尺寸拼 A4 PDF
                </h3>
                <p className="text-[11.5px] text-[var(--ink-3)]">
                  支持身份证、驾驶证、护照 1:1 排布及营业执照满版 A4，绝不拉伸变形
                </p>
              </div>
              <IceTooltip content="A4 纸物理尺寸为 210 × 297 mm。导出 PDF 采用 PostScript 精确点距（72 pt / 25.4 mm），打印时选「100% 实际大小」即可分毫不差；底部说明也会同步嵌入 PDF 文件。">
                <span className="btn-apple-subtle h-7 w-7 rounded-full p-0">
                  <Info className="h-4 w-4 text-[var(--brand)]" />
                </span>
              </IceTooltip>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'id-pair', title: '正反面上下同页', desc: '一页出正反两面' },
                  { id: 'single-card', title: '单卡居中 1:1', desc: '每页单张标准尺寸' },
                  { id: 'grid-2x2', title: '户口本 2×2 四宫格', desc: '每页 4 张自动分页' },
                  { id: 'full-page', title: '营业执照/证书满版', desc: 'A4 留白自适应铺满' },
                ] as Array<{ id: A4LayoutMode; title: string; desc: string }>
              ).map((m) => {
                const active = a4Config.layout === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onA4Change({ layout: m.id })}
                    className="flex items-start gap-2 rounded-2xl border p-2.5 text-left transition-all active:scale-[0.98]"
                    style={{
                      borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                      background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                    }}
                  >
                    <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[var(--ink-1)]">
                        {m.title}
                      </div>
                      <div className="mt-0.5 truncate text-[10.5px] text-[var(--ink-3)]">
                        {m.desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {(a4Config.layout === 'id-pair' || a4Config.layout === 'single-card') && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[var(--ink-2)]">物理证件尺寸标准</div>
                <div className="grid grid-cols-1 gap-1.5">
                  {A4_PHYSICAL_SPECS.map((sp) => {
                    const active = a4Config.cardSpec === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onA4Change({ cardSpec: sp.id })}
                        className="flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.99]"
                        style={{
                          borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                          background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                        }}
                      >
                        <span className="text-xs font-semibold text-[var(--ink-1)]">{sp.label}</span>
                        <span className="text-[10.5px] tabular-nums text-[var(--ink-3)]">
                          {sp.sublabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2.5 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-pill)] p-3.5">
              {(a4Config.layout === 'id-pair' || a4Config.layout === 'single-card') && (
                <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--ink-1)]">
                  <span>竖拍卡片自动旋转 90°（防拉伸变形）</span>
                  <input
                    type="checkbox"
                    checked={a4Config.autoRotatePortrait}
                    onChange={(e) => onA4Change({ autoRotatePortrait: e.target.checked })}
                    className="h-4 w-4 accent-[var(--brand)]"
                  />
                </label>
              )}

              <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--ink-1)]">
                <span>黑白复印增强模式（模拟打印店清晰灰度）</span>
                <input
                  type="checkbox"
                  checked={a4Config.grayscalePhotocopy}
                  onChange={(e) => onA4Change({ grayscalePhotocopy: e.target.checked })}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--ink-1)]">
                <span>显示四角微细裁切对齐刻度线</span>
                <input
                  type="checkbox"
                  checked={a4Config.showCutGuides}
                  onChange={(e) => onA4Change({ showCutGuides: e.target.checked })}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--ink-1)]">
                <span>PDF 页面底部嵌入中文提示注释</span>
                <input
                  type="checkbox"
                  checked={a4Config.showFooterNote}
                  onChange={(e) => onA4Change({ showFooterNote: e.target.checked })}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
              </label>

              {a4Config.showFooterNote && (
                <input
                  type="text"
                  aria-label="PDF 底部注释文案"
                  value={a4Config.footerText}
                  onChange={(e) => onA4Change({ footerText: e.target.value })}
                  placeholder="输入打印页脚说明..."
                  className="ice-well h-8 w-full rounded-lg px-2.5 text-xs text-[var(--ink-1)] outline-none focus:border-[var(--brand)]"
                />
              )}
            </div>
          </>
        )}

        {/* ================= COMPRESS / ID PHOTO SPEC TAB ================= */}
        {activeTab === 'compress' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink-1)]">
                  目标 KB 二分精确压缩与裁切
                </h3>
                <p className="text-[11.5px] text-[var(--ink-3)]">
                  大分辨率原图智能优先保清晰度缩放，告别模糊马赛克
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--ink-2)]">
                <input
                  type="checkbox"
                  checked={compress.enabled}
                  onChange={(e) => onCompressChange({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
                <span>限体积</span>
              </label>
            </div>

            <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-pill)] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--ink-2)]">体积上限目标</span>
                <span className="font-semibold tabular-nums text-[var(--brand-ink)]">
                  {compress.enabled ? `≤ ${compress.targetKb} KB` : '不限体积（高质量）'}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {[30, 50, 100, 200, 500].map((kb) => {
                  const active = compress.enabled && compress.targetKb === kb;
                  return (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => onCompressChange({ enabled: true, targetKb: kb })}
                      className="rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-all active:scale-95"
                      style={{
                        borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                        background: active ? 'var(--brand-soft)' : 'transparent',
                        color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
                      }}
                    >
                      {kb} KB
                    </button>
                  );
                })}
              </div>

              <input
                type="range"
                min={15}
                max={800}
                step={5}
                value={compress.targetKb}
                onChange={(e) =>
                  onCompressChange({ enabled: true, targetKb: Number(e.target.value) })
                }
                className="ice-slider mt-3"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--ink-2)]">输出格式</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'image/jpeg', label: 'JPG（政务兼容）' },
                      { id: 'image/webp', label: 'WebP（高压缩）' },
                      { id: 'image/png', label: 'PNG（保留透明）' },
                    ] as Array<{ id: ExportImageFormat; label: string }>
                  ).map((fmt) => {
                    const active = compress.format === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => onCompressChange({ format: fmt.id })}
                        className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-all"
                        style={{
                          borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                          background: active ? 'var(--brand-soft)' : 'transparent',
                          color: active ? 'var(--brand-ink)' : 'var(--ink-2)',
                        }}
                      >
                        {fmt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-medium text-[var(--ink-2)]">
                标准证件照尺寸规格（自动居中无拉伸裁切）
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {COMPRESS_SPECS.map((spec) => {
                  const active = compress.specId === spec.id;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() =>
                        onCompressChange({
                          specId: spec.id,
                          targetKb:
                            spec.id === 'original' ? compress.targetKb : spec.recommendedKb,
                        })
                      }
                      className="rounded-xl border px-2.5 py-2 text-left transition-all active:scale-95"
                      style={{
                        borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                        background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                      }}
                    >
                      <div className="text-xs font-semibold text-[var(--ink-1)]">{spec.label}</div>
                      <div className="truncate text-[10.5px] text-[var(--ink-3)]">
                        {spec.sublabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              {compress.specId === 'custom' && (
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <label className="text-[11px] text-[var(--ink-2)]">
                    宽度 (px)
                    <input
                      type="number"
                      min={64}
                      max={4096}
                      value={compress.customWidth}
                      onChange={(e) =>
                        onCompressChange({ customWidth: Number(e.target.value) || 800 })
                      }
                      className="ice-well mt-1 h-8 w-full rounded-lg px-2.5 text-xs tabular-nums text-[var(--ink-1)]"
                    />
                  </label>
                  <label className="text-[11px] text-[var(--ink-2)]">
                    高度 (px)
                    <input
                      type="number"
                      min={64}
                      max={4096}
                      value={compress.customHeight}
                      onChange={(e) =>
                        onCompressChange({ customHeight: Number(e.target.value) || 600 })
                      }
                      className="ice-well mt-1 h-8 w-full rounded-lg px-2.5 text-xs tabular-nums text-[var(--ink-1)]"
                    />
                  </label>
                </div>
              )}
            </div>
          </>
        )}

        {/* ================= EXIF AUDIT & ENCRYPTED VAULT TAB ================= */}
        {activeTab === 'exif' && (
          <>
            <div>
              <h3 className="text-sm font-semibold text-[var(--ink-1)]">
                隐私元数据清零与本地加密归档
              </h3>
              <p className="text-[11.5px] text-[var(--ink-3)]">
                自动剥离 GPS 定位、设备序列号、用户备注与软件指纹；支持 AES-256-GCM 离线加密档案
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-center">
                <div className="text-lg font-bold tabular-nums text-[var(--danger-ink)]">
                  <NumberFlow value={exifSummary.high} />
                </div>
                <div className="text-[11px] text-[var(--danger-ink)]">高危隐私项</div>
              </div>
              <div className="rounded-2xl border border-[var(--warn-border)] bg-[var(--warn-bg)] p-3 text-center">
                <div className="text-lg font-bold tabular-nums text-[var(--warn-ink)]">
                  <NumberFlow value={exifSummary.medium} />
                </div>
                <div className="text-[11px] text-[var(--warn-ink)]">设备/时间指纹</div>
              </div>
              <div className="rounded-2xl border border-[var(--ok-border)] bg-[var(--ok-bg)] p-3 text-center">
                <div className="text-lg font-bold tabular-nums text-[var(--ok-ink)]">0</div>
                <div className="text-[11px] text-[var(--ok-ink)]">导出后残留项</div>
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-pill)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-1)]">
                <Lock className="h-3.5 w-3.5 text-[var(--brand)]" />
                <span>.idsafe 离线加密备份包（AES-256-GCM）</span>
              </div>
              <p className="text-[11.5px] leading-relaxed text-[var(--ink-3)]">
                将当前队列中的多页证件、旋转裁切、打码框与水印参数用 6 位 PIN 在本地加密打包，适合安全留档或跨设备离线迁移。
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={docCount === 0}
                  onClick={onOpenVaultExport}
                  className="btn-apple-glass h-9 rounded-xl px-3 text-xs"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand)]" />
                  加密导出 .idsafe
                </button>
                <button
                  type="button"
                  onClick={onOpenVaultImport}
                  className="btn-apple-glass h-9 rounded-xl px-3 text-xs"
                >
                  <FileKey2 className="h-3.5 w-3.5 text-[var(--brand)]" />
                  解密导入 .idsafe
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ================= LIVE METRICS & TACTILE EXPORT DOCK ================= */}
      <div className="mt-6 space-y-2.5 border-t border-[var(--glass-border)] pt-4">
        <div className="flex items-center justify-between rounded-2xl border border-[var(--glass-border)] bg-[var(--glass-well)] px-3.5 py-2.5 text-xs">
          <div>
            <div className="text-[11px] text-[var(--ink-3)]">本机实时实测输出体积</div>
            <div className="mt-0.5 flex items-baseline gap-1.5 font-semibold tabular-nums text-[var(--ink-1)]">
              {activeDoc ? (
                <>
                  <NumberFlow value={estimatedOutputKb} format={{ maximumFractionDigits: 1 }} />
                  <span>KB</span>
                  {savedPct > 0 && (
                    <span className="rounded-full bg-[var(--ok-bg)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ok-ink)]">
                      -<NumberFlow value={savedPct} />%
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[var(--ink-3)]">--</span>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[var(--ink-3)]">原图 / 编码质量</div>
            <div className="mt-0.5 tabular-nums text-[11.5px] font-medium text-[var(--ink-2)]">
              {originalKb > 0
                ? `${originalKb} KB · ${compress.format === 'image/png' ? 'PNG 无损' : `Q${estimatedQualityPct}%`}`
                : '--'}
            </div>
          </div>
        </div>

        {activeDoc && compress.enabled && !estimatedHitTarget && (
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-1.5 text-[11px] text-[var(--warn-ink)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>
              当前固定尺寸下最小约 {estimatedOutputKb} KB（高于 {compress.targetKb} KB 目标），可切换 WebP 或放宽目标上限。
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!activeDoc || exportingImage}
            onClick={onExportImage}
            className="btn-apple-primary h-11 rounded-full px-4 text-xs sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{exportingImage ? '正在净图...' : '导出纯净图片'}</span>
          </button>

          <button
            type="button"
            disabled={docCount === 0 || exportingPdf}
            onClick={onExportPdf}
            className="btn-apple-glass h-11 rounded-full px-4 text-xs sm:text-sm"
          >
            {activeTab === 'a4-pdf' ? (
              <Printer className="h-4 w-4 shrink-0 text-[var(--brand)]" />
            ) : (
              <FileText className="h-4 w-4 shrink-0 text-[var(--brand)]" />
            )}
            <span>{exportingPdf ? '拼版中...' : '导出 1:1 A4'}</span>
          </button>
        </div>

        {docCount > 1 && (
          <button
            type="button"
            disabled={exportingBatch}
            onClick={onExportBatchImages}
            className="btn-apple-subtle h-9 w-full rounded-full border border-[var(--glass-border)] bg-[var(--glass-pill)] text-xs"
          >
            <FolderDown className="h-3.5 w-3.5 text-[var(--brand)]" />
            <span>
              {exportingBatch ? '正在逐页净图导出...' : `批量导出全部 ${docCount} 页纯净图片`}
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}
