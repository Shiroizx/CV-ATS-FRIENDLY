import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CAREER_GUIDES } from '../src/data/careerGuidesData.js';
import {
  ADSENSE_CLIENT_ID as CONFIG_CLIENT_ID,
  isAdAllowedOnPathname,
  resolveAdSenseSlotId,
  sanitizeAdSlotId,
} from '../src/lib/adsenseConfig.ts';
import {
  ADSENSE_CLIENT_ID,
  buildDynamicPanduanIndexSemanticHtml,
  buildDynamicPanduanSemanticHtml,
  buildGuideSeoMeta,
  buildPanduanSsrHtmlDocument,
  getSeoMetaForPath,
} from '../src/lib/seoCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

test('sanitizeAdSlotId & resolveAdSenseSlotId enforce valid numeric slot IDs with default fallback', () => {
  assert.equal(CONFIG_CLIENT_ID, ADSENSE_CLIENT_ID);
  assert.equal(sanitizeAdSlotId(' 1234567890 '), '1234567890');
  assert.equal(sanitizeAdSlotId('ca-pub-12345'), null);
  assert.equal(sanitizeAdSlotId('123'), null);
  assert.equal(sanitizeAdSlotId(''), null);

  assert.equal(
    resolveAdSenseSlotId('home_mid', {
      VITE_ADSENSE_SLOT_HOME: '9988776655',
      VITE_ADSENSE_SLOT_DEFAULT: '1122334455',
    }),
    '9988776655'
  );

  assert.equal(
    resolveAdSenseSlotId('panduan_detail_sidebar', {
      VITE_ADSENSE_SLOT_DEFAULT: '1122334455',
    }),
    '1122334455'
  );

  assert.equal(resolveAdSenseSlotId('cek_cv', {}), null);
});

test('isAdAllowedOnPathname allows public content/tool routes and blocks private or auth routes', () => {
  for (const allowed of [
    '/',
    '/panduan',
    '/panduan/cara-membuat-cv-ats-friendly-fresh-graduate',
    '/builder',
    '/builder/creative-management',
    '/builder/portfolio',
    '/cek-cv',
    '/qr-generator',
  ]) {
    assert.equal(isAdAllowedOnPathname(allowed), true, `Expected ad allowed on ${allowed}`);
  }

  for (const blocked of [
    '/login',
    '/register',
    '/admin',
    '/my-resumes',
    '/download-history',
    '/settings',
    '/q/nara-demo',
  ]) {
    assert.equal(isAdAllowedOnPathname(blocked), false, `Expected ad blocked on ${blocked}`);
  }
});

test('index.html, ads.txt, and SSR panduan HTML document expose matching Google AdSense verification tags', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes(`<meta name="google-adsense-account" content="${ADSENSE_CLIENT_ID}" />`));
  assert.ok(indexHtml.includes(`client=${ADSENSE_CLIENT_ID}`));

  const adsTxt = fs.readFileSync(path.join(ROOT_DIR, 'public', 'ads.txt'), 'utf8');
  const publisherNumber = ADSENSE_CLIENT_ID.replace(/^ca-/, '');
  assert.ok(adsTxt.includes(publisherNumber));

  const ssrHandlerSource = fs.readFileSync(
    path.join(ROOT_DIR, 'api', '_panduanPublicHandlers.ts'),
    'utf8'
  );
  assert.ok(ssrHandlerSource.includes('buildPanduanSsrHtmlDocument'));

  const indexMeta = getSeoMetaForPath('/panduan');
  const indexSsrHtml = buildPanduanSsrHtmlDocument({
    ...indexMeta,
    bodyHtml: buildDynamicPanduanIndexSemanticHtml(CAREER_GUIDES),
  });
  assert.ok(indexSsrHtml.includes(`<meta name="google-adsense-account" content="${ADSENSE_CLIENT_ID}" />`));
  assert.ok(indexSsrHtml.includes(`client=${ADSENSE_CLIENT_ID}`));

  const guide = CAREER_GUIDES[0];
  const guideMeta = buildGuideSeoMeta(guide);
  const detailSsrHtml = buildPanduanSsrHtmlDocument({
    ...guideMeta,
    bodyHtml: buildDynamicPanduanSemanticHtml(guide),
  });
  assert.ok(detailSsrHtml.includes(`<meta name="google-adsense-account" content="${ADSENSE_CLIENT_ID}" />`));
  assert.ok(detailSsrHtml.includes(`client=${ADSENSE_CLIENT_ID}`));
});
