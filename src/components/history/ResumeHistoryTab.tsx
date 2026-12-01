import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Edit,
  FileText,
  FilterX,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { deleteResume, deleteResumesBulk, type SavedResume } from '../../lib/resumeService';
import { showDeleteConfirm, showError, showSuccess } from '../../utils/swal';
import BulkSelectionBar, { SelectionCheckbox } from './BulkSelectionBar';
import { confirmAndRunBulkDelete, useBulkSelection } from './useBulkSelection';

interface TemplateVisualMeta {
  badgeLabel: string;
  badgeClass: string;
  iconBoxClass: string;
  summaryTitle: string;
  formatLabel: string;
  routePrefix: string;
  kind: 'ats' | 'creative' | 'portfolio';
}

const TEMPLATE_META_MAP: Record<string, TemplateVisualMeta> = {
  ats_builder: {
    badgeLabel: 'ATS Friendly',
    badgeClass: 'bg-[#ececff] text-[#4318ff]',
    iconBoxClass: 'bg-[#ececff] text-[#4318ff]',
    summaryTitle: 'Dokumen CV Standar ATS',
    formatLabel: 'Format: CV ATS',
    routePrefix: '/cv-builder',
    kind: 'ats',
  },
  creative_management: {
    badgeLabel: 'Creative',
    badgeClass: 'bg-[#f3ebff] text-[#6d28d9]',
    iconBoxClass: 'bg-[#f3ebff] text-[#6d28d9]',
    summaryTitle: 'Template Creative Management',
    formatLabel: 'Format: Creative CV',
    routePrefix: '/builder/creative-management',
    kind: 'creative',
  },
  portfolio: {
    badgeLabel: 'Portfolio',
    badgeClass: 'bg-[#E6FAF5] text-[#006d44]',
    iconBoxClass: 'bg-[#E6FAF5] text-[#006d44]',
    summaryTitle: 'Deck Portfolio Interaktif',
    formatLabel: 'Format: Portfolio Web',
    routePrefix: '/builder/portfolio',
    kind: 'portfolio',
  },
};

function getTemplateMeta(templateType: string): TemplateVisualMeta {
  return (
    TEMPLATE_META_MAP[templateType] ?? {
      badgeLabel: templateType,
      badgeClass: 'bg-[#f4f2ff] text-[#464557]',
      iconBoxClass: 'bg-[#f4f2ff] text-[#4318ff]',
      summaryTitle: 'Dokumen Tersimpan',
      formatLabel: `Format: ${templateType}`,
      routePrefix: '/cv-builder',
      kind: 'ats',
    }
  );
}

interface ResumeHistoryTabProps {
  resumes: SavedResume[];
  loading: boolean;
  hasActiveFilter?: boolean;
  onResetFilter?: () => void;
  onResumesChange: (updater: (prev: SavedResume[]) => SavedResume[]) => void;
}

export default function ResumeHistoryTab({
  resumes,
  loading,
  hasActiveFilter = false,
  onResetFilter,
  onResumesChange,
}: ResumeHistoryTabProps) {
  const navigate = useNavigate();
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const itemIds = resumes.map((r) => r.id);
  const {
    selectedIds,
    selectedCount,
    allSelected,
    isSelected,
    toggleItem,
    toggleAll,
    clearSelection,
  } = useBulkSelection(itemIds);

  const handleDeleteSingle = async (id: string, name: string) => {
    const { isConfirmed } = await showDeleteConfirm(
      'Hapus CV / Portfolio?',
      `Anda yakin ingin menghapus "${name}"? Tindakan ini tidak dapat dibatalkan.`
    );
    if (!isConfirmed) return;

    const { error } = await deleteResume(id);
    if (error) {
      await showError('Gagal', 'Gagal menghapus dokumen');
      return;
    }

    onResumesChange((prev) => prev.filter((r) => r.id !== id));
    await showSuccess('Terhapus!', 'Dokumen berhasil dihapus.');
  };

  const runBulkDeletion = async (targetIds: string[], isAll: boolean) => {
    if (targetIds.length === 0) return;

    await confirmAndRunBulkDelete({
      title: isAll
        ? hasActiveFilter
          ? `Hapus Semua (${targetIds.length}) Dokumen di Filter?`
          : `Hapus Semua (${targetIds.length}) CV & Portfolio?`
        : `Hapus ${targetIds.length} Item Terpilih?`,
      text: isAll
        ? hasActiveFilter
          ? `Semua ${targetIds.length} CV/Portfolio yang sedang ditampilkan pada filter ini akan dihapus permanen.`
          : `Semua ${targetIds.length} CV dan Portfolio yang tersimpan di akun Anda akan dihapus permanen.`
        : `${targetIds.length} CV/Portfolio yang dipilih akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
      successMessage: (count) => `${count} dokumen berhasil dihapus.`,
      onStart: () => setIsBulkDeleting(true),
      onFinish: () => setIsBulkDeleting(false),
      runDelete: () => deleteResumesBulk(targetIds),
      onDeletedIds: (deletedIds) => {
        const deletedSet = new Set(deletedIds);
        onResumesChange((prev) => prev.filter((r) => !deletedSet.has(r.id)));
        clearSelection();
      },
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)]">
        <Loader2 className="w-10 h-10 animate-spin text-[#4318ff] mb-4" />
        <p className="text-sm font-medium text-[#777589]">Memuat riwayat CV &amp; Portfolio Anda...</p>
      </div>
    );
  }

  if (resumes.length === 0) {
    if (hasActiveFilter && onResetFilter) {
      return (
        <div className="text-center py-16 px-6 bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)]">
          <div className="w-14 h-14 bg-[#f4f2ff] rounded-[18px] flex items-center justify-center mx-auto mb-4">
            <FilterX className="w-7 h-7 text-[#4318ff]" />
          </div>
          <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-xl font-bold text-[#0b164a] mb-2">
            Tidak Ada Dokumen di Kategori Ini
          </h3>
          <p className="text-sm text-[#777589] mb-6 max-w-sm mx-auto">
            Coba tampilkan semua kategori atau buat dokumen baru sesuai format yang Anda butuhkan.
          </p>
          <button
            type="button"
            onClick={onResetFilter}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#ececff] hover:bg-[#e1e0ff] text-[#4318ff] rounded-full transition-colors text-sm font-bold cursor-pointer"
          >
            Tampilkan Semua Kategori
          </button>
        </div>
      );
    }

    return (
      <div className="text-center py-20 px-6 bg-white rounded-[24px] shadow-[0px_18px_40px_rgba(112,144,176,0.10)]">
        <div className="w-16 h-16 bg-[#ececff] rounded-[20px] flex items-center justify-center mx-auto mb-4">
          <FileText className="w-8 h-8 text-[#4318ff]" />
        </div>
        <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-xl font-bold text-[#0b164a] mb-2">
          Belum Ada CV / Portfolio
        </h3>
        <p className="text-sm text-[#777589] mb-6 max-w-sm mx-auto">
          Anda belum menyimpan CV atau Portfolio apa pun. Mulai buat dokumen profesional Anda sekarang!
        </p>
        <Link
          to="/cv-builder"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#4318ff] hover:bg-[#3311db] text-white rounded-full shadow-[0_10px_24px_rgba(67,24,255,0.22)] transition-all text-sm font-bold"
        >
          <Plus className="w-4 h-4" />
          Buat CV Sekarang
        </Link>
      </div>
    );
  }

  return (
    <>
      <BulkSelectionBar
        totalCount={resumes.length}
        selectedCount={selectedCount}
        allSelected={allSelected}
        isDeleting={isBulkDeleting}
        itemLabel={hasActiveFilter ? 'CV / Portfolio tampil' : 'CV / Portfolio'}
        onToggleSelectAll={toggleAll}
        onClearSelection={clearSelection}
        onDeleteSelected={() => void runBulkDeletion(selectedIds, false)}
        onDeleteAll={() => void runBulkDeletion(itemIds, true)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {resumes.map((resume) => {
          const checked = isSelected(resume.id);
          const meta = getTemplateMeta(resume.template_type);
          const editRoute = `${meta.routePrefix}/${resume.id}`;
          const formattedUpdatedAt = new Date(resume.updated_at).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });
          const formattedCreatedAt = new Date(resume.created_at).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });

          return (
            <div
              key={resume.id}
              className={`bg-white rounded-[24px] p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 ${
                checked
                  ? 'ring-2 ring-[#4318ff] shadow-[0px_20px_44px_rgba(67,24,255,0.16)] bg-[#fbfaff]'
                  : 'shadow-[0px_18px_40px_rgba(112,144,176,0.12)] hover:shadow-[0px_24px_48px_rgba(112,144,176,0.18)]'
              }`}
            >
              <div>
                {/* Header: Checkbox + Icon + Category Pill */}
                <div className="flex items-start justify-between gap-2 mb-5">
                  <div className="flex items-center gap-3">
                    <SelectionCheckbox
                      checked={checked}
                      disabled={isBulkDeleting}
                      ariaLabel={`Pilih ${resume.resume_name}`}
                      onChange={() => toggleItem(resume.id)}
                    />
                    <div
                      className={`w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0 ${meta.iconBoxClass}`}
                    >
                      {meta.kind === 'portfolio' ? (
                        <Briefcase className="w-5 h-5" />
                      ) : meta.kind === 'creative' ? (
                        <Sparkles className="w-5 h-5" />
                      ) : (
                        <FileText className="w-5 h-5" />
                      )}
                    </div>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-bold tracking-wider uppercase ${meta.badgeClass}`}
                  >
                    {meta.badgeLabel}
                  </span>
                </div>

                {/* Title & Updated Timestamp */}
                <h3
                  className="font-['Plus_Jakarta_Sans',sans-serif] text-lg sm:text-[19px] font-bold text-[#0b164a] tracking-tight line-clamp-1"
                  title={resume.resume_name}
                >
                  {resume.resume_name}
                </h3>
                <p className="text-[13px] font-medium text-[#777589] mt-1">
                  Diperbarui: {formattedUpdatedAt}
                </p>

                {/* Preview Snippet Strip */}
                <div className="mt-4 p-3.5 bg-[#f4f2ff] rounded-[16px] flex items-center gap-3">
                  {meta.kind === 'portfolio' ? (
                    <div className="w-10 h-12 bg-[#0b164a] rounded-lg shadow-2xs p-1.5 flex items-center justify-center shrink-0 text-[#6cf9b1]">
                      <Briefcase className="w-4 h-4" />
                    </div>
                  ) : (
                    <div className="w-10 h-12 bg-white rounded-lg shadow-2xs p-1.5 flex flex-col gap-1 justify-center shrink-0">
                      <div className="h-1.5 w-full bg-[#4318ff]/25 rounded-full" />
                      <div className="h-1 w-3/4 bg-[#c7c4da] rounded-full" />
                      <div className="h-1 w-4/5 bg-[#e6e6ff] rounded-full" />
                      <div className="h-1 w-2/3 bg-[#c7c4da]/70 rounded-full" />
                    </div>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold text-[#0b164a] truncate">
                      {meta.summaryTitle}
                    </span>
                    <span className="text-[11px] font-medium text-[#777589] truncate mt-0.5">
                      Dibuat: {formattedCreatedAt}
                    </span>
                  </div>
                </div>

                {/* Metadata Footer */}
                <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#777589]">
                  <span>{meta.formatLabel}</span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#006d44]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tersimpan
                  </span>
                </div>
              </div>

              {/* Bottom Action Row */}
              <div className="mt-6 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate(editRoute)}
                  className="flex-1 py-3 px-4 rounded-[14px] bg-[#ececff] hover:bg-[#e1e0ff] text-[#4318ff] font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Edit className="w-4 h-4" />
                  Edit
                </button>
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={() => void handleDeleteSingle(resume.id, resume.resume_name)}
                  className="w-11 h-11 rounded-full bg-[#ffdad6]/75 hover:bg-[#ba1a1a] text-[#ba1a1a] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  title="Hapus Dokumen"
                  aria-label={`Hapus ${resume.resume_name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
