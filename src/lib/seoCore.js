import { CAREER_GUIDES } from '../data/careerGuidesData.js';
import { countPlainWords } from './guideSeoCore.js';

export const SITE_URL = 'https://www.freebuildcv.tech';
export const SITE_NAME = 'FreeBuild CV';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/og-image.png`;
export const OFFICIAL_CONTACT_EMAIL = 'hexanorthic.id@gmail.com';
export const COMPANY_NAME = 'Hexanorthic.id';
export const CREATOR_NAME = COMPANY_NAME;

export const HOME_FAQ_ITEMS = [
  {
    q: 'Apakah FreeBuild CV benar-benar gratis?',
    a: 'Ya. Anda dapat langsung membuat dan mengunduh CV tanpa login dengan kuota 6 unduhan per hari, sedangkan mendaftar akun gratis membuka kuota 12 unduhan per hari. Seluruh kuota direset otomatis setiap pukul 00:00 WIB.',
  },
  {
    q: 'Apakah data CV dan QR Code saya aman?',
    a: 'Jika tidak masuk akun, data hanya tersimpan di browser perangkat Anda sendiri. Jika login, data CV dan halaman QR disimpan aman di database cloud agar dapat diakses ulang dari perangkat lain.',
  },
  {
    q: 'Apakah template CV di sini ramah mesin ATS?',
    a: 'Template ATS Simple dirancang khusus dengan satu kolom bersih dan teks PDF terseleksi sehingga mudah dipindai sistem Applicant Tracking System. Tersedia juga Creative Management dan Portfolio untuk kebutuhan visual.',
  },
  {
    q: 'Bisakah saya mengedit ulang CV atau halaman QR yang sudah dibuat?',
    a: 'Bisa. Semua dokumen CV maupun QR Code yang dibuat saat login otomatis masuk ke menu Riwayat CV dan Riwayat QR untuk diperbarui serta diunduh ulang kapan saja.',
  },
  {
    q: 'Apakah nyaman digunakan melalui ponsel?',
    a: 'Ya, seluruh editor formulir dan layar pratinjau dirancang responsif agar tetap nyaman diisi, dipotong rasio gambarnya, dan ditinjau langsung lewat ponsel.',
  },
];

export function normalizePathname(rawPathname) {
  if (!rawPathname || typeof rawPathname !== 'string') return '/';
  const withoutHash = rawPathname.split('#')[0] || '/';
  const withoutQuery = withoutHash.split('?')[0] || '/';
  const trimmed = withoutQuery.trim();
  if (!trimmed || trimmed === '/') return '/';
  const leading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return leading.length > 1 ? leading.replace(/\/+$/, '') : '/';
}

export function escapeHtmlText(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toAbsoluteUrl(path) {
  const norm = normalizePathname(path);
  return norm === '/' ? `${SITE_URL}/` : `${SITE_URL}${norm}`;
}

function buildOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    legalName: COMPANY_NAME,
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/favicon.png`,
    },
    parentOrganization: {
      '@type': 'Organization',
      name: COMPANY_NAME,
      email: OFFICIAL_CONTACT_EMAIL,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: OFFICIAL_CONTACT_EMAIL,
      availableLanguage: ['Indonesian', 'English'],
    },
  };
}

function buildWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: SITE_NAME,
    inLanguage: 'id-ID',
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
  };
}

function buildBreadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  };
}

function countGuideWords(guide) {
  let words = countPlainWords(`${guide.title || ''} ${guide.subtitle || ''}`);
  if (typeof guide.contentHtml === 'string' && guide.contentHtml.trim()) {
    return words + countPlainWords(guide.contentHtml);
  }
  for (const section of guide.sections || []) {
    words += countPlainWords(section.heading || '');
    for (const p of section.paragraphs || []) {
      words += countPlainWords(p);
    }
    for (const b of section.bullets || []) {
      words += countPlainWords(b);
    }
    if (section.tip) {
      words += countPlainWords(section.tip);
    }
  }
  return words;
}

export function buildGuideSeoMeta(guide) {
  const canonicalUrl = toAbsoluteUrl(`/panduan/${guide.slug}`);
  const ogImage = guide.coverImageUrl || DEFAULT_OG_IMAGE;
  const rawSeoTitle =
    typeof guide.seoTitle === 'string' && guide.seoTitle.trim()
      ? guide.seoTitle.trim()
      : guide.title;
  const title = rawSeoTitle.includes(SITE_NAME)
    ? rawSeoTitle
    : `${rawSeoTitle} - ${SITE_NAME}`;
  const authorName = guide.author || 'Tim Redaksi FreeBuild CV';
  const authorSchema =
    authorName === 'Tim Redaksi FreeBuild CV'
      ? {
          '@type': 'Organization',
          name: authorName,
          url: `${SITE_URL}/about`,
        }
      : {
          '@type': 'Person',
          name: authorName,
        };

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: guide.title,
      description: guide.metaDescription || guide.subtitle,
      image: ogImage,
      datePublished: guide.publishedAt,
      dateModified: guide.updatedAt || guide.publishedAt,
      inLanguage: 'id-ID',
      articleSection: guide.category,
      keywords: Array.isArray(guide.keywords) ? guide.keywords.join(', ') : '',
      wordCount: countGuideWords(guide),
      author: authorSchema,
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/favicon.png`,
        },
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
    },
    buildBreadcrumbJsonLd([
      { name: 'Beranda', path: '/' },
      { name: 'Panduan Karier', path: '/panduan' },
      { name: guide.title, path: `/panduan/${guide.slug}` },
    ]),
  ];

  if (Array.isArray(guide.faqs) && guide.faqs.length > 0) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: guide.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
  }

  return {
    title,
    description: guide.metaDescription || guide.subtitle,
    canonicalUrl,
    ogType: 'article',
    ogImage,
    keywords: Array.isArray(guide.keywords) ? guide.keywords : [],
    robots: 'index, follow',
    jsonLd,
  };
}

const STATIC_ROUTE_CONFIGS = {
  '/': {
    title: 'FreeBuild CV - Buat CV ATS-Friendly Gratis | CV Builder Indonesia',
    description:
      'Buat CV ATS-friendly, portofolio digital PDF/PPTX, cek skor CV, serta QR Code & vCard gratis tanpa watermark di Indonesia.',
    keywords: [
      'buat cv gratis',
      'cv ats friendly',
      'cv builder indonesia',
      'template cv gratis',
      'portfolio builder pdf',
      'qr code generator vcard',
    ],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'weekly',
    priority: '1.0',
    lastmod: '2026-12-04',
  },
  '/about': {
    title: 'Tentang Kami & Standar Editorial - FreeBuild CV',
    description:
      'Profil FreeBuild CV, pengelola platform, standar editorial panduan karier, transparansi privasi data, dan komitmen layanan gratis.',
    keywords: [
      'tentang freebuild cv',
      'profil pengelola freebuild cv',
      'standar editorial panduan cv',
      'privasi pembuat cv gratis',
    ],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: '2026-12-04',
  },
  '/contact': {
    title: 'Kontak Kami & Bantuan Pengguna - FreeBuild CV',
    description:
      'Hubungi tim Hexanorthic.id selaku pengelola FreeBuild CV lewat email resmi hexanorthic.id@gmail.com untuk bantuan akun, hapus data, atau kerja sama.',
    keywords: [
      'kontak freebuild cv',
      'email dukungan freebuild cv',
      'bantuan pembuat cv',
      'hapus data akun freebuild cv',
    ],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: '2026-12-04',
  },
  '/panduan': {
    title: 'Panduan Karier & CV ATS Lengkap - FreeBuild CV',
    description:
      'Kumpulan panduan praktis menulis CV ATS-friendly, daftar action verbs, portofolio digital, dan tips melamar kerja di Indonesia.',
    keywords: [
      'panduan menulis cv ats',
      'panduan karier indonesia',
      'tips melamar kerja',
      'cara menyusun portofolio',
    ],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'weekly',
    priority: '0.9',
    lastmod: '2026-12-04',
  },
  '/builder': {
    title: 'CV ATS Builder Gratis Tanpa Watermark - FreeBuild CV',
    description:
      'Susun CV ATS satu kolom berstandar rekrutmen langsung dari browser dengan pratinjau A4 langsung dan ekspor PDF bersih.',
    keywords: ['cv ats builder', 'buat cv ats gratis', 'template cv ats satu kolom'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.9',
    lastmod: '2026-12-04',
  },
  '/builder/creative-management': {
    title: 'Creative & Management CV Builder - FreeBuild CV',
    description:
      'Buat CV desain dua kolom modern untuk industri kreatif, pemasaran, dan manajemen dengan aksen warna terkontrol serta ekspor PDF.',
    keywords: ['cv kreatif indonesia', 'cv management builder', 'template cv dua kolom'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: '2026-12-04',
  },
  '/builder/portfolio': {
    title: 'Portfolio Deck Builder PDF & PPTX Gratis - FreeBuild CV',
    description:
      'Rancang presentasi portofolio proyek dalam format 16:9 atau A4 lengkap dengan galeri studi kasus dan ekspor ke PDF maupun PPTX.',
    keywords: ['portfolio builder gratis', 'buat portofolio pdf pptx', 'deck portofolio kerja'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: '2026-12-04',
  },
  '/cek-cv': {
    title: 'Cek Kualitas & Skor CV PDF ATS Otomatis - FreeBuild CV',
    description:
      'Periksa keterbacaan stream teks PDF, kelengkapan bagian inti, dan saran perbaikan CV Anda sebelum dikirim ke portal rekrutmen atau HRD.',
    keywords: ['cek skor cv ats', 'review cv pdf gratis', 'cek format cv ats'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'weekly',
    priority: '0.8',
    lastmod: '2026-12-04',
  },
  '/qr-generator': {
    title: 'Generator Kode QR, vCard & Halaman Bisnis Gratis - FreeBuild CV',
    description:
      'Buat QR Code kustom berbingkai dan logo beserta kartu nama digital vCard dan halaman profil bisnis yang dapat diedit kapan saja.',
    keywords: ['qr code generator gratis', 'buat vcard digital', 'qr code portofolio'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: '2026-12-04',
  },
  '/privacy': {
    title: 'Kebijakan Privasi - FreeBuild CV',
    description:
      'Penjelasan lengkap pengumpulan data, penyimpanan lokal tamu vs cloud akun terdaftar, cookie Google AdSense, serta hak privasi pengguna.',
    keywords: ['kebijakan privasi freebuild cv', 'keamanan data cv'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'yearly',
    priority: '0.4',
    lastmod: '2026-12-04',
  },
  '/cookies': {
    title: 'Kebijakan Cookie & Penyimpanan Lokal - FreeBuild CV',
    description:
      'Detail penggunaan cookie esensial, local storage draf CV, analitik agregat, dan preferensi cookie periklanan Google AdSense.',
    keywords: ['kebijakan cookie freebuild cv', 'pengaturan cookie adsense'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'yearly',
    priority: '0.4',
    lastmod: '2026-12-04',
  },
  '/terms': {
    title: 'Syarat & Ketentuan Layanan - FreeBuild CV',
    description:
      'Syarat penggunaan layanan FreeBuild CV, aturan kuota unduhan harian tamu dan akun terdaftar, serta batasan tanggung jawab.',
    keywords: ['syarat ketentuan freebuild cv', 'kuota unduhan cv'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'yearly',
    priority: '0.4',
    lastmod: '2026-12-04',
  },
  '/changelog': {
    title: 'Catatan Rilis & Pembaruan Fitur - FreeBuild CV',
    description:
      'Riwayat pembaruan fitur CV Builder, Portfolio Deck, QR Code Generator, dan peningkatan performa platform FreeBuild CV.',
    keywords: ['changelog freebuild cv', 'pembaruan fitur'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'monthly',
    priority: '0.4',
    lastmod: '2026-12-04',
  },
  '/donate': {
    title: 'Dukung Pengembangan Gratis - FreeBuild CV',
    description:
      'Dukung keberlanjutan server, domain, dan pengembangan alat bantu karier gratis FreeBuild CV melalui donasi sukarela.',
    keywords: ['donasi freebuild cv', 'dukung proyek gratis'],
    ogType: 'website',
    robots: 'index, follow',
    changefreq: 'yearly',
    priority: '0.3',
    lastmod: '2026-12-04',
  },
};

const NOINDEX_PREFIXES = [
  '/login',
  '/register',
  '/email-confirmed',
  '/my-resumes',
  '/my-qr-codes',
  '/download-history',
  '/settings',
  '/admin',
  '/partner-logout',
  '/q/',
];

export function getPublicPrerenderPaths() {
  const paths = Object.keys(STATIC_ROUTE_CONFIGS);
  for (const guide of CAREER_GUIDES) {
    paths.push(`/panduan/${guide.slug}`);
  }
  return paths;
}

export function getSeoMetaForPath(rawPathname) {
  const pathname = normalizePathname(rawPathname);

  if (pathname.startsWith('/panduan/')) {
    const slug = pathname.slice('/panduan/'.length);
    const guide = CAREER_GUIDES.find((g) => g.slug === slug);
    if (guide) {
      return buildGuideSeoMeta(guide);
    }

    return {
      title: `Panduan Tidak Ditemukan - ${SITE_NAME}`,
      description: 'Halaman panduan karier yang Anda cari tidak ditemukan.',
      canonicalUrl: toAbsoluteUrl('/panduan'),
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      keywords: ['panduan karier', 'cv ats'],
      robots: 'noindex, nofollow',
      jsonLd: [],
    };
  }

  // Tangani rute dinamis editor dengan parameter id agar canonical menunjuk rute dasar
  let resolvedPath = pathname;
  if (pathname.startsWith('/cv-builder')) resolvedPath = '/builder';
  else if (pathname.startsWith('/builder/creative-management')) {
    resolvedPath = '/builder/creative-management';
  } else if (pathname.startsWith('/builder/portfolio')) {
    resolvedPath = '/builder/portfolio';
  } else if (pathname.startsWith('/qr-generator/')) {
    resolvedPath = '/qr-generator';
  } else if (pathname === '/about-us') {
    resolvedPath = '/about';
  } else if (pathname === '/contact-us') {
    resolvedPath = '/contact';
  }

  const staticCfg = STATIC_ROUTE_CONFIGS[resolvedPath];
  if (staticCfg) {
    const canonicalUrl = toAbsoluteUrl(resolvedPath);
    const jsonLd = [];

    if (resolvedPath === '/') {
      jsonLd.push(
        buildOrganizationJsonLd(),
        buildWebSiteJsonLd(),
        {
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: SITE_NAME,
          url: `${SITE_URL}/`,
          description: staticCfg.description,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web Browser',
          inLanguage: 'id-ID',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'IDR',
          },
          creator: {
            '@type': 'Organization',
            name: COMPANY_NAME,
            email: OFFICIAL_CONTACT_EMAIL,
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: HOME_FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.a,
            },
          })),
        }
      );
    } else if (resolvedPath === '/about') {
      jsonLd.push(
        buildOrganizationJsonLd(),
        {
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'Tentang Kami - FreeBuild CV',
          url: canonicalUrl,
          description: staticCfg.description,
          inLanguage: 'id-ID',
          mainEntity: {
            '@id': `${SITE_URL}/#organization`,
          },
        },
        buildBreadcrumbJsonLd([
          { name: 'Beranda', path: '/' },
          { name: 'Tentang Kami', path: '/about' },
        ])
      );
    } else if (resolvedPath === '/contact') {
      jsonLd.push(
        buildOrganizationJsonLd(),
        {
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: 'Kontak & Dukungan - FreeBuild CV',
          url: canonicalUrl,
          description: staticCfg.description,
          inLanguage: 'id-ID',
          mainEntity: {
            '@id': `${SITE_URL}/#organization`,
          },
        },
        buildBreadcrumbJsonLd([
          { name: 'Beranda', path: '/' },
          { name: 'Kontak Kami', path: '/contact' },
        ])
      );
    } else if (resolvedPath === '/panduan') {
      jsonLd.push(
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Panduan Karier & CV ATS - FreeBuild CV',
          url: canonicalUrl,
          description: staticCfg.description,
          inLanguage: 'id-ID',
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: CAREER_GUIDES.length,
            itemListElement: CAREER_GUIDES.map((guide, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: toAbsoluteUrl(`/panduan/${guide.slug}`),
              name: guide.title,
            })),
          },
        },
        buildBreadcrumbJsonLd([
          { name: 'Beranda', path: '/' },
          { name: 'Panduan Karier', path: '/panduan' },
        ])
      );
    } else {
      const labelMap = {
        '/builder': 'CV ATS Builder',
        '/builder/creative-management': 'Creative Management CV',
        '/builder/portfolio': 'Portfolio Builder',
        '/cek-cv': 'Cek Kualitas CV',
        '/qr-generator': 'QR Generator',
        '/privacy': 'Kebijakan Privasi',
        '/cookies': 'Kebijakan Cookie',
        '/terms': 'Syarat & Ketentuan',
        '/changelog': 'Catatan Rilis',
        '/donate': 'Dukung Proyek',
      };
      const pageName = labelMap[resolvedPath] || staticCfg.title;

      jsonLd.push(
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: pageName,
          url: canonicalUrl,
          description: staticCfg.description,
          inLanguage: 'id-ID',
        },
        buildBreadcrumbJsonLd([
          { name: 'Beranda', path: '/' },
          { name: pageName, path: resolvedPath },
        ])
      );

      if (
        ['/builder', '/builder/creative-management', '/builder/portfolio', '/cek-cv', '/qr-generator'].includes(
          resolvedPath
        )
      ) {
        jsonLd.push({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: `${pageName} - ${SITE_NAME}`,
          url: canonicalUrl,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web Browser',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'IDR',
          },
        });
      }
    }

    return {
      title: staticCfg.title,
      description: staticCfg.description,
      canonicalUrl,
      ogType: staticCfg.ogType,
      ogImage: DEFAULT_OG_IMAGE,
      keywords: staticCfg.keywords,
      robots: staticCfg.robots,
      jsonLd,
    };
  }

  const isNoindex = NOINDEX_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix
  );

  return {
    title: isNoindex ? `${SITE_NAME}` : `Halaman Tidak Ditemukan - ${SITE_NAME}`,
    description:
      'Platform gratis untuk menyusun CV ATS-friendly, portofolio digital PDF/PPTX, cek skor CV, dan QR Code generator.',
    canonicalUrl: toAbsoluteUrl(pathname),
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    keywords: ['freebuild cv', 'cv ats indonesia'],
    robots: 'noindex, nofollow',
    jsonLd: [],
  };
}

function renderNavAndFooterShell(mainHtml) {
  return `<div class="seo-prerender-shell" style="max-width:960px;margin:0 auto;padding:24px 16px;font-family:system-ui,-apple-system,sans-serif;color:#18181b;line-height:1.6">
<header style="border-bottom:1px solid #e4e4e7;padding-bottom:16px;margin-bottom:24px">
  <a href="/" style="font-weight:700;font-size:18px;color:#09090b;text-decoration:none">FreeBuild CV</a>
  <nav aria-label="Navigasi utama" style="margin-top:10px;display:flex;flex-wrap:wrap;gap:14px;font-size:14px">
    <a href="/">Beranda</a>
    <a href="/builder">CV ATS Builder</a>
    <a href="/cek-cv">Cek CV</a>
    <a href="/qr-generator">QR Generator</a>
    <a href="/panduan">Panduan Karier</a>
    <a href="/about">Tentang Kami</a>
    <a href="/contact">Kontak</a>
  </nav>
</header>
<main>
${mainHtml}
</main>
<footer style="border-top:1px solid #e4e4e7;margin-top:32px;padding-top:16px;font-size:13px;color:#52525b">
  <p>FreeBuild CV dikelola oleh ${escapeHtmlText(COMPANY_NAME)} &bull; Kontak: <a href="mailto:${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)}">${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)}</a></p>
  <p><a href="/about">Tentang Kami</a> &middot; <a href="/contact">Kontak Kami</a> &middot; <a href="/panduan">Panduan Karier</a> &middot; <a href="/privacy">Kebijakan Privasi</a> &middot; <a href="/cookies">Kebijakan Cookie</a> &middot; <a href="/terms">Syarat &amp; Ketentuan</a></p>
</footer>
</div>`;
}

export function buildDynamicPanduanSemanticHtml(guide) {
  const coverFigure = guide.coverImageUrl
    ? `<figure><img src="${escapeHtmlText(guide.coverImageUrl)}" alt="${escapeHtmlText(guide.coverImageAlt || guide.title)}" width="1200" height="750" />${guide.coverImageCaption ? `<figcaption>${escapeHtmlText(guide.coverImageCaption)}</figcaption>` : ''}</figure>`
    : '';

  const bodyHtml =
    typeof guide.contentHtml === 'string' && guide.contentHtml.trim()
      ? `<section>${guide.contentHtml}</section>`
      : (guide.sections || [])
          .map((section) => {
            const paragraphs = (section.paragraphs || [])
              .map((p) => `<p>${escapeHtmlText(p)}</p>`)
              .join('\n');
            const bullets =
              section.bullets && section.bullets.length > 0
                ? `<ul>${section.bullets.map((b) => `<li>${escapeHtmlText(b)}</li>`).join('')}</ul>`
                : '';
            const tip = section.tip
              ? `<p><strong>Tips Praktis:</strong> ${escapeHtmlText(section.tip)}</p>`
              : '';
            return `<section><h2>${escapeHtmlText(section.heading)}</h2>${paragraphs}${bullets}${tip}</section>`;
          })
          .join('\n');

  const faqsHtml =
    guide.faqs && guide.faqs.length > 0
      ? `<section><h2>Pertanyaan Terkait</h2>${guide.faqs
          .map((f) => `<h3>${escapeHtmlText(f.q)}</h3><p>${escapeHtmlText(f.a)}</p>`)
          .join('')}</section>`
      : '';

  return renderNavAndFooterShell(
    `<article>
<p>Kategori: ${escapeHtmlText(guide.category)} &bull; Ditulis oleh ${escapeHtmlText(guide.author)} &bull; Diperbarui ${escapeHtmlText(guide.updatedAt || guide.publishedAt)}</p>
<h1>${escapeHtmlText(guide.title)}</h1>
<p>${escapeHtmlText(guide.subtitle || guide.metaDescription)}</p>
${coverFigure}
${bodyHtml}
${faqsHtml}
<p><a href="${escapeHtmlText(guide.ctaPath)}">${escapeHtmlText(guide.ctaLabel)}</a></p>
</article>`
  );
}

export function buildDynamicPanduanIndexSemanticHtml(guidesList = CAREER_GUIDES) {
  const listItems = (guidesList || [])
    .map(
      (guide) =>
        `<li><article><h2><a href="/panduan/${escapeHtmlText(guide.slug)}">${escapeHtmlText(guide.title)}</a></h2><p>${escapeHtmlText(guide.subtitle || guide.metaDescription)}</p></article></li>`
    )
    .join('\n');

  return renderNavAndFooterShell(
    `<h1>Panduan Menulis CV ATS, Portofolio, dan Karier</h1>
<p>Kumpulan panduan praktis untuk mahasiswa, fresh graduate, dan profesional di Indonesia agar dokumen lamaran siap melewati seleksi sistem ATS dan mudah dibaca HRD.</p>
<ul>${listItems}</ul>`
  );
}

export function buildPrerenderSemanticHtml(rawPathname) {
  const pathname = normalizePathname(rawPathname);

  if (pathname.startsWith('/panduan/')) {
    const slug = pathname.slice('/panduan/'.length);
    const guide = CAREER_GUIDES.find((g) => g.slug === slug);
    if (guide) {
      return buildDynamicPanduanSemanticHtml(guide);
    }
  }

  if (pathname === '/panduan') {
    return buildDynamicPanduanIndexSemanticHtml(CAREER_GUIDES);
  }

  if (pathname === '/about') {
    return renderNavAndFooterShell(
      `<article>
<h1>Tentang FreeBuild CV</h1>
<p>FreeBuild CV (www.freebuildcv.tech) adalah platform pembuat dokumen karier gratis di Indonesia untuk menyusun CV ATS-friendly, portofolio digital PDF/PPTX, cek kualitas CV PDF, serta generator QR Code dan kartu nama vCard tanpa watermark.</p>
<h2>Misi dan Latar Belakang Platform</h2>
<p>Banyak pencari kerja terkendala format CV yang sulit terbaca sistem Applicant Tracking System (ATS) atau terhalang paywall saat hendak mengunduh hasil akhir. FreeBuild CV menyediakan alat penyusunan langsung dari browser dengan kuota adil 6 unduhan per hari untuk tamu dan 12 unduhan per hari untuk akun terdaftar gratis (reset otomatis pukul 00:00 WIB).</p>
<h2>Standar Editorial Panduan Karier</h2>
<p>Seluruh panduan di halaman Panduan Karier disusun dan ditinjau oleh Tim Redaksi FreeBuild CV berdasarkan praktik parser PDF ATS linear, struktur standar rekrutmen Indonesia, dan pembaruan berkala agar tetap akurat dan relevan.</p>
<h2>Transparansi Privasi dan Operasional</h2>
<p>Data draf pengguna tamu diproses lokal di browser perangkat tanpa dikirim ke server. Pengguna terdaftar dilindungi autentikasi dan kebijakan Row Level Security (RLS) Supabase. Operasional platform didukung oleh donasi sukarela dan penayangan iklan Google AdSense agar fitur inti tetap gratis.</p>
<h2>Pengelola Resmi</h2>
<p>Dikembangkan dan dikelola bersama oleh tim ${escapeHtmlText(COMPANY_NAME)} di Indonesia. Untuk pertanyaan, koreksi panduan, atau permintaan penghapusan data akun, hubungi ${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)} melalui halaman <a href="/contact">Kontak Kami</a>.</p>
</article>`
    );
  }

  if (pathname === '/contact') {
    return renderNavAndFooterShell(
      `<article>
<h1>Kontak &amp; Dukungan FreeBuild CV</h1>
<p>Hubungi pengelola FreeBuild CV untuk bantuan akun, kendala ekspor PDF, permintaan penghapusan data pribadi, koreksi konten panduan karier, maupun kerja sama.</p>
<h2>Saluran Kontak Resmi</h2>
<ul>
  <li>Email Dukungan Resmi: <a href="mailto:${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)}">${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)}</a></li>
  <li>Jam Layanan Operasional: Senin sampai Jumat, 09.00 hingga 17.00 WIB (estimasi balasan 1 sampai 2 hari kerja)</li>
  <li>Pengelola Platform: ${escapeHtmlText(COMPANY_NAME)} (Indonesia)</li>
</ul>
<h2>Panduan Sebelum Menghubungi</h2>
<ul>
  <li>Permintaan penghapusan akun atau data pribadi: sertakan alamat email yang terdaftar pada akun Anda.</li>
  <li>Kendala ekspor PDF atau tampilan editor: sertakan jenis perangkat, peramban yang dipakai, dan halaman terkait.</li>
  <li>Masukan atau koreksi panduan: sebutkan judul atau tautan panduan di /panduan agar tim redaksi dapat meninjau segera.</li>
</ul>
</article>`
    );
  }

  const meta = getSeoMetaForPath(pathname);
  const guidesPreview = CAREER_GUIDES.slice(0, 4)
    .map(
      (g) =>
        `<li><a href="/panduan/${escapeHtmlText(g.slug)}">${escapeHtmlText(g.title)}</a></li>`
    )
    .join('');

  if (pathname === '/') {
    const faqHtml = HOME_FAQ_ITEMS.map(
      (f) => `<h3>${escapeHtmlText(f.q)}</h3><p>${escapeHtmlText(f.a)}</p>`
    ).join('');
    return renderNavAndFooterShell(
      `<section>
<h1>Buat CV ATS-Friendly, Portofolio Digital, dan QR Code Gratis Tanpa Watermark</h1>
<p>${escapeHtmlText(meta.description)}</p>
<p><a href="/builder">Mulai Buat CV ATS</a> &middot; <a href="/cek-cv">Cek Kualitas CV</a> &middot; <a href="/builder/portfolio">Portfolio Builder</a> &middot; <a href="/qr-generator">QR Code Generator</a></p>
</section>
<section>
<h2>Panduan Karier Pilihan</h2>
<ul>${guidesPreview}</ul>
<p><a href="/panduan">Lihat Semua Panduan Karier</a></p>
</section>
<section>
<h2>Tentang FreeBuild CV &amp; Dukungan Resmi</h2>
<p>FreeBuild CV dikelola oleh ${escapeHtmlText(COMPANY_NAME)} di Indonesia untuk membantu mahasiswa, fresh graduate, dan profesional menyiapkan dokumen lamaran berkualitas tanpa paywall. Hubungi <a href="mailto:${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)}">${escapeHtmlText(OFFICIAL_CONTACT_EMAIL)}</a> atau kunjungi <a href="/about">Tentang Kami</a> dan <a href="/contact">Kontak Kami</a>.</p>
</section>
<section>
<h2>Pertanyaan yang Sering Ditanyakan</h2>
${faqHtml}
</section>`
    );
  }

const RICH_ROUTE_PRERENDER_CONTENT = {
  '/builder': {
    heading: 'CV ATS Builder Gratis — Format Satu Kolom Standar HRD',
    intro:
      'Susun CV ATS-friendly satu kolom bersih langsung dari browser tanpa registrasi wajib dan tanpa watermark. Dirancang agar teks PDF terbaca berurutan oleh Applicant Tracking System (ATS) perusahaan maupun HRD.',
    sections: [
      {
        title: 'Keunggulan Struktur CV ATS di FreeBuild CV',
        bullets: [
          'Tata letak satu kolom vertikal linear tanpa tabel bertingkat atau grafik batang yang merusak pembacaan parser ATS.',
          'Ekspor PDF berbasis teks murni ukuran A4, Letter, atau F4 yang bisa diseleksi dan disalin dengan rapi.',
          'Asisten AI opsional untuk membantu menyusun Ringkasan Profil dan poin deskripsi pengalaman kerja atau organisasi.',
          'Kuota adil 6 unduhan per hari untuk tamu dan 12 unduhan per hari untuk akun terdaftar gratis (reset otomatis pukul 00:00 WIB).',
        ],
      },
      {
        title: 'Langkah Cepat Membuat CV ATS',
        bullets: [
          'Isi data kontak, ringkasan profil, riwayat pendidikan (SMP/SMA/SMK hingga S1/S2), pengalaman kerja atau organisasi, serta keahlian.',
          'Pantau pratinjau PDF secara langsung di panel kanan untuk memastikan panjang halaman tetap padat (idealnya 1 halaman untuk pemula).',
          'Unduh PDF siap kirim atau uji terlebih dahulu lewat fitur Cek Kualitas CV.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah CV dari builder ini benar-benar terbaca sistem ATS?',
        a: 'Ya. PDF yang dihasilkan menggunakan teks vektor standar satu kolom tanpa kolom ganda atau gambar teks, sehingga mesin ATS membaca setiap bagian secara berurutan.',
      },
      {
        q: 'Apakah siswa SMA/SMK atau mahasiswa tanpa pengalaman kerja bisa memakai CV ATS?',
        a: 'Bisa. Anda dapat memasukkan pengalaman magang, PKL, organisasi OSIS/kampus, kepanitiaan, proyek sekolah/kuliah, serta prestasi lomba.',
      },
    ],
    relatedLinks: [
      { to: '/panduan/cara-membuat-cv-ats-friendly-fresh-graduate', label: 'Panduan Membuat CV ATS-Friendly' },
      { to: '/panduan/cara-membuat-cv-siswa-sma-smk-pkl-magang', label: 'Panduan CV Siswa SMA/SMK untuk PKL & Magang' },
      { to: '/cek-cv', label: 'Cek Skor & Kualitas CV PDF' },
    ],
  },
  '/builder/creative-management': {
    heading: 'Creative & Management CV Builder — Tata Letak Dua Kolom Modern',
    intro:
      'Buat CV dua kolom modern dengan aksen warna terkontrol dan dukungan foto profil profesional. Cocok untuk lamaran langsung ke email HRD, agensi kreatif, startup, maupun posisi manajerial dan pemasaran.',
    sections: [
      {
        title: 'Kapan Sebaiknya Memakai Creative Management CV',
        bullets: [
          'Saat mengirim lamaran langsung melalui email rekruter, LinkedIn, atau sesi wawancara tatap muka.',
          'Cocok untuk bidang desain, komunikasi, pemasaran, manajemen proyek, dan industri kreatif yang menghargai visual rapi.',
          'Dilengkapi pengaturan warna tema, font bersih, dan ekspor PDF berkualitas cetak tanpa watermark.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apa bedanya Creative Management CV dengan CV ATS Simple?',
        a: 'CV ATS Simple memakai satu kolom murni agar paling aman di portal rekrutmen otomatis, sedangkan Creative Management memakai dua kolom modern untuk memaksimalkan daya tarik visual saat dibaca manusia.',
      },
    ],
    relatedLinks: [
      { to: '/panduan/perbedaan-cv-ats-dan-cv-kreatif', label: 'Perbedaan CV ATS vs CV Kreatif' },
      { to: '/builder', label: 'Buka CV ATS Simple' },
      { to: '/builder/portfolio', label: 'Susun Portfolio Deck' },
    ],
  },
  '/builder/portfolio': {
    heading: 'Portfolio Deck Builder — Ekspor PDF & PowerPoint (PPTX) Tanpa Watermark',
    intro:
      'Ubah proyek kuliah, karya sekolah, hasil magang, atau proyek freelance menjadi deck portofolio studi kasus yang terstruktur dalam rasio presentasi 16:9 maupun dokumen A4.',
    sections: [
      {
        title: 'Struktur Studi Kasus yang Meyakinkan Rekruter',
        bullets: [
          'Susun setiap proyek dengan latar belakang masalah, peran Anda, proses pengerjaan, alat yang dipakai, dan hasil yang dicapai.',
          'Ekspor ke PDF siap kirim atau format PowerPoint (.pptx) agar mudah disesuaikan lebih lanjut.',
          'Mendukung tautan proyek, gambar bukti karya, dan kartu profil pembuka yang profesional.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah pemula tanpa pengalaman kerja bisa membuat portofolio?',
        a: 'Tentu bisa. Anda dapat menampilkan proyek tugas kuliah/sekolah, studi kasus mandiri, desain latihan, kepanitiaan, atau proyek kompetisi.',
      },
    ],
    relatedLinks: [
      { to: '/panduan/cara-menyusun-portofolio-tanpa-pengalaman-kerja', label: 'Cara Menyusun Portofolio Tanpa Pengalaman Kerja' },
      { to: '/panduan/cara-menyusun-portofolio-prestasi-siswa-beasiswa-snbp', label: 'Panduan Portofolio Prestasi Siswa & Beasiswa' },
      { to: '/qr-generator', label: 'Buat QR Code Tautan Portofolio' },
    ],
  },
  '/cek-cv': {
    heading: 'Cek Kualitas & Skor CV ATS PDF Gratis',
    intro:
      'Unggah file PDF CV Anda untuk memeriksa apakah teksnya terbaca rapi oleh sistem ATS, mengevaluasi kelengkapan bagian inti, serta mendapatkan saran perbaikan kata kunci dan kalimat pencapaian.',
    sections: [
      {
        title: 'Apa Saja yang Diperiksa Saat Audit CV PDF',
        bullets: [
          'Keterbacaan stream teks PDF untuk mendeteksi apakah CV berupa gambar scan atau memiliki urutan teks yang meloncat-loncat.',
          'Kelengkapan informasi kontak, ringkasan profil, pendidikan, pengalaman, dan keahlian teknis.',
          'Kualitas penulisan poin pengalaman (penggunaan kata kerja aktif dan angka dampak terukur) serta kesesuaian dengan target posisi.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Mengapa file CV PDF hasil desain sering gagal dibaca?',
        a: 'Biasanya karena file diekspor sebagai gambar atau memakai banyak kotak teks terpisah yang urutan pembacaannya teracak di dalam stream PDF.',
      },
    ],
    relatedLinks: [
      { to: '/panduan/panduan-cek-skor-cv-ats-sebelum-melamar', label: 'Panduan Evaluasi Kualitas CV PDF' },
      { to: '/panduan/kesalahan-fatal-cv-yang-membuat-gagal-ats', label: '7 Kesalahan Format CV yang Gagal ATS' },
      { to: '/builder', label: 'Perbaiki CV di CV ATS Builder' },
    ],
  },
  '/qr-generator': {
    heading: 'QR Code Generator & Kartu Nama Digital vCard Gratis',
    intro:
      'Buat QR Code berbingkai kustom, sisipkan logo, dan buat halaman kartu nama digital vCard dinamis untuk ditempelkan di CV, portofolio, maupun kebutuhan acara dan bisnis.',
    sections: [
      {
        title: 'Kegunaan QR Code & vCard untuk Pelamar dan Pelajar',
        bullets: [
          'Menghubungkan CV cetak ke portofolio daring, LinkedIn, GitHub, atau demo karya dengan satu kali pindai.',
          'Membuat halaman vCard publik untuk menyimpan kontak profesional secara instan ke ponsel HRD atau klien.',
          'Mendukung opsi proteksi kata sandi untuk tautan QR privat dan ekspor PNG/SVG resolusi tinggi.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Apakah aman menaruh QR Code di CV?',
        a: 'Aman untuk CV yang dibaca manusia atau dicetak, selama tautan tetap ditulis juga dalam bentuk teks agar sistem ATS tetap dapat membacanya.',
      },
    ],
    relatedLinks: [
      { to: '/panduan/tips-menggunakan-qr-code-pada-cv-lamaran', label: 'Cara Memanfaatkan QR Code & vCard di CV' },
      { to: '/builder', label: 'Buat CV ATS Sekarang' },
    ],
  },
  '/changelog': {
    heading: 'Catatan Rilis & Pembaruan FreeBuild CV',
    intro:
      'Riwayat lengkap pembaruan fitur, peningkatan stabilitas ekspor PDF/PPTX, integrasi AI audit CV, serta perbaikan pengalaman pengguna di platform FreeBuild CV.',
    sections: [
      {
        title: 'Komitmen Pengembangan Berkelanjutan',
        bullets: [
          'Pembaruan rutin parser dan template PDF agar kompatibel dengan kebutuhan rekrutmen terbaru.',
          'Penambahan fitur produktivitas karier gratis seperti Portfolio Deck, Cek Kualitas CV, QR & vCard, dan Panduan Karier.',
        ],
      },
    ],
    faqs: [],
    relatedLinks: [
      { to: '/about', label: 'Tentang FreeBuild CV' },
      { to: '/panduan', label: 'Baca Panduan Karier' },
    ],
  },
  '/donate': {
    heading: 'Dukung Operasional FreeBuild CV',
    intro:
      'FreeBuild CV hadir gratis tanpa paywall maupun watermark untuk membantu pelajar, mahasiswa, dan pencari kerja di Indonesia. Dukungan sukarela membantu menjaga server, pemeliharaan template, dan kuota fitur tetap berjalan.',
    sections: [
      {
        title: 'Ke Mana Dukungan Anda Digunakan',
        bullets: [
          'Biaya infrastruktur hosting, penyimpanan cloud, dan pemrosesan API AI.',
          'Pengembangan template CV baru, panduan karier gratis, serta alat bantu pendidikan dan karier.',
        ],
      },
    ],
    faqs: [],
    relatedLinks: [
      { to: '/about', label: 'Profil & Misi Platform' },
      { to: '/contact', label: 'Hubungi Tim Pengelola' },
    ],
  },
  '/privacy': {
    heading: 'Kebijakan Privasi FreeBuild CV',
    intro:
      'Penjelasan transparan mengenai bagaimana FreeBuild CV mengelola data draf lokal di browser, data akun pengguna terdaftar, penyimpanan dokumen, cookie analitik, dan hak penghapusan data pribadi.',
    sections: [
      {
        title: 'Ringkasan Perlindungan Data Pengguna',
        bullets: [
          'Pengguna tamu dapat menyusun dan mengunduh CV langsung di browser tanpa mengirim isi CV ke server.',
          'Data pengguna yang login dilindungi autentikasi dan kebijakan Row Level Security (RLS).',
          'Permintaan penghapusan akun atau data dapat diajukan kapan saja melalui halaman Kontak Kami.',
        ],
      },
    ],
    faqs: [],
    relatedLinks: [
      { to: '/terms', label: 'Syarat & Ketentuan' },
      { to: '/cookies', label: 'Kebijakan Cookie' },
      { to: '/contact', label: 'Hubungi Kami' },
    ],
  },
  '/terms': {
    heading: 'Syarat & Ketentuan Penggunaan FreeBuild CV',
    intro:
      'Ketentuan penggunaan layanan FreeBuild CV meliputi batas kuota wajar harian, larangan penyalahgunaan sistem atau spam otomatis, hak atas dokumen yang Anda buat, serta batasan tanggung jawab layanan.',
    sections: [
      {
        title: 'Poin Utama Ketentuan Layanan',
        bullets: [
          'Seluruh isi CV, portofolio, dan QR Code yang Anda buat sepenuhnya menjadi tanggung jawab dan hak milik Anda.',
          'Kuota harian unduhan dan AI diterapkan untuk menjaga keadilan akses dan stabilitas server bagi seluruh pengguna.',
        ],
      },
    ],
    faqs: [],
    relatedLinks: [
      { to: '/privacy', label: 'Kebijakan Privasi' },
      { to: '/about', label: 'Tentang Kami' },
    ],
  },
  '/cookies': {
    heading: 'Kebijakan Cookie FreeBuild CV',
    intro:
      'Informasi mengenai penggunaan cookie dan penyimpanan lokal (localStorage/sessionStorage) di FreeBuild CV untuk menjaga sesi login, menyimpan draf formulir CV di perangkat Anda, analitik kunjungan, dan penayangan iklan.',
    sections: [
      {
        title: 'Jenis Penyimpanan yang Digunakan',
        bullets: [
          'Penyimpanan esensial untuk autentikasi pengguna dan draf lokal agar pekerjaan Anda tidak hilang saat halaman dimuat ulang.',
          'Cookie analitik dan periklanan (Google AdSense) yang dapat dikelola melalui pengaturan persetujuan atau peramban Anda.',
        ],
      },
    ],
    faqs: [],
    relatedLinks: [
      { to: '/privacy', label: 'Kebijakan Privasi' },
      { to: '/contact', label: 'Kontak Kami' },
    ],
  },
};

function renderRichRoutePrerenderHtml(content) {
  const sectionsHtml = (content.sections || [])
    .map(
      (sec) =>
        `<section><h2>${escapeHtmlText(sec.title)}</h2><ul>${sec.bullets
          .map((b) => `<li>${escapeHtmlText(b)}</li>`)
          .join('')}</ul></section>`
    )
    .join('\n');

  const faqsHtml =
    content.faqs && content.faqs.length > 0
      ? `<section><h2>Pertanyaan yang Sering Ditanyakan</h2>${content.faqs
          .map((f) => `<h3>${escapeHtmlText(f.q)}</h3><p>${escapeHtmlText(f.a)}</p>`)
          .join('')}</section>`
      : '';

  const linksHtml =
    content.relatedLinks && content.relatedLinks.length > 0
      ? `<section><h2>Tautan &amp; Panduan Terkait</h2><ul>${content.relatedLinks
          .map((l) => `<li><a href="${escapeHtmlText(l.to)}">${escapeHtmlText(l.label)}</a></li>`)
          .join('')}</ul></section>`
      : '';

  return renderNavAndFooterShell(
    `<article>
<h1>${escapeHtmlText(content.heading)}</h1>
<p>${escapeHtmlText(content.intro)}</p>
${sectionsHtml}
${faqsHtml}
${linksHtml}
</article>`
  );
}

  const richToolContent = RICH_ROUTE_PRERENDER_CONTENT[pathname];
  if (richToolContent) {
    return renderRichRoutePrerenderHtml(richToolContent);
  }

  return renderNavAndFooterShell(
    `<h1>${escapeHtmlText(meta.title.replace(` - ${SITE_NAME}`, ''))}</h1>
<p>${escapeHtmlText(meta.description)}</p>`
  );
}

export const ADSENSE_CLIENT_ID = 'ca-pub-5130327248259316';

export function buildPanduanSsrHtmlDocument(params) {
  const jsonLdScripts = (params.jsonLd || [])
    .map(
      (schema) =>
        `  <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
    )
    .join('\n');

  const isGuideCoverImage = params.ogImage && params.ogImage !== DEFAULT_OG_IMAGE;

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(params.title)}</title>
  <meta name="description" content="${escapeHtmlText(params.description)}" />
  <meta name="keywords" content="${escapeHtmlText((params.keywords || []).join(', '))}" />
  <meta name="robots" content="${escapeHtmlText(params.robots)}" />
  <link rel="canonical" href="${escapeHtmlText(params.canonicalUrl)}" />
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT_ID}" />
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}" crossorigin="anonymous"></script>
  <meta property="og:type" content="${escapeHtmlText(params.ogType)}" />
  <meta property="og:site_name" content="${escapeHtmlText(SITE_NAME)}" />
  <meta property="og:locale" content="id_ID" />
  <meta property="og:title" content="${escapeHtmlText(params.title)}" />
  <meta property="og:description" content="${escapeHtmlText(params.description)}" />
  <meta property="og:url" content="${escapeHtmlText(params.canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtmlText(params.ogImage)}" />
  ${isGuideCoverImage ? '<meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="750" />' : '<meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />'}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtmlText(params.title)}" />
  <meta name="twitter:description" content="${escapeHtmlText(params.description)}" />
  <meta name="twitter:image" content="${escapeHtmlText(params.ogImage)}" />
${jsonLdScripts}
</head>
<body>
  <main id="root">${params.bodyHtml}</main>
</body>
</html>`;
}

export function buildSitemapXml(guidesList = CAREER_GUIDES) {
  const urls = [];
  for (const [routePath, cfg] of Object.entries(STATIC_ROUTE_CONFIGS)) {
    if (cfg.robots.includes('noindex')) continue;
    urls.push({
      loc: toAbsoluteUrl(routePath),
      lastmod: cfg.lastmod || '2026-12-04',
      changefreq: cfg.changefreq || 'monthly',
      priority: cfg.priority || '0.5',
    });
  }

  for (const guide of guidesList || []) {
    urls.push({
      loc: toAbsoluteUrl(`/panduan/${guide.slug}`),
      lastmod: guide.updatedAt || guide.publishedAt || '2026-12-04',
      changefreq: 'monthly',
      priority: '0.8',
    });
  }

  const itemsXml = urls
    .map(
      (u) => `  <url>
    <loc>${escapeHtmlText(u.loc)}</loc>
    <lastmod>${escapeHtmlText(u.lastmod)}</lastmod>
    <changefreq>${escapeHtmlText(u.changefreq)}</changefreq>
    <priority>${escapeHtmlText(u.priority)}</priority>
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${itemsXml}
</urlset>
`;
}
