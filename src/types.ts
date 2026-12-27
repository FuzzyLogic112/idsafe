export type ThemePresetId =
  | 'glacier-frost'
  | 'obsidian-titanium'
  | 'celadon-mist'
  | 'desert-titanium'
  | 'polar-night'
  | 'porcelain-ink';

export type WorkspaceTab =
  | 'watermark'
  | 'redact'
  | 'a4-pdf'
  | 'compress'
  | 'exif';

export type ExifSeverity = 'high' | 'medium' | 'low';

export interface ExifFinding {
  id: string;
  tag: string;
  label: string;
  category: '位置隐私' | '设备指纹' | '时间与作者' | '光学参数';
  value: string;
  severity: ExifSeverity;
  recommendation: string;
  status: 'detected' | 'stripped';
}

export type RedactionStyle = 'frosted' | 'mosaic' | 'solid';

export interface RedactionBox {
  id: string;
  /** Normalized 0..1 relative to rotated+cropped image width */
  x: number;
  /** Normalized 0..1 relative to rotated+cropped image height */
  y: number;
  /** Normalized 0..1 width */
  w: number;
  /** Normalized 0..1 height */
  h: number;
  style: RedactionStyle;
  strength: number;
  label: string;
}

export interface DocCropRect {
  /** Normalized 0..1 relative to rotated image */
  x: number;
  y: number;
  w: number;
  h: number;
}

export type DocRotation = 0 | 90 | 180 | 270;

export type WatermarkPattern = 'diagonal' | 'cross' | 'grid' | 'border';

export interface WatermarkConfig {
  enabled: boolean;
  purpose: string;
  templateText: string;
  includeDate: boolean;
  expiryDate: string;
  pattern: WatermarkPattern;
  angle: number;
  fontSize: number;
  opacity: number;
  density: number;
  dualTone: boolean;
  color: string;
}

export type CompressSpecId =
  | 'original'
  | 'cn-1inch'
  | 'cn-2inch'
  | 'cn-small2'
  | 'cn-social'
  | 'cn-driver'
  | 'custom';

export type ExportImageFormat = 'image/jpeg' | 'image/webp' | 'image/png';

export interface CompressConfig {
  enabled: boolean;
  targetKb: number;
  format: ExportImageFormat;
  specId: CompressSpecId;
  customWidth: number;
  customHeight: number;
}

export type A4LayoutMode = 'id-pair' | 'single-card' | 'grid-2x2' | 'full-page';

export type A4CardPhysicalSpec =
  | 'id1-85x54'
  | 'driver-88x60'
  | 'passport-125x88';

export interface A4Config {
  layout: A4LayoutMode;
  cardSpec: A4CardPhysicalSpec;
  autoRotatePortrait: boolean;
  grayscalePhotocopy: boolean;
  showCutGuides: boolean;
  showFooterNote: boolean;
  footerText: string;
}

export type DocRole = 'front' | 'back' | 'page';

export interface DocItem {
  id: string;
  name: string;
  role: DocRole;
  originalUrl: string;
  originalBytes: number;
  mimeType: string;
  width: number;
  height: number;
  rotation: DocRotation;
  crop: DocCropRect | null;
  exifFindings: ExifFinding[];
  redactions: RedactionBox[];
  isDemo?: boolean;
  exifStrippedVerified?: boolean;
  processedBytes?: number;
  processedQuality?: number;
  processedWidth?: number;
  processedHeight?: number;
}

export interface WatermarkPreset {
  id: string;
  title: string;
  subtitle: string;
  purpose: string;
  pattern: WatermarkPattern;
  angle: number;
  opacity: number;
  density: number;
  color: string;
  daysValid: number;
}

export interface CompressSpec {
  id: CompressSpecId;
  label: string;
  sublabel: string;
  width: number | null;
  height: number | null;
  recommendedKb: number;
}

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  subtitle: string;
  mode: 'light' | 'dark';
  defaultAccent: string;
  swatchBg: string;
  swatchAccent: string;
}
