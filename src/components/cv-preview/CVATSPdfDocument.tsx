import { useMemo } from 'react';
import { Document, Image, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { CVData } from '../../types';
import {
  parseCvRichTextBlocks,
  resolveCVPdfLayoutConfig,
  sanitizePdfWinAnsiText,
  type CVPdfLayoutSettings,
  type RichTextRun,
} from '../../lib/cvAtsPdfLayout';

interface CVATSPdfDocumentProps {
  data: CVData;
  settings?: Partial<CVPdfLayoutSettings> | null;
  resolvedPhotoDataUrl?: string;
}

const isUrl = (str: string) => str.startsWith('http://') || str.startsWith('https://');

const formatIndonesianMonthYear = (dateString: string): string => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return sanitizePdfWinAnsiText(dateString);
    const months = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    return `${months[date.getMonth()]} ${date.getFullYear()}`;
  } catch {
    return sanitizePdfWinAnsiText(dateString);
  }
};

function renderRunNodes(runs: RichTextRun[], keyPrefix: string) {
  return runs.map((run, idx) => {
    const style = {
      fontWeight: run.bold ? (700 as const) : (400 as const),
      fontStyle: run.italic ? ('italic' as const) : ('normal' as const),
      textDecoration: run.underline ? ('underline' as const) : ('none' as const),
      ...(run.linkHref ? { color: '#2563EB' } : {}),
    };

    if (run.linkHref) {
      return (
        <Link key={`${keyPrefix}-r-${idx}`} src={run.linkHref} style={style}>
          {run.text}
        </Link>
      );
    }

    return (
      <Text key={`${keyPrefix}-r-${idx}`} style={style}>
        {run.text}
      </Text>
    );
  });
}

function RichTextSection({
  html,
  bodySizePt,
  lineHeight,
  justify = false,
  keyPrefix,
}: {
  html: string;
  bodySizePt: number;
  lineHeight: number;
  justify?: boolean;
  keyPrefix: string;
}) {
  const blocks = useMemo(() => parseCvRichTextBlocks(html), [html]);
  if (blocks.length === 0) return null;

  return (
    <View style={{ marginTop: 2 }}>
      {blocks.map((block, bIdx) => {
        if (block.type === 'bullet' || block.type === 'numbered') {
          const marker = block.type === 'numbered' ? `${block.order ?? bIdx + 1}.` : '•';
          return (
            <View
              key={`${keyPrefix}-b-${bIdx}`}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                paddingLeft: 4,
                marginBottom: 1.5,
              }}
            >
              <Text
                style={{
                  width: block.type === 'numbered' ? 14 : 10,
                  fontSize: bodySizePt,
                  lineHeight,
                  fontWeight: 400,
                }}
              >
                {marker}
              </Text>
              <Text
                style={{
                  flex: 1,
                  fontSize: bodySizePt,
                  lineHeight,
                  textAlign: justify ? 'justify' : 'left',
                }}
              >
                {renderRunNodes(block.runs, `${keyPrefix}-b-${bIdx}`)}
              </Text>
            </View>
          );
        }

        return (
          <Text
            key={`${keyPrefix}-b-${bIdx}`}
            style={{
              fontSize: bodySizePt,
              lineHeight,
              marginBottom: bIdx < blocks.length - 1 ? 2.5 : 0,
              textAlign: justify ? 'justify' : 'left',
            }}
          >
            {renderRunNodes(block.runs, `${keyPrefix}-b-${bIdx}`)}
          </Text>
        );
      })}
    </View>
  );
}

/**
 * Dokumen PDF vektor murni (ATS-Readable 100%) berbasis @react-pdf/renderer
 * dengan dimensi kertas, margin mm, dan skala tipografi presisi.
 */
export function CVATSPdfDocument({
  data,
  settings,
  resolvedPhotoDataUrl,
}: CVATSPdfDocumentProps) {
  const config = resolveCVPdfLayoutConfig(settings);
  const { paper, margin, typography } = config;
  const photoSrc = resolvedPhotoDataUrl ?? (data.profilePhoto?.startsWith('data:image/') ? data.profilePhoto : '');

  const styles = StyleSheet.create({
    page: {
      backgroundColor: '#FFFFFF',
      color: '#000000',
      fontFamily: typography.fontFamily,
      fontSize: typography.bodySizePt,
      lineHeight: typography.lineHeight,
      paddingTop: margin.verticalPt,
      paddingBottom: margin.verticalPt,
      paddingLeft: margin.horizontalPt,
      paddingRight: margin.horizontalPt,
    },
    header: {
      borderBottomWidth: 1,
      borderBottomColor: '#000000',
      paddingBottom: 8,
      marginBottom: typography.sectionSpacingPt,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
    },
    headerCentered: {
      alignItems: 'center',
    },
    photo: {
      width: 46,
      height: 58,
      objectFit: 'cover',
      marginRight: 11,
    },
    fullName: {
      fontSize: typography.nameSizePt,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: 4,
      textAlign: photoSrc ? 'left' : 'center',
    },
    contactLine: {
      fontSize: typography.contactSizePt,
      lineHeight: 1.35,
      marginBottom: 1.5,
      textAlign: photoSrc ? 'left' : 'center',
    },
    addressLine: {
      fontSize: typography.contactSizePt,
      lineHeight: 1.35,
      textAlign: 'center',
    },
    section: {
      marginBottom: typography.sectionSpacingPt,
    },
    sectionHeader: {
      borderBottomWidth: 1,
      borderBottomColor: '#000000',
      paddingBottom: 2,
      marginBottom: 6,
    },
    sectionTitle: {
      fontSize: typography.sectionTitlePt,
      fontWeight: 700,
      textTransform: 'uppercase',
      letterSpacing: 0.3,
    },
    entryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 8,
    },
    entryTitle: {
      fontSize: typography.itemTitlePt,
      fontWeight: 700,
      flex: 1,
    },
    entryLocation: {
      fontSize: typography.bodySizePt,
      fontWeight: 700,
      textAlign: 'right',
    },
    entrySubtitle: {
      fontSize: typography.bodySizePt,
      fontStyle: 'italic',
      flex: 1,
    },
    entryDate: {
      fontSize: typography.bodySizePt,
      textAlign: 'right',
    },
    skillRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginBottom: 2,
    },
    skillLabel: {
      width: 90,
      fontSize: typography.bodySizePt,
    },
    skillVal: {
      flex: 1,
      fontSize: typography.bodySizePt,
      lineHeight: typography.lineHeight,
    },
    bulletItemRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      paddingLeft: 4,
      marginBottom: 2,
    },
    bulletMarker: {
      width: 10,
      fontSize: typography.bodySizePt,
      lineHeight: typography.lineHeight,
    },
    bulletText: {
      flex: 1,
      fontSize: typography.bodySizePt,
      lineHeight: typography.lineHeight,
    },
  });

  const contactItems: Array<{ value: string; isLink: boolean; underline: boolean }> = [];
  if (data.phone) contactItems.push({ value: data.phone, isLink: false, underline: false });
  if (data.email) contactItems.push({ value: data.email, isLink: false, underline: false });
  if (data.linkedin) {
    contactItems.push({
      value: data.linkedin,
      isLink: isUrl(data.linkedin),
      underline: data.showLinkedinUnderline,
    });
  }
  if (data.portfolio) {
    contactItems.push({
      value: data.portfolio,
      isLink: isUrl(data.portfolio),
      underline: data.showPortfolioUnderline,
    });
  }
  if (photoSrc && data.address) {
    contactItems.push({ value: data.address, isLink: false, underline: false });
  }

  const hasSkills = Boolean(
    data.skills.softSkills || data.skills.hardSkills || data.skills.softwareSkills
  );

  const hobbyList = data.hobbies
    ? data.hobbies
        .split(',')
        .map((h) => sanitizePdfWinAnsiText(h.trim()))
        .filter(Boolean)
    : [];

  return (
    <Document
      title={sanitizePdfWinAnsiText(data.fullName ? `${data.fullName} - CV ATS` : 'CV ATS')}
      author={sanitizePdfWinAnsiText(data.fullName || 'FreeBuild CV')}
    >
      <Page size={{ width: paper.widthPt, height: paper.heightPt }} style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={photoSrc ? styles.headerRow : styles.headerCentered}>
            {photoSrc && <Image src={photoSrc} style={styles.photo} />}

            <View style={photoSrc ? { flex: 1 } : { alignItems: 'center' }}>
              <Text style={styles.fullName}>
                {sanitizePdfWinAnsiText(data.fullName || 'NAMA LENGKAP')}
              </Text>

              {contactItems.length > 0 && (
                <Text style={styles.contactLine}>
                  {contactItems.map((item, idx) => (
                    <Text key={`ct-${idx}`}>
                      {idx > 0 ? '  |  ' : ''}
                      {item.isLink && item.underline ? (
                        <Link
                          src={item.value}
                          style={{ color: '#2563EB', textDecoration: 'underline' }}
                        >
                          {sanitizePdfWinAnsiText(item.value)}
                        </Link>
                      ) : (
                        sanitizePdfWinAnsiText(item.value)
                      )}
                    </Text>
                  ))}
                </Text>
              )}

              {!photoSrc && data.address && (
                <Text style={styles.addressLine}>{sanitizePdfWinAnsiText(data.address)}</Text>
              )}
            </View>
          </View>
        </View>

        {/* Summary */}
        {data.summary && (
          <View style={styles.section}>
            <RichTextSection
              html={data.summary}
              bodySizePt={typography.bodySizePt}
              lineHeight={typography.lineHeight}
              justify
              keyPrefix="summary"
            />
          </View>
        )}

        {/* Education */}
        {data.education.length > 0 && (
          <View style={styles.section}>
            <View minPresenceAhead={42} style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>PENDIDIKAN</Text>
            </View>
            {data.education.map((edu, idx) => {
              const titleLine =
                edu.level && edu.field
                  ? `${edu.level} ${edu.field}`
                  : edu.level || edu.field || 'Program Studi';
              const dateRange = [
                formatIndonesianMonthYear(edu.startDate),
                edu.isCurrentStudy ? 'Sekarang' : formatIndonesianMonthYear(edu.endDate),
              ]
                .filter(Boolean)
                .join(' - ');

              return (
                <View
                  key={edu.id || `edu-${idx}`}
                  style={{
                    marginBottom:
                      idx < data.education.length - 1 ? typography.itemSpacingPt : 0,
                  }}
                >
                  <View wrap={false}>
                    <View style={styles.entryRow}>
                      <Text style={styles.entryTitle}>
                        {sanitizePdfWinAnsiText(edu.institution || 'Nama Institusi')}
                      </Text>
                      {edu.city && (
                        <Text style={styles.entryLocation}>
                          {sanitizePdfWinAnsiText(edu.city)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.entryRow}>
                      <Text style={styles.entrySubtitle}>
                        {sanitizePdfWinAnsiText(titleLine)}
                        {edu.gpa && (
                          <Text style={{ fontStyle: 'normal' }}>
                            {` | IPK: ${sanitizePdfWinAnsiText(edu.gpa)}${
                              edu.maxGpa ? ` / ${sanitizePdfWinAnsiText(edu.maxGpa)}` : ''
                            }`}
                          </Text>
                        )}
                      </Text>
                      {dateRange && <Text style={styles.entryDate}>{dateRange}</Text>}
                    </View>
                  </View>

                  {edu.description && (
                    <RichTextSection
                      html={edu.description}
                      bodySizePt={typography.bodySizePt}
                      lineHeight={typography.lineHeight}
                      keyPrefix={`edu-${idx}`}
                    />
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Experiences */}
        {data.experiences.length > 0 && (
          <View style={styles.section}>
            <View minPresenceAhead={42} style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>PENGALAMAN KERJA</Text>
            </View>
            {data.experiences.map((exp, idx) => {
              const roleLine = `${exp.position || 'Posisi'}${
                exp.employmentType ? `, ${exp.employmentType}` : ''
              }`;
              const dateRange = [
                formatIndonesianMonthYear(exp.startDate),
                exp.isCurrentJob ? 'Sekarang' : formatIndonesianMonthYear(exp.endDate),
              ]
                .filter(Boolean)
                .join(' - ');

              return (
                <View
                  key={exp.id || `exp-${idx}`}
                  style={{
                    marginBottom:
                      idx < data.experiences.length - 1 ? typography.itemSpacingPt : 0,
                  }}
                >
                  <View wrap={false}>
                    <View style={styles.entryRow}>
                      <Text style={styles.entryTitle}>
                        {sanitizePdfWinAnsiText(exp.company || 'Nama Perusahaan')}
                      </Text>
                      {exp.location && (
                        <Text style={styles.entryLocation}>
                          {sanitizePdfWinAnsiText(exp.location)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.entryRow}>
                      <Text style={styles.entrySubtitle}>
                        {sanitizePdfWinAnsiText(roleLine)}
                      </Text>
                      {dateRange && <Text style={styles.entryDate}>{dateRange}</Text>}
                    </View>
                  </View>

                  {exp.description && (
                    <RichTextSection
                      html={exp.description}
                      bodySizePt={typography.bodySizePt}
                      lineHeight={typography.lineHeight}
                      keyPrefix={`exp-${idx}`}
                    />
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Bootcamps */}
        {data.bootcamps.length > 0 && (
          <View style={styles.section}>
            <View minPresenceAhead={42} style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>KURSUS/BOOTCAMP/PELATIHAN</Text>
            </View>
            {data.bootcamps.map((bc, idx) => {
              const dateRange = [
                formatIndonesianMonthYear(bc.startDate),
                formatIndonesianMonthYear(bc.endDate),
              ]
                .filter(Boolean)
                .join(' - ');

              return (
                <View
                  key={bc.id || `bc-${idx}`}
                  style={{
                    marginBottom:
                      idx < data.bootcamps.length - 1 ? typography.itemSpacingPt : 0,
                  }}
                >
                  <View wrap={false}>
                    <View style={styles.entryRow}>
                      <Text style={styles.entryTitle}>
                        {sanitizePdfWinAnsiText(bc.name || 'Nama Kursus/Bootcamp')}
                      </Text>
                      {bc.location && (
                        <Text style={styles.entryLocation}>
                          {sanitizePdfWinAnsiText(bc.location)}
                        </Text>
                      )}
                    </View>
                    <View style={styles.entryRow}>
                      <Text style={styles.entrySubtitle}>
                        {sanitizePdfWinAnsiText(bc.institution || 'Institusi')}
                      </Text>
                      {dateRange && <Text style={styles.entryDate}>{dateRange}</Text>}
                    </View>
                  </View>

                  {bc.description && (
                    <RichTextSection
                      html={bc.description}
                      bodySizePt={typography.bodySizePt}
                      lineHeight={typography.lineHeight}
                      keyPrefix={`bc-${idx}`}
                    />
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Skills */}
        {hasSkills && (
          <View wrap={false} style={styles.section}>
            <View minPresenceAhead={36} style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>SKILL</Text>
            </View>
            {data.skills.softSkills && (
              <View style={styles.skillRow}>
                <Text style={styles.skillLabel}>Soft Skill</Text>
                <Text style={styles.skillVal}>
                  {sanitizePdfWinAnsiText(data.skills.softSkills)}
                </Text>
              </View>
            )}
            {data.skills.hardSkills && (
              <View style={styles.skillRow}>
                <Text style={styles.skillLabel}>Hard Skill</Text>
                <Text style={styles.skillVal}>
                  {sanitizePdfWinAnsiText(data.skills.hardSkills)}
                </Text>
              </View>
            )}
            {data.skills.softwareSkills && (
              <View style={styles.skillRow}>
                <Text style={styles.skillLabel}>Software Skill</Text>
                <Text style={styles.skillVal}>
                  {sanitizePdfWinAnsiText(data.skills.softwareSkills)}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Awards */}
        {data.awards.length > 0 && (
          <View wrap={false} style={styles.section}>
            <View minPresenceAhead={36} style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>PENGHARGAAN</Text>
            </View>
            {data.awards.map((award, idx) => {
              const text = [award.title, award.institution, award.year]
                .filter(Boolean)
                .map((s) => sanitizePdfWinAnsiText(s))
                .join(', ');
              return (
                <View key={award.id || `aw-${idx}`} style={styles.bulletItemRow}>
                  <Text style={styles.bulletMarker}>•</Text>
                  <Text style={styles.bulletText}>{text}</Text>
                </View>
              );
            })}
          </View>
        )}

        {/* Hobbies */}
        {hobbyList.length > 0 && (
          <View wrap={false} style={styles.section}>
            <View minPresenceAhead={36} style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>HOBBY</Text>
            </View>
            {hobbyList.map((hobby, idx) => (
              <View key={`hb-${idx}`} style={styles.bulletItemRow}>
                <Text style={styles.bulletMarker}>•</Text>
                <Text style={styles.bulletText}>{hobby}</Text>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
}
