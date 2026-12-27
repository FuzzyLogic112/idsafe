import { Capacitor } from '@capacitor/core';

function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
  );
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function saveMultiPlatformFile(
  blob: Blob,
  filename: string,
  title = '保存证照盾纯净文件'
): Promise<'tauri' | 'capacitor' | 'web' | 'cancelled'> {
  // 1. Desktop Tauri v2 native Save Dialog
  if (isTauriRuntime()) {
    try {
      const [{ save }, { writeFile }] = await Promise.all([
        import('@tauri-apps/plugin-dialog'),
        import('@tauri-apps/plugin-fs'),
      ]);
      const ext = filename.split('.').pop() || '';
      const targetPath = await save({
        title,
        defaultPath: filename,
        filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
      });
      if (!targetPath) return 'cancelled';
      const bytes = new Uint8Array(await blob.arrayBuffer());
      await writeFile(targetPath, bytes);
      return 'tauri';
    } catch {
      // Fallback to browser download if dialog fails
    }
  }

  // 2. Android / iOS Capacitor 7 native offline Cache + System Share Sheet
  if (Capacitor.isNativePlatform()) {
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ]);
      const base64Data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
      });
      await Share.share({
        title,
        url: written.uri,
        dialogTitle: title,
      });
      return 'capacitor';
    } catch {
      // Fallback to web download
    }
  }

  // 3. Standard Web / Offline PWA download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'web';
}

export function formatBytes(bytes: number): { value: number; unit: 'B' | 'KB' | 'MB'; text: string } {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return { value: 0, unit: 'KB', text: '0 KB' };
  }
  if (bytes < 1024) {
    return { value: Math.round(bytes), unit: 'B', text: `${Math.round(bytes)} B` };
  }
  if (bytes < 1024 * 1024) {
    const kb = Number((bytes / 1024).toFixed(1));
    return { value: kb, unit: 'KB', text: `${kb} KB` };
  }
  const mb = Number((bytes / (1024 * 1024)).toFixed(2));
  return { value: mb, unit: 'MB', text: `${mb} MB` };
}
