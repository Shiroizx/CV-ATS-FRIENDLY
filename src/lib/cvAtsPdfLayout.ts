export type CVPaperSize = 'a4' | 'letter' | 'f4';
export type CVMarginPreset = 'compact' | 'standard' | 'wide';
export type CVTypographyPreset = 'serif_compact' | 'serif_comfortable' | 'sans_compact';

export interface CVPdfLayoutSettings {
  paperSize: CVPaperSize;
  marginPreset: CVMarginPreset;
  typographyPreset: CVTypographyPreset;
}

export const DEFAULT_CV_PDF_LAYOUT: CVPdfLayoutSettings = {
  paperSize: 'a4',
  marginPreset: 'standard',
  typographyPreset: 'serif_compact',
};

export interface PaperPresetSpec {
  id: CVPaperSize;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  widthMm: number;
  heightMm: number;
  widthPt: number;
  heightPt: number;
}

export interface MarginPresetSpec {
  id: CVMarginPreset;
  label: string;
  description: string;
  verticalMm: number;
  horizontalMm: number;
  verticalPt: number;
  horizontalPt: number;
}

export interface TypographyPresetSpec {
  id: CVTypographyPreset;
  label: string;
  description: string;
  fontFamily: 'Times-Roman' | 'Helvetica';
  nameSizePt: number;
  contactSizePt: number;
  sectionTitlePt: number;
  itemTitlePt: number;
  bodySizePt: number;
  lineHeight: number;
  sectionSpacingPt: number;
  itemSpacingPt: number;
}

export interface ResolvedCVPdfLayoutConfig {
  settings: CVPdfLayoutSettings;
  paper: PaperPresetSpec;
  margin: MarginPresetSpec;
  typography: TypographyPresetSpec;
}

export interface RichTextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  linkHref?: string;
}

export interface RichTextBlock {
  type: 'paragraph' | 'bullet' | 'numbered';
  order?: number;
  runs: RichTextRun[];
}

export function mmToPt(mm: number): number {
  return Number(((mm * 72) / 25.4).toFixed(2));
}

export const CV_PAPER_PRESETS: Record<CVPaperSize, PaperPresetSpec> = {
  a4: {
    id: 'a4',
    label: 'A4 (210 × 297 mm)',
    shortLabel: 'A4',
    dimensionsLabel: '210 × 297 mm',
    widthMm: 210,
    heightMm: 297,
    widthPt: mmToPt(210),
    heightPt: mmToPt(297),
  },
  letter: {
    id: 'letter',
    label: 'US Letter (215.9 × 279.4 mm)',
    shortLabel: 'Letter',
    dimensionsLabel: '215.9 × 279.4 mm',
    widthMm: 215.9,
    heightMm: 279.4,
    widthPt: mmToPt(215.9),
    heightPt: mmToPt(279.4),
  },
  f4: {
    id: 'f4',
    label: 'F4 / Folio (215 × 330 mm)',
    shortLabel: 'F4 / Folio',
    dimensionsLabel: '215 × 330 mm',
    widthMm: 215,
    heightMm: 330,
    widthPt: mmToPt(215),
    heightPt: mmToPt(330),
  },
};

export const CV_MARGIN_PRESETS: Record<CVMarginPreset, MarginPresetSpec> = {
  compact: {
    id: 'compact',
    label: 'Padat (10 × 12 mm)',
    description: 'Muat maksimal 1 halaman',
    verticalMm: 10,
    horizontalMm: 12,
    verticalPt: mmToPt(10),
    horizontalPt: mmToPt(12),
  },
  standard: {
    id: 'standard',
    label: 'Standar (12 × 15 mm)',
    description: 'Margin seimbang ATS',
    verticalMm: 12,
    horizontalMm: 15,
    verticalPt: mmToPt(12),
    horizontalPt: mmToPt(15),
  },
  wide: {
    id: 'wide',
    label: 'Lebar (18 × 20 mm)',
    description: 'Ruang tepi lapang',
    verticalMm: 18,
    horizontalMm: 20,
    verticalPt: mmToPt(18),
    horizontalPt: mmToPt(20),
  },
};

export const CV_TYPOGRAPHY_PRESETS: Record<CVTypographyPreset, TypographyPresetSpec> = {
  serif_compact: {
    id: 'serif_compact',
    label: 'Times Classic · Ringkas (9.5pt)',
    description: 'Padat setara print ATS klasik',
    fontFamily: 'Times-Roman',
    nameSizePt: 16,
    contactSizePt: 9.2,
    sectionTitlePt: 10.5,
    itemTitlePt: 9.8,
    bodySizePt: 9.5,
    lineHeight: 1.38,
    sectionSpacingPt: 11,
    itemSpacingPt: 8,
  },
  serif_comfortable: {
    id: 'serif_comfortable',
    label: 'Times Classic · Nyaman Baca (10.5pt)',
    description: 'Huruf sedikit lebih besar & lega',
    fontFamily: 'Times-Roman',
    nameSizePt: 18.5,
    contactSizePt: 10,
    sectionTitlePt: 11.5,
    itemTitlePt: 10.5,
    bodySizePt: 10.5,
    lineHeight: 1.46,
    sectionSpacingPt: 13,
    itemSpacingPt: 10,
  },
  sans_compact: {
    id: 'sans_compact',
    label: 'Modern Sans · Bersih (9.2pt)',
    description: 'Sans-serif bersih standar startup',
    fontFamily: 'Helvetica',
    nameSizePt: 15.5,
    contactSizePt: 9,
    sectionTitlePt: 10.2,
    itemTitlePt: 9.5,
    bodySizePt: 9.2,
    lineHeight: 1.42,
    sectionSpacingPt: 11,
    itemSpacingPt: 8.5,
  },
};

export function resolveCVPdfLayoutConfig(
  settings?: Partial<CVPdfLayoutSettings> | null
): ResolvedCVPdfLayoutConfig {
  const paperSize: CVPaperSize =
    settings?.paperSize && settings.paperSize in CV_PAPER_PRESETS ? settings.paperSize : 'a4';
  const marginPreset: CVMarginPreset =
    settings?.marginPreset && settings.marginPreset in CV_MARGIN_PRESETS
      ? settings.marginPreset
      : 'standard';
  const typographyPreset: CVTypographyPreset =
    settings?.typographyPreset && settings.typographyPreset in CV_TYPOGRAPHY_PRESETS
      ? settings.typographyPreset
      : 'serif_compact';

  return {
    settings: {
      paperSize,
      marginPreset,
      typographyPreset,
    },
    paper: CV_PAPER_PRESETS[paperSize],
    margin: CV_MARGIN_PRESETS[marginPreset],
    typography: CV_TYPOGRAPHY_PRESETS[typographyPreset],
  };
}

/**
 * Membersihkan simbol Unicode di luar set WinAnsi PDF Type-1 standar
 * agar rendering teks di PDF & Canvas selalu tajam tanpa karakter kotak/rusak.
 */
export function sanitizePdfWinAnsiText(raw: string): string {
  if (!raw) return '';
  const normalized = raw
    .replace(/\u00a0/g, ' ')
    .replace(/[→⇒➜]/g, '->')
    .replace(/[←⇐]/g, '<-')
    .replace(/[✓✔☑]/g, '-')
    .replace(/[✕✖✗]/g, 'x')
    .replace(/[•●◦▪▫]/g, '•')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, '—')
    .replace(/\u2026/g, '...');

  return Array.from(normalized)
    .filter((ch) => {
      const cp = ch.codePointAt(0) ?? 0;
      return (
        cp === 9 ||
        cp === 10 ||
        cp === 13 ||
        (cp >= 32 && cp <= 126) ||
        (cp >= 160 && cp <= 255) ||
        cp === 0x2014 ||
        cp === 0x2022
      );
    })
    .join('');
}

function decodeBasicHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff ? String.fromCharCode(code) : '';
    });
}

function extractHrefFromTagAttrs(attrs: string): string | undefined {
  const match = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  const raw = (match?.[1] || match?.[2] || match?.[3] || '').trim();
  if (!raw) return undefined;
  if (/^(https?:|mailto:|tel:)/i.test(raw)) return raw;
  return undefined;
}

/**
 * Mengurai HTML TipTap (<p>, <ul>, <ol>, <li>, <strong>, <em>, <u>, <a href>, <br>)
 * menjadi blok terstruktur beserta gaya inline-nya tanpa ketergantungan DOM browser.
 */
export function parseCvRichTextBlocks(html: string): RichTextBlock[] {
  if (!html || !html.trim()) return [];

  const blocks: RichTextBlock[] = [];
  let listTypeStack: Array<'bullet' | 'numbered'> = [];
  let olCounters: number[] = [];

  const blockRef: { current: RichTextBlock | null } = { current: null };
  let boldDepth = 0;
  let italicDepth = 0;
  let underlineDepth = 0;
  const linkStack: Array<string | undefined> = [];

  const ensureBlock = (type: RichTextBlock['type'] = 'paragraph') => {
    if (!blockRef.current) {
      let order: number | undefined;
      if (type === 'numbered' && olCounters.length > 0) {
        olCounters[olCounters.length - 1] += 1;
        order = olCounters[olCounters.length - 1];
      }
      blockRef.current = { type, order, runs: [] };
    }
    return blockRef.current;
  };

  const flushBlock = () => {
    const activeBlock = blockRef.current;
    if (!activeBlock) return;
    const cleanedRuns = activeBlock.runs
      .map((run) => ({
        ...run,
        text: sanitizePdfWinAnsiText(run.text).replace(/[ \t]+/g, ' '),
      }))
      .filter((run) => run.text.length > 0);

    // Trim trailing/leading space only at edges of the block
    if (cleanedRuns.length > 0) {
      cleanedRuns[0].text = cleanedRuns[0].text.replace(/^\s+/, '');
      const last = cleanedRuns[cleanedRuns.length - 1];
      last.text = last.text.replace(/\s+$/, '');
      const nonEmpty = cleanedRuns.filter((r) => r.text.length > 0 || r.text === '\n');
      if (nonEmpty.length > 0) {
        blocks.push({
          ...activeBlock,
          runs: nonEmpty,
        });
      }
    }
    blockRef.current = null;
  };

  const appendText = (rawText: string) => {
    const decoded = decodeBasicHtmlEntities(rawText);
    const cleaned = sanitizePdfWinAnsiText(decoded);
    if (!cleaned) return;
    // Abaikan whitespace HTML antar block jika block belum dibuka
    if (!blockRef.current && !cleaned.trim()) return;

    const target = ensureBlock('paragraph');
    const activeHref = linkStack.length > 0 ? linkStack[linkStack.length - 1] : undefined;
    const bold = boldDepth > 0;
    const italic = italicDepth > 0;
    const underline = underlineDepth > 0 || Boolean(activeHref);

    const prevRun = target.runs[target.runs.length - 1];
    if (
      prevRun &&
      prevRun.bold === bold &&
      prevRun.italic === italic &&
      prevRun.underline === underline &&
      prevRun.linkHref === activeHref
    ) {
      prevRun.text += cleaned;
    } else {
      target.runs.push({
        text: cleaned,
        bold,
        italic,
        underline,
        linkHref: activeHref,
      });
    }
  };

  const tokenRegex = /(<\/?[a-zA-Z0-9]+(?:\s[^>]*)?>)|([^<]+)/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(html)) !== null) {
    const tagToken = match[1];
    const textToken = match[2];

    if (textToken !== undefined) {
      appendText(textToken);
      continue;
    }

    if (!tagToken) continue;
    const parsed = tagToken.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)([\s\S]*?)\s*\/?\s*>$/);
    if (!parsed) continue;

    const isClosing = parsed[1] === '/';
    const tagName = parsed[2].toLowerCase();
    const attrs = parsed[3] || '';

    if (tagName === 'br') {
      const target = ensureBlock('paragraph');
      target.runs.push({
        text: '\n',
        bold: boldDepth > 0,
        italic: italicDepth > 0,
        underline: underlineDepth > 0,
      });
      continue;
    }

    if (tagName === 'ul') {
      if (!isClosing) {
        flushBlock();
        listTypeStack.push('bullet');
      } else {
        flushBlock();
        listTypeStack = listTypeStack.slice(0, -1);
      }
      continue;
    }

    if (tagName === 'ol') {
      if (!isClosing) {
        flushBlock();
        listTypeStack.push('numbered');
        olCounters.push(0);
      } else {
        flushBlock();
        listTypeStack = listTypeStack.slice(0, -1);
        olCounters = olCounters.slice(0, -1);
      }
      continue;
    }

    if (tagName === 'li') {
      if (!isClosing) {
        flushBlock();
        const activeListType = listTypeStack[listTypeStack.length - 1] ?? 'bullet';
        ensureBlock(activeListType);
      } else {
        flushBlock();
      }
      continue;
    }

    if (tagName === 'p' || tagName === 'div') {
      if (!isClosing) {
        // Jika berada di dalam <li>, jangan bikin blok baru; cukup lanjutkan isi <li>
        if (!blockRef.current) {
          ensureBlock('paragraph');
        } else if (
          blockRef.current.runs.length > 0 &&
          blockRef.current.type !== 'bullet' &&
          blockRef.current.type !== 'numbered'
        ) {
          flushBlock();
          ensureBlock('paragraph');
        }
      } else {
        if (blockRef.current && blockRef.current.type === 'paragraph') {
          flushBlock();
        }
      }
      continue;
    }

    if (tagName === 'strong' || tagName === 'b') {
      boldDepth = isClosing ? Math.max(0, boldDepth - 1) : boldDepth + 1;
      continue;
    }

    if (tagName === 'em' || tagName === 'i') {
      italicDepth = isClosing ? Math.max(0, italicDepth - 1) : italicDepth + 1;
      continue;
    }

    if (tagName === 'u') {
      underlineDepth = isClosing ? Math.max(0, underlineDepth - 1) : underlineDepth + 1;
      continue;
    }

    if (tagName === 'a') {
      if (!isClosing) {
        linkStack.push(extractHrefFromTagAttrs(attrs));
      } else if (linkStack.length > 0) {
        linkStack.pop();
      }
    }
  }

  flushBlock();
  return blocks;
}

export interface CvContentCheckInput {
  profilePhoto?: string;
  fullName?: string;
  phone?: string;
  email?: string;
  linkedin?: string;
  portfolio?: string;
  address?: string;
  summary?: string;
  experiences?: unknown[];
  education?: unknown[];
  bootcamps?: unknown[];
  awards?: unknown[];
  hobbies?: string;
  skills?: {
    softSkills?: string;
    hardSkills?: string;
    softwareSkills?: string;
  };
}

/**
 * Mengembalikan true jika pengguna sudah mengisi setidaknya satu bagian konten CV.
 */
export function hasCvPdfContent(data: CvContentCheckInput): boolean {
  return Boolean(
    data.profilePhoto ||
      data.fullName?.trim() ||
      data.phone?.trim() ||
      data.email?.trim() ||
      data.linkedin?.trim() ||
      data.portfolio?.trim() ||
      data.address?.trim() ||
      data.summary?.trim() ||
      (data.experiences && data.experiences.length > 0) ||
      (data.education && data.education.length > 0) ||
      (data.bootcamps && data.bootcamps.length > 0) ||
      (data.awards && data.awards.length > 0) ||
      data.hobbies?.trim() ||
      data.skills?.softSkills?.trim() ||
      data.skills?.hardSkills?.trim() ||
      data.skills?.softwareSkills?.trim()
  );
}
