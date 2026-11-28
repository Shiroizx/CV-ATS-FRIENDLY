import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Check, PlusCircle, Share2, User } from 'lucide-react';
import type { VCardBrutalismViewProps } from './VCardBrutalismView';
import { extractDisplayHost, sanitizeExternalUrl } from '../../lib/qrHelpers';
import { getSocialPlatformMeta } from '../../lib/qrPresets';
import { getNameInitials, withAlpha } from '../../lib/vcardThemes';
import {
  VCARD_MONO_STACK,
  VCARD_SERIF_STACK,
  ensureVCardThemeFonts,
} from '../../lib/vcardFonts';

export type VCardThemedViewProps = VCardBrutalismViewProps;

interface EditorialSectionEntry {
  key: string;
  label: string;
  body: ReactNode;
}

/**
 * Tampilan vCard bergaya Editorial / Swiss:
 * tipografi serif Fraunces, label mono kapital bernomor berurutan, foto potret 3:4 rata kiri,
 * garis tipis 1px tanpa kartu mengambang, seluruh bagian terbuka langsung.
 */
export default function VCardEditorialView({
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
  useEffect(() => {
    ensureVCardThemeFonts();
  }, []);

  const surface = palette.surface;
  const ink = palette.text;
  const accent = palette.primary;
  const muted = palette.secondary;
  const hairline = withAlpha(ink, 0.15);
  const displayName = content.fullName.trim() || 'Nama Lengkap Anda';
  const initials = getNameInitials(content.fullName);
  const hasAddress =
    content.addressMode === 'url'
      ? content.addressUrl.trim().length > 0
      : manualAddress.length > 0;
  const hasContact =
    filledPhones.length > 0 ||
    filledEmails.length > 0 ||
    content.website.trim().length > 0 ||
    hasAddress;
  const hasCompany =
    content.company.trim().length > 0 || content.profession.trim().length > 0;

  const linkStyle = {
    color: ink,
    textDecorationLine: 'underline' as const,
    textDecorationColor: accent,
    textUnderlineOffset: '4px',
    textDecorationThickness: '1.5px',
  };

  const sections: EditorialSectionEntry[] = [];

  if (hasContact) {
    sections.push({
      key: 'contact',
      label: 'KONTAK',
      body: (
        <div className="space-y-3 text-sm">
          {filledPhones.map((p) => (
            <div key={p.id} className="space-y-0.5">
              <p
                className="text-[10px] uppercase tracking-[0.14em]"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                {p.label || 'Telepon'}
              </p>
              <a
                href={`tel:${p.number.replace(/\s+/g, '')}`}
                className="inline-block font-medium break-all"
                style={linkStyle}
              >
                {p.number}
              </a>
            </div>
          ))}

          {filledEmails.map((em) => (
            <div key={em.id} className="space-y-0.5">
              <p
                className="text-[10px] uppercase tracking-[0.14em]"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                {em.label || 'Email'}
              </p>
              <a
                href={`mailto:${em.email.trim()}`}
                className="inline-block font-medium break-all"
                style={linkStyle}
              >
                {em.email}
              </a>
            </div>
          ))}

          {content.website.trim().length > 0 && (
            <div className="space-y-0.5">
              <p
                className="text-[10px] uppercase tracking-[0.14em]"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                Situs Web
              </p>
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-medium break-all"
                style={linkStyle}
              >
                {extractDisplayHost(content.website)}
              </a>
            </div>
          )}

          {hasAddress && (
            <div className="space-y-0.5">
              <p
                className="text-[10px] uppercase tracking-[0.14em]"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                Lokasi
              </p>
              {content.addressMode === 'url' ? (
                <a
                  href={mapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-medium break-all"
                  style={linkStyle}
                >
                  Buka Peta Lokasi
                </a>
              ) : (
                <p className="leading-relaxed break-words" style={{ color: ink }}>
                  {manualAddress}
                </p>
              )}
            </div>
          )}
        </div>
      ),
    });
  }

  if (hasCompany) {
    sections.push({
      key: 'company',
      label: 'PERUSAHAAN',
      body: (
        <div className="space-y-1">
          {content.company.trim() && (
            <p
              className="text-base font-medium break-words"
              style={{ fontFamily: VCARD_SERIF_STACK, color: ink }}
            >
              {content.company}
            </p>
          )}
          {content.profession.trim() && (
            <p className="text-sm break-words" style={{ color: muted }}>
              {content.profession}
            </p>
          )}
        </div>
      ),
    });
  }

  if (content.summary.trim().length > 0) {
    sections.push({
      key: 'summary',
      label: 'RINGKASAN',
      body: (
        <p
          className="text-sm leading-relaxed whitespace-pre-line break-words"
          style={{ color: ink }}
        >
          {content.summary}
        </p>
      ),
    });
  }

  if (normalizedSkills.length > 0) {
    sections.push({
      key: 'skills',
      label: 'KEAHLIAN',
      body: (
        <p
          className="text-xs leading-relaxed break-words"
          style={{ fontFamily: VCARD_MONO_STACK, color: ink }}
        >
          {normalizedSkills.join(' / ')}
        </p>
      ),
    });
  }

  if (filledSocials.length > 0) {
    sections.push({
      key: 'socials',
      label: 'MEDIA SOSIAL',
      body: (
        <div className="flex flex-wrap gap-x-5 gap-y-2.5">
          {filledSocials.map((s) => {
            const meta = getSocialPlatformMeta(s.platform);
            return (
              <a
                key={s.id}
                href={sanitizeExternalUrl(s.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium break-words"
                style={linkStyle}
              >
                {s.label.trim() || meta.label}
              </a>
            );
          })}
        </div>
      ),
    });
  }

  return (
    <div
      className="flex-1 min-h-full flex flex-col"
      style={{ backgroundColor: surface, color: ink }}
    >
      {/* Header Meta Bar */}
      <div
        className={`${compact ? 'px-4 pt-4 pb-2.5' : 'px-6 pt-6 pb-3'} flex items-center justify-between gap-3 border-b`}
        style={{ borderColor: hairline }}
      >
        <span
          className="text-[10px] uppercase tracking-[0.14em]"
          style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
        >
          KARTU NAMA
        </span>
        {content.company.trim() && (
          <span
            className="text-[10px] uppercase tracking-[0.14em] truncate text-right"
            style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
          >
            {content.company}
          </span>
        )}
      </div>

      {/* Banner 16:9 opsional tanpa sudut membulat & tanpa wave */}
      {content.bannerDataUrl && (
        <div
          className="w-full aspect-video overflow-hidden border-b"
          style={{ borderColor: hairline }}
        >
          <img
            src={content.bannerDataUrl}
            alt="Banner profil"
            className="w-full h-full object-cover rounded-none block"
          />
        </div>
      )}

      {/* Hero: Potret 3:4 rata kiri + Nama Serif */}
      <div
        className={`${compact ? 'px-4 py-5' : 'px-6 py-7'} border-b`}
        style={{ borderColor: hairline }}
      >
        <div className="flex items-end gap-4">
          <div
            className="w-[38%] aspect-[3/4] flex-shrink-0 overflow-hidden rounded-none border flex items-center justify-center"
            style={{
              borderColor: ink,
              backgroundColor: withAlpha(ink, 0.04),
            }}
          >
            {content.avatarDataUrl ? (
              <img
                src={content.avatarDataUrl}
                alt={displayName}
                className="w-full h-full object-cover rounded-none block"
              />
            ) : initials ? (
              <span
                className={`${compact ? 'text-2xl' : 'text-3xl'} font-medium select-none`}
                style={{ fontFamily: VCARD_SERIF_STACK, color: ink }}
              >
                {initials}
              </span>
            ) : (
              <User className="w-8 h-8 opacity-40" style={{ color: ink }} />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2 pb-0.5">
            <h1
              className="font-medium break-words"
              style={{
                fontFamily: VCARD_SERIF_STACK,
                fontSize: compact ? '28px' : '34px',
                lineHeight: 1,
                letterSpacing: '-0.02em',
                color: ink,
              }}
            >
              {displayName}
            </h1>

            {content.profession.trim() && (
              <p
                className="italic break-words"
                style={{
                  fontFamily: VCARD_SERIF_STACK,
                  fontSize: compact ? '14px' : '16px',
                  lineHeight: 1.3,
                  color: ink,
                }}
              >
                {content.profession}
              </p>
            )}

            {content.company.trim() && (
              <p
                className="text-[10px] uppercase tracking-[0.14em] break-words pt-0.5"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                {content.company}
              </p>
            )}
          </div>
        </div>

        {(availabilityStatus || workingHours) && (
          <div
            className="mt-4 pt-3 border-t flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] uppercase tracking-[0.14em]"
            style={{
              borderColor: hairline,
              fontFamily: VCARD_MONO_STACK,
              color: muted,
            }}
          >
            {availabilityStatus && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full inline-block"
                  style={{ backgroundColor: accent }}
                />
                {availabilityStatus}
              </span>
            )}
            {workingHours && <span>{workingHours}</span>}
          </div>
        )}

        {/* Tombol Aksi Siku */}
        <div className="mt-5 flex items-stretch gap-2.5">
          <button
            type="button"
            onClick={onSaveContact}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-none text-[11px] uppercase tracking-[0.14em] font-medium transition-opacity hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: ink,
              color: surface,
              fontFamily: VCARD_MONO_STACK,
            }}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Simpan Kontak</span>
          </button>

          {showShareButton && (
            <button
              type="button"
              onClick={onShareCard}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-none border text-[11px] uppercase tracking-[0.14em] font-medium transition-opacity hover:opacity-80 cursor-pointer"
              style={{
                borderColor: ink,
                color: ink,
                backgroundColor: 'transparent',
                fontFamily: VCARD_MONO_STACK,
              }}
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

      {/* Bagian Isi Bernomor Berurutan */}
      <div className="flex-1">
        {sections.map((section, idx) => {
          const num = String(idx + 1).padStart(2, '0');
          return (
            <section
              key={section.key}
              className={`${compact ? 'px-4 py-4' : 'px-6 py-5'} border-b`}
              style={{ borderColor: hairline }}
            >
              <div className="flex items-center gap-2 mb-2.5">
                <span
                  className="text-[10px] uppercase tracking-[0.14em]"
                  style={{ fontFamily: VCARD_MONO_STACK, color: accent }}
                >
                  {num}
                </span>
                <h2
                  className="text-[10px] uppercase tracking-[0.14em]"
                  style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
                >
                  {section.label}
                </h2>
              </div>
              {section.body}
            </section>
          );
        })}
      </div>

      {footerNote && (
        <div className={`${compact ? 'px-4 py-4' : 'px-6 py-5'} text-center`}>
          {footerNote}
        </div>
      )}
    </div>
  );
}
