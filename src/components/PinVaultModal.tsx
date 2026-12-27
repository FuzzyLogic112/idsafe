import { useEffect, useState, type ChangeEvent } from 'react';
import { OTPInput, REGEXP_ONLY_DIGITS, type SlotProps } from 'input-otp';
import { Download, EyeOff, FileKey2, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  decryptVaultPayload,
  encryptVaultPayload,
  type EncryptedVaultEnvelope,
} from '../core/cryptoVault';
import { saveMultiPlatformFile } from '../core/exportHelper';
import type { DocItem, WatermarkConfig } from '../types';

export type PinModalMode = 'screen-lock' | 'vault-export' | 'vault-import';

interface PinVaultModalProps {
  open: boolean;
  mode: PinModalMode;
  isLocked: boolean;
  activeLockPin: string | null;
  docs: DocItem[];
  watermark: WatermarkConfig;
  onClose: () => void;
  onLockScreen: (pin: string) => void;
  onUnlockScreen: () => void;
  onRestoreVault: (payload: { docs: DocItem[]; watermark: WatermarkConfig }) => void;
}

function PinSlot(props: SlotProps) {
  return (
    <div
      className="relative flex h-12 w-11 items-center justify-center rounded-2xl border text-lg font-semibold tabular-nums transition-all"
      style={{
        borderColor: props.isActive ? 'var(--brand)' : 'var(--glass-border-strong)',
        background: props.isActive ? 'var(--brand-soft)' : 'var(--glass-pill)',
        boxShadow: props.isActive
          ? '0 0 0 3px color-mix(in srgb, var(--brand) 22%, transparent)'
          : 'inset 0 1px 0 rgba(255,255,255,0.55)',
      }}
    >
      {props.char ? '●' : props.hasFakeCaret ? <span className="h-5 w-0.5 animate-pulse bg-[var(--brand)]" /> : null}
    </div>
  );
}

export function PinVaultModal({
  open,
  mode,
  isLocked,
  activeLockPin,
  docs,
  watermark,
  onClose,
  onLockScreen,
  onUnlockScreen,
  onRestoreVault,
}: PinVaultModalProps) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [pendingEnvelope, setPendingEnvelope] = useState<EncryptedVaultEnvelope | null>(null);
  const [pendingFileName, setPendingFileName] = useState('');

  useEffect(() => {
    if (!open || isLocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isLocked, onClose]);

  if (!open && !isLocked) return null;

  const effectiveMode: PinModalMode = isLocked ? 'screen-lock' : mode;

  const handleCompleteOrSubmit = async (code: string) => {
    if (code.length !== 6) {
      toast.error('请输入完整的 6 位数字口令');
      return;
    }

    if (effectiveMode === 'screen-lock') {
      if (isLocked) {
        if (code === activeLockPin) {
          setPin('');
          onUnlockScreen();
          toast.success('防窥保护已解锁');
        } else {
          toast.error('6 位解锁口令不匹配，请重新输入');
          setPin('');
        }
      } else {
        onLockScreen(code);
        setPin('');
        onClose();
        toast.success('已开启工作台防窥模糊锁屏');
      }
      return;
    }

    if (effectiveMode === 'vault-export') {
      if (docs.length === 0) {
        toast.error('当前没有可归档的证件图片');
        return;
      }
      setBusy(true);
      try {
        const envelope = await encryptVaultPayload({ docs, watermark }, code);
        const blob = new Blob([JSON.stringify(envelope, null, 2)], {
          type: 'application/json',
        });
        const stamp = new Date().toISOString().slice(0, 10);
        const res = await saveMultiPlatformFile(
          blob,
          `idsafe-vault-${stamp}.idsafe`,
          '导出 AES-256-GCM 加密证件档案'
        );
        if (res !== 'cancelled') {
          toast.success('已使用 AES-256-GCM 本地加密导出 .idsafe 档案');
          setPin('');
          onClose();
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '加密归档失败');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (effectiveMode === 'vault-import') {
      if (!pendingEnvelope) {
        toast.error('请先选择本地 .idsafe 加密档案文件');
        return;
      }
      setBusy(true);
      try {
        const restored = await decryptVaultPayload<{
          docs: DocItem[];
          watermark: WatermarkConfig;
        }>(pendingEnvelope, code);
        if (!Array.isArray(restored.docs)) {
          throw new Error('加密档案内容结构不完整');
        }
        onRestoreVault(restored);
        toast.success(`已解密恢复 ${restored.docs.length} 页证件档案`);
        setPin('');
        setPendingEnvelope(null);
        setPendingFileName('');
        onClose();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : '解密失败，请核对 6 位口令');
        setPin('');
      } finally {
        setBusy(false);
      }
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedVaultEnvelope;
      if (parsed.magic !== 'IDSAFE-VAULT-V1') {
        throw new Error('所选文件不是有效的 .idsafe 加密包');
      }
      setPendingEnvelope(parsed);
      setPendingFileName(file.name);
      toast.info('已读取加密档案，请输入 6 位数字口令解密');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '无法解析 .idsafe 文件');
    }
  };

  const title = isLocked
    ? '防窥保护已开启'
    : effectiveMode === 'screen-lock'
      ? '设置 6 位防窥锁屏 PIN'
      : effectiveMode === 'vault-export'
        ? '导出 AES-256-GCM 加密包'
        : '解密本地 .idsafe 档案';

  const subtitle = isLocked
    ? '画布与元数据已被本地高强度模糊遮蔽，输入 6 位数字口令立即恢复。'
    : effectiveMode === 'screen-lock'
      ? '离开工位或共用电脑时，一键模糊隐藏证件画面（仅内存生效，刷新即清空）。'
      : effectiveMode === 'vault-export'
        ? '使用 PBKDF2-SHA256 + AES-256-GCM 在本地加密当前所有页面、打码与水印配置。'
        : '选择之前导出的 .idsafe 文件并输入 6 位口令，离线还原工作台进度。';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        background: isLocked ? 'rgba(10, 18, 32, 0.56)' : 'rgba(10, 18, 32, 0.36)',
        backdropFilter: isLocked ? 'blur(28px) saturate(160%)' : 'blur(12px)',
      }}
      onClick={() => {
        if (!isLocked) onClose();
      }}
    >
      <div
        className="ice-popover relative w-full max-w-[400px] rounded-[28px] p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {!isLocked && (
          <button
            type="button"
            aria-label="关闭弹窗"
            onClick={onClose}
            className="btn-apple-subtle absolute right-4 top-4 h-8 w-8 rounded-full p-0"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div
          className="mx-auto mb-4 flex h-13 w-13 items-center justify-center rounded-2xl border"
          style={{
            background: 'var(--brand-soft)',
            borderColor: 'var(--glass-border-strong)',
          }}
        >
          {isLocked ? (
            <EyeOff className="h-6 w-6 text-[var(--brand)]" />
          ) : effectiveMode === 'vault-export' ? (
            <ShieldCheck className="h-6 w-6 text-[var(--brand)]" />
          ) : effectiveMode === 'vault-import' ? (
            <FileKey2 className="h-6 w-6 text-[var(--brand)]" />
          ) : (
            <Lock className="h-6 w-6 text-[var(--brand)]" />
          )}
        </div>

        <h3 className="text-lg font-semibold text-[var(--ink-1)]">{title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-2)]">{subtitle}</p>

        {effectiveMode === 'vault-import' && (
          <div className="mt-4">
            <label className="btn-apple-glass h-10 w-full cursor-pointer rounded-xl px-4 text-xs">
              <FileKey2 className="h-4 w-4 text-[var(--brand)]" />
              <span className="truncate">
                {pendingFileName || '点击选择本地 .idsafe 加密文件'}
              </span>
              <input
                type="file"
                accept=".idsafe,application/json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        )}

        <div className="mt-5 flex justify-center">
          <OTPInput
            maxLength={6}
            pattern={REGEXP_ONLY_DIGITS}
            value={pin}
            onChange={setPin}
            onComplete={(val) => {
              if (effectiveMode === 'screen-lock' && isLocked) {
                void handleCompleteOrSubmit(val);
              }
            }}
            render={({ slots }) => (
              <div className="flex items-center gap-2">
                {slots.map((slot, idx) => (
                  <PinSlot key={idx} {...slot} />
                ))}
              </div>
            )}
          />
        </div>

        <div className="mt-5 flex items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={busy || pin.length < 6}
            onClick={() => void handleCompleteOrSubmit(pin)}
            className="btn-apple-primary h-10 flex-1 rounded-full px-5 text-sm"
          >
            {isLocked ? (
              <>
                <Unlock className="h-4 w-4" />
                解锁工作台
              </>
            ) : effectiveMode === 'screen-lock' ? (
              <>
                <Lock className="h-4 w-4" />
                立即锁屏防窥
              </>
            ) : effectiveMode === 'vault-export' ? (
              <>
                <Download className="h-4 w-4" />
                {busy ? '本地加密中...' : '加密并导出 .idsafe'}
              </>
            ) : (
              <>
                <Unlock className="h-4 w-4" />
                {busy ? '本地解密中...' : '解密并恢复'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
