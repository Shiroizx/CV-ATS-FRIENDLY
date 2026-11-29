import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeVCardDesignStyle,
  resolveVCardThemePalette,
  getVCardThemePaletteKey,
  getVCardThemeContrastPair,
  withAlpha,
  getNameInitials,
  layoutBentoTiles,
  parseCommittedHexInput,
  shouldFlipExecutiveCardOnKeyDown,
  resolveQRImageCropSpec,
} from '../src/lib/vcardThemes.ts';
import {
  resolveVCardPreviewChrome,
  getContrastRatio,
} from '../src/lib/qrHelpers.ts';
import {
  VCARD_THEME_PRESETS,
  VCARD_PREMIUM_STYLES,
  INITIAL_VCARD_CONTENT,
} from '../src/types/qrGenerator.ts';

test('normalizeVCardDesignStyle menerima 5 gaya resmi dan menolak sisanya', () => {
  for (const s of ['default', 'brutalism', 'editorial', 'executive', 'bento']) {
    assert.equal(normalizeVCardDesignStyle(s), s);
  }
  assert.equal(normalizeVCardDesignStyle('neon'), 'default');
  assert.equal(normalizeVCardDesignStyle(undefined), 'default');
  assert.equal(normalizeVCardDesignStyle(42), 'default');
});

test('resolveVCardThemePalette jatuh ke default per gaya untuk token tidak valid', () => {
  assert.deepEqual(
    resolveVCardThemePalette('executive', undefined),
    VCARD_THEME_PRESETS.executive.defaultPalette
  );
  assert.deepEqual(
    resolveVCardThemePalette('editorial', { primary: 'bukan-hex', text: '#111111' }),
    { ...VCARD_THEME_PRESETS.editorial.defaultPalette, text: '#111111' }
  );
  assert.equal(resolveVCardThemePalette('bento', { surface: '#abc' }).surface, '#ABC');
});

test('getVCardThemePaletteKey & getVCardThemeContrastPair memetakan gaya dengan benar', () => {
  assert.equal(getVCardThemePaletteKey('editorial'), 'editorialPalette');
  assert.equal(getVCardThemePaletteKey('executive'), 'executivePalette');
  assert.equal(getVCardThemePaletteKey('bento'), 'bentoPalette');
  const p = {
    primary: '#000001',
    secondary: '#000002',
    surface: '#000003',
    text: '#000004',
  };
  assert.deepEqual(getVCardThemeContrastPair('editorial', p), ['#000003', '#000004']);
  assert.deepEqual(getVCardThemeContrastPair('bento', p), ['#000003', '#000004']);
  assert.deepEqual(getVCardThemeContrastPair('executive', p), ['#000001', '#000004']);
});

test('semua preset tema lolos kontras WCAG AA, dan foil Executive >= 3:1 terhadap kartu', () => {
  for (const style of VCARD_PREMIUM_STYLES) {
    for (const scheme of VCARD_THEME_PRESETS[style].schemes) {
      const [bg, fg] = getVCardThemeContrastPair(style, scheme.palette);
      assert.ok(
        getContrastRatio(bg, fg) >= 4.5,
        `${style}/${scheme.id} kontras teks < 4.5`
      );
      if (style === 'executive') {
        assert.ok(
          getContrastRatio(scheme.palette.primary, scheme.palette.secondary) >= 3,
          `${scheme.id} foil < 3`
        );
      }
    }
  }
});

test('withAlpha & getNameInitials', () => {
  assert.equal(withAlpha('#112233', 0.1), 'rgba(17, 34, 51, 0.1)');
  assert.equal(withAlpha('#abc', 0.5), 'rgba(170, 187, 204, 0.5)');
  assert.equal(withAlpha('salah', 0.2), 'rgba(0, 0, 0, 0.2)');
  assert.equal(getNameInitials('Adlildzil Arifah'), 'AA');
  assert.equal(getNameInitials('  budi   santoso  wijaya '), 'BS');
  assert.equal(getNameInitials('aziel'), 'A');
  assert.equal(getNameInitials(''), '');
});

test('resolveVCardPreviewChrome memakai surface untuk gaya tema', () => {
  const editorial = resolveVCardPreviewChrome({
    ...INITIAL_VCARD_CONTENT,
    designStyle: 'editorial',
  });
  assert.equal(editorial.statusBarBg, VCARD_THEME_PRESETS.editorial.defaultPalette.surface);
  assert.equal(editorial.bottomBg, VCARD_THEME_PRESETS.editorial.defaultPalette.surface);
  assert.equal(editorial.overlayStatusBar, false);
  assert.equal(editorial.statusBarLightText, false);

  const noir = resolveVCardPreviewChrome({
    ...INITIAL_VCARD_CONTENT,
    designStyle: 'editorial',
    editorialPalette: VCARD_THEME_PRESETS.editorial.schemes.find(
      (s) => s.id === 'noir-editorial'
    )!.palette,
  });
  assert.equal(noir.statusBarLightText, true);

  const bento = resolveVCardPreviewChrome({
    ...INITIAL_VCARD_CONTENT,
    designStyle: 'bento',
    bannerDataUrl: 'data:image/png;base64,AA',
  });
  assert.equal(bento.overlayStatusBar, false);
});

test('layoutBentoTiles menutup lubang grid 2 kolom tanpa memutasi input', () => {
  const spans = (arr: { span: 1 | 2 }[]) => arr.map((t) => t.span);
  const mk = (s: (1 | 2)[]) => s.map((span, i) => ({ id: `t${i}`, span }));

  assert.deepEqual(spans(layoutBentoTiles(mk([2, 1, 1, 1]))), [2, 1, 1, 2]);
  assert.deepEqual(spans(layoutBentoTiles(mk([2, 1, 2, 1, 1]))), [2, 2, 2, 1, 1]);
  assert.deepEqual(spans(layoutBentoTiles(mk([1, 1]))), [1, 1]);
  assert.deepEqual(layoutBentoTiles([]), []);

  const input = mk([1]);
  layoutBentoTiles(input);
  assert.equal(input[0].span, 1);
});

test('parseCommittedHexInput hanya menerima hex valid 3/6 digit dan mengabaikan ketikan parsial', () => {
  assert.equal(parseCommittedHexInput('#1e3a8a'), '#1E3A8A');
  assert.equal(parseCommittedHexInput(' #abc '), '#ABC');
  assert.equal(parseCommittedHexInput('#1e3a8'), null);
  assert.equal(parseCommittedHexInput('#'), null);
  assert.equal(parseCommittedHexInput(''), null);
});

test('shouldFlipExecutiveCardOnKeyDown hanya membalik saat fokus di kartu, bukan di tautan dalam kartu', () => {
  assert.equal(shouldFlipExecutiveCardOnKeyDown('Enter', true), true);
  assert.equal(shouldFlipExecutiveCardOnKeyDown(' ', true), true);
  assert.equal(shouldFlipExecutiveCardOnKeyDown('Tab', true), false);
  assert.equal(shouldFlipExecutiveCardOnKeyDown('Enter', false), false);
  assert.equal(shouldFlipExecutiveCardOnKeyDown(' ', false), false);
});

test('resolveQRImageCropSpec mengembalikan rasio, bentuk & ukuran rekomendasi yang akurat per gaya vCard & Bisnis', () => {
  // vCard avatar
  const vcDefAvatar = resolveQRImageCropSpec('vcard', 'avatar', 'default');
  assert.equal(vcDefAvatar.aspectRatio, 1);
  assert.equal(vcDefAvatar.cropShape, 'circle');
  assert.equal(vcDefAvatar.ratioLabel, '1:1');

  const vcEdAvatar = resolveQRImageCropSpec('vcard', 'avatar', 'editorial');
  assert.equal(vcEdAvatar.aspectRatio, 3 / 4);
  assert.equal(vcEdAvatar.cropShape, 'square');
  assert.equal(vcEdAvatar.ratioLabel, '3:4');

  const vcBrutalAvatar = resolveQRImageCropSpec('vcard', 'avatar', 'brutalism');
  assert.equal(vcBrutalAvatar.aspectRatio, 1);
  assert.equal(vcBrutalAvatar.cropShape, 'square');

  const vcBentoAvatar = resolveQRImageCropSpec('vcard', 'avatar', 'bento');
  assert.equal(vcBentoAvatar.aspectRatio, 1);
  assert.equal(vcBentoAvatar.cropShape, 'rounded');

  // vCard banner
  const vcDefBanner = resolveQRImageCropSpec('vcard', 'banner', 'default');
  assert.equal(vcDefBanner.aspectRatio, 4 / 3);
  assert.equal(vcDefBanner.ratioLabel, '4:3');

  const vcEdBanner = resolveQRImageCropSpec('vcard', 'banner', 'editorial');
  assert.equal(vcEdBanner.aspectRatio, 16 / 9);
  assert.equal(vcEdBanner.ratioLabel, '16:9');

  // Business cover
  const bizDefCover = resolveQRImageCropSpec('business', 'cover', 'default');
  assert.equal(bizDefCover.aspectRatio, 16 / 10);
  assert.equal(bizDefCover.ratioLabel, '16:10');
  assert.equal(bizDefCover.cropShape, 'rounded');

  const bizEdCover = resolveQRImageCropSpec('business', 'cover', 'editorial');
  assert.equal(bizEdCover.aspectRatio, 16 / 9);
  assert.equal(bizEdCover.ratioLabel, '16:9');
  assert.equal(bizEdCover.cropShape, 'square');

  const bizExecCover = resolveQRImageCropSpec('business', 'cover', 'executive');
  assert.equal(bizExecCover.aspectRatio, 1);
  assert.equal(bizExecCover.ratioLabel, '1:1');
  assert.equal(bizExecCover.cropShape, 'rounded');

  // Splash tetap proporsional bebas
  const splashSpec = resolveQRImageCropSpec('vcard', 'splash', 'editorial');
  assert.equal(splashSpec.aspectRatio, undefined);
  assert.equal(splashSpec.cropShape, 'free');
  assert.equal(splashSpec.ratioLabel, 'Bebas');
});
