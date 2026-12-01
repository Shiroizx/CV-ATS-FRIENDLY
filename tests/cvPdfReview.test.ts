import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeBasicPdfSignals,
  applySignalsAndCalibration,
  areAllAtsSignalsGreen,
  detectOutOfOrderTextStream,
  detectPhoneInText,
  isPortfolioLinkExpected,
  MAX_CV_REVIEW_CHARS,
  MAX_CV_REVIEW_FILE_BYTES,
  normalizeExtractedPdfText,
  parseCvReviewModelJson,
  reconstructPdfPageLines,
  validatePdfFileSelection,
} from '../src/lib/cvPdfReview.ts';

test('validatePdfFileSelection enforces PDF format and 5 MB max limit', () => {
  assert.equal(
    validatePdfFileSelection({ name: 'cv_budi.pdf', type: 'application/pdf', size: 120_000 }).valid,
    true
  );
  assert.equal(
    validatePdfFileSelection({ name: 'cv_budi.docx', type: 'application/vnd.openxmlformats', size: 120_000 })
      .valid,
    false
  );
  assert.equal(
    validatePdfFileSelection({ name: 'empty.pdf', type: 'application/pdf', size: 0 }).valid,
    false
  );
  assert.equal(
    validatePdfFileSelection({
      name: 'huge.pdf',
      type: 'application/pdf',
      size: MAX_CV_REVIEW_FILE_BYTES + 1,
    }).valid,
    false
  );
});

test('normalizeExtractedPdfText formats multi-page text cleanly and enforces max character cap', () => {
  const formatted = normalizeExtractedPdfText([
    'Budi   Santoso\n\n\n\nWeb Developer',
    'Pendidikan\nS1 Sistem Informasi',
  ]);
  assert.ok(formatted.includes('--- Halaman 1 ---\nBudi Santoso\n\nWeb Developer'));
  assert.ok(formatted.includes('--- Halaman 2 ---\nPendidikan\nS1 Sistem Informasi'));

  const huge = normalizeExtractedPdfText(['A'.repeat(MAX_CV_REVIEW_CHARS + 500)]);
  assert.ok(huge.length < MAX_CV_REVIEW_CHARS + 120);
  assert.ok(huge.includes('[...teks dipotong'));
});

test('analyzeBasicPdfSignals detects ATS signals and flags scanned/empty PDFs accurately', () => {
  const emptyScan = analyzeBasicPdfSignals('Halo', 1);
  assert.equal(emptyScan.isLikelyScannedOrEmpty, true);

  const realCv = analyzeBasicPdfSignals(
    `Andi Pratama - Frontend Developer
    Email: andi.pratama@example.com | Telp: +62 812-3456-7890 | https://linkedin.com/in/andipratama
    Mengembangkan aplikasi dashboard React dan meningkatkan kecepatan muat halaman sebesar 45% pada 3 proyek utama bersama tim berisi 5 developer.`,
    1
  );
  assert.equal(realCv.isLikelyScannedOrEmpty, false);
  assert.equal(realCv.hasEmail, true);
  assert.equal(realCv.hasPhone, true);
  assert.equal(realCv.hasLinks, true);
  assert.equal(realCv.hasQuantifiableMetrics, true);
});

test('parseCvReviewModelJson parses fenced JSON, clamps score, and rejects invalid payloads', () => {
  const raw = `\`\`\`json
  {
    "score": 115,
    "detectedRole": "Backend Engineer",
    "executiveSummary": "CV cukup terstruktur dengan pengalaman pengembangan REST API yang jelas.",
    "strengths": ["Pengalaman kerja kronologis jelas", "Menyertakan dampak angka"],
    "weaknesses": ["Ringkasan profil terlalu singkat"],
    "recommendations": ["Tambahkan metrik latensi atau throughput di pengalaman terakhir"],
    "keywordSuggestions": ["Node.js", "PostgreSQL", "Docker"]
  }
  \`\`\``;

  const parsed = parseCvReviewModelJson(raw);
  assert.ok(parsed);
  assert.equal(parsed.score, 100);
  assert.equal(parsed.grade, 'Sangat Baik');
  assert.equal(parsed.atsCompatibility, 'Tinggi');
  assert.equal(parsed.detectedRole, 'Backend Engineer');
  assert.equal(parsed.strengths.length, 2);
  assert.equal(parsed.keywordSuggestions.length, 3);

  assert.equal(parseCvReviewModelJson('bukan json valid'), null);
  assert.equal(parseCvReviewModelJson('{"score": 70}'), null);
});

test('reconstructPdfPageLines sorts out-of-order PDF text streams top-to-bottom and fixes kerning gaps', () => {
  // Simulasikan stream PDF acak (section bawah tertulis lebih dulu di objek PDF)
  const rawStreamItems = [
    { str: 'ADDITIONAL INFORMATION', x: 40, y: 180, width: 150, height: 12 },
    { str: 'EDUCATION', x: 40, y: 310, width: 90, height: 12 },
    { str: 'WORK EXPERIENCE', x: 40, y: 470, width: 120, height: 12 },
    { str: 'SUMMARY', x: 40, y: 630, width: 70, height: 12 },
    { str: 'k', x: 40, y: 440, width: 5, height: 10 },
    { str: 'epada konsumen', x: 45, y: 440, width: 75, height: 10 },
    { str: 'Jln. Kebantenan III', x: 200, y: 720, width: 120, height: 10 },
    { str: 'Address:', x: 140, y: 720, width: 45, height: 10 },
    { str: '08', x: 200, y: 704, width: 12, height: 10 },
    { str: '1237800106', x: 212, y: 704, width: 55, height: 10 },
    { str: 'MUFTY BRAGGA SAMPOERNA', x: 140, y: 750, width: 220, height: 16 },
  ];

  assert.equal(detectOutOfOrderTextStream(rawStreamItems), true);

  const reconstructed = reconstructPdfPageLines(rawStreamItems).filter((line) => line.length > 0);
  assert.deepEqual(reconstructed, [
    'MUFTY BRAGGA SAMPOERNA',
    'Address: Jln. Kebantenan III',
    '081237800106',
    'SUMMARY',
    'WORK EXPERIENCE',
    'kepada konsumen',
    'EDUCATION',
    'ADDITIONAL INFORMATION',
  ]);
});

test('applySignalsAndCalibration elevates strong all-green 1-page CVs to 100 and marks notes optional', () => {
  const greenSignals = {
    pageCount: 1,
    wordCount: 449,
    charCount: 3200,
    hasEmail: true,
    hasPhone: true,
    hasLinks: true,
    hasQuantifiableMetrics: true,
    isLikelyScannedOrEmpty: false,
    hasScrambledStreamOrder: false,
  };
  assert.equal(areAllAtsSignalsGreen(greenSignals), true);

  const calibratedStrong = applySignalsAndCalibration(
    {
      score: 85,
      grade: 'Sangat Baik',
      atsCompatibility: 'Tinggi',
      detectedRole: 'Fullstack Developer',
      executiveSummary: 'CV tersusun rapi dan relevan.',
      strengths: ['Tech stack lengkap', 'Ada metrik'],
      weaknesses: ['Catatan opsional kecil'],
      recommendations: ['Tambahkan detail performa'],
      keywordSuggestions: ['Laravel', 'React'],
    },
    greenSignals
  );
  assert.equal(calibratedStrong.score, 100);
  assert.equal(calibratedStrong.hasOptionalNotesOnly, true);

  const weakContent = applySignalsAndCalibration(
    {
      score: 60,
      grade: 'Perlu Perbaikan',
      atsCompatibility: 'Sedang',
      detectedRole: 'General',
      executiveSummary: 'Deskripsi masih terlalu umum.',
      strengths: ['Ada kontak'],
      weaknesses: ['Pengalaman belum menjelaskan dampak'],
      recommendations: ['Lengkapi pencapaian'],
      keywordSuggestions: [],
    },
    greenSignals
  );
  assert.equal(weakContent.score, 60);
  assert.equal(weakContent.hasOptionalNotesOnly, false);
});

test('non-IT and international CVs without portfolio links or websites pass ATS green checks', () => {
  assert.equal(detectPhoneInText('+1 (415) 555-2671'), true);
  assert.equal(detectPhoneInText('(021) 555-1234'), true);
  assert.equal(detectPhoneInText('2020 - 2023'), false);

  assert.equal(isPortfolioLinkExpected('Staf Accounting & Pajak'), false);
  assert.equal(isPortfolioLinkExpected('Corporate Legal Counsel'), false);
  assert.equal(isPortfolioLinkExpected('Logistics & Warehouse Supervisor'), false);
  assert.equal(isPortfolioLinkExpected('Fullstack Developer'), true);

  const plainDurationOnly = analyzeBasicPdfSignals(
    'MUFTY BRAGGA | Email: braggasamp81@gmail.com | Telp: 081237800106 | Berpengalaman kerja lebih dari 1 tahun sebagai crew store, melayani konsumen dan mengelola stok barang di toko.',
    1,
    true
  );
  assert.equal(plainDurationOnly.hasQuantifiableMetrics, false);

  const nonItCvText = `Siti Nurhaliza
  Accounting & Tax Staff | Jakarta | +62 812-9988-7766 | siti.akuntansi@example.com
  Menyusun laporan keuangan bulanan sesuai PSAK, melakukan rekonsiliasi bank pada 12 akun perusahaan, serta menuntaskan pelaporan pajak PPh/PPN untuk 25 klien korporat tepat waktu dengan akurasi 99%.`;

  const signals = analyzeBasicPdfSignals(nonItCvText, 1, false);
  assert.equal(signals.hasEmail, true);
  assert.equal(signals.hasPhone, true);
  assert.equal(signals.hasLinks, false);
  assert.equal(signals.hasQuantifiableMetrics, true);

  assert.equal(areAllAtsSignalsGreen(signals, 'Staf Accounting'), true);
  assert.equal(areAllAtsSignalsGreen(signals, 'Fullstack Developer'), false);

  const nonItCalibrated = applySignalsAndCalibration(
    {
      score: 88,
      grade: 'Sangat Baik',
      atsCompatibility: 'Tinggi',
      detectedRole: 'Accounting & Tax Staff',
      executiveSummary: 'Profil akuntansi kuat dengan pencapaian terukur.',
      strengths: ['Menguasai PSAK dan pelaporan pajak'],
      weaknesses: [],
      recommendations: ['Cantumkan nomor sertifikasi Brevet jika ada'],
      keywordSuggestions: ['PSAK', 'Brevet A & B', 'Rekonsiliasi Bank'],
    },
    { ...signals, wordCount: 240 },
    'Staf Accounting'
  );
  assert.equal(nonItCalibrated.score, 100);
  assert.equal(nonItCalibrated.hasOptionalNotesOnly, true);
});
