import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Database,
  Edit3,
  ExternalLink,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { GUIDE_CATEGORIES } from '../../data/careerGuides';
import type { CareerGuide } from '../../data/careerGuidesData.d.ts';
import { getJakartaDateString } from '../../lib/deviceInfo';
import { evaluateGuideSeoScore, getGuideEffectiveContentHtml } from '../../lib/guideSeoCore.js';
import {
  type AdminGuideFormValues,
  createEmptyGuideDraft,
  deleteAdminGuide,
  fetchAdminGuides,
  guideToFormValues,
  saveAdminGuide,
  seedDefaultGuidesToDb,
  syncBuiltinSeoGuidesToDb,
} from '../../lib/guideService';
import { showConfirm, showDeleteConfirm, showError, showSuccess } from '../../utils/swal';
import AdminGuideEditor from './AdminGuideEditor';

interface AdminGuidesTabProps {
  externalSearchQuery?: string;
  refreshSignal?: number;
}

type StatusFilter = 'all' | 'published' | 'scheduled' | 'draft';

function resolveGuideStatus(guide: CareerGuide, todayWib: string): 'published' | 'scheduled' | 'draft' {
  if (guide.isPublished === false) return 'draft';
  if (guide.publishedAt > todayWib) return 'scheduled';
  return 'published';
}

export default function AdminGuidesTab({
  externalSearchQuery = '',
  refreshSignal = 0,
}: AdminGuidesTabProps) {
  const [guides, setGuides] = useState<CareerGuide[]>([]);
  const [hasAnyRows, setHasAnyRows] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState<AdminGuideFormValues | null>(null);
  const [editorSessionKey, setEditorSessionKey] = useState<number>(0);
  const [editorKeepOpen, setEditorKeepOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSeeding, setIsSeeding] = useState<boolean>(false);
  const [isSyncingSeo, setIsSyncingSeo] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const todayWib = getJakartaDateString();

  const loadGuides = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchAdminGuides();
      setGuides(res.items || []);
      setHasAnyRows(res.hasAnyRows);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat daftar panduan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGuides();
  }, [loadGuides, refreshSignal]);

  const handleSeedDefaults = async () => {
    const confirm = await showConfirm(
      'Impor Panduan Bawaan Baru?',
      'Panduan bawaan FreeBuild CV yang belum ada di database Supabase akan ditambahkan tanpa menimpa panduan, suntingan, maupun foto sampul yang sudah ada.',
      'Ya, Impor Sekarang',
      'Batal'
    );
    if (!confirm.isConfirmed) return;

    setIsSeeding(true);
    try {
      const res = await seedDefaultGuidesToDb();
      await showSuccess(
        'Panduan Bawaan Diimpor',
        `${res.inserted} panduan baru ditambahkan ke database (total ${res.total} panduan).`
      );
      await loadGuides();
    } catch (err) {
      await showError(
        'Gagal Mengimpor Panduan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengimpor data bawaan.'
      );
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSyncBuiltinSeo = async () => {
    const confirm = await showConfirm(
      'Optimalkan SEO Panduan Bawaan?',
      'Hanya panduan bawaan dengan skor di bawah 100/100 yang akan diperbarui judul SEO Google, meta description, kata kunci sasaran, dan kedalaman naskahnya (400+ kata). Panduan yang sudah 100/100 maupun foto sampul yang sudah Anda unggah tidak akan ditimpa.',
      'Optimalkan Sekarang',
      'Batal'
    );
    if (!confirm.isConfirmed) return;

    setIsSyncingSeo(true);
    try {
      const res = await syncBuiltinSeoGuidesToDb();
      await showSuccess(
        'Optimasi SEO Selesai',
        `${res.updated} panduan diperbarui, ${res.skippedAlready100} panduan sudah 100/100 dilewati, dan foto sampul yang sudah ada tetap dipertahankan.`
      );
      await loadGuides();
    } catch (err) {
      await showError(
        'Gagal Mengoptimalkan SEO',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyinkronkan data SEO.'
      );
    } finally {
      setIsSyncingSeo(false);
    }
  };

  const handleSaveGuide = async (
    values: AdminGuideFormValues,
    options: { pendingCoverDataUrl: string | null; keepOpen: boolean }
  ) => {
    setIsSaving(true);
    try {
      const payload = {
        ...values,
        ...(options.pendingCoverDataUrl ? { coverImageDataUrl: options.pendingCoverDataUrl } : {}),
      };
      const res = await saveAdminGuide(payload);
      await showSuccess(
        values.id ? 'Panduan Diperbarui' : 'Panduan Diterbitkan',
        `"${res.guide.title}" berhasil disimpan.`
      );
      await loadGuides();
      if (options.keepOpen) {
        setEditorKeepOpen(true);
        setEditorSessionKey((n) => n + 1);
        setEditingDraft(guideToFormValues(res.guide));
      } else {
        setEditorKeepOpen(false);
        setEditingDraft(null);
      }
    } catch (err) {
      await showError(
        'Gagal Menyimpan Panduan',
        err instanceof Error ? err.message : 'Periksa kelengkapan kolom wajib dan coba kembali.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteGuide = async (guide: CareerGuide) => {
    if (!guide.id) return;
    const confirm = await showDeleteConfirm(
      'Hapus Panduan?',
      `Panduan "${guide.title}" beserta gambar sampulnya akan dihapus permanen dari database dan sitemap.`
    );
    if (!confirm.isConfirmed) return;

    setDeletingId(guide.id);
    try {
      await deleteAdminGuide(guide.id);
      await showSuccess('Panduan Dihapus', 'Data panduan berhasil dihapus.');
      await loadGuides();
    } catch (err) {
      await showError(
        'Gagal Menghapus Panduan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const stats = useMemo(() => {
    let published = 0;
    let scheduled = 0;
    let draft = 0;
    for (const g of guides) {
      const st = resolveGuideStatus(g, todayWib);
      if (st === 'published') published += 1;
      else if (st === 'scheduled') scheduled += 1;
      else draft += 1;
    }
    return { total: guides.length, published, scheduled, draft };
  }, [guides, todayWib]);

  const filteredGuides = useMemo(() => {
    const q = externalSearchQuery.trim().toLowerCase();
    return guides.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      const st = resolveGuideStatus(g, todayWib);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.slug.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.author.toLowerCase().includes(q)
      );
    });
  }, [guides, categoryFilter, statusFilter, externalSearchQuery, todayWib]);

  if (editingDraft) {
    return (
      <AdminGuideEditor
        key={`${editingDraft.id ?? 'new'}:${editorSessionKey}`}
        initialValues={editingDraft}
        defaultKeepOpen={editorKeepOpen}
        isSaving={isSaving}
        onCancel={() => {
          setEditorKeepOpen(false);
          setEditingDraft(null);
        }}
        onSave={handleSaveGuide}
      />
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Panduan CMS', value: stats.total, icon: BookOpen, cls: 'bg-[#F4F7FE] text-[#422AFB]' },
          { label: 'Tayang Publik', value: stats.published, icon: CheckCircle2, cls: 'bg-[#E6FAF5] text-[#01B574]' },
          { label: 'Terjadwal (WIB)', value: stats.scheduled, icon: CalendarClock, cls: 'bg-[#FFF6DA] text-[#B7791F]' },
          { label: 'Draft Internal', value: stats.draft, icon: EyeOff, cls: 'bg-zinc-100 text-zinc-600' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-[20px] p-5 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-4"
            >
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.cls}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#A3AED0]">{card.label}</div>
                <div className="text-2xl font-extrabold text-[#1B2559] tabular-nums">{card.value}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cold-Start Onboarding Callout when DB empty */}
      {!loading && !loadError && !hasAnyRows && (
        <div className="bg-white rounded-[20px] p-5 sm:p-6 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] border border-[#422AFB]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#1B2559]">
                Database CMS Panduan Masih Kosong
              </h3>
              <p className="text-xs text-[#707EAE] mt-1 max-w-2xl leading-relaxed">
                Saat ini halaman publik menggunakan 10 panduan bawaan secara otomatis. Klik tombol di samping untuk mengimpor 10 panduan bawaan tersebut ke database agar bisa diedit, dijadwalkan, atau ditambahkan gambar sampul WebP.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSeedDefaults}
            disabled={isSeeding}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#422AFB] hover:bg-[#3311DB] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
          >
            {isSeeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            Impor 10 Panduan Bawaan
          </button>
        </div>
      )}

      {/* Error State (mis. belum migrasi SQL) */}
      {loadError && (
        <div className="bg-[#FEEFEE] border border-[#EE5D50]/30 text-[#1B2559] rounded-[20px] p-5 text-xs space-y-2">
          <div className="font-extrabold text-[#EE5D50] text-sm">Gagal Memuat Data CMS Panduan</div>
          <p className="text-[#707EAE]">{loadError}</p>
          <p className="font-mono text-[11px] text-[#707EAE]">
            Pastikan skrip <code className="bg-white px-1.5 py-0.5 rounded">sql/sql_career_guides_setup.sql</code> sudah dijalankan di Supabase SQL Editor.
          </p>
        </div>
      )}

      {/* Main List Card */}
      <div className="bg-white rounded-[20px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E9EDF7] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#1B2559]">Katalog Panduan Karier</h2>
            <p className="text-xs text-[#A3AED0] mt-0.5">
              Menampilkan {filteredGuides.length} dari {guides.length} panduan · Sitemap &amp; SEO otomatis sinkron
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#1B2559] focus:outline-none"
            >
              <option value="all">Semua Kategori</option>
              {GUIDE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#1B2559] focus:outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="published">Terbit</option>
              <option value="scheduled">Terjadwal</option>
              <option value="draft">Draft</option>
            </select>

            {hasAnyRows && (
              <>
                <button
                  type="button"
                  onClick={handleSeedDefaults}
                  disabled={isSeeding || loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-600/25 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  title="Tambahkan panduan bawaan baru dari kode ke database CMS tanpa menimpa panduan yang sudah ada"
                >
                  {isSeeding ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Impor Panduan Baru
                </button>
                <button
                  type="button"
                  onClick={handleSyncBuiltinSeo}
                  disabled={isSyncingSeo || loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#422AFB]/25 bg-[#F4F7FE] hover:bg-[#E9E6FF] text-[#422AFB] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  title="Optimalkan naskah & metadata SEO panduan bawaan tanpa menimpa foto sampul maupun panduan yang sudah 100/100"
                >
                  {isSyncingSeo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  Optimalkan SEO Bawaan
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadGuides()}
              disabled={loading}
              className="p-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F4F7FE] text-[#707EAE] hover:text-[#1B2559] transition-colors cursor-pointer"
              title="Muat ulang daftar panduan"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setEditorKeepOpen(false);
                setEditorSessionKey((n) => n + 1);
                setEditingDraft(createEmptyGuideDraft());
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#422AFB] hover:bg-[#3311DB] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Panduan Baru
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E9EDF7] text-[11px] font-bold uppercase tracking-wider text-[#A3AED0]">
                <th className="px-6 py-4">Panduan</th>
                <th className="px-4 py-4">Kategori</th>
                <th className="px-4 py-4">Status &amp; Tayang</th>
                <th className="px-4 py-4">Skor SEO</th>
                <th className="px-6 py-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EDF7]">
              {loading && guides.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[#A3AED0]">
                    <Loader2 className="w-8 h-8 animate-spin text-[#422AFB] mx-auto mb-2" />
                    Memuat katalog panduan...
                  </td>
                </tr>
              ) : filteredGuides.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[#A3AED0] text-sm">
                    <BookOpen className="w-10 h-10 text-[#A3AED0]/40 mx-auto mb-2" />
                    Tidak ada panduan yang cocok dengan filter atau pencarian saat ini.
                  </td>
                </tr>
              ) : (
                filteredGuides.map((g) => {
                  const status = resolveGuideStatus(g, todayWib);
                  const seo = evaluateGuideSeoScore({
                    title: g.title,
                    seoTitle: g.seoTitle,
                    slug: g.slug,
                    metaDescription: g.metaDescription,
                    focusKeywords: g.focusKeywords?.length ? g.focusKeywords : g.keywords.slice(0, 3),
                    contentHtml: getGuideEffectiveContentHtml(g),
                    coverImageUrl: g.coverImageUrl,
                    ctaPath: g.ctaPath,
                  });

                  return (
                    <tr key={g.id || g.slug} className="hover:bg-[#F4F7FE]/60 transition-colors">
                      <td className="px-6 py-4 max-w-md">
                        <div className="flex items-start gap-3.5">
                          <div className="w-24 aspect-[16/10] rounded-lg overflow-hidden bg-[#F4F7FE] border border-[#E9EDF7] shrink-0 flex items-center justify-center">
                            {g.coverImageUrl ? (
                              <img
                                src={g.coverImageUrl}
                                alt={g.coverImageAlt || g.title}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <BookOpen className="w-5 h-5 text-[#A3AED0]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {g.isFeatured && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFF6DA] text-[#B7791F] text-[10px] font-extrabold"
                                  title="Pilihan Utama"
                                >
                                  <Star className="w-2.5 h-2.5 fill-current" />
                                  Featured
                                </span>
                              )}
                              {g.badge && (
                                <span className="px-1.5 py-0.5 rounded bg-[#E9E3FF] text-[#422AFB] text-[10px] font-bold">
                                  {g.badge}
                                </span>
                              )}
                            </div>
                            <div className="font-bold text-sm text-[#1B2559] leading-snug mt-0.5 line-clamp-2">
                              {g.title}
                            </div>
                            <div className="text-[11px] font-mono text-[#A3AED0] truncate mt-0.5">
                              /panduan/{g.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full bg-[#F4F7FE] text-[#422AFB] text-xs font-bold">
                          {g.category}
                        </span>
                        <div className="text-[11px] text-[#A3AED0] mt-1">{g.readMinutes} mnt baca</div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        {status === 'published' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6FAF5] text-[#01B574] text-xs font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Terbit
                          </span>
                        ) : status === 'scheduled' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF6DA] text-[#B7791F] text-xs font-bold">
                            <CalendarClock className="w-3 h-3" />
                            Terjadwal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 text-xs font-bold">
                            <EyeOff className="w-3 h-3" />
                            Draft
                          </span>
                        )}
                        <div className="text-[11px] font-semibold text-[#707EAE] mt-1 tabular-nums">
                          {g.publishedAt}
                        </div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-extrabold tabular-nums ${
                            seo.score >= 85
                              ? 'bg-[#E6FAF5] text-[#018A58]'
                              : seo.score >= 65
                                ? 'bg-[#FFF6DA] text-[#B7791F]'
                                : 'bg-[#FEEFEE] text-[#EE5D50]'
                          }`}
                        >
                          {seo.score}/100
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {status === 'published' && (
                            <a
                              href={`/panduan/${encodeURIComponent(g.slug)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-lg bg-[#F4F7FE] text-[#707EAE] hover:text-[#422AFB] transition-colors"
                              title="Buka halaman publik"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditorKeepOpen(false);
                              setEditorSessionKey((n) => n + 1);
                              setEditingDraft(guideToFormValues(g));
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F7FE] hover:bg-[#E9E3FF] text-xs font-bold text-[#422AFB] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          {g.id && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteGuide(g)}
                              disabled={deletingId === g.id}
                              className="p-2 rounded-lg bg-[#FEEFEE] text-[#EE5D50] hover:bg-[#EE5D50] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                              title="Hapus panduan"
                            >
                              {deletingId === g.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
