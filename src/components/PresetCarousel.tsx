import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WatermarkPreset } from '../types';

interface PresetCarouselProps {
  presets: WatermarkPreset[];
  activePurpose: string;
  onSelect: (preset: WatermarkPreset) => void;
}

export function PresetCarousel({
  presets,
  activePurpose,
  onSelect,
}: PresetCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: 'start',
    dragFree: true,
    containScroll: 'trimSnaps',
  });

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const syncButtons = useCallback(() => {
    if (!emblaApi) return;
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    syncButtons();
    emblaApi.on('select', syncButtons);
    emblaApi.on('reInit', syncButtons);
    return () => {
      emblaApi.off('select', syncButtons);
      emblaApi.off('reInit', syncButtons);
    };
  }, [emblaApi, syncButtons]);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--ink-2)]">
          快捷用途模板（横向滑动切换）
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="上一组模板"
            disabled={!canPrev}
            onClick={() => emblaApi?.scrollPrev()}
            className="btn-apple-glass h-6 w-6 rounded-full p-0"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="下一组模板"
            disabled={!canNext}
            onClick={() => emblaApi?.scrollNext()}
            className="btn-apple-glass h-6 w-6 rounded-full p-0"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex gap-2">
          {presets.map((preset) => {
            const active = activePurpose === preset.purpose;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelect(preset)}
                className="min-w-[152px] shrink-0 rounded-2xl border px-3 py-2.5 text-left transition-all active:scale-[0.97]"
                style={{
                  borderColor: active ? 'var(--brand)' : 'var(--glass-border)',
                  background: active ? 'var(--brand-soft)' : 'var(--glass-pill)',
                  boxShadow: active
                    ? 'inset 0 1px 0 rgba(255,255,255,0.65)'
                    : 'inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-semibold text-[var(--ink-1)]">
                    {preset.title}
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/70"
                    style={{ backgroundColor: preset.color }}
                  />
                </div>
                <div className="mt-0.5 truncate text-[11px] text-[var(--ink-3)]">
                  {preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
