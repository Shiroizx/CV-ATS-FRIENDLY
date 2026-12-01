import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CV_PAPER_PRESETS,
  hasCvPdfContent,
  mmToPt,
  parseCvRichTextBlocks,
  resolveCVPdfLayoutConfig,
  sanitizePdfWinAnsiText,
} from '../src/lib/cvAtsPdfLayout.ts';

test('mmToPt and resolveCVPdfLayoutConfig compute accurate paper dimensions and fallbacks', () => {
  assert.equal(CV_PAPER_PRESETS.a4.widthPt, 595.28);
  assert.equal(CV_PAPER_PRESETS.a4.heightPt, 841.89);
  assert.equal(CV_PAPER_PRESETS.letter.widthPt, 612);
  assert.equal(CV_PAPER_PRESETS.letter.heightPt, 792);
  assert.equal(CV_PAPER_PRESETS.f4.widthPt, mmToPt(215));
  assert.equal(CV_PAPER_PRESETS.f4.heightPt, mmToPt(330));

  const f4Wide = resolveCVPdfLayoutConfig({
    paperSize: 'f4',
    marginPreset: 'wide',
    typographyPreset: 'sans_compact',
  });
  assert.equal(f4Wide.paper.shortLabel, 'F4 / Folio');
  assert.equal(f4Wide.margin.verticalMm, 18);
  assert.equal(f4Wide.margin.horizontalMm, 20);
  assert.equal(f4Wide.typography.fontFamily, 'Helvetica');

  const fallback = resolveCVPdfLayoutConfig(null);
  assert.equal(fallback.paper.id, 'a4');
  assert.equal(fallback.margin.id, 'standard');
  assert.equal(fallback.typography.id, 'serif_compact');
});

test('parseCvRichTextBlocks preserves paragraphs, bullets, numbered lists, inline styles, and safe links', () => {
  const html =
    '<p>Berpengalaman <strong>3 tahun</strong> membangun <em>aplikasi web</em> (<a href="https://example.com">Portofolio</a>).</p>' +
    '<ul><li><p>Memimpin tim <strong>Frontend</strong></p></li><li>Meningkatkan skor <u>performa</u> hingga 40% → optimal</li></ul>' +
    '<ol><li>Analisis kebutuhan</li><li>Implementasi sistem</li></ol>';

  const blocks = parseCvRichTextBlocks(html);
  assert.equal(blocks.length, 5);

  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[0].runs[1].text, '3 tahun');
  assert.equal(blocks[0].runs[1].bold, true);
  assert.equal(blocks[0].runs[3].italic, true);
  assert.equal(blocks[0].runs[5].linkHref, 'https://example.com');
  assert.equal(blocks[0].runs[5].underline, true);

  assert.equal(blocks[1].type, 'bullet');
  assert.equal(blocks[1].runs[0].text, 'Memimpin tim ');
  assert.equal(blocks[1].runs[1].bold, true);

  assert.equal(blocks[2].type, 'bullet');
  assert.equal(blocks[2].runs[1].underline, true);
  assert.ok(blocks[2].runs[2].text.includes('-> optimal'));

  assert.equal(blocks[3].type, 'numbered');
  assert.equal(blocks[3].order, 1);
  assert.equal(blocks[4].type, 'numbered');
  assert.equal(blocks[4].order, 2);
});

test('sanitizePdfWinAnsiText normalizes unsupported arrows/emojis safely', () => {
  const cleaned = sanitizePdfWinAnsiText('Target 100% ✓ → Sukses 🚀 “Hebat”');
  assert.equal(cleaned, 'Target 100% - -> Sukses  "Hebat"');
});

test('hasCvPdfContent detects empty vs populated CV data accurately', () => {
  assert.equal(
    hasCvPdfContent({
      fullName: '   ',
      experiences: [],
      skills: { softSkills: '', hardSkills: '', softwareSkills: '' },
    }),
    false
  );
  assert.equal(hasCvPdfContent({ fullName: 'Budi Santoso' }), true);
  assert.equal(
    hasCvPdfContent({
      skills: { softSkills: 'Komunikasi', hardSkills: '', softwareSkills: '' },
    }),
    true
  );
  assert.equal(hasCvPdfContent({ experiences: [{ id: '1' }] }), true);
});
