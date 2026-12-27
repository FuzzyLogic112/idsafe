import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import {
  A4_HEIGHT_MM,
  A4_HEIGHT_PT,
  A4_WIDTH_MM,
  A4_WIDTH_PT,
  ID1_HEIGHT_MM,
  ID1_WIDTH_MM,
  MM_TO_PT,
  computeA4Placements,
  generateA4PdfBytes,
} from '../src/core/a4PdfLayout';
import {
  decryptVaultPayload,
  encryptVaultPayload,
} from '../src/core/cryptoVault';
import {
  classifyExifMap,
  createDemoExifFindings,
  summarizeExifRisks,
  verifyOutputZeroExif,
} from '../src/core/exifAudit';
import {
  addDaysYmd,
  createDefaultWatermarkConfig,
  formatDateYmd,
  parseDateYmd,
} from '../src/core/presets';
import {
  clamp01,
  mapBoxToPixels,
  normalizeRedactionRect,
} from '../src/core/redactionEngine';
import {
  computeTargetDimensions,
  solveTargetQuality,
} from '../src/core/sizeCompressor';
import {
  buildWatermarkText,
  computeWatermarkStamps,
} from '../src/core/watermarkEngine';

// Minimal valid 1x1 PNG bytes (no EXIF) for real pdf-lib embedding & EXIF verification tests
const CLEAN_1X1_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  )
);

describe('Date helpers & presets', () => {
  it('formats and adds days safely across month boundaries', () => {
    const base = new Date(2026, 11, 27); // 2026-12-27
    expect(formatDateYmd(base)).toBe('2026-12-27');
    expect(addDaysYmd(base, 7)).toBe('2027-01-03');
  });

  it('falls back safely on invalid calendar dates instead of throwing', () => {
    const parsed = parseDateYmd('2026-02-31');
    expect(Number.isNaN(parsed.getTime())).toBe(false);
    const valid = parseDateYmd('2027-01-15');
    expect(formatDateYmd(valid)).toBe('2027-01-15');
  });
});

describe('EXIF / GPS privacy classification engine', () => {
  it('classifies GPS coordinates and hardware serial numbers as HIGH severity first', () => {
    const findings = classifyExifMap({
      ISO: 100,
      Model: 'iPhone 16 Pro',
      latitude: 31.23041,
      longitude: 121.47372,
      SerialNumber: 'SN-999123',
      DateTimeOriginal: new Date('2026-12-20T06:00:00Z'),
    });

    expect(findings.length).toBe(6);
    expect(findings[0].severity).toBe('high');
    expect(findings.filter((f) => f.severity === 'high').length).toBe(3);

    const summary = summarizeExifRisks(findings);
    expect(summary.hasGps).toBe(true);
    expect(summary.high).toBe(3);
    expect(summary.medium).toBe(2);
    expect(summary.low).toBe(1);
  });

  it('catches unknown custom GPS and owner tags heuristically', () => {
    const findings = classifyExifMap({
      CustomGPSDestBearing: 182.5,
      CameraOwnerName: 'Zhang San',
    });
    expect(findings.some((f) => f.severity === 'high' && f.tag === 'CustomGPSDestBearing')).toBe(true);
    expect(findings.some((f) => f.severity === 'medium' && f.tag === 'CameraOwnerName')).toBe(true);
  });

  it('generates realistic fictional demo findings for front and back sides', () => {
    const front = createDemoExifFindings('front');
    const back = createDemoExifFindings('back');
    expect(front.length).toBeGreaterThanOrEqual(8);
    expect(back.length).toBeGreaterThanOrEqual(5);
    expect(summarizeExifRisks(front).hasGps).toBe(true);
  });

  it('verifies clean re-encoded PNG bytes contain 0 residual EXIF tags', async () => {
    const result = await verifyOutputZeroExif(CLEAN_1X1_PNG);
    expect(result.clean).toBe(true);
    expect(result.remainingCount).toBe(0);
  });
});

describe('Watermark layout engine', () => {
  it('builds purpose + expiry text accurately', () => {
    const cfg = createDefaultWatermarkConfig(new Date(2026, 11, 27));
    cfg.purpose = '办宽带实名核验';
    cfg.expiryDate = '2027-01-03';
    expect(buildWatermarkText(cfg)).toBe('仅供 办宽带实名核验 使用，他用无效 · 有效期至 2027-01-03');

    cfg.includeDate = false;
    expect(buildWatermarkText(cfg)).toBe('仅供 办宽带实名核验 使用，他用无效');
  });

  it('produces cross-hatched dual-angle stamps when pattern is cross', () => {
    const cfg = createDefaultWatermarkConfig();
    cfg.pattern = 'cross';
    cfg.angle = -28;
    const stamps = computeWatermarkStamps(1028, 648, cfg);
    expect(stamps.length).toBeGreaterThan(6);
    expect(stamps.some((s) => s.angleDeg === -28 && !s.secondary)).toBe(true);
    expect(stamps.some((s) => s.angleDeg === 28 && s.secondary)).toBe(true);
  });

  it('produces perimeter stamps avoiding center portrait in border mode', () => {
    const cfg = createDefaultWatermarkConfig();
    cfg.pattern = 'border';
    cfg.density = 3;
    const stamps = computeWatermarkStamps(1028, 648, cfg);
    expect(stamps.length).toBe(8);
    // None of the border stamps should sit right in the middle face region
    for (const s of stamps) {
      const inCenter = s.x > 200 && s.x < 828 && s.y > 120 && s.y < 528;
      expect(inCenter).toBe(false);
    }
  });

  it('returns empty stamps when disabled', () => {
    const cfg = createDefaultWatermarkConfig();
    cfg.enabled = false;
    expect(computeWatermarkStamps(1028, 648, cfg)).toEqual([]);
  });
});

describe('Redaction geometry engine', () => {
  it('normalizes reversed drag coordinates and rejects microscopic clicks', () => {
    const tiny = normalizeRedactionRect(0.2, 0.2, 0.205, 0.205, 'frosted');
    expect(tiny).toBeNull();

    const box = normalizeRedactionRect(0.7, 0.85, 0.45, 0.75, 'mosaic', 16, '身份证号');
    expect(box).not.toBeNull();
    expect(box!.x).toBe(0.45);
    expect(box!.y).toBe(0.75);
    expect(box!.w).toBe(0.25);
    expect(box!.h).toBe(0.1);
    expect(box!.style).toBe('mosaic');
  });

  it('clamps out-of-bounds values cleanly and maps to pixel bounds', () => {
    expect(clamp01(-0.4)).toBe(0);
    expect(clamp01(1.8)).toBe(1);
    const px = mapBoxToPixels(
      { id: '1', x: 0.5, y: 0.5, w: 0.25, h: 0.2, style: 'solid', strength: 10, label: '' },
      1000,
      500
    );
    expect(px).toEqual({ px: 500, py: 250, pw: 250, ph: 100 });
  });
});

describe('Target-KB binary search & ID photo dimension solver', () => {
  it('computes center-cropped standard Chinese 1-inch and 2-inch specs without distortion', () => {
    const oneInch = computeTargetDimensions(1000, 1000, 'cn-1inch', 0, 0);
    expect(oneInch.width).toBe(295);
    expect(oneInch.height).toBe(413);
    expect(oneInch.cropH).toBe(1000);
    expect(oneInch.cropW).toBeCloseTo(714, -1);

    const twoInch = computeTargetDimensions(1200, 800, 'cn-2inch', 0, 0);
    expect(twoInch.width).toBe(413);
    expect(twoInch.height).toBe(579);
  });

  it('converges quickly to the highest quality below target byte budget', async () => {
    // Monotonic synthetic encoder: size grows linearly with quality from 20KB to 220KB
    const targetBytes = 50 * 1024;
    const result = await solveTargetQuality(targetBytes, async (q) => {
      const bytes = Math.round((20 + q * 200) * 1024);
      return { payload: `q=${q}`, bytes };
    });

    expect(result.hitTarget).toBe(true);
    expect(result.bytes).toBeLessThanOrEqual(targetBytes);
    // Should be close to 50KB (at least > 45KB) rather than over-crushing quality
    expect(result.bytes).toBeGreaterThan(45 * 1024);
    expect(result.iterations).toBeLessThanOrEqual(9);
  });

  it('reports hitTarget=false cleanly if even minQuality exceeds budget', async () => {
    const result = await solveTargetQuality(10 * 1024, async (q) => ({
      payload: q,
      bytes: Math.round((25 + q * 100) * 1024),
    }));
    expect(result.hitTarget).toBe(false);
    expect(result.quality).toBe(0.12);
  });

  it('returns max quality immediately when high quality already fits under target budget', async () => {
    const result = await solveTargetQuality(300 * 1024, async (q) => ({
      payload: q,
      bytes: Math.round((40 + q * 100) * 1024),
    }));
    expect(result.hitTarget).toBe(true);
    expect(result.quality).toBe(0.94);
    expect(result.iterations).toBe(1);
  });

  it('handles custom and original dimension specs safely', () => {
    const orig = computeTargetDimensions(1600, 1000, 'original', 500, 500);
    expect(orig).toEqual({ width: 1600, height: 1000, cropX: 0, cropY: 0, cropW: 1600, cropH: 1000 });

    const custom = computeTargetDimensions(1000, 1000, 'custom', 600, 400);
    expect(custom.width).toBe(600);
    expect(custom.height).toBe(400);
    expect(custom.cropW).toBe(1000);
    expect(custom.cropH).toBe(667);
  });
});

describe('1:1 Physical ISO ID-1 (85.6mm x 54.0mm) A4 PDF Engine', () => {
  it('places front and back ID cards horizontally centered at exact 85.6mm x 54.0mm on A4', () => {
    const placements = computeA4Placements('id-pair', 2);
    expect(placements.length).toBe(2);

    for (const p of placements) {
      expect(p.pageIndex).toBe(0);
      expect(p.widthMm).toBeCloseTo(ID1_WIDTH_MM, 4);
      expect(p.heightMm).toBeCloseTo(ID1_HEIGHT_MM, 4);
      expect(p.xMm).toBeCloseTo((A4_WIDTH_MM - ID1_WIDTH_MM) / 2, 4);
      expect(p.widthPt / MM_TO_PT).toBeCloseTo(85.6, 3);
      expect(p.heightPt / MM_TO_PT).toBeCloseTo(54.0, 3);
    }

    // Cards must not overlap vertically
    const gapMm = placements[1].topMm - (placements[0].topMm + placements[0].heightMm);
    expect(gapMm).toBeGreaterThanOrEqual(30);
    expect(placements[1].topMm + placements[1].heightMm).toBeLessThan(A4_HEIGHT_MM - 40);
  });

  it('paginates 5 cards cleanly into 2 pages in 2x2 grid mode', () => {
    const placements = computeA4Placements('grid-2x2', 5);
    expect(placements.length).toBe(5);
    expect(placements[3].pageIndex).toBe(0);
    expect(placements[4].pageIndex).toBe(1);
  });

  it('generates a valid real A4 PDF binary with stripped author metadata', async () => {
    const pdfBytes = await generateA4PdfBytes(
      [
        { bytes: CLEAN_1X1_PNG, mimeType: 'image/png', width: 1028, height: 648 },
        { bytes: CLEAN_1X1_PNG, mimeType: 'image/png', width: 1028, height: 648 },
      ],
      {
        layout: 'id-pair',
        grayscalePhotocopy: false,
        showCutGuides: true,
        showFooterNote: true,
        footerText: 'demo',
      }
    );

    expect(pdfBytes.byteLength).toBeGreaterThan(500);
    const loaded = await PDFDocument.load(pdfBytes);
    expect(loaded.getPageCount()).toBe(1);
    const page = loaded.getPage(0);
    const { width, height } = page.getSize();
    expect(width).toBeCloseTo(A4_WIDTH_PT, 1);
    expect(height).toBeCloseTo(A4_HEIGHT_PT, 1);
    expect(loaded.getAuthor()).toBe('');
  });
});

describe('Web Crypto AES-256-GCM .idsafe encrypted vault', () => {
  it('encrypts and decrypts structured document vault roundtrip with a 6-digit PIN', async () => {
    const secret = {
      version: 1,
      purpose: '房屋租赁备案',
      docs: [{ name: 'front.png', redactions: 2 }],
    };

    const envelope = await encryptVaultPayload(secret, '258369');
    expect(envelope.magic).toBe('IDSAFE-VAULT-V1');
    expect(envelope.algorithm).toBe('AES-256-GCM');
    expect(envelope.ciphertextB64).not.toContain('房屋租赁备案');

    const restored = await decryptVaultPayload<typeof secret>(envelope, '258369');
    expect(restored).toEqual(secret);
  });

  it('rejects wrong PIN and tampered ciphertext', async () => {
    const envelope = await encryptVaultPayload({ hello: 'world' }, '135790');
    await expect(decryptVaultPayload(envelope, '000000')).rejects.toThrow();

    const tampered = {
      ...envelope,
      ciphertextB64: envelope.ciphertextB64.slice(0, -4) + 'AAAA',
    };
    await expect(decryptVaultPayload(tampered, '135790')).rejects.toThrow();
  });
});
