import { useState } from 'react';
import { DayPicker } from 'react-day-picker';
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
import { CalendarDays } from 'lucide-react';
import { addDaysYmd, formatDateYmd, parseDateYmd } from '../core/presets';

interface ExpiryDatePopoverProps {
  value: string;
  disabled?: boolean;
  onChange: (ymd: string) => void;
}

export function ExpiryDatePopover({ value, disabled, onChange }: ExpiryDatePopoverProps) {
  const [open, setOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: 'bottom-end',
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })],
  });

  const click = useClick(context, { enabled: !disabled });
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'dialog' });
  const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, role]);

  const selectedDate = parseDateYmd(value);

  const quickPick = (days: number) => {
    onChange(addDaysYmd(new Date(), days));
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        ref={refs.setReference}
        disabled={disabled}
        {...getReferenceProps()}
        className="btn-apple-glass h-9 rounded-full px-3.5 text-xs tabular-nums"
      >
        <CalendarDays className="h-3.5 w-3.5 text-[var(--brand)]" />
        <span>{value || '选择截止日期'}</span>
      </button>

      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps()}
              className="ice-popover idsafe-daypicker z-50 w-[286px] rounded-2xl p-3.5"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--ink-1)]">
                  选择授权截止日期
                </span>
                <div className="flex gap-1">
                  {[
                    { label: '+3天', days: 3 },
                    { label: '+7天', days: 7 },
                    { label: '+30天', days: 30 },
                  ].map((item) => (
                    <button
                      key={item.days}
                      type="button"
                      onClick={() => quickPick(item.days)}
                      className="btn-apple-subtle rounded-full px-2 py-0.5 text-[11px] tabular-nums"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <DayPicker
                mode="single"
                selected={selectedDate}
                defaultMonth={selectedDate}
                onSelect={(date) => {
                  if (date) {
                    onChange(formatDateYmd(date));
                    setOpen(false);
                  }
                }}
              />
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}
