import type { CSSProperties, ReactNode } from "react";
import type { CreativeManagementData } from "../../types/creativeManagement";
import { sanitizeHtml } from "../../utils/sanitizeHtml";
import { resolveTheme, rgba, formatDateRange, getContacts, type CmTheme } from "./cmThemes";
import "./print.css";
import "./preview.css";

interface CreativeManagementPreviewProps {
  data: CreativeManagementData;
}

const exact: CSSProperties = { printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" } as CSSProperties;
const INK = "#111827";
const BODY = "#374151";
const MUTED = "#6b7280";

function Desc({ html, color = BODY }: { html: string; color?: string }) {
  return <div className="prose prose-sm max-w-none leading-relaxed mt-1.5" style={{ color }} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}

function SectionTitle({ theme, children }: { theme: CmTheme; children: ReactNode }) {
  const { style, accent } = theme;
  if (style === "classic") {
    return (
      <div className="flex items-center gap-3 mb-3">
        <h2 className="text-xl font-bold" style={{ color: accent }}>{children}</h2>
        <div className="flex-1 h-px relative" style={{ backgroundColor: rgba(accent, 0.25) }}>
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accent, ...exact }} />
        </div>
      </div>
    );
  }
  if (style === "sidebar") {
    return (
      <h2 className="text-[13px] font-bold uppercase tracking-[0.18em] pb-1.5 mb-3 border-b" style={{ color: accent, borderColor: rgba(accent, 0.25) }}>
        {children}
      </h2>
    );
  }
  if (style === "minimal") {
    return (
      <div className="flex items-center gap-3 mb-3">
        <h2 className="text-xs font-bold uppercase tracking-[0.25em]" style={{ color: accent }}>{children}</h2>
        <div className="flex-1 h-px bg-gray-200" />
      </div>
    );
  }
  return (
    <div className="flex items-center gap-4 mb-3">
      <div className="flex-1 h-px" style={{ backgroundColor: rgba(accent, 0.35) }} />
      <h2 className="text-sm font-semibold uppercase tracking-[0.22em]" style={{ color: accent, fontFamily: "'Lora', Georgia, serif" }}>{children}</h2>
      <div className="flex-1 h-px" style={{ backgroundColor: rgba(accent, 0.35) }} />
    </div>
  );
}

function Body({ data, theme, include }: { data: CreativeManagementData; theme: CmTheme; include: { summary: boolean; skills: boolean } }) {
  const { accent, style } = theme;
  const serif = style === "elegant" ? { fontFamily: "'Lora', Georgia, serif" } : undefined;
  return (
    <>
      {include.summary && data.summary && (
        <section className="mb-6">
          <SectionTitle theme={theme}>{style === "classic" || style === "elegant" ? "Tentang Saya" : "Profil"}</SectionTitle>
          <Desc html={data.summary} />
        </section>
      )}

      {data.education.length > 0 && (
        <section className="mb-6">
          <SectionTitle theme={theme}>Pendidikan</SectionTitle>
          <div className="space-y-4">
            {data.education.map((edu, idx) => (
              <div key={edu.id || idx} style={{ breakInside: "avoid" }}>
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-bold text-[15px]" style={{ color: INK, ...serif }}>{edu.university || "Universitas"}</h3>
                  <span className="text-xs font-semibold whitespace-nowrap" style={{ color: accent }}>{formatDateRange(edu.startDate, edu.endDate)}</span>
                </div>
                {edu.major && <p className="text-sm font-medium" style={{ color: MUTED }}>{edu.major}</p>}
                {edu.description && <Desc html={edu.description} />}
              </div>
            ))}
          </div>
        </section>
      )}

      {data.experiences.length > 0 && (
        <section className="mb-6">
          <SectionTitle theme={theme}>Pengalaman Kerja/Organisasi</SectionTitle>
          <div className="space-y-4">
            {data.experiences.map((exp, idx) => {
              const isWork = exp.type === "work";
              const dates = formatDateRange(exp.startDate, exp.endDate, exp.isCurrentJob);
              const org = isWork ? exp.company || "Perusahaan" : exp.name || "Nama Organisasi";
              return (
                <div key={exp.id || idx} style={{ breakInside: "avoid" }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-bold text-[15px]" style={{ color: INK, ...serif }}>{exp.position || (isWork ? "Posisi" : "Jabatan")}</h3>
                    {dates && <span className="text-xs font-semibold whitespace-nowrap" style={{ color: accent }}>{dates}</span>}
                  </div>
                  <p className="text-sm font-medium" style={{ color: MUTED }}>{org}</p>
                  {exp.description && <Desc html={exp.description} />}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {include.skills && data.skills.length > 0 && (
        <section className="mb-2">
          <SectionTitle theme={theme}>Kemampuan</SectionTitle>
          {style === "elegant" ? (
            <p className="text-sm text-center leading-relaxed" style={{ color: BODY }}>{data.skills.join("  •  ")}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {data.skills.map((skill, i) => (
                <span key={i} className="text-xs font-medium px-3 py-1 rounded-full" style={{ backgroundColor: rgba(accent, 0.08), color: accent, border: `1px solid ${rgba(accent, 0.2)}`, ...exact }}>
                  {skill}
                </span>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  );
}

function Photo({ src, alt, size, ring }: { src: string; alt: string; size: number; ring: string }) {
  return (
    <img
      src={src}
      alt={alt}
      className="rounded-full object-cover flex-shrink-0"
      style={{ width: size, height: size, border: `4px solid ${ring}`, ...exact }}
      onError={(e) => {
        (e.target as HTMLImageElement).style.display = "none";
      }}
    />
  );
}

export default function CreativeManagementPreview({ data }: CreativeManagementPreviewProps) {
  const theme = resolveTheme(data);
  const { accent, style } = theme;
  const contacts = getContacts(data);
  const name = data.fullName || "Nama Lengkap";
  const isEmpty = !data.fullName && !data.summary && data.experiences.length === 0 && data.education.length === 0;

  const empty = isEmpty && (
    <div className="text-center py-12 text-gray-500 print:hidden">
      <p className="text-lg">Mulai isi form di sebelah kiri untuk melihat preview CV di sini</p>
    </div>
  );

  const root = "max-w-4xl mx-auto bg-white shadow-2xl print:shadow-none print:max-w-none creative-management-cv overflow-hidden";

  if (style === "sidebar") {
    return (
      <div className={root} data-cv-style={style}>
        <article className="flex">
          <aside className="w-[34%] text-white px-6 py-10 flex-shrink-0" style={{ backgroundColor: accent, ...exact }}>
            {data.profilePhoto && (
              <div className="flex justify-center mb-6">
                <Photo src={data.profilePhoto} alt={name} size={120} ring="rgba(255,255,255,0.35)" />
              </div>
            )}
            {contacts.length > 0 && (
              <div className="mb-7">
                <h2 className="text-[13px] font-bold uppercase tracking-[0.18em] pb-1.5 mb-3 border-b border-white/30">Kontak</h2>
                <div className="space-y-3">
                  {contacts.map((c) => (
                    <div key={c.label}>
                      <div className="text-[10px] uppercase tracking-widest text-white/60">{c.label}</div>
                      <div className="text-[13px] break-words">{c.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {data.skills.length > 0 && (
              <div>
                <h2 className="text-[13px] font-bold uppercase tracking-[0.18em] pb-1.5 mb-3 border-b border-white/30">Kemampuan</h2>
                <ul className="space-y-2">
                  {data.skills.map((s, i) => (
                    <li key={i} className="flex items-center gap-2 text-[13px]">
                      <span className="w-1.5 h-1.5 rounded-full bg-white/70 flex-shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
          <div className="flex-1 px-8 py-10">
            <header className="mb-7">
              <h1 className="text-4xl font-extrabold leading-tight" style={{ color: INK }}>{name}</h1>
              {data.profession && <p className="text-lg font-medium mt-1" style={{ color: accent }}>{data.profession}</p>}
            </header>
            <Body data={data} theme={theme} include={{ summary: true, skills: false }} />
            {empty}
          </div>
        </article>
      </div>
    );
  }

  if (style === "minimal") {
    return (
      <div className={root} data-cv-style={style}>
        <article className="px-10 py-10">
          <header className="mb-7">
            <div className="flex items-center justify-between gap-6">
              <div>
                <h1 className="text-5xl font-light tracking-tight" style={{ color: INK }}>{name}</h1>
                {data.profession && <p className="text-lg font-medium mt-2" style={{ color: accent }}>{data.profession}</p>}
              </div>
              {data.profilePhoto && <Photo src={data.profilePhoto} alt={name} size={96} ring={rgba(accent, 0.15)} />}
            </div>
            <div className="h-[3px] w-16 mt-5 rounded" style={{ backgroundColor: accent, ...exact }} />
            {contacts.length > 0 && (
              <div className="flex flex-wrap gap-x-5 gap-y-1 mt-4 text-[13px]" style={{ color: MUTED }}>
                {contacts.map((c) => <span key={c.label}>{c.value}</span>)}
              </div>
            )}
          </header>
          <Body data={data} theme={theme} include={{ summary: true, skills: true }} />
          {empty}
        </article>
      </div>
    );
  }

  if (style === "elegant") {
    return (
      <div className={root} data-cv-style={style} style={{ fontFamily: "'Inter', sans-serif" }}>
        <article className="px-12 py-10">
          <header className="text-center mb-7">
            {data.profilePhoto && (
              <div className="flex justify-center mb-4">
                <Photo src={data.profilePhoto} alt={name} size={104} ring={rgba(accent, 0.25)} />
              </div>
            )}
            <h1 className="text-4xl font-bold uppercase tracking-[0.12em]" style={{ color: INK, fontFamily: "'Lora', Georgia, serif" }}>{name}</h1>
            {data.profession && <p className="text-base tracking-[0.2em] uppercase mt-2" style={{ color: accent }}>{data.profession}</p>}
            {contacts.length > 0 && (
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-5 py-3 text-[13px] border-y-2 border-double" style={{ color: MUTED, borderColor: rgba(accent, 0.4) }}>
                {contacts.map((c, i) => (
                  <span key={c.label}>{i > 0 && <span className="mr-4" style={{ color: accent }}>◆</span>}{c.value}</span>
                ))}
              </div>
            )}
          </header>
          <Body data={data} theme={theme} include={{ summary: true, skills: true }} />
          {empty}
        </article>
      </div>
    );
  }

  // classic
  return (
    <div className={root} data-cv-style={style}>
      <article>
        <header className="text-white px-10 pt-9 pb-6" style={{ backgroundColor: accent, ...exact }}>
          <div className="flex items-center gap-6">
            {data.profilePhoto && <Photo src={data.profilePhoto} alt={name} size={104} ring="rgba(255,255,255,0.3)" />}
            <div className="flex-1">
              <h1 className="text-5xl font-extrabold leading-tight">{name}</h1>
              {data.profession && <p className="text-xl text-white/85 mt-1">{data.profession}</p>}
            </div>
          </div>
          {contacts.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-1 mt-5 pt-4 border-t border-white/25 text-[13px] text-white/90">
              {contacts.map((c) => <span key={c.label}>{c.value}</span>)}
            </div>
          )}
        </header>
        <div className="px-10 py-8">
          <Body data={data} theme={theme} include={{ summary: true, skills: true }} />
          {empty}
        </div>
      </article>
    </div>
  );
}
