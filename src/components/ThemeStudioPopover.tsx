import { useState } from 'react';
import {
  FloatingFocusManager,
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react';
import { Check, Palette, RotateCcw } from 'lucide-react';
import { ACCENT_SWATCHES, THEME_PRESETS } from '../core/presets';
import type { ThemePresetId } from '../types';

interface ThemeStudioPopoverProps {
  preset: ThemePresetId;
  customAccent: string | null;
  onPresetChange: (preset: ThemePresetId) => void;
  onAccentChange: (hex: string | null) => void;
}

export function ThemeStudioPopover({
  preset,
  customAccent,
  onPresetChange,
  onAccentChange,
}: ThemeStudioPopoverProps) {
  const [open, setOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'bottom-end',
    whileElementsMounted: autoUpdate,
    middleware: [offset(10), flip({ padding: 12 }), shift({ padding: 12 })],
  });

  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'dialog' });
  const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, role]);

  return (
    <>
      <button
        type="button"
        ref={refs.setReference}
        {...getReferenceProps()}
        aria-label="切换冰雾材质画风与配色"
        className="btn-apple-glass h-9 rounded-full px-3 text-xs"
      >
        <Palette className="h-3.5 w-3.5 text-[var(--brand)]" />
        <span className="hidden sm:inline">冰雾画风</span>
      </button>

      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps()}
              className="ice-popover z-50 w-[328px] rounded-2xl p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-[var(--ink-1)]">
                    冰雾材质画风
                  </div>
                  <div className="text-[11px] text-[var(--ink-3)]">
                    6 套旗舰光学材质，支持自定义交互强调色
                  </div>
                </div>
                {customAccent && (
                  <button
                    type="button"
                    onClick={() => onAccentChange(null)}
                    className="btn-apple-subtle rounded-full px-2 py-1 text-[11px]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    还原默认
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {THEME_PRESETS.map((item) => {
                  const active = item.id === preset;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onPresetChange(item.id)}
                      className="group relative flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all active:scale-[0.98]"
                      style={{
                        borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                        background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                      }}
                    >
                      <span
                        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/30 shadow-sm"
                        style={{ background: item.swatchBg }}
                      >
                        <span
                          className="h-3 w-3 rounded-full ring-2 ring-white/75"
                          style={{ background: item.swatchAccent }}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-[var(--ink-1)]">
                          {item.name}
                        </span>
                        <span className="block truncate text-[10.5px] text-[var(--ink-3)]">
                          {item.mode === 'dark' ? '深色玻璃' : '浅色冰雾'}
                        </span>
                      </span>
                      {active && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3.5 border-t border-[var(--glass-border)] pt-3">
                <div className="mb-2 text-[11px] font-medium text-[var(--ink-2)]">
                  自定义交互强调色
                </div>
                <div className="flex items-center gap-2">
                  {ACCENT_SWATCHES.map((swatch) => {
                    const active = customAccent?.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        aria-label={swatch.name}
                        onClick={() => onAccentChange(swatch.hex)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform hover:scale-110 active:scale-95"
                        style={{
                          backgroundColor: swatch.hex,
                          borderColor: active ? 'var(--ink-1)' : 'rgba(255,255,255,0.75)',
                        }}
                      >
                        {active && <Check className="h-3.5 w-3.5 text-white" />}
                      </button>
                    );
                  })}
                  <label
                    title="自由取色"
                    className="btn-apple-glass ml-auto h-7 rounded-full px-2.5 text-[11px]"
                  >
                    <span>自由色</span>
                    <input
                      type="color"
                      value={customAccent || '#0071e3'}
                      onChange={(e) => onAccentChange(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}
