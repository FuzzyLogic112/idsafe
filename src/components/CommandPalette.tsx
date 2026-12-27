import { useEffect } from 'react';
import { Command } from 'cmdk';
import {
  Download,
  FileText,
  Lock,
  Palette,
  Scale,
  Search,
  Shield,
  Sparkles,
  Stamp,
} from 'lucide-react';
import { COMPRESS_SPECS, THEME_PRESETS, WATERMARK_PRESETS } from '../core/presets';
import type { CompressSpecId, ThemePresetId, WatermarkPreset, WorkspaceTab } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectWatermarkPreset: (preset: WatermarkPreset) => void;
  onSelectCompressSpec: (specId: CompressSpecId) => void;
  onSelectTheme: (theme: ThemePresetId) => void;
  onSwitchTab: (tab: WorkspaceTab) => void;
  onExportImage: () => void;
  onExportPdf: () => void;
  onOpenLock: () => void;
  onLoadDemo: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  onSelectWatermarkPreset,
  onSelectCompressSpec,
  onSelectTheme,
  onSwitchTab,
  onExportImage,
  onExportPdf,
  onOpenLock,
  onLoadDemo,
}: CommandPaletteProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    fn();
    onOpenChange(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 px-4 pt-[12vh] backdrop-blur-md"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="ice-popover w-full max-w-[560px] overflow-hidden rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="证照盾全局指令面板">
          <div className="flex items-center gap-2.5 border-b border-[var(--glass-border)] px-4 py-3.5">
            <Search className="h-4 w-4 shrink-0 text-[var(--brand)]" />
            <Command.Input
              autoFocus
              placeholder="搜索用途模板（租房/宽带/入职）、一寸照、A4 拼版或冰雾画风..."
              className="w-full bg-transparent text-sm text-[var(--ink-1)] outline-none placeholder:text-[var(--ink-3)]"
            />
            <kbd className="rounded-md border border-[var(--glass-border-strong)] bg-[var(--glass-pill)] px-1.5 py-0.5 text-[11px] text-[var(--ink-3)]">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-2">
            <Command.Empty>没有找到匹配的操作或模板，试试搜索“租房”、“50KB”或“钛黑”。</Command.Empty>

            <Command.Group heading="快捷执行">
              <Command.Item onSelect={() => runAndClose(onExportImage)}>
                <span className="flex items-center gap-2.5">
                  <Download className="h-4 w-4 text-[var(--brand)]" />
                  <span>导出当前纯净图片（0 EXIF / 0 GPS）</span>
                </span>
                <span className="text-xs text-[var(--ink-3)]">JPG / WebP</span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onExportPdf)}>
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-[var(--brand)]" />
                  <span>导出 1:1 真实物理尺寸 A4 打印 PDF</span>
                </span>
                <span className="text-xs text-[var(--ink-3)]">85.6 × 54.0 mm</span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onOpenLock)}>
                <span className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-[var(--brand)]" />
                  <span>打开 6 位 PIN 防窥锁屏与加密归档</span>
                </span>
                <span className="text-xs text-[var(--ink-3)]">AES-256-GCM</span>
              </Command.Item>
              <Command.Item onSelect={() => runAndClose(onLoadDemo)}>
                <span className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-[var(--brand)]" />
                  <span>载入虚构示例身份证正反面</span>
                </span>
                <span className="text-xs text-[var(--ink-3)]">演示样本</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="防盗水印用途模板">
              {WATERMARK_PRESETS.map((preset) => (
                <Command.Item
                  key={preset.id}
                  value={`${preset.title} ${preset.purpose} ${preset.subtitle}`}
                  onSelect={() =>
                    runAndClose(() => {
                      onSelectWatermarkPreset(preset);
                      onSwitchTab('watermark');
                    })
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Stamp className="h-4 w-4 text-[var(--brand)]" />
                    <span>{preset.title}</span>
                  </span>
                  <span className="text-xs text-[var(--ink-3)]">{preset.subtitle}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="政务报名与标准证件照规格">
              {COMPRESS_SPECS.map((spec) => (
                <Command.Item
                  key={spec.id}
                  value={`${spec.label} ${spec.sublabel} ${spec.recommendedKb}kb`}
                  onSelect={() =>
                    runAndClose(() => {
                      onSelectCompressSpec(spec.id);
                      onSwitchTab('compress');
                    })
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Scale className="h-4 w-4 text-[var(--brand)]" />
                    <span>{spec.label}</span>
                  </span>
                  <span className="text-xs text-[var(--ink-3)]">
                    {spec.sublabel} · ≤ {spec.recommendedKb} KB
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="切换工作台模块">
              {(
                [
                  { id: 'watermark', label: '防盗水印精控台' },
                  { id: 'redact', label: '敏感号段交互打码' },
                  { id: 'a4-pdf', label: '1:1 物理尺寸拼 A4 打印' },
                  { id: 'compress', label: '目标 KB 精确压缩与裁切' },
                  { id: 'exif', label: 'EXIF / GPS 隐私透视审计表' },
                ] as const
              ).map((t) => (
                <Command.Item
                  key={t.id}
                  onSelect={() => runAndClose(() => onSwitchTab(t.id))}
                >
                  <span className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4 text-[var(--brand)]" />
                    <span>{t.label}</span>
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="冰雾光学材质画风">
              {THEME_PRESETS.map((theme) => (
                <Command.Item
                  key={theme.id}
                  value={`${theme.name} ${theme.subtitle}`}
                  onSelect={() => runAndClose(() => onSelectTheme(theme.id))}
                >
                  <span className="flex items-center gap-2.5">
                    <Palette className="h-4 w-4 text-[var(--brand)]" />
                    <span>{theme.name}</span>
                  </span>
                  <span className="text-xs text-[var(--ink-3)]">{theme.subtitle}</span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
