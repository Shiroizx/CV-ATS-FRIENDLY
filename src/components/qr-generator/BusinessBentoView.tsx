import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  Share2,
  Store,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { BusinessThemedViewProps } from './BusinessEditorialView';
import {
  extractDisplayHost,
  pickAccessibleInkOnColor,
  sanitizeExternalUrl,
} from '../../lib/qrHelpers';
import { getSocialPlatformMeta } from '../../lib/qrPresets';
import { layoutBentoTiles, withAlpha } from '../../lib/vcardThemes';
import type { BentoTileSpec } from '../../lib/vcardThemes';

interface RenderableBusinessBentoTile extends BentoTileSpec {
  node: ReactNode;
}

/**
 * Tampilan Halaman Bisnis bergaya Bento Grid:
 * ubin modular 2 kolom bebas lubang (via layoutBentoTiles), aksi cepat CTA, jadwal,
 * fasilitas, serta animasi stagger halus yang menghormati prefers-reduced-motion.
 */
export default function BusinessBentoView({
  content,
  palette,
  compact,
  visibleButtons,
  scheduleRows,
  hasSchedule,
  todayKey,
  nonEmptyPhones,
  nonEmptyEmails,
  safeWebsite,
  manualAddress,
  safeAddressUrl,
  hasLocation,
  selectedFacilities,
  validSocials,
  copiedShare,
  onSharePage,
  footerNote,
}: BusinessThemedViewProps) {
  const prefersReducedMotion = useReducedMotion();

  const surface = palette.surface;
  const ink = palette.text;
  const heroBg = palette.primary;
  const actionBg = palette.secondary;

  const hasCover = Boolean(content.coverDataUrl);
  const heroInk = hasCover ? '#FFFFFF' : pickAccessibleInkOnColor(heroBg);
  const heroSubInk = withAlpha(heroInk, 0.82);
  const actionInk = pickAccessibleInkOnColor(actionBg);
  const neutralBg = withAlpha(ink, 0.06);
  const neutralBorder = withAlpha(ink, 0.08);
  const mutedInk = withAlpha(ink, 0.65);

  const displayName = content.companyName.trim() || 'Nama Perusahaan Anda';
  const primaryPhone = nonEmptyPhones[0];
  const primaryEmail = nonEmptyEmails[0];

  const rawTiles: RenderableBusinessBentoTile[] = [];

  // 1. Hero Bisnis (lebar 2)
  rawTiles.push({
    id: 'biz-hero',
    span: 2,
    node: (
      <div
        className={`relative rounded-[18px] overflow-hidden p-4 flex items-center gap-3.5 ${
          content.coverDataUrl ? 'aspect-[2/1]' : 'min-h-[112px]'
        }`}
        style={{ backgroundColor: heroBg, color: heroInk }}
      >
        {content.coverDataUrl && (
          <>
            <img
              src={content.coverDataUrl}
              alt={displayName}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }}
            />
          </>
        )}

        <div
          className="relative z-10 w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 border"
          style={{
            backgroundColor: withAlpha(heroInk, 0.14),
            borderColor: withAlpha(heroInk, 0.24),
          }}
        >
          <Store className="w-5 h-5" style={{ color: heroInk }} />
        </div>

        <div className="relative z-10 min-w-0 flex-1 space-y-1">
          <h1
            className={`font-bold leading-tight break-words ${
              content.coverDataUrl ? 'line-clamp-2' : ''
            }`}
            style={{
              fontSize: compact ? '18px' : '22px',
              color: heroInk,
            }}
          >
            {displayName}
          </h1>
          {content.headline.trim() && (
            <p
              className={`text-xs font-medium leading-snug break-words ${
                content.coverDataUrl ? 'line-clamp-2' : ''
              }`}
              style={{ color: heroSubInk }}
            >
              {content.headline}
            </p>
          )}
        </div>
      </div>
    ),
  });

  // 2. Tombol CTA (lebar 2 agar mudah diketuk)
  visibleButtons.forEach((btn, idx) => {
    const href = btn.url.trim() ? sanitizeExternalUrl(btn.url) : '#';
    const isPrimary = idx === 0;
    rawTiles.push({
      id: `biz-btn-${btn.id}`,
      span: 2,
      node: (
        <a
          href={href}
          target={href !== '#' ? '_blank' : undefined}
          rel={href !== '#' ? 'noopener noreferrer' : undefined}
          className="w-full rounded-[18px] px-4 py-3.5 flex items-center justify-between gap-2 text-xs sm:text-sm font-bold transition-opacity hover:opacity-90 border"
          style={{
            backgroundColor: isPrimary ? actionBg : neutralBg,
            borderColor: isPrimary ? actionBg : neutralBorder,
            color: isPrimary ? actionInk : ink,
          }}
        >
          <span className="truncate">{btn.label}</span>
          <ExternalLink className="w-4 h-4 flex-shrink-0" />
        </a>
      ),
    });
  });

  // 3. Telepon & Email cepat (masing-masing lebar 1)
  if (primaryPhone) {
    rawTiles.push({
      id: 'biz-phone',
      span: 1,
      node: (
        <a
          href={`tel:${primaryPhone.number.replace(/\s+/g, '')}`}
          className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-2.5 transition-opacity hover:opacity-85"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <Phone className="w-4 h-4" />
            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
              {primaryPhone.label || 'Telepon'}
            </p>
            <p className="text-xs font-bold truncate mt-0.5">{primaryPhone.number}</p>
          </div>
        </a>
      ),
    });
  }

  if (primaryEmail) {
    rawTiles.push({
      id: 'biz-email',
      span: 1,
      node: (
        <a
          href={`mailto:${primaryEmail.email.trim()}`}
          className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-2.5 transition-opacity hover:opacity-85"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <Mail className="w-4 h-4" />
            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
              {primaryEmail.label || 'Email'}
            </p>
            <p className="text-xs font-bold truncate mt-0.5">{primaryEmail.email}</p>
          </div>
        </a>
      ),
    });
  }

  // 4. Tentang Bisnis (lebar 2)
  if (content.summary.trim() || content.subtitle.trim()) {
    rawTiles.push({
      id: 'biz-summary',
      span: 2,
      node: (
        <div
          className="rounded-[18px] p-4 border space-y-1.5"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <p
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: mutedInk }}
          >
            Tentang Bisnis
          </p>
          {content.subtitle.trim() && (
            <p className="text-xs font-semibold break-words">{content.subtitle}</p>
          )}
          {content.summary.trim() && (
            <p className="text-xs leading-relaxed whitespace-pre-line break-words">
              {content.summary}
            </p>
          )}
        </div>
      ),
    });
  }

  // 5. Jam Operasional (lebar 2)
  if (hasSchedule) {
    rawTiles.push({
      id: 'biz-hours',
      span: 2,
      node: (
        <div
          className="rounded-[18px] p-4 border space-y-2"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <div className="flex items-center gap-1.5" style={{ color: mutedInk }}>
            <Clock className="w-3.5 h-3.5" />
            <p className="text-[11px] font-bold uppercase tracking-wider">
              Jam Operasional
            </p>
          </div>
          {content.scheduleMode === 'open24' ? (
            <p className="text-xs font-bold">Buka 24 Jam Setiap Hari</p>
          ) : (
            <div className="space-y-1 text-xs">
              {scheduleRows.map((row) => {
                const isToday = row.key === todayKey;
                return (
                  <div key={row.key} className="flex items-center justify-between gap-2">
                    <span
                      className={isToday ? 'font-bold' : ''}
                      style={{ color: isToday ? ink : mutedInk }}
                    >
                      {row.label}
                    </span>
                    <span
                      className="tabular-nums font-mono text-[11px]"
                      style={{ color: row.enabled ? ink : mutedInk }}
                    >
                      {row.enabled ? row.formattedIntervals.join(', ') : 'Tutup'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ),
    });
  }

  // 6. Website & Lokasi (masing-masing lebar 1)
  if (safeWebsite !== '#') {
    rawTiles.push({
      id: 'biz-website',
      span: 1,
      node: (
        <a
          href={safeWebsite}
          target="_blank"
          rel="noopener noreferrer"
          className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-2.5 transition-opacity hover:opacity-85"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <Globe className="w-4 h-4" />
            <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
              Situs Web
            </p>
            <p className="text-xs font-bold truncate mt-0.5">
              {extractDisplayHost(content.website)}
            </p>
          </div>
        </a>
      ),
    });
  }

  if (hasLocation) {
    rawTiles.push({
      id: 'biz-location',
      span: 1,
      node:
        content.addressMode === 'url' && safeAddressUrl !== '#' ? (
          <a
            href={safeAddressUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-2.5 transition-opacity hover:opacity-85"
            style={{
              backgroundColor: neutralBg,
              borderColor: neutralBorder,
              color: ink,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <MapPin className="w-4 h-4" />
              <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
                Lokasi
              </p>
              <p className="text-xs font-bold truncate mt-0.5">Buka Peta</p>
            </div>
          </a>
        ) : (
          <div
            className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-2.5"
            style={{
              backgroundColor: neutralBg,
              borderColor: neutralBorder,
              color: ink,
            }}
          >
            <MapPin className="w-4 h-4" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
                Alamat
              </p>
              <p className="text-xs font-semibold leading-snug line-clamp-3 break-words mt-0.5">
                {manualAddress}
              </p>
            </div>
          </div>
        ),
    });
  }

  // 7. Fasilitas (lebar 2)
  if (selectedFacilities.length > 0) {
    rawTiles.push({
      id: 'biz-facilities',
      span: 2,
      node: (
        <div
          className="rounded-[18px] p-4 border space-y-2"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <p
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: mutedInk }}
          >
            Fasilitas
          </p>
          <div className="flex flex-wrap gap-1.5">
            {selectedFacilities.map((fac) => (
              <span
                key={fac.id}
                className="px-2.5 py-1 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor: withAlpha(ink, 0.08),
                  color: ink,
                }}
              >
                {fac.label}
              </span>
            ))}
          </div>
        </div>
      ),
    });
  }

  // 8. Media Sosial (lebar 2)
  if (validSocials.length > 0) {
    rawTiles.push({
      id: 'biz-socials',
      span: 2,
      node: (
        <div
          className="rounded-[18px] p-4 border space-y-2.5"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <p
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: mutedInk }}
          >
            Media Sosial
          </p>
          <div className="grid grid-cols-4 gap-2">
            {validSocials.map((s) => {
              const meta = getSocialPlatformMeta(s.platform);
              return (
                <a
                  key={s.id}
                  href={sanitizeExternalUrl(s.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={s.label.trim() || meta.label}
                  className="flex flex-col items-center justify-center gap-1 p-2 rounded-xl transition-opacity hover:opacity-80"
                  style={{ backgroundColor: withAlpha(ink, 0.06) }}
                >
                  <img
                    src={meta.iconDataUrl}
                    alt={meta.label}
                    className="w-6 h-6 rounded-md"
                  />
                  <span className="text-[10px] font-semibold truncate max-w-full">
                    {s.label.trim() || meta.label}
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      ),
    });
  }

  // 9. Bagikan Halaman Bisnis (lebar 2 agar rapi di akhir)
  rawTiles.push({
    id: 'biz-share',
    span: 2,
    node: (
      <button
        type="button"
        onClick={onSharePage}
        className="w-full rounded-[18px] px-4 py-3 flex items-center justify-center gap-2 text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
        style={{ backgroundColor: ink, color: surface }}
      >
        {copiedShare ? (
          <>
            <Check className="w-4 h-4" />
            <span>Tautan Halaman Tersalin</span>
          </>
        ) : (
          <>
            <Share2 className="w-4 h-4" />
            <span>Bagikan Halaman Bisnis</span>
          </>
        )}
      </button>
    ),
  });

  const laidOutTiles = layoutBentoTiles(rawTiles);

  return (
    <div
      className="flex-1 flex-shrink-0 min-h-full flex flex-col p-3"
      style={{ backgroundColor: surface, color: ink }}
    >
      <div className="grid grid-cols-2 gap-[10px] flex-1 content-start">
        {laidOutTiles.map((tile, idx) => (
          <motion.div
            key={tile.id}
            className={tile.span === 2 ? 'col-span-2' : 'col-span-1'}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.28, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }
            }
          >
            {tile.node}
          </motion.div>
        ))}
      </div>

      {footerNote && <div className="pt-4 pb-2 text-center">{footerNote}</div>}
    </div>
  );
}
