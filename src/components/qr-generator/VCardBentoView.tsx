import type { ReactNode } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  PlusCircle,
  Share2,
  User,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { VCardThemedViewProps } from './VCardEditorialView';
import {
  extractDisplayHost,
  pickAccessibleInkOnColor,
  sanitizeExternalUrl,
} from '../../lib/qrHelpers';
import { getSocialPlatformMeta } from '../../lib/qrPresets';
import {
  getNameInitials,
  layoutBentoTiles,
  withAlpha,
} from '../../lib/vcardThemes';
import type { BentoTileSpec } from '../../lib/vcardThemes';

interface RenderableBentoTile extends BentoTileSpec {
  node: ReactNode;
}

/**
 * Tampilan vCard bergaya Bento Grid:
 * ubin modular 2 kolom berjarak rapat tanpa lubang (via layoutBentoTiles),
 * aksi cepat satu ketuk, dan stagger halus yang menghormati prefers-reduced-motion.
 */
export default function VCardBentoView({
  content,
  palette,
  compact,
  filledPhones,
  filledEmails,
  manualAddress,
  mapHref,
  websiteHref,
  filledSocials,
  normalizedSkills,
  availabilityStatus,
  workingHours,
  showShareButton,
  copiedShare,
  onSaveContact,
  onShareCard,
  footerNote,
}: VCardThemedViewProps) {
  const prefersReducedMotion = useReducedMotion();

  const surface = palette.surface;
  const ink = palette.text;
  const heroBg = palette.primary;
  const actionBg = palette.secondary;

  const hasBanner = Boolean(content.bannerDataUrl);
  const heroInk = hasBanner ? '#FFFFFF' : pickAccessibleInkOnColor(heroBg);
  const heroSubInk = withAlpha(heroInk, 0.8);
  const actionInk = pickAccessibleInkOnColor(actionBg);
  const neutralBg = withAlpha(ink, 0.06);
  const neutralBorder = withAlpha(ink, 0.08);
  const mutedInk = withAlpha(ink, 0.65);

  const displayName = content.fullName.trim() || 'Nama Lengkap Anda';
  const initials = getNameInitials(content.fullName);
  const roleLine = [content.profession.trim(), content.company.trim()]
    .filter(Boolean)
    .join(' · ');

  const primaryPhone = filledPhones[0];
  const primaryEmail = filledEmails[0];
  const hasAddress =
    content.addressMode === 'url'
      ? content.addressUrl.trim().length > 0
      : manualAddress.length > 0;

  const rawTiles: RenderableBentoTile[] = [];

  // 1. Hero (lebar 2)
  rawTiles.push({
    id: 'hero',
    span: 2,
    node: (
      <div
        className={`relative rounded-[18px] overflow-hidden p-4 flex items-center gap-3.5 ${
          content.bannerDataUrl ? 'aspect-[2/1]' : 'min-h-[104px]'
        }`}
        style={{
          backgroundColor: heroBg,
          color: heroInk,
        }}
      >
        {content.bannerDataUrl && (
          <>
            <img
              src={content.bannerDataUrl}
              alt="Latar profil"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{ backgroundColor: 'rgba(0, 0, 0, 0.45)' }}
            />
          </>
        )}

        <div
          className="relative z-10 w-14 h-14 rounded-2xl overflow-hidden flex-shrink-0 flex items-center justify-center border"
          style={{
            backgroundColor: withAlpha(heroInk, 0.14),
            borderColor: withAlpha(heroInk, 0.24),
          }}
        >
          {content.avatarDataUrl ? (
            <img
              src={content.avatarDataUrl}
              alt={displayName}
              className="w-full h-full object-cover"
            />
          ) : initials ? (
            <span
              className="text-lg font-bold select-none"
              style={{ color: heroInk }}
            >
              {initials}
            </span>
          ) : (
            <User className="w-6 h-6" style={{ color: heroInk }} />
          )}
        </div>

        <div className="relative z-10 min-w-0 flex-1 space-y-1">
          <h1
            className={`font-bold leading-tight break-words ${
              content.bannerDataUrl ? 'line-clamp-2' : ''
            }`}
            style={{
              fontSize: compact ? '19px' : '22px',
              color: heroInk,
            }}
          >
            {displayName}
          </h1>
          {roleLine && (
            <p
              className={`text-xs font-medium leading-snug break-words ${
                content.bannerDataUrl ? 'line-clamp-2' : ''
              }`}
              style={{ color: heroSubInk }}
            >
              {roleLine}
            </p>
          )}
        </div>
      </div>
    ),
  });

  // 2. Telepon (lebar 1)
  if (primaryPhone) {
    rawTiles.push({
      id: 'phone',
      span: 1,
      node: (
        <a
          href={`tel:${primaryPhone.number.replace(/\s+/g, '')}`}
          className="h-full rounded-[18px] p-3.5 flex flex-col justify-between gap-3 transition-opacity hover:opacity-90"
          style={{ backgroundColor: actionBg, color: actionInk }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: withAlpha(actionInk, 0.12) }}
            >
              <Phone className="w-4 h-4" />
            </span>
            <ArrowUpRight className="w-4 h-4 opacity-70" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold opacity-75">
              {primaryPhone.label || 'Telepon'}
            </p>
            <p className="text-xs font-bold truncate mt-0.5">
              {primaryPhone.number}
            </p>
          </div>
        </a>
      ),
    });
  }

  // 3. Email (lebar 1)
  if (primaryEmail) {
    rawTiles.push({
      id: 'email',
      span: 1,
      node: (
        <a
          href={`mailto:${primaryEmail.email.trim()}`}
          className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-3 transition-opacity hover:opacity-85"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: withAlpha(ink, 0.08) }}
            >
              <Mail className="w-4 h-4" />
            </span>
            <ArrowUpRight className="w-4 h-4 opacity-60" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
              {primaryEmail.label || 'Email'}
            </p>
            <p className="text-xs font-bold truncate mt-0.5">
              {primaryEmail.email}
            </p>
          </div>
        </a>
      ),
    });
  }

  // 4. Simpan Kontak (lebar 2)
  rawTiles.push({
    id: 'save-contact',
    span: 2,
    node: (
      <button
        type="button"
        onClick={onSaveContact}
        className="w-full rounded-[18px] px-4 py-3.5 flex items-center justify-center gap-2 text-sm font-bold transition-opacity hover:opacity-90 cursor-pointer"
        style={{ backgroundColor: ink, color: surface }}
      >
        <PlusCircle className="w-4 h-4" />
        <span>Simpan Kontak</span>
      </button>
    ),
  });

  // 5. Ringkasan (lebar 2)
  if (content.summary.trim()) {
    rawTiles.push({
      id: 'summary',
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
            Ringkasan
          </p>
          <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line break-words">
            {content.summary}
          </p>
        </div>
      ),
    });
  }

  // 6a. Website (lebar 1)
  if (content.website.trim()) {
    rawTiles.push({
      id: 'website',
      span: 1,
      node: (
        <a
          href={websiteHref}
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

  // 6b. Alamat / Peta (lebar 1)
  if (hasAddress) {
    rawTiles.push({
      id: 'address',
      span: 1,
      node:
        content.addressMode === 'url' ? (
          <a
            href={mapHref}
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

  // 7. Keahlian (lebar 2)
  if (normalizedSkills.length > 0) {
    rawTiles.push({
      id: 'skills',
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
            Keahlian
          </p>
          <div className="flex flex-wrap gap-1.5">
            {normalizedSkills.map((skill) => (
              <span
                key={skill}
                className="px-2.5 py-1 rounded-xl text-xs font-semibold"
                style={{
                  backgroundColor: withAlpha(ink, 0.08),
                  color: ink,
                }}
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      ),
    });
  }

  // 8. Media sosial (lebar 2, grid ikon 4 per baris)
  if (filledSocials.length > 0) {
    rawTiles.push({
      id: 'socials',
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
            {filledSocials.map((s) => {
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

  // 9. Status & jam kerja (lebar 1)
  if (availabilityStatus || workingHours) {
    rawTiles.push({
      id: 'availability',
      span: 1,
      node: (
        <div
          className="h-full rounded-[18px] p-3.5 border flex flex-col justify-between gap-2"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          <Clock className="w-4 h-4" />
          <div className="min-w-0 space-y-0.5">
            {availabilityStatus && (
              <p className="text-xs font-bold leading-snug break-words">
                {availabilityStatus}
              </p>
            )}
            {workingHours && (
              <p className="text-[11px] break-words" style={{ color: mutedInk }}>
                {workingHours}
              </p>
            )}
          </div>
        </div>
      ),
    });
  }

  // 10. Bagikan (lebar 1, hanya jika showShareButton)
  if (showShareButton) {
    rawTiles.push({
      id: 'share',
      span: 1,
      node: (
        <button
          type="button"
          onClick={onShareCard}
          className="w-full h-full rounded-[18px] p-3.5 border flex flex-col justify-between items-start gap-2 text-left transition-opacity hover:opacity-85 cursor-pointer"
          style={{
            backgroundColor: neutralBg,
            borderColor: neutralBorder,
            color: ink,
          }}
        >
          {copiedShare ? (
            <Check className="w-4 h-4" />
          ) : (
            <Share2 className="w-4 h-4" />
          )}
          <div>
            <p className="text-[11px] font-semibold" style={{ color: mutedInk }}>
              Kartu Nama
            </p>
            <p className="text-xs font-bold mt-0.5">
              {copiedShare ? 'Tautan Tersalin' : 'Bagikan'}
            </p>
          </div>
        </button>
      ),
    });
  }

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
