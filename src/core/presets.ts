import type {
  A4CardPhysicalSpec,
  A4Config,
  CompressConfig,
  CompressSpec,
  ThemePresetMeta,
  WatermarkConfig,
  WatermarkPreset,
} from '../types';

export function formatDateYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysYmd(base: Date, days: number): string {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return formatDateYmd(copy);
}

export function parseDateYmd(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return parsed;
}

export const WATERMARK_PRESETS: WatermarkPreset[] = [
  {
    id: 'rent-contract',
    title: '租房网签备案',
    subtitle: '满铺防擦除斜纹 · 7天有效',
    purpose: '房屋租赁合同网签备案',
    pattern: 'diagonal',
    angle: -28,
    opacity: 0.24,
    density: 3,
    color: '#1d4ed8',
    daysValid: 7,
  },
  {
    id: 'broadband-sim',
    title: '宽带 / 手机卡开户',
    subtitle: '双斜交叉防伪网 · 3天有效',
    purpose: '运营商宽带/号卡实名核验',
    pattern: 'cross',
    angle: -26,
    opacity: 0.22,
    density: 3,
    color: '#0369a1',
    daysValid: 3,
  },
  {
    id: 'onboarding',
    title: '公司入职报到',
    subtitle: '清晰柔和斜纹 · 15天有效',
    purpose: '入职人事档案与社保登记',
    pattern: 'diagonal',
    angle: -24,
    opacity: 0.2,
    density: 3,
    color: '#334155',
    daysValid: 15,
  },
  {
    id: 'bank-kyc',
    title: '银行 / 证券开户',
    subtitle: '高密双色交叉 · 当日有效',
    purpose: '金融机构身份核验与开户',
    pattern: 'cross',
    angle: -30,
    opacity: 0.26,
    density: 4,
    color: '#0f172a',
    daysValid: 1,
  },
  {
    id: 'gov-exam',
    title: '政务 / 考试报名',
    subtitle: '四周防伪边框 · 避开人脸',
    purpose: '政务审核与资格考试报名',
    pattern: 'border',
    angle: 0,
    opacity: 0.34,
    density: 2,
    color: '#1e40af',
    daysValid: 30,
  },
  {
    id: 'property-auto',
    title: '房产 / 二手车过户',
    subtitle: '高强度满铺 · 10天有效',
    purpose: '产权过户手续核验专用',
    pattern: 'cross',
    angle: -32,
    opacity: 0.28,
    density: 4,
    color: '#9a3412',
    daysValid: 10,
  },
  {
    id: 'hotel-travel',
    title: '酒店 / 签证资料',
    subtitle: '轻量网格防盗 · 14天有效',
    purpose: '行程签证与住宿实名核验',
    pattern: 'grid',
    angle: -18,
    opacity: 0.2,
    density: 2,
    color: '#0f766e',
    daysValid: 14,
  },
];

export const WATERMARK_SENTENCE_TEMPLATES = [
  { id: 'standard', label: '标准防盗句式', template: '仅供 {purpose} 使用，他用无效' },
  { id: 'copy-invalid', label: '防二次复印句式', template: '仅限 {purpose} 核验，再次复印无效' },
  { id: 'archive-only', label: '人事/政务留档', template: '仅供 {purpose} 归档留存，涂改或挪用无效' },
  { id: 'freeform', label: '纯自定义原样输出', template: '{purpose}' },
];

export const A4_PHYSICAL_SPECS: Array<{
  id: A4CardPhysicalSpec;
  label: string;
  sublabel: string;
  widthMm: number;
  heightMm: number;
}> = [
  {
    id: 'id1-85x54',
    label: '二代身份证 / 银行卡 / 社保卡',
    sublabel: 'ISO ID-1 · 85.6 × 54.0 mm',
    widthMm: 85.6,
    heightMm: 54.0,
  },
  {
    id: 'driver-88x60',
    label: '驾驶证 / 行驶证主页',
    sublabel: '国标证芯 · 88.0 × 60.0 mm',
    widthMm: 88.0,
    heightMm: 60.0,
  },
  {
    id: 'passport-125x88',
    label: '护照资料页 / 港澳台通行证本式',
    sublabel: 'ISO ID-3 · 125.0 × 88.0 mm',
    widthMm: 125.0,
    heightMm: 88.0,
  },
];

export const COMPRESS_SPECS: CompressSpec[] = [
  {
    id: 'original',
    label: '保持原图比例',
    sublabel: '不裁切，智能保清晰度压体积',
    width: null,
    height: null,
    recommendedKb: 200,
  },
  {
    id: 'cn-1inch',
    label: '标准一寸照',
    sublabel: '295 × 413 px · 考公/入职',
    width: 295,
    height: 413,
    recommendedKb: 50,
  },
  {
    id: 'cn-2inch',
    label: '标准二寸照',
    sublabel: '413 × 579 px · 简历/签证',
    width: 413,
    height: 579,
    recommendedKb: 100,
  },
  {
    id: 'cn-small2',
    label: '小二寸 / 护照',
    sublabel: '413 × 531 px · 出入境',
    width: 413,
    height: 531,
    recommendedKb: 80,
  },
  {
    id: 'cn-social',
    label: '社保卡规格',
    sublabel: '358 × 441 px · 350 DPI',
    width: 358,
    height: 441,
    recommendedKb: 40,
  },
  {
    id: 'cn-driver',
    label: '驾照 / 资格考',
    sublabel: '260 × 378 px · ≤ 30 KB',
    width: 260,
    height: 378,
    recommendedKb: 30,
  },
  {
    id: 'custom',
    label: '自定义像素',
    sublabel: '手动设定宽高上限',
    width: 1200,
    height: 800,
    recommendedKb: 150,
  },
];

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'glacier-frost',
    name: '冰川银雾',
    subtitle: '苹果旗舰浅色光学冰雾',
    mode: 'light',
    defaultAccent: '#0071E3',
    swatchBg: 'linear-gradient(135deg, #F4F9FF 0%, #DFECF9 100%)',
    swatchAccent: '#0071E3',
  },
  {
    id: 'obsidian-titanium',
    name: '曜石钛黑',
    subtitle: 'Pro 级暗夜钛金属玻璃',
    mode: 'dark',
    defaultAccent: '#2997FF',
    swatchBg: 'linear-gradient(135deg, #141923 0%, #0B0E14 100%)',
    swatchAccent: '#2997FF',
  },
  {
    id: 'celadon-mist',
    name: '青瓷薄雾',
    subtitle: '温润雨后青瓷浅色玻璃',
    mode: 'light',
    defaultAccent: '#0F766E',
    swatchBg: 'linear-gradient(135deg, #EFF8F6 0%, #D9ECE8 100%)',
    swatchAccent: '#0F766E',
  },
  {
    id: 'desert-titanium',
    name: '沙漠钛金',
    subtitle: '低饱和暖金暗面材质',
    mode: 'dark',
    defaultAccent: '#D4A36A',
    swatchBg: 'linear-gradient(135deg, #211C17 0%, #14110E 100%)',
    swatchAccent: '#D4A36A',
  },
  {
    id: 'polar-night',
    name: '极夜冰蓝',
    subtitle: '深海冷蓝磨砂暗色画风',
    mode: 'dark',
    defaultAccent: '#38BDF8',
    swatchBg: 'linear-gradient(135deg, #0D1B2A 0%, #07111C 100%)',
    swatchAccent: '#38BDF8',
  },
  {
    id: 'porcelain-ink',
    name: '素宣陶瓷',
    subtitle: '高对比护眼文档浅色模式',
    mode: 'light',
    defaultAccent: '#1D4ED8',
    swatchBg: 'linear-gradient(135deg, #FBFBF9 0%, #EEECE6 100%)',
    swatchAccent: '#1D4ED8',
  },
];

export const ACCENT_SWATCHES = [
  { name: '苹果冰蓝', hex: '#0071E3' },
  { name: '深海靛蓝', hex: '#1D4ED8' },
  { name: '青瓷玉青', hex: '#0F766E' },
  { name: '钛金暖琥', hex: '#B4691E' },
  { name: '石墨冷灰', hex: '#334155' },
  { name: '松柏翠绿', hex: '#15803D' },
];

export function createDefaultWatermarkConfig(now = new Date()): WatermarkConfig {
  const first = WATERMARK_PRESETS[0];
  return {
    enabled: true,
    purpose: first.purpose,
    templateText: '仅供 {purpose} 使用，他用无效',
    includeDate: true,
    expiryDate: addDaysYmd(now, first.daysValid),
    pattern: first.pattern,
    angle: first.angle,
    fontSize: 21,
    opacity: first.opacity,
    density: first.density,
    dualTone: true,
    color: first.color,
  };
}

export const DEFAULT_COMPRESS_CONFIG: CompressConfig = {
  enabled: true,
  targetKb: 200,
  format: 'image/jpeg',
  specId: 'original',
  customWidth: 1200,
  customHeight: 800,
};

export const DEFAULT_A4_CONFIG: A4Config = {
  layout: 'id-pair',
  cardSpec: 'id1-85x54',
  autoRotatePortrait: true,
  grayscalePhotocopy: false,
  showCutGuides: true,
  showFooterNote: true,
  footerText: '仅限指定业务复印归档使用 · 由证照盾 IDSafe 本地 1:1 排布',
};
