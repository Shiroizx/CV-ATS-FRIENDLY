import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  FolderKanban,
  Loader2,
  Plus,
  QrCode,
  Search,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getUserResumes, type SavedResume } from '../lib/resumeService';
import { getUserQRCodes } from '../lib/qrService';
import { getRemainingDownloads, type DownloadCreditInfo } from '../lib/downloadCredit';
import type { SavedQRCode } from '../types/qrGenerator';
import { showError } from '../utils/swal';
import ResumeHistoryTab from '../components/history/ResumeHistoryTab';

const QrHistoryTab = lazy(() => import('../components/history/QrHistoryTab'));

type HistoryTab = 'cv' | 'qr';

interface CategoryOption {
  value: string;
  label: string;
}

const CV_CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'all', label: 'Semua Kategori' },
  { value: 'ats_builder', label: 'ATS Friendly' },
  { value: 'creative_management', label: 'Creative Management' },
  { value: 'portfolio', label: 'Portfolio' },
];

const QR_CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'all', label: 'Semua Kategori' },
  { value: 'vcard', label: 'vCard' },
  { value: 'business', label: 'Halaman Bisnis' },
  { value: 'url', label: 'URL Situs Web' },
];

const LIQUID_PILL_INITIAL = {
  scaleX: 1,
  scaleY: 1,
};

const LIQUID_PILL_STRETCH = {
  scaleX: [1, 1.14, 1],
  scaleY: [1, 0.9, 1],
};

const LIQUID_PILL_TRANSITION = {
  layout: {
    type: 'spring' as const,
    stiffness: 380,
    damping: 24,
    mass: 0.9,
  },
  scaleX: {
    duration: 0.4,
    times: [0, 0.42, 1],
    ease: [0.22, 1, 0.36, 1] as const,
  },
  scaleY: {
    duration: 0.4,
    times: [0, 0.42, 1],
    ease: [0.22, 1, 0.36, 1] as const,
  },
};

const LIQUID_PILL_REDUCED_TRANSITION = {
  layout: {
    duration: 0.15,
  },
};

interface MyResumesPageProps {
  defaultTab?: HistoryTab;
}

export default function MyResumesPage({ defaultTab = 'cv' }: MyResumesPageProps) {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTab = searchParams.get('tab');
  const activeTab: HistoryTab =
    paramTab === 'qr' ? 'qr' : paramTab === 'cv' ? 'cv' : defaultTab;

  const [resumes, setResumes] = useState<SavedResume[]>([]);
  const [resumeLoading, setResumeLoading] = useState(true);

  const [qrItems, setQrItems] = useState<SavedQRCode[]>([]);
  const [qrLoading, setQrLoading] = useState(true);
  const [qrError, setQrError] = useState<string | null>(null);

  const [creditInfo, setCreditInfo] = useState<DownloadCreditInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [hasSwitchedTab, setHasSwitchedTab] = useState(false);

  const fetchAllHistory = useCallback(async () => {
    setResumeLoading(true);
    setQrLoading(true);
    setQrError(null);

    const [resumeRes, qrRes, creditRes] = await Promise.all([
      getUserResumes(),
      getUserQRCodes(),
      getRemainingDownloads(true),
    ]);

    if (resumeRes.error) {
      void showError('Error', 'Gagal memuat riwayat CV');
    } else if (resumeRes.data) {
      setResumes(resumeRes.data);
    }
    setResumeLoading(false);

    if (qrRes.error) {
      setQrError(qrRes.error.message);
    } else {
      setQrItems(qrRes.data || []);
    }
    setQrLoading(false);

    setCreditInfo(creditRes);
  }, []);

  const fetchQRsOnly = useCallback(async () => {
    setQrLoading(true);
    setQrError(null);
    const { data, error } = await getUserQRCodes();
    if (error) {
      setQrError(error.message);
    } else {
      setQrItems(data || []);
    }
    setQrLoading(false);
  }, []);

  useEffect(() => {
    document.title = 'Riwayat CV & QR Code - FreeBuild CV';
    if (!user) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void fetchAllHistory();
    });
    return () => {
      cancelled = true;
    };
  }, [user, fetchAllHistory]);

  const handleTabChange = (nextTab: HistoryTab) => {
    if (nextTab === activeTab) return;
    setHasSwitchedTab(true);
    setSearchQuery('');
    setCategoryFilter('all');
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
  };

  const filteredResumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resumes.filter((item) => {
      if (categoryFilter !== 'all' && item.template_type !== categoryFilter) return false;
      if (q && !item.resume_name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [resumes, categoryFilter, searchQuery]);

  const filteredQrItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return qrItems.filter((item) => {
      if (categoryFilter !== 'all' && item.qr_type !== categoryFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.short_code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [qrItems, categoryFilter, searchQuery]);

  const activeQrCount = useMemo(
    () => qrItems.filter((item) => item.is_active !== false).length,
    [qrItems]
  );

  const totalQrScans = useMemo(
    () => qrItems.reduce((sum, item) => sum + (item.scan_count || 0), 0),
    [qrItems]
  );

  const atsCount = useMemo(
    () => resumes.filter((r) => r.template_type === 'ats_builder').length,
    [resumes]
  );

  const portfolioCount = useMemo(
    () => resumes.filter((r) => r.template_type === 'portfolio').length,
    [resumes]
  );

  const hasActiveFilter = Boolean(searchQuery.trim() || categoryFilter !== 'all');
  const categoryOptions =
    activeTab === 'qr' ? QR_CATEGORY_OPTIONS : CV_CATEGORY_OPTIONS;

  const creditStatusBadge = !creditInfo
    ? { label: 'Memuat', cls: 'bg-[#f4f2ff] text-[#777589]' }
    : creditInfo.remaining === 0
      ? { label: 'Limit Habis', cls: 'bg-[#ffdad6] text-[#93000a]' }
      : creditInfo.remaining <= 2
        ? { label: 'Hampir Habis', cls: 'bg-amber-50 text-amber-800' }
        : { label: 'Tersedia', cls: 'bg-[#E6FAF5] text-[#006d44]' };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#fbf8ff] font-['DM_Sans',sans-serif] flex items-center justify-center p-4">
        <div className="text-center bg-white p-8 sm:p-10 rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.12)] max-w-md w-full">
          <div className="w-16 h-16 rounded-[20px] bg-[#ececff] text-[#4318ff] flex items-center justify-center mx-auto mb-5">
            <FolderKanban className="w-8 h-8" />
          </div>
          <h2 className="font-['Plus_Jakarta_Sans',sans-serif] text-2xl font-bold text-[#0b164a] mb-2">
            Akses Ditolak
          </h2>
          <p className="text-sm text-[#777589] mb-6">
            Silakan login untuk melihat riwayat CV dan QR Code Anda.
          </p>
          <Link
            to="/login"
            className="inline-block px-7 py-3 bg-[#4318ff] hover:bg-[#3311db] text-white rounded-full font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold shadow-[0_10px_24px_rgba(67,24,255,0.22)] transition-all"
          >
            Login Sekarang
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#fbf8ff] font-['DM_Sans',sans-serif] text-[#0b164a] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-[1360px] mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
          <div>
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold uppercase tracking-widest text-[#777589]">
              Pages / Riwayat Dokumen
            </p>
            <h1 className="font-['Plus_Jakarta_Sans',sans-serif] text-3xl sm:text-[34px] font-extrabold text-[#0b164a] tracking-tight mt-1">
              Riwayat CV &amp; QR Code
            </h1>
            <p className="text-[#777589] text-sm sm:text-[15px] mt-1.5">
              Kelola, edit, hapus massal, dan unduh ulang CV, Portfolio, maupun QR Code Anda di satu tempat.
            </p>
          </div>

          <Link
            to={activeTab === 'qr' ? '/qr-generator' : '/cv-builder'}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#4318ff] hover:bg-[#3311db] text-white font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold shadow-[0_12px_24px_rgba(67,24,255,0.24)] transition-all shrink-0"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'qr' ? 'Buat QR Baru' : 'Buat CV Baru'}
          </Link>
        </div>

        {/* 4 Horizon Bento KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-8">
          <Link
            to="/download-history"
            className="group bg-white rounded-[22px] p-5 shadow-[0px_18px_40px_rgba(112,144,176,0.10)] hover:shadow-[0px_22px_46px_rgba(112,144,176,0.16)] transition-all flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-[16px] bg-[#ececff] text-[#4318ff] flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold uppercase tracking-wider text-[#777589]">
                Sisa Kredit Unduh
              </p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-2xl font-extrabold text-[#0b164a] leading-none">
                  {creditInfo ? `${creditInfo.remaining}/${creditInfo.max}` : '—'}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${creditStatusBadge.cls}`}
                >
                  {creditStatusBadge.label}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4318ff] mt-1 group-hover:translate-x-0.5 transition-transform">
                Riwayat unduhan <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => handleTabChange('cv')}
            className="text-left bg-white rounded-[22px] p-5 shadow-[0px_18px_40px_rgba(112,144,176,0.10)] hover:shadow-[0px_22px_46px_rgba(112,144,176,0.16)] transition-all flex items-center gap-4 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-[16px] bg-[#f3ebff] text-[#6d28d9] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold uppercase tracking-wider text-[#777589]">
                Total CV &amp; Portfolio
              </p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-2xl font-extrabold text-[#0b164a] leading-none">
                  {resumeLoading ? '…' : resumes.length}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#f4f2ff] text-[#464557] text-[10px] font-bold">
                  {resumeLoading ? 'Memuat' : `${atsCount} ATS • ${portfolioCount} Port`}
                </span>
              </div>
              <span className="block text-[11px] font-medium text-[#777589] mt-1">
                Tersimpan di akun
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('qr')}
            className="text-left bg-white rounded-[22px] p-5 shadow-[0px_18px_40px_rgba(112,144,176,0.10)] hover:shadow-[0px_22px_46px_rgba(112,144,176,0.16)] transition-all flex items-center gap-4 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-[16px] bg-[#E6FAF5] text-[#006d44] flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold uppercase tracking-wider text-[#777589]">
                QR Code Aktif
              </p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-2xl font-extrabold text-[#0b164a] leading-none">
                  {qrLoading ? '…' : activeQrCount}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#E6FAF5] text-[#006d44] text-[10px] font-bold">
                  {qrLoading ? 'Memuat' : `${qrItems.length} Total`}
                </span>
              </div>
              <span className="block text-[11px] font-medium text-[#777589] mt-1">
                Siap dipindai &amp; diunduh
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange('qr')}
            className="text-left bg-white rounded-[22px] p-5 shadow-[0px_18px_40px_rgba(112,144,176,0.10)] hover:shadow-[0px_22px_46px_rgba(112,144,176,0.16)] transition-all flex items-center gap-4 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-[16px] bg-[#e0f2fe] text-[#0369a1] flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold uppercase tracking-wider text-[#777589]">
                Total Scan QR
              </p>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-2xl font-extrabold text-[#0b164a] leading-none">
                  {qrLoading ? '…' : totalQrScans.toLocaleString('id-ID')}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#e0f2fe] text-[#0369a1] text-[10px] font-bold">
                  Akumulasi
                </span>
              </div>
              <span className="block text-[11px] font-medium text-[#777589] mt-1">
                Kunjungan via QR Code
              </span>
            </div>
          </button>
        </div>

        {/* Segmented Tab Bar + Category & Search Toolbar */}
        <div className="mt-8 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <LayoutGroup id="history-segmented-tabs">
            <div
              role="tablist"
              aria-label="Pilih kategori riwayat"
              className="relative inline-flex items-center p-1.5 rounded-full bg-white shadow-[0_12px_30px_rgba(112,144,176,0.12)] gap-1 self-start"
            >
              {(
                [
                  {
                    id: 'cv' as const,
                    label: 'CV & Portfolio',
                    count: resumeLoading ? '…' : resumes.length,
                    Icon: FileText,
                  },
                  {
                    id: 'qr' as const,
                    label: 'QR Code',
                    count: qrLoading ? '…' : qrItems.length,
                    Icon: QrCode,
                  },
                ] as const
              ).map(({ id, label, count, Icon }) => {
                const isActive = activeTab === id;

                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleTabChange(id)}
                    className={`relative inline-flex items-center px-5 py-2.5 rounded-full font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold transition-colors duration-300 ease-out cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4318FF]/40 ${
                      isActive ? 'text-white' : 'text-[#1B2559] hover:text-[#4318FF]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeTabLiquidPill"
                        initial={LIQUID_PILL_INITIAL}
                        animate={
                          !prefersReducedMotion && hasSwitchedTab
                            ? LIQUID_PILL_STRETCH
                            : LIQUID_PILL_INITIAL
                        }
                        transition={
                          prefersReducedMotion
                            ? LIQUID_PILL_REDUCED_TRANSITION
                            : LIQUID_PILL_TRANSITION
                        }
                        style={{ borderRadius: 9999 }}
                        className="absolute inset-0 z-0 rounded-full bg-[#4318FF] shadow-[0_6px_18px_rgba(67,24,255,0.28)] pointer-events-none"
                        aria-hidden="true"
                      />
                    )}

                    <span className="relative z-10 inline-flex items-center gap-2 transition-colors duration-300 ease-out">
                      <Icon className="w-4 h-4 shrink-0 transition-colors duration-300 ease-out" />
                      <span>{label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-extrabold transition-[color,background-color] duration-300 ease-out ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F4F7FE] text-[#1B2559]'
                        }`}
                      >
                        {count}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </LayoutGroup>

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex items-center bg-white rounded-full px-4 py-2.5 shadow-[0px_10px_30px_rgba(112,144,176,0.08)] min-w-[210px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-[#777589] shrink-0 mr-2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'qr' ? 'Cari judul / kode QR...' : 'Cari judul dokumen...'
                }
                className="w-full bg-transparent text-sm text-[#0b164a] placeholder:text-[#777589] outline-none"
              />
            </label>

            <div className="relative inline-flex items-center">
              <select
                aria-label="Filter kategori"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="appearance-none bg-white rounded-full pl-4 pr-9 py-2.5 shadow-[0px_10px_30px_rgba(112,144,176,0.08)] font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0b164a] outline-none cursor-pointer"
              >
                {categoryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#777589] pointer-events-none absolute right-3.5" />
            </div>
          </div>
        </div>

        {/* Tab Panel */}
        {activeTab === 'cv' ? (
          <ResumeHistoryTab
            resumes={filteredResumes}
            loading={resumeLoading}
            hasActiveFilter={hasActiveFilter}
            onResetFilter={resetFilters}
            onResumesChange={setResumes}
          />
        ) : (
          <Suspense
            fallback={
              <div className="bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)] py-20 flex flex-col items-center justify-center">
                <Loader2 className="w-9 h-9 animate-spin text-[#4318ff] mb-3" />
                <p className="text-sm font-medium text-[#777589]">Memuat riwayat QR Code Anda...</p>
              </div>
            }
          >
            <QrHistoryTab
              items={filteredQrItems}
              loading={qrLoading}
              errorMsg={qrError}
              creditInfo={creditInfo}
              hasActiveFilter={hasActiveFilter}
              onResetFilter={resetFilters}
              onRetry={() => void fetchQRsOnly()}
              onItemsChange={setQrItems}
              onCreditChange={setCreditInfo}
            />
          </Suspense>
        )}

        {/* Bottom Horizon Tips Banner */}
        <div className="mt-10 bg-white rounded-[24px] p-6 sm:p-8 shadow-[0px_18px_40px_rgba(112,144,176,0.10)] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative overflow-hidden">
          <div className="absolute -right-20 -bottom-20 w-72 h-72 bg-[#4318ff]/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-start sm:items-center gap-4 sm:gap-5 relative z-10">
            <div
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center shrink-0 ${
                activeTab === 'qr'
                  ? 'bg-[#ececff] text-[#4318ff]'
                  : 'bg-[#E6FAF5] text-[#006d44]'
              }`}
            >
              {activeTab === 'qr' ? (
                <QrCode className="w-7 h-7" />
              ) : (
                <CheckCircle2 className="w-7 h-7" />
              )}
            </div>
            <div>
              <h4 className="font-['Plus_Jakarta_Sans',sans-serif] text-lg sm:text-xl font-bold text-[#0b164a]">
                {activeTab === 'qr'
                  ? 'QR Dinamis Dapat Diedit Kapan Saja'
                  : 'Optimalkan CV & Portfolio Anda'}
              </h4>
              <p className="text-sm text-[#777589] mt-1 max-w-2xl leading-relaxed">
                {activeTab === 'qr'
                  ? 'Mengubah tautan tujuan, kartu nama vCard, atau halaman bisnis tetap memakai kode QR yang sama tanpa harus mencetak ulang. Unduh ulang desain yang sama tidak memotong kredit harian.'
                  : 'Unduh ulang CV/Portfolio yang datanya tidak berubah pada hari yang sama tidak memotong kredit harian Anda. Perbarui pencapaian terbaru sebelum mengirim lamaran.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 relative z-10 w-full sm:w-auto">
            <Link
              to="/panduan"
              className="flex-1 sm:flex-initial px-5 py-3 rounded-full bg-[#f4f2ff] hover:bg-[#ececff] text-[#0b164a] font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold transition-colors inline-flex items-center justify-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              Lihat Panduan
            </Link>
            <Link
              to={activeTab === 'qr' ? '/qr-generator' : '/cv-builder'}
              className="flex-1 sm:flex-initial px-6 py-3 rounded-full bg-[#4318ff] hover:bg-[#3311db] text-white font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold shadow-[0_10px_24px_rgba(67,24,255,0.22)] transition-all inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {activeTab === 'qr' ? 'Buat QR Baru' : 'Buka CV Builder'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
