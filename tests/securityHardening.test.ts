import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  checkDistributedRateLimit,
  escapeHtml,
  evaluateHoneypotAndTiming,
  getTrustedClientIp,
  isAdminAppUser,
  isAllowedSupabaseStorageImageUrl,
  isStrictSubdomainSlug,
  isValidQrShortCodeQuery,
  readJsonBodyWithLimit,
} from '../api/_security.ts';
import {
  base64UrlEncode,
  verifyPartnerJwt,
  verifyWebhookTimestamp,
} from '../api/_partnerAuth.ts';
import middleware from '../middleware.ts';
import { escapeCsvCell, sanitizeHtml } from '../src/utils/sanitizeHtml.ts';
import { generateVCardVcfString } from '../src/lib/qrHelpers.ts';
import { INITIAL_VCARD_CONTENT } from '../src/types/qrGenerator.ts';

test('isAdminAppUser trusts ONLY app_metadata.is_admin and ignores forged user_metadata', () => {
  assert.equal(isAdminAppUser({ app_metadata: { is_admin: true } }), true);
  assert.equal(isAdminAppUser({ app_metadata: { is_admin: false } }), false);
  assert.equal(isAdminAppUser({ app_metadata: {} }), false);
  // Forged user_metadata must never grant admin access
  assert.equal(
    isAdminAppUser({
      app_metadata: {},
      user_metadata: { is_admin: true },
    } as unknown as { app_metadata?: Record<string, unknown> }),
    false
  );
});

test('getTrustedClientIp prioritizes Vercel edge headers and ignores spoofed leftmost X-Forwarded-For', () => {
  const reqVercel = new Request('https://www.freebuildcv.tech/api/track-visit', {
    headers: {
      'x-forwarded-for': '1.2.3.4, 203.0.113.9',
      'cf-connecting-ip': '9.9.9.9',
      'x-vercel-forwarded-for': '198.51.100.42',
    },
  });
  assert.equal(getTrustedClientIp(reqVercel), '198.51.100.42');

  const reqFallback = new Request('https://www.freebuildcv.tech/api/track-visit', {
    headers: {
      'x-forwarded-for': '1.1.1.1, 203.0.113.55',
    },
  });
  // Takes rightmost proxy-appended IP, not attacker-spoofed leftmost IP
  assert.equal(getTrustedClientIp(reqFallback), '203.0.113.55');
});

test('QR slug validators reject SQL ILIKE wildcards and invalid formats', () => {
  assert.equal(isValidQrShortCodeQuery('kartu-rani'), true);
  assert.equal(isValidQrShortCodeQuery('Ab12Cd34'), true);
  assert.equal(isValidQrShortCodeQuery('%'), false);
  assert.equal(isValidQrShortCodeQuery('rani_%'), false);
  assert.equal(isValidQrShortCodeQuery('../etc/passwd'), false);
  assert.equal(isStrictSubdomainSlug('nara-sales-01'), true);
  assert.equal(isStrictSubdomainSlug('a_b'), false);
});

test('isAllowedSupabaseStorageImageUrl prevents Open Redirects in /api/og-image', () => {
  const prevUrl = process.env.SUPABASE_URL;
  process.env.SUPABASE_URL = 'https://demo-project.supabase.co';
  try {
    assert.equal(
      isAllowedSupabaseStorageImageUrl(
        'https://demo-project.supabase.co/storage/v1/object/public/portfolio-images/u1/qr/slug/avatar.webp'
      ),
      true
    );
    assert.equal(isAllowedSupabaseStorageImageUrl('https://evil-phish.example/redirect'), false);
    assert.equal(
      isAllowedSupabaseStorageImageUrl(
        'http://demo-project.supabase.co/storage/v1/object/public/portfolio-images/u1/a.png'
      ),
      false
    );
    assert.equal(
      isAllowedSupabaseStorageImageUrl(
        'https://demo-project.supabase.co/storage/v1/object/public/other-bucket/a.png'
      ),
      false
    );
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
  }
});

test('evaluateHoneypotAndTiming detects filled honeypot fields and sub-second bot submits', () => {
  assert.equal(evaluateHoneypotAndTiming({ hp_ref_code: 'http://spam.bot' }).triggered, true);
  assert.equal(
    evaluateHoneypotAndTiming({ hp_ref_code: '', formRenderedAt: Date.now() - 100 }, 800).triggered,
    true
  );
  assert.equal(
    evaluateHoneypotAndTiming({ hp_ref_code: '', formRenderedAt: Date.now() - 3000 }, 800).triggered,
    false
  );
});

test('readJsonBodyWithLimit enforces Content-Type and byte cap', async () => {
  const wrongCt = new Request('https://example.com/api/test', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '{"a":1}',
  });
  const resWrong = await readJsonBodyWithLimit(wrongCt, 1024);
  assert.equal(resWrong.ok, false);
  if (!resWrong.ok) assert.equal(resWrong.response.status, 415);

  const oversized = new Request('https://example.com/api/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'x'.repeat(2048) }),
  });
  const resBig = await readJsonBodyWithLimit(oversized, 512);
  assert.equal(resBig.ok, false);
  if (!resBig.ok) assert.equal(resBig.response.status, 413);
});

test('checkDistributedRateLimit enforces window limit and returns retryAfterSeconds', async () => {
  const ns = `unit_rl_${Date.now()}`;
  const r1 = await checkDistributedRateLimit({ namespace: ns, key: 'ip1', max: 2, windowSec: 60 });
  const r2 = await checkDistributedRateLimit({ namespace: ns, key: 'ip1', max: 2, windowSec: 60 });
  const r3 = await checkDistributedRateLimit({ namespace: ns, key: 'ip1', max: 2, windowSec: 60 });
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSeconds >= 1);
});

test('escapeHtml, sanitizeHtml, and escapeCsvCell neutralize XSS and spreadsheet formula injection', () => {
  assert.equal(
    escapeHtml('<img src=x onerror="alert(1)">'),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
  );

  const cleaned = sanitizeHtml(
    '<p>Halo</p><script>alert(1)</script><svg onload=alert(2)></svg><a href=" javascript:alert(3)">x</a><strong>Oke</strong>'
  );
  assert.ok(!cleaned.includes('<script'));
  assert.ok(!cleaned.includes('<svg'));
  assert.ok(!cleaned.includes('javascript:'));
  assert.ok(cleaned.includes('<p>Halo</p>'));
  assert.ok(cleaned.includes('<strong>Oke</strong>'));

  assert.equal(escapeCsvCell('=CMD|\' /C calc\'!A0'), `"'=CMD|' /C calc'!A0"`);
  assert.equal(escapeCsvCell('+1+1'), `"' +1+1"`.replace(' ', ''));
  assert.equal(escapeCsvCell('Budi "Senior"'), '"Budi ""Senior"""');
});

test('verifyPartnerJwt rejects non-HS256 algorithms and mismatched expectedAction', () => {
  const secret = 'test-secret-key-min-32-characters-long-12345';
  const exp = Math.floor(Date.now() / 1000) + 300;

  // alg: none forged token
  const noneHeader = base64UrlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify({ action: 'launch', exp }));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${noneHeader}.${body}`, 'utf8').digest()
  );
  assert.equal(verifyPartnerJwt(`${noneHeader}.${body}.${sig}`, secret).valid, false);

  // Valid HS256 partner_logout token rejected when launch is expected
  const hsHeader = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const logoutBody = base64UrlEncode(JSON.stringify({ action: 'partner_logout', exp }));
  const logoutSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${hsHeader}.${logoutBody}`, 'utf8').digest()
  );
  assert.equal(
    verifyPartnerJwt(`${hsHeader}.${logoutBody}.${logoutSig}`, secret, 'launch').valid,
    false
  );
  assert.equal(
    verifyPartnerJwt(`${hsHeader}.${logoutBody}.${logoutSig}`, secret, 'partner_logout').valid,
    true
  );

  const nowSec = Math.floor(Date.now() / 1000);
  assert.equal(verifyWebhookTimestamp(String(nowSec)), true);
  assert.equal(verifyWebhookTimestamp(String(nowSec - 1000)), false);
});

test('Edge middleware blocks hostile scrapers & honeypot traps while allowing normal users, SEO, and social previews', async () => {
  // 1. Honeypot trap route -> 403
  const trapRes = await middleware(
    new Request('https://www.freebuildcv.tech/wp-login.php', {
      headers: { 'user-agent': 'Mozilla/5.0' },
    })
  );
  assert.equal(trapRes?.status, 403);

  const envTrap = await middleware(
    new Request('https://www.freebuildcv.tech/.env', {
      headers: { 'user-agent': 'Mozilla/5.0' },
    })
  );
  assert.equal(envTrap?.status, 403);

  // 2. Hostile scraper / headless bot -> 403
  const scraperRes = await middleware(
    new Request('https://www.freebuildcv.tech/qr-generator', {
      headers: { 'user-agent': 'Bytespider; spider-feedback@bytedance.com' },
    })
  );
  assert.equal(scraperRes?.status, 403);

  const headlessRes = await middleware(
    new Request('https://www.freebuildcv.tech/login', {
      headers: { 'user-agent': 'Mozilla/5.0 HeadlessChrome/120.0.0.0' },
    })
  );
  assert.equal(headlessRes?.status, 403);

  // 3. Server-to-server Laravel webhook (/api/partner-qr-delete) is NOT blocked even with curl UA
  const webhookRes = await middleware(
    new Request('https://www.freebuildcv.tech/api/partner-qr-delete', {
      method: 'POST',
      headers: { 'user-agent': 'curl/8.4.0' },
    })
  );
  assert.equal(webhookRes, undefined);

  // 4. Legitimate social preview bot -> rewritten to /api/og-preview
  const waRes = await middleware(
    new Request('https://www.freebuildcv.tech/q/kartu-budi', {
      headers: { 'user-agent': 'WhatsApp/2.24.1' },
    })
  );
  assert.match(waRes?.headers.get('x-middleware-rewrite') || '', /\/api\/og-preview\?slug=kartu-budi$/);

  // 5. Normal browser with "Outline" in UA must NOT falsely match Line/ preview bot
  const normalBrowser = await middleware(
    new Request('https://www.freebuildcv.tech/', {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) OutlineApp/1.0 Chrome/130.0.0.0' },
    })
  );
  assert.equal(normalBrowser, undefined);

  // 6. Good search engine -> allowed through on root, rewritten to SSR SEO on /panduan/*
  const googlebot = await middleware(
    new Request('https://www.freebuildcv.tech/', {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
    })
  );
  assert.equal(googlebot, undefined);

  const inspectionToolGuide = await middleware(
    new Request('https://www.freebuildcv.tech/panduan/panduan-wawancara-skb-cpns-dan-presentasi-portofolio', {
      headers: {
        'user-agent':
          'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0;)',
      },
    })
  );
  assert.equal(
    inspectionToolGuide?.headers.get('x-middleware-rewrite'),
    'https://www.freebuildcv.tech/api/og-preview?__kind=panduan-seo&slug=panduan-wawancara-skb-cpns-dan-presentasi-portofolio'
  );
});

test('generateVCardVcfString strips CRLF from phone, email, and social platform fields', () => {
  const vc = {
    ...INITIAL_VCARD_CONTENT,
    fullName: 'Rani Putri',
    phones: [{ id: 'p1', label: 'Kerja', number: '08123456\r\nEMAIL:injected@evil.com' }],
    emails: [{ id: 'e1', label: 'Kerja', email: 'rani@example.com\r\nURL:https://evil.test' }],
    socials: [{ id: 's1', platform: 'instagram' as const, url: 'https://instagram.com/rani' }],
  };

  const vcf = generateVCardVcfString(vc);
  const lines = vcf.split('\r\n');
  assert.equal(lines.some((l) => l.startsWith('EMAIL:injected@evil.com')), false);
  assert.equal(lines.some((l) => l.startsWith('URL:https://evil.test')), false);
});
