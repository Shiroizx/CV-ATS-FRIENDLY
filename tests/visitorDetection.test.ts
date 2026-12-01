import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyVisitorSignals,
  computeVisitorDailySeries,
  computeVisitorMetrics,
  detectBotUserAgent,
  matchesVisitorFilter,
  type VisitorSessionRow,
} from '../src/lib/visitorDetection.ts';

function makeRow(overrides: Partial<VisitorSessionRow>): VisitorSessionRow {
  return {
    id: 'row-1',
    session_id: 'sess-1',
    visit_date: '2026-12-01',
    visitor_kind: 'guest',
    classification: 'human_guest',
    is_bot: false,
    is_human_verified: true,
    bot_score: 0,
    detection_reason: 'Terverifikasi Interaksi (4 evt)',
    ip_address: '103.10.20.30',
    fingerprint: 'fp1234',
    country: 'ID',
    city: 'Jakarta',
    last_path: '/',
    visited_paths: ['/'],
    page_views: 2,
    interaction_events: 4,
    active_seconds: 18,
    device_model: 'Samsung Galaxy A07 (SM-A075F)',
    device_os: 'Android 14',
    device_browser: 'Chrome',
    device_type: 'mobile',
    first_seen_at: '2026-12-01T10:00:00Z',
    last_seen_at: '2026-12-01T10:01:00Z',
    ...overrides,
  };
}

test('detectBotUserAgent recognizes crawlers, preview bots, and HTTP clients vs normal browsers', () => {
  const google = detectBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
  assert.equal(google.matched, true);
  assert.equal(google.isPreviewBot, false);
  assert.ok(google.score >= 80);

  const wa = detectBotUserAgent('WhatsApp/2.23.20.0 A');
  assert.equal(wa.matched, true);
  assert.equal(wa.isPreviewBot, true);

  const curl = detectBotUserAgent('curl/8.4.0');
  assert.equal(curl.matched, true);

  const chrome = detectBotUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
  );
  assert.equal(chrome.matched, false);
  assert.equal(chrome.score, 0);
});

test('classifyVisitorSignals separates confirmed bots, suspected passive traffic, and verified human guests/users', () => {
  const realGuest = classifyVisitorSignals({
    isAuthenticated: false,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1',
    acceptLanguage: 'id-ID,id;q=0.9',
    interactionEvents: 3,
    activeSeconds: 8,
  });
  assert.equal(realGuest.classification, 'human_guest');
  assert.equal(realGuest.isBot, false);
  assert.equal(realGuest.isHumanVerified, true);

  const realUser = classifyVisitorSignals({
    isAuthenticated: true,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0',
    acceptLanguage: 'id-ID',
    interactionEvents: 1,
    activeSeconds: 4,
  });
  assert.equal(realUser.classification, 'human_user');
  assert.equal(realUser.visitorKind, 'user');

  const passiveVisit = classifyVisitorSignals({
    isAuthenticated: false,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0',
    acceptLanguage: 'en-US',
    interactionEvents: 0,
    activeSeconds: 0,
  });
  assert.equal(passiveVisit.classification, 'suspected_bot');
  assert.equal(passiveVisit.isHumanVerified, false);

  const webdriverBot = classifyVisitorSignals({
    isAuthenticated: false,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0',
    webdriver: true,
    headlessSignals: 1,
    interactionEvents: 0,
    activeSeconds: 1,
  });
  assert.equal(webdriverBot.classification, 'bot');
  assert.equal(webdriverBot.isBot, true);
});

test('matchesVisitorFilter and computeVisitorMetrics filter and aggregate human vs bot traffic accurately', () => {
  const rows: VisitorSessionRow[] = [
    makeRow({ id: 'u1', visitor_kind: 'user', classification: 'human_user', user_email: 'andi@example.com', last_path: '/cv-builder', page_views: 5 }),
    makeRow({ id: 'g1', visitor_kind: 'guest', classification: 'human_guest', last_path: '/', page_views: 2 }),
    makeRow({ id: 'b1', visitor_kind: 'guest', classification: 'bot', is_bot: true, is_human_verified: false, detection_reason: 'Bot UA: Googlebot', last_path: '/panduan', page_views: 8 }),
    makeRow({ id: 's1', visitor_kind: 'guest', classification: 'suspected_bot', is_human_verified: false, detection_reason: 'Belum ada interaksi manusia', last_path: '/', page_views: 1 }),
  ];

  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'all')).length, 4);
  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'humans')).length, 2);
  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'users')).length, 1);
  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'guests')).length, 1);
  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'bots')).length, 2);
  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'bots', 'googlebot')).length, 1);
  assert.equal(rows.filter((r) => matchesVisitorFilter(r, 'humans', 'andi')).length, 1);

  const summary = computeVisitorMetrics(rows);
  assert.equal(summary.totalSessions, 4);
  assert.equal(summary.humanTotal, 2);
  assert.equal(summary.humanUsers, 1);
  assert.equal(summary.humanGuests, 1);
  assert.equal(summary.botTotal, 2);
  assert.equal(summary.confirmedBots, 1);
  assert.equal(summary.suspectedBots, 1);
  assert.equal(summary.totalPageViews, 16);
  assert.equal(summary.humanRatePct, 50);
  assert.equal(summary.topPaths[0].path, '/');
  assert.equal(summary.topPaths[0].humanSessions, 1);
  assert.equal(summary.topPaths[0].botSessions, 1);
});

test('computeVisitorDailySeries aggregates WIB 7-day buckets by human user, human guest, and bot', () => {
  const fixedNow = new Date('2026-12-01T10:00:00Z'); // 2026-12-01 17:00 WIB
  const rows: VisitorSessionRow[] = [
    makeRow({ id: '1', visit_date: '2026-12-01', classification: 'human_user', page_views: 4 }),
    makeRow({ id: '2', visit_date: '2026-12-01', classification: 'human_guest', page_views: 2 }),
    makeRow({ id: '3', visit_date: '2026-12-01', classification: 'bot', page_views: 9 }),
    makeRow({ id: '4', visit_date: '2026-11-30', classification: 'suspected_bot', page_views: 1 }),
  ];

  const series = computeVisitorDailySeries(rows, 7, fixedNow);
  assert.equal(series.length, 7);
  const today = series[6];
  const yesterday = series[5];

  assert.equal(today.dateKey, '2026-12-01');
  assert.equal(today.humanUsers, 1);
  assert.equal(today.humanGuests, 1);
  assert.equal(today.bots, 1);
  assert.equal(today.total, 3);
  assert.equal(today.pageViews, 15);

  assert.equal(yesterday.dateKey, '2026-11-30');
  assert.equal(yesterday.bots, 1);
  assert.equal(yesterday.total, 1);
});
