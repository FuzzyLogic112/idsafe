import { useCallback, useEffect, useMemo, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { motion } from 'motion/react';
import { Toaster, toast } from 'sonner';
import {
  Command as CommandIcon,
  Eraser,
  FileSpreadsheet,
  Lock,
  Printer,
  Scale,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
} from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import { DocumentStage } from './components/DocumentStage';
import { ExifAuditTable } from './components/ExifAuditTable';
import { ImportDropzone } from './components/ImportDropzone';
import { InspectorPanel } from './components/InspectorPanel';
import { PinVaultModal, type PinModalMode } from './components/PinVaultModal';
import { SortableDocQueue } from './components/SortableDocQueue';
import { ThemeStudioPopover } from './components/ThemeStudioPopover';
import { generateA4PdfBytes } from './core/a4PdfLayout';
import { createFictionalDemoPair } from './core/demoSampleGenerator';
import {
  inspectImageExif,
  summarizeExifRisks,
  verifyOutputZeroExif,
} from './core/exifAudit';
import { saveMultiPlatformFile } from './core/exportHelper';
import {
  DEFAULT_A4_CONFIG,
  DEFAULT_COMPRESS_CONFIG,
  THEME_PRESETS,
  addDaysYmd,
  createDefaultWatermarkConfig,
} from './core/presets';
import {
  exportCleanImage,
  loadHtmlImage,
  renderDocForPdfBytes,
  renderFooterNotePngBytes,
} from './core/renderPipeline';
import type {
  A4Config,
  CompressConfig,
  CompressSpecId,
  DocCropRect,
  DocItem,
  DocRole,
  DocRotation,
  RedactionBox,
  RedactionStyle,
  ThemePresetId,
  WatermarkConfig,
  WatermarkPreset,
  WorkspaceTab,
} from './types';

const STORAGE_THEME_KEY = 'idsafe.theme.v1';
const STORAGE_ACCENT_KEY = 'idsafe.accent.v1';

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof Stamp }> = [
  { id: 'watermark', label: '防盗水印', icon: Stamp },
  { id: 'redact', label: '隐私打码', icon: Eraser },
  { id: 'a4-pdf', label: '1:1 拼 A4', icon: Printer },
  { id: 'compress', label: '精确压 KB', icon: Scale },
  { id: 'exif', label: 'EXIF 审计', icon: FileSpreadsheet },
];

export function App() {
  const [themePreset, setThemePreset] = useState<ThemePresetId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY) as ThemePresetId | null;
      return saved && THEME_PRESETS.some((t) => t.id === saved) ? saved : 'glacier-frost';
    } catch {
      return 'glacier-frost';
    }
  });

  const [customAccent, setCustomAccent] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_ACCENT_KEY);
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('watermark');
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [watermark, setWatermark] = useState<WatermarkConfig>(() =>
    createDefaultWatermarkConfig()
  );
  const [compress, setCompress] = useState<CompressConfig>(DEFAULT_COMPRESS_CONFIG);
  const [a4Config, setA4Config] = useState<A4Config>(DEFAULT_A4_CONFIG);
  const [redactionStyle, setRedactionStyle] = useState<RedactionStyle>('frosted');
  const [redactionStrength, setRedactionStrength] = useState<number>(12);

  // Modals & Lock State
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<PinModalMode>('screen-lock');
  const [isScreenLocked, setIsScreenLocked] = useState(false);
  const [activeLockPin, setActiveLockPin] = useState<string | null>(null);

  // Live Real Export Estimation & Busy State
  const [estimatedOutputKb, setEstimatedOutputKb] = useState(0);
  const [estimatedQualityPct, setEstimatedQualityPct] = useState(92);
  const [estimatedHitTarget, setEstimatedHitTarget] = useState(true);
  const [exportingImage, setExportingImage] = useState(false);
  const [exportingBatch, setExportingBatch] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const activeThemeMeta = useMemo(
    () => THEME_PRESETS.find((t) => t.id === themePreset) ?? THEME_PRESETS[0],
    [themePreset]
  );

  // Sync theme attributes to root
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.preset = themePreset;
    if (customAccent) {
      root.style.setProperty('--brand', customAccent);
    } else {
      root.style.removeProperty('--brand');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, themePreset);
      if (customAccent) localStorage.setItem(STORAGE_ACCENT_KEY, customAccent);
      else localStorage.removeItem(STORAGE_ACCENT_KEY);
    } catch {
      // ignore storage quota
    }
  }, [themePreset, customAccent]);

  const loadDemoSamples = useCallback((notify = true) => {
    const demoDocs = createFictionalDemoPair();
    setDocs(demoDocs);
    setActiveDocId(demoDocs[0]?.id ?? null);
    if (notify) {
      toast.success('已载入虚构示例身份证正反面（含模拟 GPS/设备 EXIF）', {
        description: '随时拖入或粘贴你的真实照片即可替换，100% 本地处理',
      });
    }
  }, []);

  useEffect(() => {
    loadDemoSamples(false);
  }, [loadDemoSamples]);

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) ?? docs[0] ?? null,
    [docs, activeDocId]
  );

  // Handle real local files from react-dropzone or Ctrl+V clipboard paste
  const importLocalFiles = useCallback(async (files: File[]) => {
    const imageFiles = files.filter(
      (f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(f.name)
    );
    if (imageFiles.length === 0) {
      toast.error('请拖入 JPG、PNG 或 WebP 格式的图片文件');
      return;
    }

    const imported: DocItem[] = [];
    let totalHighRisk = 0;
    let skippedCount = 0;

    for (const file of imageFiles) {
      try {
        const buffer = await file.arrayBuffer();
        const findings = await inspectImageExif(buffer);

        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('读取本地文件失败'));
          reader.readAsDataURL(file);
        });

        const img = await loadHtmlImage(dataUrl);
        totalHighRisk += findings.filter((f) => f.severity === 'high').length;

        // Assign role by SUCCESSFUL imported index (never affected by skipped corrupt files!)
        const validIndex = imported.length;
        const role: DocRole = validIndex === 0 ? 'front' : validIndex === 1 ? 'back' : 'page';

        imported.push({
          id: `doc-${Date.now().toString(36)}-${validIndex}-${Math.random().toString(36).slice(2, 5)}`,
          name: file.name || `粘贴图片-${validIndex + 1}.png`,
          role,
          originalUrl: dataUrl,
          originalBytes: file.size,
          mimeType: file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'),
          width: img.naturalWidth || 1000,
          height: img.naturalHeight || 640,
          rotation: 0,
          crop: null,
          exifFindings: findings,
          redactions: [],
          isDemo: false,
        });
      } catch {
        skippedCount += 1;
        toast.error(`无法解码 ${file.name}（文件可能已损坏或非有效图片），已自动跳过`);
      }
    }

    if (imported.length === 0) return;

    setDocs((prev) => {
      const onlyDemo = prev.length > 0 && prev.every((d) => d.isDemo);
      if (onlyDemo || prev.length === 0) {
        return imported;
      }
      // Appending to existing real docs: label newly appended items cleanly
      const baseCount = prev.length;
      const adjusted = imported.map((doc, idx) => ({
        ...doc,
        role:
          baseCount + idx === 0
            ? ('front' as DocRole)
            : baseCount + idx === 1
              ? ('back' as DocRole)
              : ('page' as DocRole),
      }));
      return [...prev, ...adjusted];
    });
    setActiveDocId(imported[0].id);

    const skippedNote = skippedCount > 0 ? `（已跳过 ${skippedCount} 个损坏文件）` : '';
    if (totalHighRisk > 0) {
      toast.warning(
        `已本机导入 ${imported.length} 张图片${skippedNote}，检出 ${totalHighRisk} 项高危 GPS/硬件/备注隐私`,
        {
          description: '导出时将自动经像素重编码彻底剥离，确保 0 残留',
        }
      );
    } else {
      toast.success(`已本机导入 ${imported.length} 张图片${skippedNote}（未联网上传）`);
    }
  }, []);

  // Global clipboard image paste support + Ctrl+Z undo in Redact tab
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isScreenLocked) return;
      const items = Array.from(e.clipboardData?.items ?? []);
      const files = items
        .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
        .map((it) => it.getAsFile())
        .filter((f): f is File => Boolean(f));
      if (files.length > 0) {
        void importLocalFiles(files);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !isScreenLocked &&
        activeTab === 'redact' &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'z'
      ) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        setDocs((prev) =>
          prev.map((d) =>
            d.id === activeDoc?.id && d.redactions.length > 0
              ? { ...d, redactions: d.redactions.slice(0, -1) }
              : d
          )
        );
      }
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [importLocalFiles, isScreenLocked, activeTab, activeDoc?.id]);

  // Debounced real local size calculation (fast even on 12MP–48MP smartphone photos!)
  useEffect(() => {
    if (!activeDoc) {
      setEstimatedOutputKb(0);
      setEstimatedHitTarget(true);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await exportCleanImage(activeDoc, watermark, compress);
        if (!cancelled) {
          setEstimatedOutputKb(Number((res.bytes / 1024).toFixed(1)));
          setEstimatedQualityPct(Math.round(res.quality * 100));
          setEstimatedHitTarget(res.hitTarget);
        }
      } catch {
        // ignore transient estimation errors
      }
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeDoc, watermark, compress]);

  const applyWatermarkPreset = useCallback((preset: WatermarkPreset) => {
    setWatermark((prev) => ({
      ...prev,
      enabled: true,
      purpose: preset.purpose,
      pattern: preset.pattern,
      angle: preset.angle,
      opacity: preset.opacity,
      density: preset.density,
      color: preset.color,
      expiryDate: addDaysYmd(new Date(), preset.daysValid),
    }));
    toast.success(`已切换「${preset.title}」防盗水印模板`);
  }, []);

  const handleRotateDoc = useCallback((docId: string) => {
    setDocs((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const nextRot = (((d.rotation ?? 0) + 90) % 360) as DocRotation;
        return { ...d, rotation: nextRot, crop: null };
      })
    );
    toast.info('已顺时针旋转 90°');
  }, []);

  const handleSetDocCrop = useCallback((docId: string, crop: DocCropRect | null) => {
    setDocs((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, crop } : d))
    );
    toast.success(crop ? '已裁切聚焦证件边缘（非破坏性，随时可复原）' : '已复原完整原图画面');
  }, []);

  const handleAddRedaction = useCallback(
    (box: RedactionBox) => {
      if (!activeDoc) return;
      setDocs((prev) =>
        prev.map((d) =>
          d.id === activeDoc.id ? { ...d, redactions: [...d.redactions, box] } : d
        )
      );
      toast.success(`已添加「${box.label}」脱敏区`);
    },
    [activeDoc]
  );

  const handleUndoRedaction = useCallback(() => {
    if (!activeDoc || activeDoc.redactions.length === 0) return;
    setDocs((prev) =>
      prev.map((d) =>
        d.id === activeDoc.id ? { ...d, redactions: d.redactions.slice(0, -1) } : d
      )
    );
    toast.info('已撤销最后一个打码区域');
  }, [activeDoc]);

  const handleRemoveRedaction = useCallback(
    (boxId: string) => {
      if (!activeDoc) return;
      setDocs((prev) =>
        prev.map((d) =>
          d.id === activeDoc.id
            ? { ...d, redactions: d.redactions.filter((b) => b.id !== boxId) }
            : d
        )
      );
    },
    [activeDoc]
  );

  const handleQuickRedact = useCallback(
    (kind: 'id-tail' | 'address') => {
      if (!activeDoc) return;
      const box: RedactionBox =
        kind === 'id-tail'
          ? {
              id: `red-quick-${Date.now().toString(36)}`,
              x: 0.44,
              y: 0.81,
              w: 0.24,
              h: 0.09,
              style: redactionStyle,
              strength: redactionStrength,
              label: '身份证号尾段脱敏',
            }
          : {
              id: `red-quick-${Date.now().toString(36)}`,
              x: 0.15,
              y: 0.47,
              w: 0.48,
              h: 0.15,
              style: redactionStyle,
              strength: redactionStrength,
              label: '详细住址脱敏',
            };
      handleAddRedaction(box);
    },
    [activeDoc, redactionStyle, redactionStrength, handleAddRedaction]
  );

  const formatExt = (fmt: CompressConfig['format']) =>
    fmt === 'image/png' ? 'png' : fmt === 'image/webp' ? 'webp' : 'jpg';

  const handleExportImage = useCallback(async () => {
    if (!activeDoc) return;
    setExportingImage(true);
    try {
      const output = await exportCleanImage(activeDoc, watermark, compress);
      const exifCheck = await verifyOutputZeroExif(output.blob);
      const ext = formatExt(compress.format);
      const baseName = activeDoc.name.replace(/\.[^.]+$/, '');
      const filename = `${baseName}-证照盾纯净版.${ext}`;
      const status = await saveMultiPlatformFile(output.blob, filename, '保存证照盾纯净图片');

      if (status !== 'cancelled') {
        setDocs((prev) =>
          prev.map((d) =>
            d.id === activeDoc.id ? { ...d, exifStrippedVerified: exifCheck.clean } : d
          )
        );
        const kb = (output.bytes / 1024).toFixed(1);
        const qualityLabel =
          compress.format === 'image/png' ? 'PNG 无损' : `质量 ${Math.round(output.quality * 100)}%`;

        if (compress.enabled && !output.hitTarget) {
          toast.warning(`已导出纯净图片（${kb} KB · 略超 ${compress.targetKb} KB 目标）`, {
            description: `尺寸 ${output.width}×${output.height} · ${qualityLabel} · 复检剩余元数据 ${exifCheck.remainingCount} 项`,
          });
        } else {
          toast.success(`纯净图片已导出（${kb} KB · 0 EXIF 残留）`, {
            description: `尺寸 ${output.width}×${output.height} · ${qualityLabel} · 复检剩余元数据 ${exifCheck.remainingCount} 项`,
          });
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '导出图片失败');
    } finally {
      setExportingImage(false);
    }
  }, [activeDoc, watermark, compress]);

  const handleExportBatchImages = useCallback(async () => {
    if (docs.length === 0) return;
    setExportingBatch(true);
    let exportedCount = 0;
    try {
      const ext = formatExt(compress.format);
      for (let i = 0; i < docs.length; i += 1) {
        const doc = docs[i];
        const output = await exportCleanImage(doc, watermark, compress);
        const exifCheck = await verifyOutputZeroExif(output.blob);
        const baseName = doc.name.replace(/\.[^.]+$/, '');
        const filename = `${String(i + 1).padStart(2, '0')}-${baseName}-证照盾纯净版.${ext}`;
        const status = await saveMultiPlatformFile(output.blob, filename, `保存第 ${i + 1} 页净图`);
        if (status === 'cancelled') break;
        exportedCount += 1;
        setDocs((prev) =>
          prev.map((d) =>
            d.id === doc.id ? { ...d, exifStrippedVerified: exifCheck.clean } : d
          )
        );
        // Small gap so browsers do not throttle rapid sequential downloads
        await new Promise((r) => window.setTimeout(r, 180));
      }
      if (exportedCount > 0) {
        toast.success(`批量导出完成：已输出 ${exportedCount} 页纯净图片（0 EXIF / 0 GPS）`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '批量导出中断');
    } finally {
      setExportingBatch(false);
    }
  }, [docs, watermark, compress]);

  const handleExportPdf = useCallback(async () => {
    if (docs.length === 0) return;
    setExportingPdf(true);
    try {
      const pdfImages = [];
      for (const doc of docs) {
        pdfImages.push(
          await renderDocForPdfBytes(doc, watermark, a4Config.grayscalePhotocopy)
        );
      }
      const footerPng = a4Config.showFooterNote
        ? await renderFooterNotePngBytes(a4Config.footerText)
        : null;
      const pdfBytes = await generateA4PdfBytes(pdfImages, a4Config, footerPng);
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      const stamp = new Date().toISOString().slice(0, 10);
      const status = await saveMultiPlatformFile(
        blob,
        `证照盾-1比1打印A4-${stamp}.pdf`,
        '保存 1:1 真实物理尺寸 A4 PDF'
      );
      if (status !== 'cancelled') {
        toast.success(`1:1 A4 打印 PDF 已导出（${(pdfBytes.byteLength / 1024).toFixed(1)} KB）`, {
          description: '打印时请选择「100% 实际大小」，物理尺寸分毫不差且不含个人元数据',
        });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '生成 A4 PDF 失败');
    } finally {
      setExportingPdf(false);
    }
  }, [docs, watermark, a4Config]);

  const handleToggleRole = useCallback((id: string) => {
    const order: DocRole[] = ['front', 'back', 'page'];
    setDocs((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const nextRole = order[(order.indexOf(d.role) + 1) % order.length];
        return { ...d, role: nextRole };
      })
    );
  }, []);

  const handleDeleteDoc = useCallback(
    (id: string) => {
      setDocs((prev) => {
        const next = prev.filter((d) => d.id !== id);
        if (activeDocId === id) {
          setActiveDocId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeDocId]
  );

  const totalExifRisks = useMemo(
    () => docs.reduce((sum, d) => sum + d.exifFindings.length, 0),
    [docs]
  );
  const activeExifSummary = useMemo(
    () => summarizeExifRisks(activeDoc?.exifFindings ?? []),
    [activeDoc]
  );

  return (
    <div className="relative min-h-screen pb-10">
      <div className="ice-mist-backdrop" />
      <div className="ice-frost-grain" />

      <Toaster
        position="top-center"
        theme={activeThemeMeta.mode}
        richColors
        toastOptions={{
          style: {
            backdropFilter: 'blur(24px) saturate(180%)',
            borderRadius: '18px',
          },
        }}
      />

      {/* Main Content Container (Blurred when Privacy Lock is engaged) */}
      <div
        className={`mx-auto max-w-[1280px] px-4 pt-4 transition-all duration-300 sm:px-6 sm:pt-5 ${
          isScreenLocked ? 'pointer-events-none select-none blur-2xl' : ''
        }`}
      >
        {/* ================= TOP GLASS NAVIGATION BAR ================= */}
        <header className="ice-surface flex flex-wrap items-center justify-between gap-3 rounded-[24px] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-md"
              style={{
                background:
                  'linear-gradient(155deg, color-mix(in srgb, var(--brand) 82%, #ffffff), var(--brand))',
                boxShadow: '0 6px 16px -4px color-mix(in srgb, var(--brand) 60%, transparent)',
              }}
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-[var(--ink-1)] sm:text-[17px]">
                  证照盾
                </h1>
                <span className="text-xs font-medium text-[var(--ink-3)]">IDSafe</span>
                <span className="hidden items-center gap-1 rounded-full border border-[var(--ok-border)] bg-[var(--ok-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--ok-ink)] md:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok-ink)]" />
                  100% 本地离线 · 零上传
                </span>
              </div>
              <p className="hidden text-[11.5px] text-[var(--ink-3)] sm:block">
                防盗水印 · 旋转裁边 · EXIF/GPS 隐私清零 · 局部打码 · 1:1 A4 拼版 · 目标 KB 精确压缩
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdkOpen(true)}
              className="btn-apple-glass h-9 rounded-full px-3 text-xs"
            >
              <CommandIcon className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span className="hidden md:inline">快捷指令 / 模板</span>
              <kbd className="rounded-md border border-[var(--glass-border-strong)] bg-[var(--glass-well)] px-1.5 py-0.5 text-[10px] text-[var(--ink-3)]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                setPinModalMode('screen-lock');
                setPinModalOpen(true);
              }}
              className="btn-apple-glass h-9 rounded-full px-3 text-xs"
            >
              <Lock className="h-3.5 w-3.5 text-[var(--brand)]" />
              <span className="hidden sm:inline">防窥锁屏</span>
            </button>

            <ThemeStudioPopover
              preset={themePreset}
              customAccent={customAccent}
              onPresetChange={setThemePreset}
              onAccentChange={setCustomAccent}
            />
          </div>
        </header>

        {/* ================= SEGMENTED CONTROL + COMPACT METRICS RIBBON ================= */}
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav
            aria-label="核心功能切换"
            className="ice-surface inline-flex items-center gap-1 overflow-x-auto rounded-full p-1.5"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:px-4"
                  style={{ color: active ? 'var(--ink-1)' : 'var(--ink-2)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="idsafe-active-tab-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-full border border-[var(--glass-border-strong)] bg-[var(--glass-card-strong)] shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5 text-[var(--brand)]" />
                  <span className="relative z-10">{tab.label}</span>
                  {tab.id === 'exif' && activeExifSummary.total > 0 && (
                    <span
                      className="relative z-10 rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums"
                      style={{
                        background:
                          activeExifSummary.high > 0 ? 'var(--danger-bg)' : 'var(--warn-bg)',
                        color:
                          activeExifSummary.high > 0 ? 'var(--danger-ink)' : 'var(--warn-ink)',
                      }}
                    >
                      {activeExifSummary.total}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Compact Animated Metrics Ribbon (@number-flow/react) */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="ice-surface flex items-center gap-2.5 rounded-full px-3.5 py-1.5 text-xs">
              <span className="text-[var(--ink-3)]">待清零隐私项</span>
              <span className="font-bold tabular-nums text-[var(--danger-ink)]">
                <NumberFlow value={totalExifRisks} />
              </span>
              <span className="text-[var(--ink-3)]">→</span>
              <span className="font-bold tabular-nums text-[var(--ok-ink)]">0</span>
            </div>

            <div className="ice-surface flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs">
              <span className="text-[var(--ink-3)]">导出预估</span>
              <span className="font-bold tabular-nums text-[var(--ink-1)]">
                {activeDoc ? (
                  <>
                    <NumberFlow value={estimatedOutputKb} format={{ maximumFractionDigits: 1 }} /> KB
                  </>
                ) : (
                  '--'
                )}
              </span>
            </div>

            {docs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDocs([]);
                  setActiveDocId(null);
                  toast.info('已清空当前工作台，内存图片已释放');
                }}
                className="btn-apple-subtle h-8 rounded-full px-3 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空</span>
              </button>
            )}
          </div>
        </div>

        {/* ================= MAIN WORKSPACE GRID ================= */}
        <main className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* Left Stage Column */}
          <section className="flex min-w-0 flex-col gap-4">
            {docs.length === 0 || !activeDoc ? (
              <ImportDropzone
                onFilesAccepted={(files) => void importLocalFiles(files)}
                onLoadDemo={() => loadDemoSamples(true)}
                onOpenVaultImport={() => {
                  setPinModalMode('vault-import');
                  setPinModalOpen(true);
                }}
              />
            ) : activeTab === 'exif' ? (
              <div className="ice-surface rounded-[28px] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--ink-1)]">
                      EXIF / GPS 隐私元数据透视审计表
                    </h2>
                    <p className="text-xs text-[var(--ink-3)]">
                      当前检测文件：{activeDoc.name}（点击表头可按风险等级排序，支持实时关键词筛选）
                    </p>
                  </div>
                  {activeDoc.isDemo && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-ink)]">
                      <Sparkles className="h-3 w-3" />
                      演示样卡模拟 EXIF 数据
                    </span>
                  )}
                </div>
                <ExifAuditTable
                  findings={activeDoc.exifFindings}
                  verifiedStripped={activeDoc.exifStrippedVerified}
                />
              </div>
            ) : (
              <DocumentStage
                docs={docs}
                activeDoc={activeDoc}
                activeTab={activeTab}
                watermark={watermark}
                a4Config={a4Config}
                redactionStyle={redactionStyle}
                redactionStrength={redactionStrength}
                preserveAlphaPreview={compress.format === 'image/png' || compress.format === 'image/webp'}
                onAddRedaction={handleAddRedaction}
                onRemoveRedaction={handleRemoveRedaction}
                onRotateDoc={handleRotateDoc}
                onSetDocCrop={handleSetDocCrop}
              />
            )}

            {docs.length > 0 && (
              <SortableDocQueue
                docs={docs}
                activeId={activeDoc?.id ?? null}
                onSelect={setActiveDocId}
                onReorder={setDocs}
                onDelete={handleDeleteDoc}
                onToggleRole={handleToggleRole}
                onDropFiles={(files) => void importLocalFiles(files)}
              />
            )}
          </section>

          {/* Right Inspector Panel */}
          <InspectorPanel
            activeTab={activeTab}
            activeDoc={activeDoc}
            docCount={docs.length}
            watermark={watermark}
            compress={compress}
            a4Config={a4Config}
            redactionStyle={redactionStyle}
            redactionStrength={redactionStrength}
            estimatedOutputKb={estimatedOutputKb}
            estimatedQualityPct={estimatedQualityPct}
            estimatedHitTarget={estimatedHitTarget}
            exportingImage={exportingImage}
            exportingBatch={exportingBatch}
            exportingPdf={exportingPdf}
            onWatermarkChange={(patch) =>
              setWatermark((prev) => ({ ...prev, ...patch }))
            }
            onApplyWatermarkPreset={applyWatermarkPreset}
            onCompressChange={(patch) =>
              setCompress((prev) => ({ ...prev, ...patch }))
            }
            onA4Change={(patch) => setA4Config((prev) => ({ ...prev, ...patch }))}
            onRedactionStyleChange={setRedactionStyle}
            onRedactionStrengthChange={setRedactionStrength}
            onQuickRedact={handleQuickRedact}
            onUndoRedaction={handleUndoRedaction}
            onRemoveRedaction={handleRemoveRedaction}
            onClearRedactions={() => {
              if (!activeDoc) return;
              setDocs((prev) =>
                prev.map((d) => (d.id === activeDoc.id ? { ...d, redactions: [] } : d))
              );
              toast.info('已清除当前页全部打码区域');
            }}
            onExportImage={() => void handleExportImage()}
            onExportBatchImages={() => void handleExportBatchImages()}
            onExportPdf={() => void handleExportPdf()}
            onOpenVaultExport={() => {
              setPinModalMode('vault-export');
              setPinModalOpen(true);
            }}
            onOpenVaultImport={() => {
              setPinModalMode('vault-import');
              setPinModalOpen(true);
            }}
          />
        </main>
      </div>

      {/* Global cmdk Command Palette */}
      <CommandPalette
        open={cmdkOpen}
        onOpenChange={setCmdkOpen}
        onSelectWatermarkPreset={applyWatermarkPreset}
        onSelectCompressSpec={(specId: CompressSpecId) =>
          setCompress((prev) => ({ ...prev, enabled: true, specId }))
        }
        onSelectTheme={setThemePreset}
        onSwitchTab={setActiveTab}
        onExportImage={() => void handleExportImage()}
        onExportPdf={() => void handleExportPdf()}
        onOpenLock={() => {
          setPinModalMode('screen-lock');
          setPinModalOpen(true);
        }}
        onLoadDemo={() => loadDemoSamples(true)}
      />

      {/* input-otp 6-Digit Screen Lock & AES-256-GCM Encrypted Vault Modal */}
      <PinVaultModal
        open={pinModalOpen}
        mode={pinModalMode}
        isLocked={isScreenLocked}
        activeLockPin={activeLockPin}
        docs={docs}
        watermark={watermark}
        onClose={() => setPinModalOpen(false)}
        onLockScreen={(pin) => {
          setActiveLockPin(pin);
          setIsScreenLocked(true);
        }}
        onUnlockScreen={() => {
          setIsScreenLocked(false);
          setActiveLockPin(null);
        }}
        onRestoreVault={(payload) => {
          // Backwards-compatible restoration for v1.0 .idsafe bundles lacking rotation/crop fields
          const normalized = payload.docs.map((d) => ({
            ...d,
            rotation: (d.rotation ?? 0) as DocRotation,
            crop: d.crop ?? null,
          }));
          setDocs(normalized);
          setActiveDocId(normalized[0]?.id ?? null);
          if (payload.watermark) setWatermark(payload.watermark);
        }}
      />
    </div>
  );
}

export default App;
