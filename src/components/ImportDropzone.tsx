import { useDropzone } from 'react-dropzone';
import { FileKey2, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react';

interface ImportDropzoneProps {
  onFilesAccepted: (files: File[]) => void;
  onLoadDemo: () => void;
  onOpenVaultImport: () => void;
}

export function ImportDropzone({
  onFilesAccepted,
  onLoadDemo,
  onOpenVaultImport,
}: ImportDropzoneProps) {
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    noClick: true,
    onDrop: (accepted) => {
      if (accepted.length > 0) onFilesAccepted(accepted);
    },
  });

  return (
    <div
      {...getRootProps()}
      className="ice-surface flex min-h-[420px] flex-col items-center justify-center rounded-[28px] p-8 text-center transition-all"
      style={{
        borderStyle: isDragActive ? 'dashed' : 'solid',
        borderColor: isDragActive ? 'var(--brand)' : 'var(--glass-border)',
        background: isDragActive ? 'var(--brand-soft)' : undefined,
      }}
    >
      <input {...getInputProps()} />

      <div
        className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border shadow-sm"
        style={{
          background: 'var(--brand-soft)',
          borderColor: 'var(--glass-border-strong)',
        }}
      >
        <UploadCloud className="h-7 w-7 text-[var(--brand)]" />
      </div>

      <h2 className="text-xl font-semibold tracking-tight text-[var(--ink-1)]">
        {isDragActive ? '松开鼠标，立即在本机内存导入' : '拖入身份证、户口本或隐私照片'}
      </h2>

      <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--ink-2)]">
        支持 PNG / JPG / WebP 批量拖入或直接 <kbd className="rounded-md border border-[var(--glass-border-strong)] bg-[var(--glass-pill)] px-1.5 py-0.5 text-xs">Ctrl + V</kbd> 粘贴。
        所有水印合成、GPS 剥离、局部打码与 A4 拼版 100% 在设备本地完成，绝不上传云端。
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={open}
          className="btn-apple-primary h-11 rounded-full px-6 text-sm"
        >
          <UploadCloud className="h-4 w-4" />
          选择本地图片
        </button>

        <button
          type="button"
          onClick={onLoadDemo}
          className="btn-apple-glass h-11 rounded-full px-5 text-sm"
        >
          <Sparkles className="h-4 w-4 text-[var(--brand)]" />
          一键载入虚构示例身份证
        </button>

        <button
          type="button"
          onClick={onOpenVaultImport}
          className="btn-apple-subtle h-11 rounded-full px-4 text-xs"
        >
          <FileKey2 className="h-4 w-4" />
          解密 .idsafe 档案
        </button>
      </div>

      <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-[var(--ok-border)] bg-[var(--ok-bg)] px-3.5 py-1.5 text-xs font-medium text-[var(--ok-ink)]">
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>零服务器 · 免登录 · 导出自动重编码实现 0 EXIF / 0 GPS 残留</span>
      </div>
    </div>
  );
}
