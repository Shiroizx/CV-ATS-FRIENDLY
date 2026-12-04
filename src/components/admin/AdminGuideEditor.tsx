import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Crop,
  ExternalLink,
  ImagePlus,
  Loader2,
  Monitor,
  Plus,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  UploadCloud,
  UserCircle2,
} from 'lucide-react';
import { GUIDE_CATEGORIES, TOOL_CTA_PRESETS } from '../../data/careerGuides';
import { getJakartaDateString } from '../../lib/deviceInfo';
import { evaluateGuideSeoScore, slugifyHeadingId } from '../../lib/guideSeoCore.js';
import type { AdminGuideFormValues } from '../../lib/guideService';
import { prepareCropSourceUrl } from '../../lib/portfolioAssets';
import { readFileAsDataUrl } from '../../lib/qrExport';
import { SITE_NAME } from '../../lib/seo';
import { showError } from '../../utils/swal';
import QRImageEditorModal from '../qr-generator/QRImageEditorModal';
import GuideRichTextEditor from './GuideRichTextEditor';

interface AdminGuideEditorProps {
  initialValues: AdminGuideFormValues;
  defaultKeepOpen?: boolean;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (
    values: AdminGuideFormValues,
    options: { pendingCoverDataUrl: string | null; keepOpen: boolean }
  ) => Promise<void>;
}

function linesToArray(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function arrayToLines(items: string[]): string {
  return items.join('\n');
}

export default function AdminGuideEditor({
  initialValues,
  defaultKeepOpen = false,
  isSaving,
  onCancel,
  onSave,
}: AdminGuideEditorProps) {
  const [form, setForm] = useState<AdminGuideFormValues>(initialValues);
  const [slugTouched, setSlugTouched] = useState<boolean>(Boolean(initialValues.id || initialValues.slug));
  const [ctaLabelTouched, setCtaLabelTouched] = useState<boolean>(Boolean(initialValues.id));
  const [pendingCoverDataUrl, setPendingCoverDataUrl] = useState<string | null>(null);
  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);
  const [preparingCrop, setPreparingCrop] = useState(false);
  const [serpMode, setSerpMode] = useState<'mobile' | 'desktop'>('mobile');
  const [keepOpenAfterSave, setKeepOpenAfterSave] = useState(defaultKeepOpen);
  const [executiveText, setExecutiveText] = useState(() => arrayToLines(initialValues.executivePoints));
  const [takeawaysText, setTakeawaysText] = useState(() => arrayToLines(initialValues.keyTakeaways));
  const [keywordsText, setKeywordsText] = useState(() => arrayToLines(initialValues.keywords));
  const [showCustomSeoFields, setShowCustomSeoFields] = useState<boolean>(
    Boolean(initialValues.seoTitle || (initialValues.metaDescription && initialValues.metaDescription !== initialValues.excerpt))
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isEditing = Boolean(form.id);
  const todayWib = getJakartaDateString();

  const updateField = <K extends keyof AdminGuideFormValues>(key: K, val: AdminGuideFormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleTitleChange = (nextTitle: string) => {
    setForm((prev) => ({
      ...prev,
      title: nextTitle,
      slug: !slugTouched ? slugifyHeadingId(nextTitle) : prev.slug,
    }));
  };

  const handleExcerptChange = (nextExcerpt: string) => {
    setForm((prev) => ({
      ...prev,
      excerpt: nextExcerpt,
      metaDescription: showCustomSeoFields ? prev.metaDescription : nextExcerpt,
    }));
  };

  const handleCtaToolChange = (nextPath: string) => {
    const preset = TOOL_CTA_PRESETS.find((t) => t.path === nextPath);
    setForm((prev) => ({
      ...prev,
      ctaPath: nextPath,
      ctaLabel: !ctaLabelTouched && preset ? preset.defaultLabel : prev.ctaLabel,
    }));
  };

  const handleAuthorPresetChange = (preset: string) => {
    if (preset === 'tim_redaksi') {
      setForm((prev) => ({
        ...prev,
        author: 'Tim Redaksi FreeBuild CV',
        authorTitle: 'Tim Redaksi & Career Research',
        authorSpecialty: 'CV ATS & Strategi Rekrutmen Indonesia',
        authorBio: 'Menyusun panduan praktis berbasis standar ATS dan praktik rekrutmen modern di Indonesia.',
      }));
    } else if (form.author === 'Tim Redaksi FreeBuild CV') {
      setForm((prev) => ({
        ...prev,
        author: '',
        authorTitle: '',
        authorSpecialty: '',
        authorBio: '',
      }));
    }
  };

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      await showError('File Tidak Valid', 'Harap pilih file gambar (JPG, PNG, WebP, dll).');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCropSourceUrl(dataUrl);
    } catch {
      await showError('Gagal Membaca Gambar', 'File gambar gagal dimuat untuk dipotong.');
    }
  };

  const handleRecropExisting = async () => {
    const currentPreview = pendingCoverDataUrl || form.coverImageUrl;
    if (!currentPreview) return;
    setPreparingCrop(true);
    try {
      const safeSrc = await prepareCropSourceUrl(currentPreview);
      setCropSourceUrl(safeSrc);
    } catch {
      await showError('Gagal Memuat Foto', 'Gambar saat ini tidak dapat dibuka ke editor crop.');
    } finally {
      setPreparingCrop(false);
    }
  };

  const handleFocusKeywordChange = (index: number, val: string) => {
    setForm((prev) => {
      const next = [...prev.focusKeywords];
      while (next.length < 3) next.push('');
      next[index] = val;
      return { ...prev, focusKeywords: next };
    });
  };

  const handleFaqChange = (index: number, field: 'q' | 'a', val: string) => {
    setForm((prev) => {
      const next = [...prev.faqs];
      next[index] = { ...next[index], [field]: val };
      return { ...prev, faqs: next };
    });
  };

  const addFaqRow = () => {
    setForm((prev) => ({
      ...prev,
      faqs: [...prev.faqs, { q: '', a: '' }],
    }));
  };

  const removeFaqRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== index),
    }));
  };

  const activeCoverPreview = pendingCoverDataUrl || form.coverImageUrl;

  const seoReport = useMemo(
    () =>
      evaluateGuideSeoScore({
        title: form.title,
        seoTitle: showCustomSeoFields ? form.seoTitle : '',
        slug: form.slug,
        excerpt: form.excerpt,
        metaDescription: showCustomSeoFields ? form.metaDescription || form.excerpt : form.excerpt,
        focusKeywords: form.focusKeywords,
        contentHtml: form.contentHtml,
        coverImageUrl: form.coverImageUrl,
        coverImageDataUrl: pendingCoverDataUrl || undefined,
        ctaPath: form.ctaPath,
      }),
    [form, pendingCoverDataUrl, showCustomSeoFields]
  );

  const effectiveSerpTitle = (
    (showCustomSeoFields && form.seoTitle.trim()) ||
    form.title.trim() ||
    'Judul Panduan Karier FreeBuild CV'
  );
  const fullSerpTitle = effectiveSerpTitle.includes(SITE_NAME)
    ? effectiveSerpTitle
    : `${effectiveSerpTitle} - ${SITE_NAME}`;
  const effectiveSerpDesc =
    (showCustomSeoFields ? form.metaDescription.trim() : '') ||
    form.excerpt.trim() ||
    'Cuplikan ringkasan panduan karier yang akan tampil di hasil pencarian Google...';

  const submitForm = useCallback(async () => {
    if (isSaving) return;
    const normalizedSlug = slugifyHeadingId(form.slug || form.title);
    const cleanedPayload: AdminGuideFormValues = {
      ...form,
      slug: normalizedSlug,
      metaDescription: showCustomSeoFields
        ? form.metaDescription.trim() || form.excerpt.trim()
        : form.excerpt.trim(),
      seoTitle: showCustomSeoFields ? form.seoTitle.trim() : '',
      executivePoints: linesToArray(executiveText),
      keyTakeaways: linesToArray(takeawaysText),
      keywords: linesToArray(keywordsText),
      focusKeywords: form.focusKeywords.map((k) => k.trim()).filter(Boolean).slice(0, 3),
      faqs: form.faqs
        .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
        .filter((f) => f.q.length > 0 && f.a.length > 0),
    };
    await onSave(cleanedPayload, {
      pendingCoverDataUrl,
      keepOpen: keepOpenAfterSave,
    });
  }, [
    isSaving,
    form,
    showCustomSeoFields,
    executiveText,
    takeawaysText,
    keywordsText,
    onSave,
    pendingCoverDataUrl,
    keepOpenAfterSave,
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void submitForm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitForm]);

  const titlePct = Math.min(100, Math.round((seoReport.titleLength / seoReport.titleMax) * 100));
  const descPct = Math.min(100, Math.round((seoReport.descriptionLength / seoReport.descriptionMax) * 100));

  const gradeStyle =
    seoReport.grade === 'sangat_optimal'
      ? { badge: 'bg-[#E6FAF5] text-[#018A58] border-[#A7F3D0]', label: 'SANGAT OPTIMAL', ring: 'border-[#01B574] text-[#018A58]' }
      : seoReport.grade === 'baik'
        ? { badge: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]', label: 'BAIK', ring: 'border-[#422AFB] text-[#422AFB]' }
        : seoReport.grade === 'cukup'
          ? { badge: 'bg-[#FFF6DA] text-[#B7791F] border-[#FDE68A]', label: 'CUKUP', ring: 'border-[#FFB547] text-[#B7791F]' }
          : { badge: 'bg-[#FEEFEE] text-[#EE5D50] border-[#FECACA]', label: 'PERLU PERBAIKAN', ring: 'border-[#EE5D50] text-[#EE5D50]' };

  const isScheduledFuture = form.isPublished && form.publishedAt > todayWib;
  const authorPresetValue = form.author === 'Tim Redaksi FreeBuild CV' ? 'tim_redaksi' : 'custom';

  return (
    <div className="space-y-5 pb-28 animate-fadeIn">
      {/* Header Breadcrumb Editor */}
      <div className="bg-white rounded-[20px] px-5 py-4 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9EDF7] bg-[#F4F7FE] text-xs font-bold text-[#1B2559] hover:bg-[#E9EDF7] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Katalog Panduan
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-[#1B2559] truncate">
              {isEditing ? `Edit Panduan: ${form.title || 'Tanpa Judul'}` : 'Buat Panduan Karier Baru'}
            </h2>
            <p className="text-[11.5px] font-mono text-[#707EAE] truncate">
              /panduan/{form.slug || 'url-slug-panduan'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isScheduledFuture ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFF6DA] text-[#B7791F]">
              Terjadwal ({form.publishedAt} WIB)
            </span>
          ) : form.isPublished ? (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E6FAF5] text-[#018A58]">
              Aktif / Terbit
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-zinc-100 text-zinc-600">
              Draft Internal
            </span>
          )}
        </div>
      </div>

      {/* 2-Column Layout mirroring reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-4 space-y-5">
          {/* Card 1: Foto Sampul 16:10 WebP */}
          <div className="bg-white rounded-[20px] p-5 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1B2559]">
                <span className="w-7 h-7 rounded-lg bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
                  <ImagePlus className="w-4 h-4" />
                </span>
                Foto Sampul (16:10)
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F4F7FE] text-[10.5px] font-bold text-[#422AFB]">
                {pendingCoverDataUrl ? 'Siap Unggah (.webp)' : 'Landscape 16:10 · WebP'}
              </span>
            </div>

            <div className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-[#E9EDF7] bg-[#F4F7FE] relative flex items-center justify-center">
              {activeCoverPreview ? (
                <img
                  src={activeCoverPreview}
                  alt={form.coverImageAlt || form.title || 'Pratinjau foto sampul panduan'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center px-4">
                  <UploadCloud className="w-8 h-8 text-[#A3AED0] mx-auto mb-1.5" />
                  <p className="text-xs font-bold text-[#1B2559]">Belum Ada Foto Sampul</p>
                  <p className="text-[11px] text-[#707EAE] mt-0.5">
                    Otomatis crop 16:10 &amp; konversi ke format WebP.
                  </p>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="hidden"
            />

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#422AFB] hover:bg-[#3311DB] text-white text-xs font-bold tracking-wide shadow-[0_8px_20px_-6px_rgba(66,42,251,0.45)] transition-all cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" />
                Ganti Foto &amp; Crop (Auto WebP)
              </button>

              {activeCoverPreview && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRecropExisting}
                    disabled={preparingCrop}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#E9EDF7] bg-[#F4F7FE]/70 hover:bg-[#E9EDF7] text-xs font-bold text-[#1B2559] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {preparingCrop ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crop className="w-3.5 h-3.5 text-[#422AFB]" />}
                    Sesuaikan Framing Saat Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingCoverDataUrl(null);
                      updateField('coverImageUrl', '');
                    }}
                    className="p-2 rounded-xl border border-[#FEEFEE] bg-[#FEEFEE] text-[#EE5D50] hover:bg-[#EE5D50] hover:text-white transition-colors cursor-pointer"
                    title="Hapus Foto Sampul"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <label className="block text-[11.5px] font-bold text-[#1B2559] mb-1">
                  Teks Alt Gambar (SEO &amp; Aksesibilitas)
                </label>
                <input
                  type="text"
                  value={form.coverImageAlt}
                  onChange={(e) => updateField('coverImageAlt', e.target.value)}
                  placeholder="Cth: Ilustrasi penyusunan CV ATS satu kolom"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#1B2559] mb-1">
                  Keterangan / Caption Foto
                </label>
                <input
                  type="text"
                  value={form.coverImageCaption}
                  onChange={(e) => updateField('coverImageCaption', e.target.value)}
                  placeholder="Cth: Tata letak bersih memaksimalkan skor parser ATS"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Identitas Penulis */}
          <div className="bg-white rounded-[20px] p-5 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1B2559]">
              <span className="w-7 h-7 rounded-lg bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
                <UserCircle2 className="w-4 h-4" />
              </span>
              Identitas Penulis
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#707EAE] mb-1">
                Pilih Preset Penulis
              </label>
              <select
                value={authorPresetValue}
                onChange={(e) => handleAuthorPresetChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              >
                <option value="tim_redaksi">Tim Redaksi FreeBuild CV (Default)</option>
                <option value="custom">Penulis / Kontributor Kustom</option>
              </select>
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#1B2559] mb-1">
                Nama Penulis <span className="text-[#EE5D50]">*</span>
              </label>
              <input
                type="text"
                value={form.author}
                onChange={(e) => updateField('author', e.target.value)}
                placeholder="Nama penulis atau tim redaksi"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#707EAE] mb-1">
                Jabatan / Peran
              </label>
              <input
                type="text"
                value={form.authorTitle}
                onChange={(e) => updateField('authorTitle', e.target.value)}
                placeholder="Cth: Career Strategist & ATS Reviewer"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#707EAE] mb-1">
                Spesialisasi / Keahlian
              </label>
              <input
                type="text"
                value={form.authorSpecialty}
                onChange={(e) => updateField('authorSpecialty', e.target.value)}
                placeholder="Cth: Penyusunan CV & Portofolio Karier"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#707EAE] mb-1">
                Biografi Singkat Penulis
              </label>
              <textarea
                rows={3}
                value={form.authorBio}
                onChange={(e) => updateField('authorBio', e.target.value)}
                placeholder="Profil singkat pengalaman penulis yang tampil di akhir panduan..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB] resize-none"
              />
            </div>
          </div>

          {/* Card 3: Visibilitas & Penjadwalan */}
          <div className="bg-white rounded-[20px] p-5 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#1B2559]">
              <span className="w-7 h-7 rounded-lg bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              Visibilitas &amp; Penjadwalan
            </div>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#E9EDF7] bg-[#F4F7FE]/60 cursor-pointer hover:border-[#422AFB]/50 transition-colors">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => updateField('isPublished', e.target.checked)}
                className="mt-0.5 rounded border-[#CBD5E1] accent-[#422AFB]"
              />
              <div>
                <div className="text-xs font-bold text-[#1B2559]">Status Publikasi (Aktif / Terbit)</div>
                <div className="text-[11px] text-[#707EAE] mt-0.5">
                  Jika dicentang, panduan tayang di halaman /panduan dan sitemap.xml sesuai tanggal tayang.
                </div>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#E9EDF7] bg-[#F4F7FE]/60 cursor-pointer hover:border-[#422AFB]/50 transition-colors">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => updateField('isFeatured', e.target.checked)}
                className="mt-0.5 rounded border-[#CBD5E1] accent-[#422AFB]"
              />
              <div>
                <div className="text-xs font-bold text-[#1B2559]">Jadikan Pilihan Utama (Featured)</div>
                <div className="text-[11px] text-[#707EAE] mt-0.5">
                  Menampilkan panduan di kartu sorotan teratas halaman /panduan dan Beranda.
                </div>
              </div>
            </label>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11.5px] font-bold text-[#1B2559] mb-1">
                  Waktu Baca (Menit)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={form.readMinutes}
                  onChange={(e) => updateField('readMinutes', Math.max(1, Number(e.target.value) || 5))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-[#1B2559] mb-1">
                  Urutan Tampilan
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.displayOrder}
                  onChange={(e) => updateField('displayOrder', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-bold text-[#1B2559] mb-1">
                Tanggal Tayang (WIB)
              </label>
              <input
                type="date"
                value={form.publishedAt}
                onChange={(e) => updateField('publishedAt', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
              {isScheduledFuture && (
                <p className="text-[11px] font-semibold text-[#B7791F] mt-1">
                  Akan tayang otomatis ke publik pada {form.publishedAt} pukul 00:00 WIB.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-8 space-y-5">
          {/* Card 4: Core Information & Related Tool CTA */}
          <div className="bg-white rounded-[20px] p-5 sm:p-6 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-4">
            <div>
              <label className="block text-[11.5px] font-extrabold uppercase tracking-wider text-[#1B2559] mb-1.5">
                Judul Panduan <span className="text-[#EE5D50]">*</span>
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Cth: Panduan Lengkap Cara Membuat CV ATS Friendly 2026"
                className="w-full px-4 py-3 rounded-xl border border-[#E2E8F0] text-base font-bold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#1B2559]">
                    URL Slug <span className="text-[#EE5D50]">*</span>
                  </label>
                  {slugTouched && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlugTouched(false);
                        updateField('slug', slugifyHeadingId(form.title));
                      }}
                      className="text-[11px] font-bold text-[#422AFB] hover:underline cursor-pointer"
                    >
                      Sinkron dari Judul
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    updateField('slug', slugifyHeadingId(e.target.value));
                  }}
                  placeholder="cara-membuat-cv-ats-friendly"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-extrabold uppercase tracking-wider text-[#1B2559] mb-1.5">
                  Kategori Utama <span className="text-[#EE5D50]">*</span>
                </label>
                <select
                  value={form.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                >
                  {GUIDE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-extrabold uppercase tracking-wider text-[#1B2559] mb-1.5">
                Badge / Pill Khusus
              </label>
              <input
                type="text"
                value={form.badge}
                onChange={(e) => updateField('badge', e.target.value)}
                placeholder="Cth: Populer, ATS Verified, Terbaru"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div className="pt-1 space-y-2.5">
              <div>
                <label className="block text-[11.5px] font-extrabold uppercase tracking-wider text-[#422AFB] mb-1">
                  Alat Bantu FreeBuild CV Terkait (CTA Penutup)
                </label>
                <p className="text-[11px] text-[#707EAE] mb-2">
                  Pilih fitur FreeBuild CV yang akan direkomendasikan di banner penutup halaman detail panduan ini.
                </p>
                <select
                  value={form.ctaPath}
                  onChange={(e) => handleCtaToolChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                >
                  {TOOL_CTA_PRESETS.map((tool) => (
                    <option key={tool.path} value={tool.path}>
                      [{tool.name}] {tool.description} ({tool.path})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#707EAE] mb-1">
                  Label Tombol CTA
                </label>
                <input
                  type="text"
                  value={form.ctaLabel}
                  onChange={(e) => {
                    setCtaLabelTouched(true);
                    updateField('ctaLabel', e.target.value);
                  }}
                  placeholder="Cth: Buat CV ATS Gratis Sekarang"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-extrabold uppercase tracking-wider text-[#1B2559] mb-1">
                Ringkasan Singkat / Abstrak Panduan <span className="text-[#EE5D50]">*</span>
              </label>
              <p className="text-[11px] text-[#707EAE] mb-1.5">
                Cuplikan 1–3 kalimat yang tampil di kartu katalog publik dan deskripsi meta Google SEO.
              </p>
              <textarea
                rows={3}
                value={form.excerpt}
                onChange={(e) => handleExcerptChange(e.target.value)}
                placeholder="Tuliskan ringkasan padat 120–160 karakter agar optimal di Google Search..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-xs leading-relaxed text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div className="pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#707EAE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCustomSeoFields}
                  onChange={(e) => setShowCustomSeoFields(e.target.checked)}
                  className="rounded border-zinc-300 text-[#422AFB]"
                />
                Bedakan Judul &amp; Meta Description khusus Google Search (opsional)
              </label>
              {showCustomSeoFields && (
                <div className="mt-3 grid grid-cols-1 gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                  <div>
                    <label className="block text-[11px] font-bold text-[#1B2559] mb-1">
                      Custom SEO Title (tanpa akhiran "- FreeBuild CV")
                    </label>
                    <input
                      type="text"
                      value={form.seoTitle}
                      onChange={(e) => updateField('seoTitle', e.target.value)}
                      placeholder="Kosongkan untuk mengikuti Judul Panduan utama"
                      className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#1B2559]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#1B2559] mb-1">
                      Custom Meta Description
                    </label>
                    <textarea
                      rows={2}
                      value={form.metaDescription}
                      onChange={(e) => updateField('metaDescription', e.target.value)}
                      placeholder="Deskripsi khusus untuk snippet Google..."
                      className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#1B2559]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Card 5: Google Search Snippet & SEO Assistant (Live Engine) */}
          <div className="bg-white rounded-[20px] p-5 sm:p-6 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-xl bg-[#F4F7FE] text-[#422AFB]">
                    <Search className="w-3.5 h-3.5" />
                  </span>
                  <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#1B2559]">
                    Google Search Snippet &amp; SEO Assistant
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#E6FAF5] text-[#018A58]">
                    LIVE ENGINE
                  </span>
                </div>
                <p className="text-[11.5px] text-[#707EAE] mt-0.5">
                  Simulasi nyata tampilan panduan di Google &amp; audit skor optimasi secara real-time.
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-[#E9EDF7] bg-[#F4F7FE] p-1">
                <button
                  type="button"
                  onClick={() => setSerpMode('mobile')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    serpMode === 'mobile'
                      ? 'bg-[#422AFB] text-white shadow-xs'
                      : 'text-[#707EAE] hover:text-[#1B2559]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Mobile View
                </button>
                <button
                  type="button"
                  onClick={() => setSerpMode('desktop')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    serpMode === 'desktop'
                      ? 'bg-[#422AFB] text-white shadow-xs'
                      : 'text-[#707EAE] hover:text-[#1B2559]'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Desktop View
                </button>
              </div>
            </div>

            {/* Focus Keywords 3 columns */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#422AFB]">
                  Kata Kunci Sasaran / Focus Keywords
                </span>
                <span className="text-[11px] text-[#707EAE]">
                  Sistem menguji keberadaan 3 kata kunci di Judul, Slug, dan Ringkasan
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { label: 'Kata Kunci 1 (Primer)', tag: 'UTAMA', tagCls: 'bg-[#E9E3FF] text-[#422AFB]', ph: 'Cth: CV ATS' },
                  { label: 'Kata Kunci 2 (Sekunder)', tag: 'SEKUNDER', tagCls: 'bg-[#EFF6FF] text-[#1D4ED8]', ph: 'Cth: Surat Lamaran' },
                  { label: 'Kata Kunci 3 (Tersier)', tag: 'LONG-TAIL', tagCls: 'bg-[#E6FAF5] text-[#018A58]', ph: 'Cth: Fresh Graduate' },
                ].map((slot, idx) => (
                  <div key={slot.label}>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-[11px] font-bold text-[#1B2559]">{slot.label}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${slot.tagCls}`}>
                        {slot.tag}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={form.focusKeywords[idx] || ''}
                      onChange={(e) => handleFocusKeywordChange(idx, e.target.value)}
                      placeholder={slot.ph}
                      className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* SERP Snippet Card */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#707EAE]">
                <span>Pratinjau Hasil Pencarian Google (Snippet SERP)</span>
                <span>{serpMode === 'mobile' ? 'Tampilan Mobile' : 'Tampilan Desktop'}</span>
              </div>
              <div
                className={`rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs transition-all ${
                  serpMode === 'mobile' ? 'max-w-[390px]' : 'w-full'
                }`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="w-6 h-6 rounded-full bg-[#422AFB] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                    FB
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-zinc-900 leading-tight">
                      FreeBuild CV
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      https://www.freebuildcv.tech › panduan › {form.slug || 'url-panduan'}
                    </div>
                  </div>
                </div>
                <div className="text-[17px] leading-snug font-medium text-[#1a0dab] break-words">
                  {fullSerpTitle}
                </div>
                <p className="text-[13px] leading-relaxed text-[#4d5156] mt-1 line-clamp-3">
                  {effectiveSerpDesc}
                </p>
              </div>
            </div>

            {/* 2 Progress Bars: Title & Meta Length */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#1B2559]">
                  <span>Panjang Judul Google:</span>
                  <span className="tabular-nums">
                    {seoReport.titleLength} / {seoReport.titleMax}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E9EDF7] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      seoReport.titleLength >= 40 && seoReport.titleLength <= 60
                        ? 'bg-[#01B574]'
                        : seoReport.titleLength > 60
                          ? 'bg-[#EE5D50]'
                          : 'bg-[#FFB547]'
                    }`}
                    style={{ width: `${titlePct}%` }}
                  />
                </div>
                <p className="text-[11px] font-semibold text-[#707EAE]">
                  {seoReport.titleLength >= 40 && seoReport.titleLength <= 60
                    ? 'Panjang judul sangat ideal untuk SERP Google.'
                    : seoReport.titleLength > 60
                      ? 'Judul melebihi 60 karakter, berisiko terpotong di hasil Google.'
                      : 'Disarankan 40–60 karakter agar optimal.'}
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E2E8F0] bg-white space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#1B2559]">
                  <span>Panjang Cuplikan Meta:</span>
                  <span className="tabular-nums">
                    {seoReport.descriptionLength} / {seoReport.descriptionMax}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E9EDF7] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      seoReport.descriptionLength >= 120 && seoReport.descriptionLength <= 160
                        ? 'bg-[#01B574]'
                        : seoReport.descriptionLength > 160
                          ? 'bg-[#EE5D50]'
                          : 'bg-[#FFB547]'
                    }`}
                    style={{ width: `${descPct}%` }}
                  />
                </div>
                <p className="text-[11px] font-semibold text-[#707EAE]">
                  {seoReport.descriptionLength >= 120 && seoReport.descriptionLength <= 160
                    ? 'Panjang ringkasan meta sangat ideal.'
                    : seoReport.descriptionLength > 160
                      ? 'Ringkasan terlalu panjang (> 160 karakter), berisiko terpotong.'
                      : 'Disarankan 120–160 karakter agar informatif di SERP.'}
                </p>
              </div>
            </div>

            {/* Score Banner + 8 Indicators */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 bg-white flex flex-col items-center justify-center shrink-0 ${gradeStyle.ring}`}
                  >
                    <span className="text-xl font-extrabold leading-none tabular-nums">
                      {seoReport.score}
                    </span>
                    <span className="text-[9.5px] font-bold opacity-75">/ 100</span>
                  </div>
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#707EAE]">
                      Skor Kualitas SEO
                    </div>
                    <div className="text-sm font-extrabold text-[#1B2559]">
                      {seoReport.score >= 85
                        ? 'Panduan Siap Bersaing di Halaman 1 Google'
                        : seoReport.score >= 70
                          ? 'Sudah Baik — Lengkapi Poin Berikut untuk Nilai Maksimal'
                          : 'Lengkapi Kata Kunci, Foto Sampul, & Kedalaman Naskah'}
                    </div>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full border text-[11px] font-extrabold ${gradeStyle.badge}`}>
                  {gradeStyle.label}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {seoReport.indicators.map((ind) => (
                  <div
                    key={ind.id}
                    className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl border text-xs ${
                      ind.passed
                        ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                        : 'bg-white border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    {ind.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <CircleAlert className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold">
                        {ind.label} ({ind.points}/{ind.maxPoints})
                      </div>
                      <div className="text-[11px] opacity-90 leading-snug mt-0.5">
                        {ind.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Card 6: Studio Redaksi WYSIWYG */}
          <div className="bg-white rounded-[20px] p-5 sm:p-6 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#1B2559]">
                  Studio Redaksi: Ulasan Lengkap Panduan
                </h3>
                <p className="text-[11.5px] text-[#707EAE] mt-0.5">
                  Editor visual lengkap untuk menulis subbab (H2/H3), daftar poin, kutipan narasumber, dan tautan internal.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10.5px] font-extrabold bg-[#E6FAF5] text-[#018A58]">
                WYSIWYG LIVE
              </span>
            </div>

            <GuideRichTextEditor
              value={form.contentHtml}
              onChange={(html) => updateField('contentHtml', html)}
            />
          </div>

          {/* Card 7: Poin Eksekutif, Tags & FAQ Schema */}
          <div className="bg-white rounded-[20px] p-5 sm:p-6 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] space-y-5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#422AFB]">
              Poin Eksekutif, FAQ &amp; Optimasi SEO
            </div>

            <div>
              <label className="block text-xs font-bold text-[#1B2559] mb-1">
                Poin Kunci Ringkasan Eksekutif (1 baris per poin)
              </label>
              <p className="text-[11px] text-[#707EAE] mb-1.5">
                Poin-poin ini tampil di kotak sorotan khusus pada bagian atas halaman detail baca panduan.
              </p>
              <textarea
                rows={3}
                value={executiveText}
                onChange={(e) => setExecutiveText(e.target.value)}
                placeholder={'Gunakan format PDF satu kolom tanpa tabel bertingkat\nSertakan angka pencapaian kuantitatif di setiap pengalaman kerja'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#1B2559] mb-1">
                  Poin Utama / Takeaways (1 baris per poin)
                </label>
                <textarea
                  rows={3}
                  value={takeawaysText}
                  onChange={(e) => setTakeawaysText(e.target.value)}
                  placeholder={'Checklist bebas typo\nGunakan font standar seperti Inter atau Arial'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1B2559] mb-1">
                  Kata Kunci SEO / Tags (1 baris per tag)
                </label>
                <textarea
                  rows={3}
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder={'cv ats friendly\ncara membuat cv\nlamaran kerja fresh graduate'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] font-mono text-xs text-[#1B2559] focus:outline-none focus:border-[#422AFB]"
                />
              </div>
            </div>

            {/* FAQ Schema Builder */}
            <div className="space-y-3 pt-2 border-t border-[#E9EDF7]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#1B2559]">
                    Pertanyaan Umum (Schema JSON-LD FAQPage)
                  </h4>
                  <p className="text-[11px] text-[#707EAE]">
                    Menghasilkan struktur Rich Result FAQ Google dan akordeon Tanya Jawab di akhir panduan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFaqRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F7FE] text-xs font-bold text-[#422AFB] hover:bg-[#E9E3FF] transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah FAQ
                </button>
              </div>

              {form.faqs.length === 0 ? (
                <p className="text-xs text-[#A3AED0] italic">
                  Belum ada FAQ. Klik "Tambah FAQ" untuk menambahkan tanya jawab SEO.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {form.faqs.map((faq, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-[#707EAE]">
                          FAQ #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFaqRow(idx)}
                          className="text-[#EE5D50] hover:underline text-[11px] font-bold cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                      <input
                        type="text"
                        value={faq.q}
                        onChange={(e) => handleFaqChange(idx, 'q', e.target.value)}
                        placeholder="Pertanyaan yang sering ditanyakan pembaca..."
                        className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs font-semibold text-[#1B2559]"
                      />
                      <textarea
                        rows={2}
                        value={faq.a}
                        onChange={(e) => handleFaqChange(idx, 'a', e.target.value)}
                        placeholder="Jawaban ringkas & akurat..."
                        className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#1B2559]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Bottom Action Bar — Horizon UI */}
      <div className="sticky bottom-4 z-30">
        <div className="max-w-5xl mx-auto rounded-[20px] bg-white/95 backdrop-blur-md text-[#1B2559] px-4 sm:px-5 py-3.5 shadow-[0_18px_40px_4px_rgba(66,42,251,0.14)] border border-[#E9EDF7] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3">
            <span className="hidden sm:inline-flex w-9 h-9 rounded-xl bg-[#F4F7FE] text-[#422AFB] items-center justify-center shrink-0">
              <Save className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#1B2559] truncate max-w-[260px] sm:max-w-[340px]">
                {isEditing ? `Perbarui Panduan: ${form.title || 'Tanpa Judul'}` : `Draf Baru: ${form.title || 'Panduan Baru'}`}
              </div>
              <div className="text-[11px] text-[#707EAE]">
                Tekan tombol Simpan atau pintasan{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[#F4F7FE] border border-[#E9EDF7] font-mono text-[10px] font-bold text-[#422AFB]">
                  Ctrl + S
                </kbd>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#707EAE] hover:text-[#1B2559] cursor-pointer">
              <input
                type="checkbox"
                checked={keepOpenAfterSave}
                onChange={(e) => setKeepOpenAfterSave(e.target.checked)}
                className="rounded border-[#CBD5E1] accent-[#422AFB]"
              />
              Tetap di halaman ini
            </label>

            {isEditing && form.slug && (
              <a
                href={`/panduan/${encodeURIComponent(form.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F7FE] hover:bg-[#E9EDF7] text-xs font-bold text-[#422AFB] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Live Web
              </a>
            )}

            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="px-3.5 py-2 rounded-xl bg-[#F4F7FE] hover:bg-[#E9EDF7] text-xs font-bold text-[#707EAE] hover:text-[#1B2559] transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>

            <button
              type="button"
              onClick={() => void submitForm()}
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#422AFB] hover:bg-[#3311DB] text-white text-xs font-bold tracking-wide shadow-[0_8px_20px_-6px_rgba(66,42,251,0.45)] transition-all cursor-pointer disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {isEditing ? 'Simpan Perubahan' : 'Terbitkan Panduan'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Cropper 16:10 Auto-WebP */}
      {cropSourceUrl && (
        <QRImageEditorModal
          imageUrl={cropSourceUrl}
          aspectRatio={16 / 10}
          cropShape="rounded"
          squareCrop={false}
          targetLabel="Crop Foto Sampul Panduan (16:10)"
          styleLabel="Panduan WebP"
          ratioLabel="16:10"
          recommendedSizeText="Output wajib WebP · 1200x750px (~<= 380 KB)"
          outputFormat="webp"
          webpOnly
          maxSide={1200}
          maxChars={520000}
          onClose={() => setCropSourceUrl(null)}
          onSave={(processedWebpDataUrl) => {
            setPendingCoverDataUrl(processedWebpDataUrl);
            setCropSourceUrl(null);
          }}
        />
      )}
    </div>
  );
}
