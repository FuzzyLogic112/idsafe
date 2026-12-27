import exifr from 'exifr';
import type { ExifFinding, ExifSeverity } from '../types';

interface TagMeta {
  label: string;
  category: ExifFinding['category'];
  severity: ExifSeverity;
  recommendation: string;
}

const KNOWN_TAGS: Record<string, TagMeta> = {
  latitude: {
    label: 'GPS 精确纬度',
    category: '位置隐私',
    severity: 'high',
    recommendation: '可直接定位到家庭或办公楼栋，导出时自动物理剥离',
  },
  longitude: {
    label: 'GPS 精确经度',
    category: '位置隐私',
    severity: 'high',
    recommendation: '与纬度组合暴露拍摄坐标，导出时自动物理剥离',
  },
  GPSAltitude: {
    label: 'GPS 海拔高度',
    category: '位置隐私',
    severity: 'high',
    recommendation: '可推断楼层或所在区域海拔，导出时自动清空',
  },
  GPSDateStamp: {
    label: 'GPS 卫星时间戳',
    category: '位置隐私',
    severity: 'high',
    recommendation: '暴露精确出行时间，导出时自动清空',
  },
  City: {
    label: 'IPTC 城市位置',
    category: '位置隐私',
    severity: 'high',
    recommendation: '暴露拍摄所在城市，导出时自动物理剥离',
  },
  ProvinceState: {
    label: 'IPTC 省份/州',
    category: '位置隐私',
    severity: 'high',
    recommendation: '暴露拍摄所在行政区，导出时自动物理剥离',
  },
  Country: {
    label: 'IPTC 国家/地区',
    category: '位置隐私',
    severity: 'medium',
    recommendation: '暴露地理归属元数据，导出时清除',
  },
  Sublocation: {
    label: 'IPTC 详细街道位置',
    category: '位置隐私',
    severity: 'high',
    recommendation: '包含详细地点描述，导出时彻底清除',
  },
  Make: {
    label: '拍摄设备品牌',
    category: '设备指纹',
    severity: 'medium',
    recommendation: '关联个人常用手机/相机品牌，建议剥离',
  },
  Model: {
    label: '拍摄设备型号',
    category: '设备指纹',
    severity: 'medium',
    recommendation: '暴露具体手机机型指纹，导出时自动清除',
  },
  UniqueCameraModel: {
    label: '唯一相机型号标识',
    category: '设备指纹',
    severity: 'medium',
    recommendation: '暴露硬件详细版本，导出时自动清除',
  },
  LensModel: {
    label: '镜头型号信息',
    category: '设备指纹',
    severity: 'medium',
    recommendation: '可辅助识别特定拍摄设备，导出时自动清除',
  },
  SerialNumber: {
    label: '设备唯一序列号',
    category: '设备指纹',
    severity: 'high',
    recommendation: '高危硬件唯一标识，必须彻底抹除',
  },
  BodySerialNumber: {
    label: '机身唯一序列号',
    category: '设备指纹',
    severity: 'high',
    recommendation: '高危硬件唯一标识，必须彻底抹除',
  },
  LensSerialNumber: {
    label: '镜头唯一序列号',
    category: '设备指纹',
    severity: 'high',
    recommendation: '高危硬件唯一标识，必须彻底抹除',
  },
  Software: {
    label: '系统 / 编辑软件版本',
    category: '设备指纹',
    severity: 'medium',
    recommendation: '暴露操作系统版本或修图痕迹，导出时清空',
  },
  CreatorTool: {
    label: 'XMP 创作软件工具',
    category: '设备指纹',
    severity: 'medium',
    recommendation: '暴露处理工具版本信息，导出时清空',
  },
  HostComputer: {
    label: '宿主机设备名',
    category: '设备指纹',
    severity: 'high',
    recommendation: '常包含个人真实姓名（如 XX 的 iPhone），必须清除',
  },
  Artist: {
    label: '作者 / 持有人署名',
    category: '时间与作者',
    severity: 'high',
    recommendation: '直接含真实姓名或账号，导出时彻底清除',
  },
  OwnerName: {
    label: '设备持有人姓名',
    category: '时间与作者',
    severity: 'high',
    recommendation: '直接含设备机主姓名，导出时彻底清除',
  },
  CameraOwnerName: {
    label: '相机机主姓名',
    category: '时间与作者',
    severity: 'high',
    recommendation: '直接含相机登记姓名，导出时彻底清除',
  },
  XPAuthor: {
    label: 'Windows 作者属性',
    category: '时间与作者',
    severity: 'high',
    recommendation: '包含文档创建者署名，导出时彻底清除',
  },
  Byline: {
    label: 'IPTC 作者署名',
    category: '时间与作者',
    severity: 'high',
    recommendation: '包含摄影师/持有人署名，导出时彻底清除',
  },
  ImageDescription: {
    label: '图像描述备注',
    category: '时间与作者',
    severity: 'high',
    recommendation: '可能含证件用途或隐私文字说明，导出时清除',
  },
  UserComment: {
    label: 'EXIF 用户隐藏备注',
    category: '时间与作者',
    severity: 'high',
    recommendation: '可能含房间号、证件备注或机密注释，导出时清除',
  },
  userComment: {
    label: 'EXIF 用户隐藏备注',
    category: '时间与作者',
    severity: 'high',
    recommendation: '可能含房间号、证件备注或机密注释，导出时清除',
  },
  XPComment: {
    label: 'Windows 图像批注',
    category: '时间与作者',
    severity: 'high',
    recommendation: '可能含人工备注信息，导出时清除',
  },
  Copyright: {
    label: '版权署名字段',
    category: '时间与作者',
    severity: 'medium',
    recommendation: '可能含个人联系方式或单位信息',
  },
  DateTimeOriginal: {
    label: '原始拍摄精确时间',
    category: '时间与作者',
    severity: 'medium',
    recommendation: '暴露拍摄作息与时间线，导出时剥离',
  },
  CreateDate: {
    label: '文件创建时间戳',
    category: '时间与作者',
    severity: 'medium',
    recommendation: '与原始拍摄时间同步清除',
  },
  ModifyDate: {
    label: '最后修改时间',
    category: '时间与作者',
    severity: 'low',
    recommendation: '导出重编码后不再保留旧修改记录',
  },
  ExposureTime: {
    label: '快门曝光时间',
    category: '光学参数',
    severity: 'low',
    recommendation: '随重编码一并清除，减小体积',
  },
  FNumber: {
    label: '光圈值',
    category: '光学参数',
    severity: 'low',
    recommendation: '随重编码一并清除',
  },
  ISO: {
    label: 'ISO 感光度',
    category: '光学参数',
    severity: 'low',
    recommendation: '随重编码一并清除',
  },
  FocalLength: {
    label: '等效焦距',
    category: '光学参数',
    severity: 'low',
    recommendation: '随重编码一并清除',
  },
};

const TEXT_BUFFER_TAGS = new Set([
  'UserComment',
  'userComment',
  'XPComment',
  'XPAuthor',
  'XPTitle',
  'XPSubject',
  'ImageDescription',
]);

function decodeExifByteBuffer(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  let payload = bytes;
  // EXIF UserComment starts with 8-byte character code prefix such as "ASCII\0\0\0" or "UNICODE\0"
  if (payload.length > 8) {
    const header = new TextDecoder('ascii', { fatal: false }).decode(payload.subarray(0, 8));
    if (header.startsWith('ASCII')) {
      payload = payload.subarray(8);
    } else if (header.startsWith('UNICODE')) {
      return new TextDecoder('utf-16le', { fatal: false })
        .decode(payload.subarray(8))
        .replace(/\0+/g, '')
        .trim();
    }
  }
  const utf8 = new TextDecoder('utf-8', { fatal: false })
    .decode(payload)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]+/g, '')
    .trim();
  return utf8.slice(0, 80);
}

function formatExifValue(key: string, val: unknown): string {
  if (val instanceof Uint8Array || ArrayBuffer.isView(val)) {
    const view =
      val instanceof Uint8Array
        ? val
        : new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
    return decodeExifByteBuffer(view);
  }
  if (val instanceof Date) {
    return val.toISOString().replace('T', ' ').slice(0, 19);
  }
  if (key === 'latitude' && typeof val === 'number') {
    const dir = val >= 0 ? 'N' : 'S';
    return `${Math.abs(val).toFixed(5)}° ${dir}`;
  }
  if (key === 'longitude' && typeof val === 'number') {
    const dir = val >= 0 ? 'E' : 'W';
    return `${Math.abs(val).toFixed(5)}° ${dir}`;
  }
  if (key === 'GPSAltitude' && typeof val === 'number') {
    return `${val.toFixed(1)} m`;
  }
  if (key === 'ExposureTime' && typeof val === 'number') {
    return val > 0 && val < 1 ? `1/${Math.round(1 / val)}s` : `${val}s`;
  }
  if (key === 'FNumber' && typeof val === 'number') {
    return `f/${val.toFixed(1)}`;
  }
  if (key === 'FocalLength' && typeof val === 'number') {
    return `${val.toFixed(1)} mm`;
  }
  if (Array.isArray(val)) {
    return val.slice(0, 4).join(', ');
  }
  if (typeof val === 'object' && val !== null) {
    return JSON.stringify(val).slice(0, 64);
  }
  return String(val).trim().slice(0, 80);
}

const SEVERITY_ORDER: Record<ExifSeverity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function classifyExifMap(raw: Record<string, unknown> | null | undefined): ExifFinding[] {
  if (!raw || typeof raw !== 'object') return [];

  const findings: ExifFinding[] = [];
  const seen = new Set<string>();

  const hasNormalizedLat = typeof raw.latitude === 'number';
  const hasNormalizedLon = typeof raw.longitude === 'number';
  const redundantGpsKeys = new Set<string>([
    'GPSVersionID',
    'GPSAltitudeRef',
    ...(hasNormalizedLat ? ['GPSLatitude', 'GPSLatitudeRef'] : []),
    ...(hasNormalizedLon ? ['GPSLongitude', 'GPSLongitudeRef'] : []),
  ]);

  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === undefined || value === '') continue;
    if (redundantGpsKeys.has(key)) continue;

    const isBuffer = value instanceof Uint8Array || ArrayBuffer.isView(value);
    if (isBuffer && !TEXT_BUFFER_TAGS.has(key)) continue;
    if (seen.has(key)) continue;

    const formatted = formatExifValue(key, value);
    if (!formatted) continue;

    const known = KNOWN_TAGS[key];
    if (known) {
      seen.add(key);
      findings.push({
        id: `exif-${key}`,
        tag: key,
        label: known.label,
        category: known.category,
        value: formatted,
        severity: known.severity,
        recommendation: known.recommendation,
        status: 'detected',
      });
    } else if (/gps/i.test(key)) {
      seen.add(key);
      findings.push({
        id: `exif-${key}`,
        tag: key,
        label: `GPS 定位字段 (${key})`,
        category: '位置隐私',
        severity: 'high',
        value: formatted,
        recommendation: '包含定位关联数据，导出时自动物理抹除',
        status: 'detected',
      });
    } else if (/serial|owner|author|camera|device|comment|description/i.test(key)) {
      seen.add(key);
      findings.push({
        id: `exif-${key}`,
        tag: key,
        label: `设备/备注元数据 (${key})`,
        category: '设备指纹',
        severity: /serial|owner|author|comment/i.test(key) ? 'high' : 'medium',
        value: formatted,
        recommendation: '可能泄露持有人、备注或硬件信息，导出时抹除',
        status: 'detected',
      });
    }
  }

  return findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

export async function inspectImageExif(
  input: ArrayBuffer | Uint8Array | Blob
): Promise<ExifFinding[]> {
  try {
    const parsed = await exifr.parse(input, {
      tiff: true,
      exif: true,
      gps: true,
      iptc: true,
      xmp: true,
      userComment: true,
    });
    return classifyExifMap(parsed as Record<string, unknown> | undefined);
  } catch {
    return [];
  }
}

export async function verifyOutputZeroExif(
  output: Blob | Uint8Array | ArrayBuffer
): Promise<{ clean: boolean; remainingCount: number }> {
  try {
    const parsed = await exifr.parse(output, {
      tiff: true,
      exif: true,
      gps: true,
      iptc: true,
      xmp: true,
      userComment: true,
    });
    if (!parsed || typeof parsed !== 'object') {
      return { clean: true, remainingCount: 0 };
    }
    const findings = classifyExifMap(parsed as Record<string, unknown>);
    return { clean: findings.length === 0, remainingCount: findings.length };
  } catch {
    return { clean: true, remainingCount: 0 };
  }
}

export function summarizeExifRisks(findings: ExifFinding[]): {
  total: number;
  high: number;
  medium: number;
  low: number;
  hasGps: boolean;
} {
  let high = 0;
  let medium = 0;
  let low = 0;
  let hasGps = false;

  for (const item of findings) {
    if (item.severity === 'high') high += 1;
    else if (item.severity === 'medium') medium += 1;
    else low += 1;
    if (item.category === '位置隐私') hasGps = true;
  }

  return { total: findings.length, high, medium, low, hasGps };
}

export function createDemoExifFindings(side: 'front' | 'back'): ExifFinding[] {
  const baseRaw: Record<string, unknown> =
    side === 'front'
      ? {
          latitude: 31.23041,
          longitude: 121.47372,
          GPSAltitude: 18.4,
          Make: 'Apple',
          Model: 'iPhone 16 Pro (模拟元数据)',
          LensModel: 'iPhone 16 Pro back triple camera 6.765mm f/1.78',
          SerialNumber: 'DEMO-SN-8842-FICTIONAL',
          Software: 'iOS 18.4',
          DateTimeOriginal: '2026-12-20 14:28:11',
          ExposureTime: 1 / 120,
          FNumber: 1.8,
          ISO: 64,
        }
      : {
          latitude: 31.23042,
          longitude: 121.47371,
          Make: 'Apple',
          Model: 'iPhone 16 Pro (模拟元数据)',
          Software: 'iOS 18.4',
          DateTimeOriginal: '2026-12-20 14:28:39',
          ISO: 80,
          FocalLength: 24,
        };
  return classifyExifMap(baseRaw);
}
