import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getJakartaDateString,
  resolveDeviceInfoFromInputs,
} from '../src/lib/deviceInfo.ts';
import { CAREER_GUIDES, getCareerGuideBySlug } from '../src/data/careerGuides.ts';
import {
  checkAiExperiencePrerequisites,
  evaluateSlidingWindowRateLimit,
} from '../src/lib/aiRules.ts';
import {
  buildCvDownloadHash,
  buildPortfolioDownloadHash,
  buildQrDownloadHashes,
  canonicalSerialize,
  RE_DOWNLOAD_MAX_PER_MIN,
  RE_DOWNLOAD_WINDOW_MS,
  resolveQrConsumeHash,
  sha256Hex,
} from '../src/lib/downloadHash.ts';
import { runBulkDelete } from '../src/lib/bulkDelete.ts';
import { computeAdminDashboardMetrics } from '../src/components/admin/adminTypes.ts';
import type { CVData } from '../src/types/cv.ts';

test('resolveDeviceInfoFromInputs maps Samsung A07 model hint to friendly label', () => {
  const info = resolveDeviceInfoFromInputs({
    userAgent:
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
    hintModel: 'SM-A075F',
    hintPlatform: 'Android',
    hintPlatformVersion: '14.0.0',
    hintMobile: true,
  });

  assert.equal(info.deviceModel, 'Samsung Galaxy A07 (SM-A075F)');
  assert.equal(info.deviceOs, 'Android 14');
  assert.equal(info.deviceBrowser, 'Chrome');
  assert.equal(info.deviceType, 'mobile');
});

test('resolveDeviceInfoFromInputs detects iPhone and desktop devices cleanly', () => {
  const iphone = resolveDeviceInfoFromInputs({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });
  assert.equal(iphone.deviceModel, 'Apple iPhone');
  assert.equal(iphone.deviceBrowser, 'Safari');
  assert.equal(iphone.deviceType, 'mobile');

  const winPc = resolveDeviceInfoFromInputs({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    hintPlatform: 'Windows',
    hintPlatformVersion: '15.0.0',
    hintMobile: false,
  });
  assert.equal(winPc.deviceModel, 'Windows PC');
  assert.equal(winPc.deviceOs, 'Windows 11');
  assert.equal(winPc.deviceBrowser, 'Edge');
  assert.equal(winPc.deviceType, 'desktop');
});

test('getJakartaDateString rolls over precisely at 00:00 WIB (17:00 UTC)', () => {
  const beforeMidnightWib = new Date('2026-12-01T16:59:59.000Z'); // 23:59:59 WIB 1 Des
  const atMidnightWib = new Date('2026-12-01T17:00:00.000Z'); // 00:00:00 WIB 2 Des

  assert.equal(getJakartaDateString(beforeMidnightWib), '2026-12-01');
  assert.equal(getJakartaDateString(atMidnightWib), '2026-12-02');
});

test('CAREER_GUIDES entries have unique slugs and appear in sitemap.xml', () => {
  assert.ok(CAREER_GUIDES.length >= 8);
  const slugs = new Set<string>();
  const sitemapXml = fs.readFileSync(
    path.resolve(process.cwd(), 'public/sitemap.xml'),
    'utf8'
  );

  for (const guide of CAREER_GUIDES) {
    assert.ok(!slugs.has(guide.slug), `Duplicate slug: ${guide.slug}`);
    slugs.add(guide.slug);
    assert.ok(guide.sections.length >= 2);
    assert.equal(getCareerGuideBySlug(guide.slug)?.title, guide.title);
    assert.ok(
      sitemapXml.includes(`/panduan/${guide.slug}`),
      `Missing sitemap entry for ${guide.slug}`
    );
  }
});

test('evaluateSlidingWindowRateLimit enforces max 3 AI requests per 60 seconds', () => {
  const t0 = 1_000_000;
  const r1 = evaluateSlidingWindowRateLimit([], t0);
  assert.equal(r1.allowed, true);

  const r2 = evaluateSlidingWindowRateLimit(r1.activeTimestamps, t0 + 5_000);
  assert.equal(r2.allowed, true);

  const r3 = evaluateSlidingWindowRateLimit(r2.activeTimestamps, t0 + 10_000);
  assert.equal(r3.allowed, true);
  assert.equal(r3.activeTimestamps.length, 3);

  const r4 = evaluateSlidingWindowRateLimit(r3.activeTimestamps, t0 + 20_000);
  assert.equal(r4.allowed, false);
  assert.equal(r4.retryAfterSeconds, 40);

  // Setelah 60 detik berlalu dari request pertama, kembali diizinkan
  const r5 = evaluateSlidingWindowRateLimit(r3.activeTimestamps, t0 + 60_001);
  assert.equal(r5.allowed, true);
});

test('checkAiExperiencePrerequisites requires company, position, and non-empty description draft', () => {
  const dummyCv = {} as CVData;
  const emptyCheck = checkAiExperiencePrerequisites(dummyCv, {
    id: '1',
    company: 'PT Trivora',
    position: 'Web Developer',
    employmentType: 'Full-time',
    location: 'Jakarta',
    startDate: '2025-01-01',
    endDate: '',
    isCurrentJob: true,
    description: '',
  });
  assert.equal(emptyCheck.ready, false);
  assert.ok(emptyCheck.missing.some((m) => m.includes('Draf Deskripsi Pekerjaan')));

  const validCheck = checkAiExperiencePrerequisites(dummyCv, {
    id: '1',
    company: 'PT Trivora',
    position: 'Web Developer',
    employmentType: 'Full-time',
    location: 'Jakarta',
    startDate: '2025-01-01',
    endDate: '',
    isCurrentJob: true,
    description: '<p>Membuat aplikasi web dengan Laravel dan React</p>',
  });
  assert.equal(validCheck.ready, true);
});

test('sha256Hex matches standard NIST vector and canonicalSerialize normalizes key order', () => {
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(
    canonicalSerialize({ b: 2, a: { y: 'halo 😊', x: true } }),
    canonicalSerialize({ a: { x: true, y: 'halo 😊' }, b: 2 })
  );
});

test('buildCvDownloadHash & buildPortfolioDownloadHash stay equal for identical data and change on any edit', () => {
  const cvA = { fullName: 'Budi Santoso', summary: 'Web Developer', skills: { hardSkills: 'Laravel, React' } };
  const cvASameDifferentOrder = { skills: { hardSkills: 'Laravel, React' }, summary: 'Web Developer', fullName: 'Budi Santoso' };
  const cvB = { ...cvA, summary: 'Senior Web Developer' };

  const hashA1 = buildCvDownloadHash('ats_builder', cvA);
  const hashA2 = buildCvDownloadHash('ats_builder', cvASameDifferentOrder);
  const hashB = buildCvDownloadHash('ats_builder', cvB);
  const hashCm = buildCvDownloadHash('creative_management', cvA);

  assert.equal(hashA1, hashA2);
  assert.notEqual(hashA1, hashB);
  assert.notEqual(hashA1, hashCm);

  const deckA = { cover: { fullName: 'Budi' }, projects: [{ id: 'p1', title: 'Toko Online' }] };
  const deckSame = { projects: [{ title: 'Toko Online', id: 'p1' }], cover: { fullName: 'Budi' } };
  const deckEdited = { cover: { fullName: 'Budi' }, projects: [{ id: 'p1', title: 'Toko Online v2' }] };

  assert.equal(buildPortfolioDownloadHash(deckA), buildPortfolioDownloadHash(deckSame));
  assert.notEqual(buildPortfolioDownloadHash(deckA), buildPortfolioDownloadHash(deckEdited));
});

test('buildQrDownloadHashes ignores paidCustomDomainSlug, binds shortCode+domain, and flags newPassword edits', () => {
  const baseQr = {
    shortCode: 'budi-qr',
    publicDomain: 'freebuildcv.tech',
    qrType: 'url',
    content: { type: 'url', url: 'https://example.com', qrName: 'Porto' },
    style: { dotColor: '#000000', frameType: 'pill-bottom', domainMode: 'custom' },
    requiresPassword: false,
  };

  const first = buildQrDownloadHashes(baseQr);
  const withPaidMarker = buildQrDownloadHashes({
    ...baseQr,
    style: { ...baseQr.style, paidCustomDomainSlug: 'budi-qr' },
  });
  assert.equal(first.recordHash, withPaidMarker.recordHash);
  assert.equal(first.precheckHash, first.recordHash);

  // Hapus QR lalu buat QR baru dengan shortCode berbeda (walau konten sama) -> hash harus beda
  const recreatedQr = buildQrDownloadHashes({
    ...baseQr,
    shortCode: 'budi-qr-baru',
  });
  assert.notEqual(first.recordHash, recreatedQr.recordHash);

  // Isi password baru -> precheckHash berbeda agar tetap dikenakan kredit edit
  const withNewPassword = buildQrDownloadHashes({
    ...baseQr,
    requiresPassword: true,
    newPassword: 'secret123',
  });
  assert.notEqual(withNewPassword.precheckHash, withNewPassword.recordHash);
});

test('re-download anti-spam window allows up to 5 free re-downloads per minute and throttles the 6th', () => {
  let timestamps: number[] = [];
  const t0 = 5_000_000;
  for (let i = 0; i < RE_DOWNLOAD_MAX_PER_MIN; i += 1) {
    const res = evaluateSlidingWindowRateLimit(
      timestamps,
      t0 + i * 1_000,
      RE_DOWNLOAD_MAX_PER_MIN,
      RE_DOWNLOAD_WINDOW_MS
    );
    assert.equal(res.allowed, true);
    timestamps = res.activeTimestamps;
  }

  const blocked = evaluateSlidingWindowRateLimit(
    timestamps,
    t0 + 10_000,
    RE_DOWNLOAD_MAX_PER_MIN,
    RE_DOWNLOAD_WINDOW_MS
  );
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 50);
});

test('runBulkDelete collects succeeded IDs and reports partial failures accurately', async () => {
  const items = [
    { id: '1', ok: true },
    { id: '2', ok: false },
    { id: '3', ok: true },
    { id: '4', ok: true },
    { id: '5', ok: false },
  ];

  const res = await runBulkDelete(
    items,
    (item) => item.id,
    async (item) =>
      item.ok ? { error: null } : { error: new Error(`Failed ${item.id}`) },
    2
  );

  assert.deepEqual(res.deletedIds, ['1', '3', '4']);
  assert.equal(res.failedCount, 2);
  assert.equal(res.lastError?.message, 'Failed 5');
});

test('computeAdminDashboardMetrics aggregates real user, guest, quota, and device metrics accurately', () => {
  const now = new Date('2026-12-01T10:00:00.000Z');
  const metrics = computeAdminDashboardMetrics({
    now,
    userDlLimit: 12,
    guestDlLimit: 6,
    users: [
      {
        id: 'u1',
        email: 'admin@example.com',
        created_at: '2026-11-30T10:00:00.000Z',
        last_active_at: '2026-12-01T08:00:00.000Z',
        raw_user_meta_data: { is_admin: true, download_count: 20 },
        daily_count: 12,
        total_downloads: 20,
        ai_daily_count: 3,
        ai_total_count: 9,
        device_type: 'desktop',
        device_os: 'Windows 11',
      },
      {
        id: 'u2',
        email: 'user@example.com',
        created_at: '2026-12-01T07:00:00.000Z',
        last_active_at: '2026-12-01T07:00:00.000Z',
        raw_user_meta_data: { is_admin: false },
        daily_count: 2,
        total_downloads: 5,
        ai_daily_count: 1,
        ai_total_count: 2,
        device_type: 'mobile',
        device_os: 'Android 14',
      },
    ],
    guests: [
      {
        ip_address: '1.2.3.4',
        fingerprint: 'fp_abc',
        daily_downloads: 6,
        total_downloads: 10,
        ai_daily_count: 2,
        ai_total_count: 4,
        device_type: 'mobile',
        device_os: 'iOS 17',
        last_download: '2026-12-01T09:00:00.000Z',
      },
    ],
  });

  assert.equal(metrics.totalUsers, 2);
  assert.equal(metrics.totalGuests, 1);
  assert.equal(metrics.adminCount, 1);
  assert.equal(metrics.totalDailyDl, 20);
  assert.equal(metrics.totalDailyAi, 6);
  assert.equal(metrics.totalAllTimeOutputs, 50);
  assert.equal(metrics.usersHittingLimit, 1);
  assert.equal(metrics.guestsHittingLimit, 1);
  assert.equal(metrics.userSharePct, 67);
  assert.equal(metrics.guestSharePct, 33);
  assert.equal(metrics.mobileCount, 2);
  assert.equal(metrics.desktopCount, 1);
  assert.equal(metrics.series7d.length, 7);
  assert.equal(metrics.series7d[6].usersActive, 2);
  assert.equal(metrics.series7d[6].guestsActive, 1);
});

test('resolveQrConsumeHash keeps second-format downloads free while charging password rotations', () => {
  const initialHashes = buildQrDownloadHashes({
    shortCode: 'kartu-rani',
    publicDomain: 'freebuildcv.tech',
    qrType: 'vcard',
    content: { fullName: 'Rani', avatarDataUrl: 'data:image/png;base64,AAA' },
    style: {},
    requiresPassword: false,
    newPassword: 'rahasia-awal',
  });
  const finalSavedHashes = buildQrDownloadHashes({
    shortCode: 'kartu-rani',
    publicDomain: 'freebuildcv.tech',
    qrType: 'vcard',
    content: {
      fullName: 'Rani',
      avatarDataUrl: 'https://demo.supabase.co/storage/v1/object/public/portfolio-images/u1/qr/kartu-rani/avatar.webp',
    },
    style: {},
    requiresPassword: true,
    newPassword: '',
  });

  // First download with new password should record finalSavedHash (same base used by subsequent SVG download)
  assert.equal(
    resolveQrConsumeHash({
      precheckHash: initialHashes.precheckHash,
      precheckRecordHash: initialHashes.recordHash,
      finalSavedHash: finalSavedHashes.recordHash,
      downloadedHashes: [],
    }),
    finalSavedHashes.recordHash
  );

  // Rotating password again on an already-recorded QR records precheckHash (includes new password digest)
  assert.equal(
    resolveQrConsumeHash({
      precheckHash: initialHashes.precheckHash,
      precheckRecordHash: initialHashes.recordHash,
      finalSavedHash: finalSavedHashes.recordHash,
      downloadedHashes: [finalSavedHashes.recordHash],
    }),
    initialHashes.precheckHash
  );

  // Exporting another format without newPassword always uses finalSavedHash
  assert.equal(
    resolveQrConsumeHash({
      precheckHash: finalSavedHashes.precheckHash,
      precheckRecordHash: finalSavedHashes.recordHash,
      finalSavedHash: finalSavedHashes.recordHash,
      downloadedHashes: [finalSavedHashes.recordHash],
    }),
    finalSavedHashes.recordHash
  );
});
