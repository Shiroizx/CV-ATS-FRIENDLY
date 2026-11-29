import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Check, ExternalLink, Share2 } from 'lucide-react';
import type { BusinessBrutalismViewProps } from './BusinessBrutalismView';
import {
  extractDisplayHost,
  pickAccessibleInkOnColor,
  sanitizeExternalUrl,
} from '../../lib/qrHelpers';
import { getSocialPlatformMeta } from '../../lib/qrPresets';
import { withAlpha } from '../../lib/vcardThemes';
import {
  VCARD_MONO_STACK,
  VCARD_SERIF_STACK,
  ensureVCardThemeFonts,
} from '../../lib/vcardFonts';

export type BusinessThemedViewProps = BusinessBrutalismViewProps;

interface EditorialSectionEntry {
  key: string;
  label: string;
  body: ReactNode;
}

/**
 * Tampilan Halaman Bisnis bergaya Editorial / Swiss:
 * tipografi serif Fraunces, label mono bernomor berurutan, banner 16:9 siku,
 * tombol CTA tegas, serta garis tipis 1px dengan seluruh bagian terbuka langsung.
 */
export default function BusinessEditorialView({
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
  hasContactInfo,
  manualAddress,
  safeAddressUrl,
  hasLocation,
  selectedFacilities,
  validSocials,
  copiedShare,
  onSharePage,
  footerNote,
}: BusinessThemedViewProps) {
  useEffect(() => {
    ensureVCardThemeFonts();
  }, []);

  const surface = palette.surface;
  const ink = palette.text;
  const accent = palette.primary;
  const muted = palette.secondary;
  const hairline = withAlpha(ink, 0.15);
  const accentInk = pickAccessibleInkOnColor(accent);

  const displayName = content.companyName.trim() || 'Nama Perusahaan Anda';
  const linkStyle = {
    color: ink,
    textDecorationLine: 'underline' as const,
    textDecorationColor: accent,
    textUnderlineOffset: '4px',
    textDecorationThickness: '1.5px',
  };

  const sections: EditorialSectionEntry[] = [];

  if (hasSchedule) {
    sections.push({
      key: 'hours',
      label: 'JAM BUKA',
      body:
        content.scheduleMode === 'open24' ? (
          <p className="text-sm font-medium" style={{ color: ink }}>
            Buka 24 Jam Setiap Hari
          </p>
        ) : (
          <div className="space-y-1.5 text-xs sm:text-sm">
            {scheduleRows.map((row) => {
              const isToday = row.key === todayKey;
              return (
                <div
                  key={row.key}
                  className="flex items-baseline justify-between gap-3 py-0.5"
                >
                  <span
                    className={isToday ? 'font-semibold' : ''}
                    style={{
                      fontFamily: VCARD_MONO_STACK,
                      color: isToday ? accent : muted,
                    }}
                  >
                    {row.label}
                    {isToday ? ' (Hari ini)' : ''}
                  </span>
                  <span
                    className="text-right tabular-nums"
                    style={{
                      fontFamily: VCARD_MONO_STACK,
                      color: row.enabled ? ink : muted,
                    }}
                  >
                    {row.enabled
                      ? row.formattedIntervals.join(', ')
                      : 'Tutup'}
                  </span>
                </div>
              );
            })}
          </div>
        ),
    });
  }

  if (content.summary.trim().length > 0) {
    sections.push({
      key: 'summary',
      label: 'TENTANG BISNIS',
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

  if (hasContactInfo) {
    sections.push({
      key: 'contact',
      label: 'KONTAK',
      body: (
        <div className="space-y-3 text-sm">
          {content.contactName.trim() && (
            <div className="space-y-0.5">
              <p
                className="text-[10px] uppercase tracking-[0.14em]"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                Penanggung Jawab
              </p>
              <p className="font-medium break-words" style={{ color: ink }}>
                {content.contactName}
              </p>
            </div>
          )}

          {nonEmptyPhones.map((p) => (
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

          {nonEmptyEmails.map((em) => (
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

          {safeWebsite !== '#' && (
            <div className="space-y-0.5">
              <p
                className="text-[10px] uppercase tracking-[0.14em]"
                style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
              >
                Situs Web
              </p>
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block font-medium break-all"
                style={linkStyle}
              >
                {extractDisplayHost(content.website)}
              </a>
            </div>
          )}
        </div>
      ),
    });
  }

  if (hasLocation) {
    sections.push({
      key: 'location',
      label: 'LOKASI',
      body:
        content.addressMode === 'url' && safeAddressUrl !== '#' ? (
          <a
            href={safeAddressUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium break-all"
            style={linkStyle}
          >
            <span>Buka Peta Lokasi</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        ) : (
          <p className="text-sm leading-relaxed break-words" style={{ color: ink }}>
            {manualAddress}
          </p>
        ),
    });
  }

  if (selectedFacilities.length > 0) {
    sections.push({
      key: 'facilities',
      label: 'FASILITAS',
      body: (
        <p
          className="text-xs leading-relaxed break-words"
          style={{ fontFamily: VCARD_MONO_STACK, color: ink }}
        >
          {selectedFacilities.map((f) => f.label).join(' / ')}
        </p>
      ),
    });
  }

  if (validSocials.length > 0) {
    sections.push({
      key: 'social',
      label: 'MEDIA SOSIAL',
      body: (
        <div className="flex flex-wrap gap-x-5 gap-y-2.5">
          {validSocials.map((s) => {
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
      className="flex-1 flex-shrink-0 min-h-full flex flex-col"
      style={{ backgroundColor: surface, color: ink }}
    >
      {/* Header Meta Bar */}
      <div
        className={`${compact ? 'px-4 pt-4 pb-2.5' : 'px-6 pt-6 pb-3'} flex-shrink-0 flex items-center justify-between gap-3 border-b`}
        style={{ borderColor: hairline }}
      >
        <span
          className="text-[10px] uppercase tracking-[0.14em] flex-shrink-0 whitespace-nowrap"
          style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
        >
          PROFIL BISNIS
        </span>
        {content.city.trim() && (
          <span
            className="text-[10px] uppercase tracking-[0.14em] truncate min-w-0 text-right"
            style={{ fontFamily: VCARD_MONO_STACK, color: muted }}
          >
            {content.city}
          </span>
        )}
      </div>

      {/* Header Cover 16:9 opsional tanpa sudut membulat */}
      {content.coverDataUrl && (
        <div
          className="relative w-full aspect-[16/9] flex-shrink-0 overflow-hidden border-b"
          style={{ borderColor: hairline }}
        >
          <img
            src={content.coverDataUrl}
            alt={displayName}
            className="absolute inset-0 w-full h-full object-cover rounded-none block"
          />
        </div>
      )}

      {/* Hero Tipografi + CTA */}
      <div
        className={`${compact ? 'px-4 py-5' : 'px-6 py-7'} flex-shrink-0 border-b space-y-4`}
        style={{ borderColor: hairline }}
      >
        <div className="space-y-2">
          <h1
            className="font-medium break-words"
            style={{
              fontFamily: VCARD_SERIF_STACK,
              fontSize: compact ? '28px' : '34px',
              lineHeight: 1.04,
              letterSpacing: '-0.02em',
              color: ink,
            }}
          >
            {displayName}
          </h1>

          {content.headline.trim() && (
            <p
              className="italic break-words"
              style={{
                fontFamily: VCARD_SERIF_STACK,
                fontSize: compact ? '14px' : '16px',
                lineHeight: 1.35,
                color: ink,
              }}
            >
              {content.headline}
            </p>
          )}

          {content.subtitle.trim() && (
            <p
              className="text-xs leading-relaxed break-words"
              style={{ color: muted }}
            >
              {content.subtitle}
            </p>
          )}
        </div>

        <div className="space-y-2 pt-1">
          {visibleButtons.map((btn, idx) => {
            const href = btn.url.trim() ? sanitizeExternalUrl(btn.url) : '#';
            const isPrimary = idx === 0;
            return (
              <a
                key={btn.id}
                href={href}
                target={href !== '#' ? '_blank' : undefined}
                rel={href !== '#' ? 'noopener noreferrer' : undefined}
                className="w-full inline-flex items-center justify-between gap-2 px-4 py-3 rounded-none border text-[11px] uppercase tracking-[0.12em] font-medium transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: isPrimary ? accent : 'transparent',
                  borderColor: isPrimary ? accent : ink,
                  color: isPrimary ? accentInk : ink,
                  fontFamily: VCARD_MONO_STACK,
                }}
              >
                <span className="truncate">{btn.label}</span>
                <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
              </a>
            );
          })}

          <button
            type="button"
            onClick={onSharePage}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-none border text-[11px] uppercase tracking-[0.14em] font-medium transition-opacity hover:opacity-80 cursor-pointer"
            style={{
              borderColor: hairline,
              color: muted,
              fontFamily: VCARD_MONO_STACK,
            }}
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Tautan Halaman Tersalin</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan Halaman Bisnis</span>
              </>
            )}
          </button>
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
