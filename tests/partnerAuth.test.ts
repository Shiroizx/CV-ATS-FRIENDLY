import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  base64UrlEncode,
  extractStorageImagePathsFromQR,
  signWebhookBody,
  verifyPartnerJwt,
  verifyWebhookSignature,
} from '../api/_partnerAuth.ts';
import {
  applyAdminQRContentPatch,
  extractQRContentSummary,
} from '../api/_qrContentMapper.ts';

const TEST_SECRET = 'unit-test-secret-key-for-vcard-partner-hmac-64chars';

function mintJwt(payload: Record<string, unknown>, secret = TEST_SECRET): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`, 'utf8').digest()
  );
  return `${header}.${body}.${sig}`;
}

test('verifyPartnerJwt validates valid HS256 launch & logout tokens and rejects tampered/expired tokens', () => {
  const now = Math.floor(Date.now() / 1000);
  const validToken = mintJwt({
    action: 'launch',
    domain: 'narainstitute.net',
    org_slug: 'narainstitute',
    external_user_id: '42',
    email: 'dasep@narainstitute.net',
    name: 'Asep Hidayat',
    iat: now,
    exp: now + 600,
  });

  const ok = verifyPartnerJwt(validToken, TEST_SECRET);
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.payload.action, 'launch');
    assert.equal(ok.payload.email, 'dasep@narainstitute.net');
    assert.equal(ok.payload.external_user_id, '42');
  }

  const tampered = `${validToken.slice(0, -3)}xxx`;
  const badSig = verifyPartnerJwt(tampered, TEST_SECRET);
  assert.equal(badSig.valid, false);

  const expiredToken = mintJwt({
    action: 'partner_logout',
    email: 'dasep@narainstitute.net',
    exp: now - 5,
  });
  const expired = verifyPartnerJwt(expiredToken, TEST_SECRET);
  assert.equal(expired.valid, false);
});

test('signWebhookBody and verifyWebhookSignature match exact raw payload HMAC-SHA256 hex', () => {
  const rawBody = JSON.stringify({
    event: 'saved',
    org_slug: 'narainstitute',
    slug: 'asep',
    domain: 'narainstitute.net',
    timestamp: 1795875000,
  });

  const sig = signWebhookBody(rawBody, TEST_SECRET);
  assert.equal(sig.length, 64);
  assert.equal(verifyWebhookSignature(rawBody, sig, TEST_SECRET), true);
  assert.equal(verifyWebhookSignature(rawBody, sig.toUpperCase(), TEST_SECRET), true);
  assert.equal(verifyWebhookSignature(`${rawBody} `, sig, TEST_SECRET), false);
  assert.equal(verifyWebhookSignature(rawBody, 'invalid', TEST_SECRET), false);
  assert.equal(verifyWebhookSignature(rawBody, null, TEST_SECRET), false);
});

test('extractStorageImagePathsFromQR extracts only Supabase portfolio-images paths safely', () => {
  const paths = extractStorageImagePathsFromQR(
    {
      avatarDataUrl:
        'https://demo.supabase.co/storage/v1/object/public/portfolio-images/users/123/avatar.webp?t=123',
      bannerDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      splashDataUrl:
        'https://demo.supabase.co/storage/v1/object/public/portfolio-images/users/123/splash%201.png',
    },
    {
      logoDataUrl:
        'https://demo.supabase.co/storage/v1/object/public/portfolio-images/../secret.png',
    }
  );

  assert.deepEqual(paths, ['users/123/avatar.webp', 'users/123/splash 1.png']);
});

test('extractQRContentSummary maps canonical vcard/business fields and falls back to legacy fields', () => {
  const vcardCanonical = extractQRContentSummary('vcard', {
    fullName: 'Rani Putri',
    profession: 'Product Designer',
    company: 'Studio Aksara',
    summary: 'Merancang pengalaman produk digital.',
    phones: [{ id: 'p1', label: 'Kerja', number: '08123456789' }],
    emails: [{ id: 'e1', label: 'Kerja', email: 'rani@aksara.id' }],
    addressMode: 'manual',
    street: 'Jl. Kemang Raya No. 12',
    city: 'Jakarta Selatan',
    country: 'Indonesia',
  });
  assert.equal(vcardCanonical.profession, 'Product Designer');
  assert.equal(vcardCanonical.summary, 'Merancang pengalaman produk digital.');
  assert.equal(vcardCanonical.phone, '08123456789');
  assert.equal(vcardCanonical.email, 'rani@aksara.id');
  assert.equal(vcardCanonical.address, 'Jl. Kemang Raya No. 12, Jakarta Selatan, Indonesia');

  const businessCanonical = extractQRContentSummary('business', {
    companyName: 'Kopi Nusantara',
    headline: 'Roastery & Kedai',
    summary: 'Biji pilihan dari hulu.',
    phones: [{ id: 'bp1', label: 'Toko', number: '082200011122' }],
    emails: [{ id: 'be1', label: 'Halo', email: 'halo@kopi.id' }],
    addressMode: 'url',
    addressUrl: 'https://maps.example.com/kopi',
  });
  assert.equal(businessCanonical.headline, 'Roastery & Kedai');
  assert.equal(businessCanonical.summary, 'Biji pilihan dari hulu.');
  assert.equal(businessCanonical.phone, '082200011122');
  assert.equal(businessCanonical.address, 'https://maps.example.com/kopi');

  const legacyVcard = extractQRContentSummary('vcard', {
    fullName: 'Budi',
    title: 'Software Engineer',
    bio: 'Profil lama',
    phone: '0811111111',
    email: 'budi@lama.id',
    address: 'Bandung',
  });
  assert.equal(legacyVcard.profession, 'Software Engineer');
  assert.equal(legacyVcard.summary, 'Profil lama');
  assert.equal(legacyVcard.phone, '0811111111');
  assert.equal(legacyVcard.email, 'budi@lama.id');
  assert.equal(legacyVcard.address, 'Bandung');
});

test('applyAdminQRContentPatch preserves structured address/arrays and updates canonical fields', () => {
  const existingVCard = {
    fullName: 'Rani Putri',
    profession: 'UI Designer',
    summary: 'Ringkasan awal',
    phones: [
      { id: 'p1', label: 'Utama', number: '0812000000' },
      { id: 'p2', label: 'Kantor', number: '0215551234' },
    ],
    emails: [{ id: 'e1', label: 'Kerja', email: 'rani@aksara.id' }],
    addressMode: 'manual',
    street: 'Jl. Melati No. 5',
    city: 'Bandung',
    country: 'Indonesia',
  };

  // Unchanged address keeps structured street/city/country intact; updated phone keeps second entry
  const patchedVCard = applyAdminQRContentPatch('vcard', existingVCard, {
    profession: 'Staff Designer',
    summary: 'Ringkasan baru',
    phone: '0812999888',
    address: 'Jl. Melati No. 5, Bandung, Indonesia',
  });
  assert.equal(patchedVCard.profession, 'Staff Designer');
  assert.equal(patchedVCard.summary, 'Ringkasan baru');
  assert.equal(patchedVCard.street, 'Jl. Melati No. 5');
  assert.equal(patchedVCard.city, 'Bandung');
  assert.deepEqual(patchedVCard.phones, [
    { id: 'p1', label: 'Utama', number: '0812999888' },
    { id: 'p2', label: 'Kantor', number: '0215551234' },
  ]);

  // Business URL address patch switches addressMode cleanly
  const patchedBusiness = applyAdminQRContentPatch(
    'business',
    { companyName: 'Kedai Maju', headline: 'Lama' },
    {
      headline: 'Baru & Segar',
      summary: 'Deskripsi baru',
      address: 'https://maps.app.goo.gl/xyz',
    }
  );
  assert.equal(patchedBusiness.headline, 'Baru & Segar');
  assert.equal(patchedBusiness.summary, 'Deskripsi baru');
  assert.equal(patchedBusiness.addressMode, 'url');
  assert.equal(patchedBusiness.addressUrl, 'https://maps.app.goo.gl/xyz');
});
