import { useEffect, useState } from 'react';
import type { KeyboardEvent } from 'react';
import {
  Check,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  PlusCircle,
  RotateCw,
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
  shouldFlipExecutiveCardOnKeyDown,
  withAlpha,
} from '../../lib/vcardThemes';
import {
  VCARD_MONO_STACK,
  VCARD_SERIF_STACK,
  ensureVCardThemeFonts,
} from '../../lib/vcardFonts';

/**
 * Tampilan vCard bergaya Executive Card:
 * meniru kartu nama fisik ISO 1.586:1 dengan bingkai foil tipis dan animasi balik 3D
 * (otomatis berubah ke crossfade bila prefers-reduced-motion aktif).
 */
export default function VCardExecutiveView({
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
  const [isFlipped, setIsFlipped] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    ensureVCardThemeFonts();
  }, []);

  const cardBg = palette.primary;
  const foil = palette.secondary;
  const surface = palette.surface;
  const cardText = palette.text;

  const foilInk = pickAccessibleInkOnColor(foil);
  const surfaceInk = pickAccessibleInkOnColor(surface);
  const surfaceMuted = withAlpha(surfaceInk, 0.68);
  const dividerColor = withAlpha(surfaceInk, 0.14);
  const foilBorder = withAlpha(foil, 0.4);

  const displayName = content.fullName.trim() || 'Nama Lengkap Anda';
  const initials = getNameInitials(content.fullName);
  const primaryPhone = filledPhones[0];
  const primaryEmail = filledEmails[0];
  const hasAddress =
    content.addressMode === 'url'
      ? content.addressUrl.trim().length > 0
      : manualAddress.length > 0;
  const hasBackDetails = Boolean(
    primaryPhone || primaryEmail || content.website.trim() || hasAddress
  );

  const toggleFlip = () => setIsFlipped((prev) => !prev);
  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!shouldFlipExecutiveCardOnKeyDown(e.key, e.target === e.currentTarget)) {
      return;
    }
    e.preventDefault();
    toggleFlip();
  };

  const cardPaddingClass = compact ? 'p-3.5' : 'p-4 sm:p-5';
  const backLinkTabIndex = isFlipped ? 0 : -1;

  const frontFace = (
    <div
      className={`w-full h-full rounded-[14px] relative overflow-hidden flex flex-col justify-between ${cardPaddingClass}`}
      style={{
        backgroundColor: cardBg,
        color: cardText,
        boxShadow: '0 18px 40px -18px rgba(0,0,0,0.45)',
      }}
    >
      {/* Bingkai foil 1px inset 8px */}
      <span
        className="pointer-events-none absolute inset-[8px] rounded-[9px] border"
        style={{ borderColor: foilBorder }}
      />

      {/* Baris Atas: Avatar 44px + Perusahaan */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div
          className="w-11 h-11 rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center border"
          style={{
            borderColor: foil,
            backgroundColor: withAlpha(foil, 0.12),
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
              className="text-base font-medium select-none"
              style={{ fontFamily: VCARD_SERIF_STACK, color: foil }}
            >
              {initials}
            </span>
          ) : (
            <User className="w-5 h-5" style={{ color: foil }} />
          )}
        </div>

        {content.company.trim() && (
          <span
            className="text-[10px] uppercase tracking-[0.14em] text-right max-w-[60%] line-clamp-2 leading-snug pt-0.5"
            style={{ fontFamily: VCARD_MONO_STACK, color: foil }}
          >
            {content.company}
          </span>
        )}
      </div>

      {/* Baris Bawah: Nama + Jabatan */}
      <div className="relative z-10 space-y-1.5 min-w-0">
        <h1
          className="font-medium line-clamp-2 break-words"
          style={{
            fontFamily: VCARD_SERIF_STACK,
            fontSize: compact ? '21px' : '26px',
            lineHeight: 1.08,
            color: cardText,
          }}
        >
          {displayName}
        </h1>
        {content.profession.trim() && (
          <p
            className="uppercase truncate"
            style={{
              fontSize: compact ? '10px' : '12px',
              letterSpacing: '0.18em',
              color: foil,
            }}
          >
            {content.profession}
          </p>
        )}
      </div>
    </div>
  );

  const backFace = (
    <div
      className={`w-full h-full rounded-[14px] relative overflow-hidden flex flex-col justify-between ${cardPaddingClass}`}
      style={{
        backgroundColor: cardBg,
        color: cardText,
        boxShadow: '0 18px 40px -18px rgba(0,0,0,0.45)',
      }}
    >
      <span
        className="pointer-events-none absolute inset-[8px] rounded-[9px] border"
        style={{ borderColor: foilBorder }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className="text-[9px] uppercase tracking-[0.16em]"
          style={{ fontFamily: VCARD_MONO_STACK, color: foil }}
        >
          DETAIL KONTAK
        </span>
        <span
          className="text-[9px] uppercase tracking-[0.14em] opacity-70 truncate"
          style={{ fontFamily: VCARD_MONO_STACK, color: cardText }}
        >
          {displayName}
        </span>
      </div>

      <div
        className={`relative z-10 ${compact ? 'space-y-1' : 'space-y-1.5'} min-w-0`}
        style={{
          fontFamily: VCARD_MONO_STACK,
          fontSize: compact ? '10.5px' : '12px',
          lineHeight: 1.25,
          color: cardText,
        }}
      >
        {!hasBackDetails ? (
          <p className="opacity-70 text-xs">Belum ada detail kontak.</p>
        ) : (
          <>
            {primaryPhone && (
              <a
                href={`tel:${primaryPhone.number.replace(/\s+/g, '')}`}
                tabIndex={backLinkTabIndex}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2 min-w-0 hover:opacity-80"
              >
                <Phone className="w-3.5 h-3.5 flex-shrink-0" style={{ color: foil }} />
                <span className="truncate">{primaryPhone.number}</span>
              </a>
            )}
            {primaryEmail && (
              <a
                href={`mailto:${primaryEmail.email.trim()}`}
                tabIndex={backLinkTabIndex}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2 min-w-0 hover:opacity-80"
              >
                <Mail className="w-3.5 h-3.5 flex-shrink-0" style={{ color: foil }} />
                <span className="truncate">{primaryEmail.email}</span>
              </a>
            )}
            {content.website.trim() && (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={backLinkTabIndex}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2 min-w-0 hover:opacity-80"
              >
                <Globe className="w-3.5 h-3.5 flex-shrink-0" style={{ color: foil }} />
                <span className="truncate">{extractDisplayHost(content.website)}</span>
              </a>
            )}
            {hasAddress && (
              <div className="flex items-start gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" style={{ color: foil }} />
                {content.addressMode === 'url' ? (
                  <a
                    href={mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={backLinkTabIndex}
                    onClick={(e) => e.stopPropagation()}
                    className="underline truncate"
                  >
                    Buka Peta Lokasi
                  </a>
                ) : (
                  <span
                    className={`${
                      compact ? 'line-clamp-1' : 'line-clamp-2'
                    } leading-snug break-words`}
                  >
                    {manualAddress}
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {!compact && (
        <div className="relative z-10 flex items-center justify-end">
          <span
            className="text-[9px] uppercase tracking-[0.14em]"
            style={{ fontFamily: VCARD_MONO_STACK, color: foil }}
          >
            Ketuk untuk membalik
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div
      className="flex-1 flex-shrink-0 min-h-full flex flex-col"
      style={{ backgroundColor: surface, color: surfaceInk }}
    >
      {/* Area Kartu Fisik ISO 1.586:1 */}
      <div className="px-5 pt-6 pb-4 flex-shrink-0">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={isFlipped}
          aria-label="Balik kartu nama"
          onClick={toggleFlip}
          onKeyDown={handleCardKeyDown}
          className="w-full aspect-[1.586/1] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 rounded-[14px]"
          style={{ perspective: prefersReducedMotion ? undefined : '1000px' }}
        >
          {prefersReducedMotion ? (
            <div className="relative w-full h-full">
              <motion.div
                className="absolute inset-0"
                aria-hidden={isFlipped}
                initial={false}
                animate={{ opacity: isFlipped ? 0 : 1 }}
                transition={{ duration: 0.2 }}
                style={{ pointerEvents: isFlipped ? 'none' : 'auto' }}
              >
                {frontFace}
              </motion.div>
              <motion.div
                className="absolute inset-0"
                aria-hidden={!isFlipped}
                initial={false}
                animate={{ opacity: isFlipped ? 1 : 0 }}
                transition={{ duration: 0.2 }}
                style={{ pointerEvents: isFlipped ? 'auto' : 'none' }}
              >
                {backFace}
              </motion.div>
            </div>
          ) : (
            <motion.div
              className="relative w-full h-full"
              initial={false}
              animate={{ rotateY: isFlipped ? 180 : 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformStyle: 'preserve-3d' }}
            >
              <div
                className="absolute inset-0"
                aria-hidden={isFlipped}
                style={{
                  backfaceVisibility: 'hidden',
                  pointerEvents: isFlipped ? 'none' : 'auto',
                }}
              >
                {frontFace}
              </div>
              <div
                className="absolute inset-0"
                aria-hidden={!isFlipped}
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  pointerEvents: isFlipped ? 'auto' : 'none',
                }}
              >
                {backFace}
              </div>
            </motion.div>
          )}
        </div>

        {/* Tombol Aksi Utama + Balik Kartu + Bagikan */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveContact}
            className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-opacity hover:opacity-90 cursor-pointer shadow-xs"
            style={{ backgroundColor: foil, color: foilInk }}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Simpan Kontak</span>
          </button>

          <button
            type="button"
            onClick={toggleFlip}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-opacity hover:opacity-80 cursor-pointer"
            style={{
              borderColor: withAlpha(surfaceInk, 0.22),
              color: surfaceInk,
            }}
            title="Balik kartu"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Balik Kartu</span>
          </button>

          {showShareButton && (
            <button
              type="button"
              onClick={onShareCard}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-opacity hover:opacity-80 cursor-pointer"
              style={{
                borderColor: withAlpha(surfaceInk, 0.22),
                color: surfaceInk,
              }}
              title="Bagikan kartu nama"
            >
              {copiedShare ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Bagikan</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Blok Informasi Pendukung di Bawah Kartu */}
      <div className="flex-1 px-5 pb-4 divide-y" style={{ borderColor: dividerColor }}>
        {(availabilityStatus || workingHours) && (
          <div className="py-3.5 space-y-1" style={{ borderColor: dividerColor }}>
            <p
              className="text-[10px] uppercase tracking-[0.14em]"
              style={{ fontFamily: VCARD_MONO_STACK, color: surfaceMuted }}
            >
              Ketersediaan
            </p>
            {availabilityStatus && (
              <p className="text-sm font-medium break-words" style={{ color: surfaceInk }}>
                {availabilityStatus}
              </p>
            )}
            {workingHours && (
              <p
                className="text-xs inline-flex items-center gap-1.5"
                style={{ color: surfaceMuted }}
              >
                <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{workingHours}</span>
              </p>
            )}
          </div>
        )}

        {content.summary.trim() && (
          <div className="py-3.5 space-y-1.5" style={{ borderColor: dividerColor }}>
            <p
              className="text-[10px] uppercase tracking-[0.14em]"
              style={{ fontFamily: VCARD_MONO_STACK, color: surfaceMuted }}
            >
              Ringkasan
            </p>
            <p
              className="text-sm leading-relaxed whitespace-pre-line break-words"
              style={{ color: surfaceInk }}
            >
              {content.summary}
            </p>
          </div>
        )}

        {(filledPhones.length > 1 || filledEmails.length > 1) && (
          <div className="py-3.5 space-y-2" style={{ borderColor: dividerColor }}>
            <p
              className="text-[10px] uppercase tracking-[0.14em]"
              style={{ fontFamily: VCARD_MONO_STACK, color: surfaceMuted }}
            >
              Kontak Lainnya
            </p>
            <div className="space-y-1.5 text-xs" style={{ fontFamily: VCARD_MONO_STACK }}>
              {filledPhones.slice(1).map((p) => (
                <a
                  key={p.id}
                  href={`tel:${p.number.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 hover:underline break-all"
                  style={{ color: surfaceInk }}
                >
                  <Phone className="w-3.5 h-3.5 flex-shrink-0" style={{ color: surfaceMuted }} />
                  <span>{p.number}</span>
                </a>
              ))}
              {filledEmails.slice(1).map((em) => (
                <a
                  key={em.id}
                  href={`mailto:${em.email.trim()}`}
                  className="flex items-center gap-2 hover:underline break-all"
                  style={{ color: surfaceInk }}
                >
                  <Mail className="w-3.5 h-3.5 flex-shrink-0" style={{ color: surfaceMuted }} />
                  <span>{em.email}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {normalizedSkills.length > 0 && (
          <div className="py-3.5 space-y-2" style={{ borderColor: dividerColor }}>
            <p
              className="text-[10px] uppercase tracking-[0.14em]"
              style={{ fontFamily: VCARD_MONO_STACK, color: surfaceMuted }}
            >
              Keahlian
            </p>
            <div className="flex flex-wrap gap-1.5">
              {normalizedSkills.map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 rounded-full text-xs font-medium border"
                  style={{
                    borderColor: withAlpha(surfaceInk, 0.18),
                    color: surfaceInk,
                  }}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}

        {filledSocials.length > 0 && (
          <div className="py-3.5 space-y-2" style={{ borderColor: dividerColor }}>
            <p
              className="text-[10px] uppercase tracking-[0.14em]"
              style={{ fontFamily: VCARD_MONO_STACK, color: surfaceMuted }}
            >
              Media Sosial
            </p>
            <div className="flex flex-wrap gap-2">
              {filledSocials.map((s) => {
                const meta = getSocialPlatformMeta(s.platform);
                return (
                  <a
                    key={s.id}
                    href={sanitizeExternalUrl(s.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-opacity hover:opacity-80"
                    style={{
                      borderColor: withAlpha(surfaceInk, 0.16),
                      color: surfaceInk,
                    }}
                  >
                    <img
                      src={meta.iconDataUrl}
                      alt={meta.label}
                      className="w-4 h-4 rounded-xs"
                    />
                    <span className="truncate max-w-[140px]">
                      {s.label.trim() || meta.label}
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {footerNote && <div className="px-5 py-4 text-center">{footerNote}</div>}
    </div>
  );
}
