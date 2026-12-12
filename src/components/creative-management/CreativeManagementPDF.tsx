import { Document, Page, Text, View, Image } from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import type { CreativeManagementData } from "../../types/creativeManagement";
import { resolveCVPdfLayoutConfig } from "../../lib/cvAtsPdfLayout";
import { resolveTheme, rgba as _rgba, formatDateRange, getContacts, type CmTheme } from "./cmThemes";

// Import font registration (side-effect)
import "../../lib/pdfFonts";

interface CreativeManagementPDFProps {
  data: CreativeManagementData;
}

const f = (n: number) => Math.round(n * 1.15 * 10) / 10;
const mix = (hex: string, a: number, base = "#ffffff") => {
  const h = parseInt(hex.slice(1), 16), b = parseInt(base.slice(1), 16);
  const c = (sh: number) => Math.round(((h >> sh) & 255) * a + ((b >> sh) & 255) * (1 - a));
  return "#" + [16, 8, 0].map((sh) => c(sh).toString(16).padStart(2, "0")).join("");
};
const rgba = mix;
const INK = "#111827";
const BODY = "#374151";
const MUTED = "#6b7280";

const stripHtml = (html: string): string =>
  html
    .replace(/<\/li>\s*<li[^>]*>/gi, "\n● ")
    .replace(/<li[^>]*>/gi, "● ")
    .replace(/<\/li>/gi, "")
    .replace(/<\/p>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/ +/g, " ")
    .replace(/\n +/g, "\n")
    .replace(/ +\n/g, "\n")
    .trim();

const Desc = ({ html, color = BODY }: { html: string; color?: string }) => (
  <View style={{ marginTop: 3 }}>
    {stripHtml(html)
      .split("\n")
      .filter((l) => l.trim())
      .map((line, i) => (
        <Text key={i} style={{ fontSize: f(9.5), lineHeight: 1.5, color }}>
          {line}
        </Text>
      ))}
  </View>
);

function SectionTitle({ theme, title }: { theme: CmTheme; title: string }) {
  const { style, accent } = theme;
  if (style === "classic") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <Text style={{ fontSize: f(14), fontWeight: 700, color: accent }}>{title}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: rgba(accent, 0.25) }} />
      </View>
    );
  }
  if (style === "blossom") {
    return (
      <View style={{ marginBottom: 8, marginRight: -30, backgroundColor: mix(accent, 0.2), borderTopLeftRadius: 20, borderBottomLeftRadius: 20, paddingVertical: 8, paddingLeft: 24 }}>
        <Text style={{ fontSize: f(14), fontWeight: 700, color: INK, textTransform: "uppercase", letterSpacing: 1 }}>{title}</Text>
      </View>
    );
  }
  if (style === "executive") {
    return (
      <View style={{ marginBottom: 9 }}>
        <View style={{ position: "absolute", left: -23, top: -1, width: 16, height: 16, borderRadius: 8, backgroundColor: accent, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: "#ffffff" }} />
        </View>
        <Text style={{ fontSize: f(10), fontWeight: 700, color: accent, textTransform: "uppercase", letterSpacing: 1.8, marginBottom: 3 }}>{title}</Text>
        <View style={{ height: 1.2, backgroundColor: mix(accent, 0.55) }} />
      </View>
    );
  }
  if (style === "sidebar") {
    return (
      <View style={{ marginBottom: 8 }}>
        <Text style={{ fontSize: f(9.5), fontWeight: 700, color: accent, textTransform: "uppercase", letterSpacing: 1.6, marginBottom: 3 }}>{title}</Text>
        <View style={{ height: 1, backgroundColor: rgba(accent, 0.25) }} />
      </View>
    );
  }
  if (style === "minimal") {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <Text style={{ fontSize: f(8.5), fontWeight: 700, color: accent, textTransform: "uppercase", letterSpacing: 2.2 }}>{title}</Text>
        <View style={{ flex: 1, height: 0.75, backgroundColor: "#e5e7eb" }} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 8 }}>
      <View style={{ flex: 1, height: 0.75, backgroundColor: rgba(accent, 0.35) }} />
      <Text style={{ fontFamily: "Lora", fontSize: f(10.5), fontWeight: 600, color: accent, textTransform: "uppercase", letterSpacing: 2 }}>{title}</Text>
      <View style={{ flex: 1, height: 0.75, backgroundColor: rgba(accent, 0.35) }} />
    </View>
  );
}

function Body({ data, theme, summary, skills }: { data: CreativeManagementData; theme: CmTheme; summary: boolean; skills: boolean }) {
  const { accent, style } = theme;
  const heading: Style = { fontSize: f(11), fontWeight: 700, color: INK, flex: 1, ...(style === "elegant" ? { fontFamily: "Lora" } : {}) };
  const dateStyle: Style = { fontSize: f(9), fontWeight: 600, color: accent };
  const sub: Style = { fontSize: f(9.5), fontWeight: 500, color: MUTED, marginTop: 1 };
  const section: Style = { marginBottom: 14 };

  return (
    <>
      {summary && data.summary && (
        <View style={section}>
          {style !== "blossom" && <SectionTitle theme={theme} title={style === "classic" || style === "elegant" ? "Tentang Saya" : "Profil"} />}
          <Desc html={data.summary} />
        </View>
      )}

      {data.education.length > 0 && (
        <View style={section}>
          <SectionTitle theme={theme} title="Pendidikan" />
          {data.education.map((edu, i) => (
            <View key={i} style={{ marginBottom: 8 }} wrap={false}>
              {style === "executive" && <View style={{ position: "absolute", left: -19.5, top: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: "#ffffff" }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: mix(accent, 0.6) }} /></View>}
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                <Text style={heading}>{edu.university || "Universitas"}</Text>
                <Text style={dateStyle}>{formatDateRange(edu.startDate, edu.endDate)}</Text>
              </View>
              {edu.major && <Text style={sub}>{edu.major}</Text>}
              {edu.description && <Desc html={edu.description} />}
            </View>
          ))}
        </View>
      )}

      {data.experiences.length > 0 && (
        <View style={section}>
          <SectionTitle theme={theme} title="Pengalaman Kerja/Organisasi" />
          {data.experiences.map((exp, i) => {
            const isWork = exp.type === "work";
            const dates = formatDateRange(exp.startDate, exp.endDate, exp.isCurrentJob);
            return (
              <View key={i} style={{ marginBottom: 9 }} wrap={false}>
                {style === "executive" && <View style={{ position: "absolute", left: -19.5, top: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: "#ffffff" }}><View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: mix(accent, 0.6) }} /></View>}
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                  <Text style={heading}>{exp.position || (isWork ? "Posisi" : "Jabatan")}</Text>
                  {dates ? <Text style={dateStyle}>{dates}</Text> : null}
                </View>
                <Text style={sub}>{isWork ? exp.company || "Perusahaan" : exp.name || "Nama Organisasi"}</Text>
                {exp.description && <Desc html={exp.description} />}
              </View>
            );
          })}
        </View>
      )}

      {skills && data.skills.length > 0 && (
        <View style={section}>
          <SectionTitle theme={theme} title="Kemampuan" />
          {style === "elegant" ? (
            <Text style={{ fontSize: f(9.5), color: BODY, textAlign: "center", lineHeight: 1.6 }}>{data.skills.join("   •   ")}</Text>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
              {data.skills.map((s, i) => (
                <View key={i} style={{ backgroundColor: rgba(accent, 0.22), borderRadius: 10, padding: 0.75 }}>
                  <Text style={{ fontSize: f(8.5), fontWeight: 500, color: accent, backgroundColor: rgba(accent, 0.08), borderRadius: 9.5, paddingHorizontal: 8, paddingVertical: 3 }}>{s}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </>
  );
}

const page: Style = { backgroundColor: "#ffffff", fontFamily: "Inter" };

export function CreativeManagementPDF({ data }: CreativeManagementPDFProps) {
  const theme = resolveTheme(data);
  const { accent, style } = theme;
  const contacts = getContacts(data);
  const name = data.fullName || "Nama Lengkap";
  const { paper } = resolveCVPdfLayoutConfig({ paperSize: data.paperSize });
  const size: [number, number] = [paper.widthPt, paper.heightPt];

  if (style === "blossom") {
    const W = paper.widthPt, H = paper.heightPt;
    const bg = mix(accent, 0.07);
    const panel = mix(accent, 0.32);
    const ringOuter = mix(accent, 0.5);
    const pill: Style = { backgroundColor: mix(accent, 0.2), borderTopRightRadius: 20, borderBottomRightRadius: 20, paddingVertical: 8, paddingLeft: 22, width: 190, marginBottom: 14 };
    const pillText: Style = { fontSize: f(14), fontWeight: 700, color: INK, textTransform: "uppercase" };
    const hasPhoto = Boolean(data.profilePhoto);
    const Ring = ({ left, top, size, thick }: { left: number; top: number; size: number; thick: number }) => (
      <View fixed style={{ position: "absolute", left, top, width: size, height: size, borderRadius: size / 2, backgroundColor: ringOuter }}>
        <View style={{ position: "absolute", left: thick, top: thick, width: size - thick * 2, height: size - thick * 2, borderRadius: (size - thick * 2) / 2, backgroundColor: bg }} />
      </View>
    );
    return (
      <Document>
        <Page size={size} style={{ ...page, backgroundColor: bg }}>
          <Ring left={20} top={14} size={92} thick={14} />
          <Ring left={W - 52} top={6} size={96} thick={14} />
          <Ring left={W / 2 - 40} top={H - 34} size={90} thick={14} />
          <View fixed style={{ position: "absolute", left: 38, top: hasPhoto ? 150 : 60, bottom: 30, width: 226, borderRadius: 30, backgroundColor: panel }} />
          {hasPhoto && (
            <Image src={data.profilePhoto} style={{ position: "absolute", left: 38, top: 38, width: 226, height: 250, borderRadius: 113, objectFit: "cover" }} />
          )}
          <View style={{ position: "absolute", left: 38, top: hasPhoto ? 312 : 84, width: 226 }}>
            {contacts.length > 0 && (
              <View style={{ marginBottom: 14 }}>
                <View style={pill}><Text style={pillText}>Kontak</Text></View>
                <View style={{ paddingHorizontal: 18 }}>
                  {contacts.map((c) => (
                    <View key={c.label} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: INK }} />
                      <Text style={{ fontSize: f(8.5), color: INK, flex: 1 }}>{c.value}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            {data.skills.length > 0 && (
              <View>
                <View style={pill}><Text style={pillText}>Keahlian</Text></View>
                <View style={{ paddingHorizontal: 18 }}>
                  {data.skills.map((s, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 7 }}>
                      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: INK }} />
                      <Text style={{ fontSize: f(8.5), color: INK, flex: 1 }}>{s}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
          <View style={{ marginLeft: 290, marginRight: 30, marginTop: 44, paddingBottom: 30 }}>
            <Text style={{ fontSize: f(26), fontWeight: 700, color: accent, textTransform: "uppercase", lineHeight: 1.15 }}>{name}</Text>
            {data.profession && <Text style={{ fontSize: f(10.5), color: "#2d3340", textTransform: "uppercase", letterSpacing: 3.5, marginTop: 10 }}>{data.profession}</Text>}
            <View style={{ height: 1, backgroundColor: "#9ca3af", marginTop: 12, marginBottom: 12 }} />
            <Body data={data} theme={theme} summary skills={false} />
          </View>
        </Page>
      </Document>
    );
  }

  if (style === "executive") {
    const SIDE = 190;
    const sideTitle: Style = { fontSize: f(10), fontWeight: 700, color: accent, textTransform: "uppercase", letterSpacing: 1.8, marginBottom: 3 };
    const sideRule = <View style={{ height: 1.2, backgroundColor: mix(accent, 0.55), marginBottom: 8 }} />;
    return (
      <Document>
        <Page size={size} style={page}>
          <View fixed style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: SIDE, backgroundColor: "#e5e7eb" }} />
          <View fixed style={{ position: "absolute", left: SIDE + 9.5, top: 0, bottom: 0, width: 1, backgroundColor: "#cbd0d8" }} />
          <View style={{ position: "absolute", left: 0, top: 0, right: 0, height: 108, backgroundColor: accent }} />
          <View style={{ position: "absolute", left: SIDE + 26, top: 30, right: 30 }}>
            <Text style={{ fontSize: f(25), fontWeight: 700, color: "#ffffff", textTransform: "uppercase", letterSpacing: 0.5 }}>{name}</Text>
            {data.profession && <Text style={{ fontSize: f(11.5), color: "#ffffff", textTransform: "uppercase", marginTop: 4 }}>{data.profession}</Text>}
          </View>
          {data.profilePhoto && (
            <View style={{ position: "absolute", left: 32, top: 48, width: 126, height: 126, borderRadius: 63, backgroundColor: "#ffffff", padding: 4 }}>
              <Image src={data.profilePhoto} style={{ width: 118, height: 118, borderRadius: 59, objectFit: "cover" }} />
            </View>
          )}
          <View style={{ position: "absolute", left: 0, top: data.profilePhoto ? 196 : 130, width: SIDE, paddingHorizontal: 20 }}>
            {contacts.length > 0 && (
              <View style={{ marginBottom: 18 }}>
                <Text style={sideTitle}>Kontak</Text>
                {sideRule}
                {contacts.map((c) => (
                  <View key={c.label} style={{ marginBottom: 7 }}>
                    <Text style={{ fontSize: f(7), color: "#6b7280", textTransform: "uppercase", letterSpacing: 1 }}>{c.label}</Text>
                    <Text style={{ fontSize: f(8.5), color: INK, marginTop: 1 }}>{c.value}</Text>
                  </View>
                ))}
              </View>
            )}
            {data.skills.length > 0 && (
              <View>
                <Text style={sideTitle}>Kemampuan</Text>
                {sideRule}
                {data.skills.map((s, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 }}>
                    <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: INK }} />
                    <Text style={{ fontSize: f(8.5), color: INK, flex: 1 }}>{s}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
          <View style={{ marginLeft: SIDE + 26, marginRight: 30, marginTop: 128, paddingBottom: 30 }}>
            <Body data={data} theme={theme} summary skills={false} />
          </View>
        </Page>
      </Document>
    );
  }

  if (style === "sidebar") {
    const sideHead: Style = { marginBottom: 8 };
    const sideLine = <View style={{ height: 0.75, backgroundColor: mix("#ffffff", 0.3, accent), marginTop: 3 }} />;
    const sideTitle: Style = { fontSize: f(9), fontWeight: 700, color: "#ffffff", textTransform: "uppercase", letterSpacing: 1.6 };
    return (
      <Document>
        <Page size={size} style={page}>
          <View fixed style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 195, backgroundColor: accent }} />
          <View style={{ flexDirection: "row" }}>
            <View style={{ width: 195, paddingHorizontal: 20, paddingTop: 36 }}>
              {data.profilePhoto && (
                <View style={{ alignItems: "center", marginBottom: 20 }}>
                  <Image src={data.profilePhoto} style={{ width: 96, height: 96, borderRadius: 48, objectFit: "cover" }} />
                </View>
              )}
              {contacts.length > 0 && (
                <View style={{ marginBottom: 20 }}>
                  <View style={sideHead}><Text style={sideTitle}>Kontak</Text>{sideLine}</View>
                  {contacts.map((c) => (
                    <View key={c.label} style={{ marginBottom: 8 }}>
                      <Text style={{ fontSize: f(7), color: mix("#ffffff", 0.65, accent), textTransform: "uppercase", letterSpacing: 1 }}>{c.label}</Text>
                      <Text style={{ fontSize: f(9), color: "#ffffff", marginTop: 1 }}>{c.value}</Text>
                    </View>
                  ))}
                </View>
              )}
              {data.skills.length > 0 && (
                <View>
                  <View style={sideHead}><Text style={sideTitle}>Kemampuan</Text>{sideLine}</View>
                  {data.skills.map((s, i) => (
                    <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 5 }}>
                      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: mix("#ffffff", 0.75, accent) }} />
                      <Text style={{ fontSize: f(9), color: "#ffffff", flex: 1 }}>{s}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
            <View style={{ flex: 1, paddingHorizontal: 26, paddingTop: 36, paddingBottom: 30 }}>
              <View style={{ marginBottom: 20 }}>
                <Text style={{ fontSize: f(26), fontWeight: 700, color: INK }}>{name}</Text>
                {data.profession && <Text style={{ fontSize: f(13), fontWeight: 500, color: accent, marginTop: 3 }}>{data.profession}</Text>}
              </View>
              <Body data={data} theme={theme} summary skills={false} />
            </View>
          </View>
        </Page>
      </Document>
    );
  }

  if (style === "minimal") {
    return (
      <Document>
        <Page size={size} style={{ ...page, padding: 32 }}>
          <View style={{ marginBottom: 20 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: f(32), fontWeight: 400, color: INK }}>{name}</Text>
                {data.profession && <Text style={{ fontSize: f(13), fontWeight: 500, color: accent, marginTop: 4 }}>{data.profession}</Text>}
              </View>
              {data.profilePhoto && <Image src={data.profilePhoto} style={{ width: 72, height: 72, borderRadius: 36, objectFit: "cover" }} />}
            </View>
            <View style={{ width: 44, height: 2.5, backgroundColor: accent, marginTop: 14, borderRadius: 2 }} />
            {contacts.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 }}>
                {contacts.map((c) => <Text key={c.label} style={{ fontSize: f(9), color: MUTED }}>{c.value}</Text>)}
              </View>
            )}
          </View>
          <Body data={data} theme={theme} summary skills />
        </Page>
      </Document>
    );
  }

  if (style === "elegant") {
    return (
      <Document>
        <Page size={size} style={{ ...page, paddingHorizontal: 38, paddingVertical: 32 }}>
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            {data.profilePhoto && <Image src={data.profilePhoto} style={{ width: 78, height: 78, borderRadius: 39, objectFit: "cover", marginBottom: 12 }} />}
            <Text style={{ fontFamily: "Lora", fontSize: f(24), fontWeight: 700, color: INK, textTransform: "uppercase", letterSpacing: 2.5 }}>{name}</Text>
            {data.profession && <Text style={{ fontSize: f(10.5), color: accent, textTransform: "uppercase", letterSpacing: 3, marginTop: 5 }}>{data.profession}</Text>}
            {contacts.length > 0 && (
              <View style={{ alignSelf: "stretch", marginTop: 14 }}>
                <View style={{ height: 0.75, backgroundColor: rgba(accent, 0.5) }} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 10, paddingVertical: 8 }}>
                  {contacts.map((c, i) => (
                    <View key={c.label} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      {i > 0 && <View style={{ width: 3, height: 3, backgroundColor: accent, transform: "rotate(45deg)" }} />}
                      <Text style={{ fontSize: f(9), color: MUTED }}>{c.value}</Text>
                    </View>
                  ))}
                </View>
                <View style={{ height: 0.75, backgroundColor: rgba(accent, 0.5) }} />
              </View>
            )}
          </View>
          <Body data={data} theme={theme} summary skills />
        </Page>
      </Document>
    );
  }

  // classic
  return (
    <Document>
      <Page size={size} style={page}>
        <View style={{ backgroundColor: accent, paddingHorizontal: 30, paddingTop: 30, paddingBottom: 18 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            {data.profilePhoto && <Image src={data.profilePhoto} style={{ width: 76, height: 76, borderRadius: 38, objectFit: "cover" }} />}
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: f(28), fontWeight: 700, color: "#ffffff" }}>{name}</Text>
              {data.profession && <Text style={{ fontSize: f(14), color: mix("#ffffff", 0.88, accent), marginTop: 3 }}>{data.profession}</Text>}
            </View>
          </View>
          {contacts.length > 0 && (
            <>
            <View style={{ height: 0.75, backgroundColor: mix("#ffffff", 0.3, accent), marginTop: 14 }} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 }}>
              {contacts.map((c) => <Text key={c.label} style={{ fontSize: f(9), color: mix("#ffffff", 0.92, accent) }}>{c.value}</Text>)}
            </View>
            </>
          )}
        </View>
        <View style={{ paddingHorizontal: 30, paddingTop: 22, paddingBottom: 30 }}>
          <Body data={data} theme={theme} summary skills />
        </View>
      </Page>
    </Document>
  );
}
