import { useEffect, useState } from 'react';
import { Heart, Loader2, MessageSquare, Send, X } from 'lucide-react';
import {
  submitGuideComment,
  toggleGuideLike,
  type GuideCommentItem,
} from '../../lib/engagementService';

interface GuideFeedbackModalProps {
  open: boolean;
  onClose: () => void;
  slug: string;
  guideTitle: string;
  liked: boolean;
  likesCount: number;
  onLikeUpdated: (liked: boolean, likesCount: number) => void;
  onCommentAdded: (comment: GuideCommentItem) => void;
  defaultAuthorName?: string;
}

/**
 * Modal opsional saat pembaca menyelesaikan artikel panduan hingga akhir untuk memberi Like atau Komentar.
 */
export default function GuideFeedbackModal({
  open,
  onClose,
  slug,
  guideTitle,
  liked,
  likesCount,
  onLikeUpdated,
  onCommentAdded,
  defaultAuthorName = '',
}: GuideFeedbackModalProps) {
  const [authorName, setAuthorName] = useState(defaultAuthorName);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [liking, setLiking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleToggleLike = async () => {
    if (liking) return;
    setLiking(true);
    setErrorMsg('');
    try {
      const res = await toggleGuideLike(slug);
      if (res.ok) {
        onLikeUpdated(res.liked, res.likesCount);
      } else if (res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setLiking(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmed = commentText.trim();
    if (trimmed.length < 3) {
      setErrorMsg('Komentar minimal 3 karakter.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await submitGuideComment({
        slug,
        authorName: authorName.trim(),
        commentText: trimmed,
      });
      if (!res.ok || !res.comment) {
        setErrorMsg(res.error || 'Gagal mengirim komentar.');
        return;
      }
      onCommentAdded(res.comment);
      setCommentText('');
      setDoneMsg('Terima kasih! Komentar kamu sudah tersimpan.');
      setTimeout(() => {
        onClose();
      }, 900);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-feedback-modal-title"
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-[#E9EDF7] shadow-[0_24px_60px_rgba(15,23,42,0.24)] p-6 relative animate__animated animate__fadeInUp animate__faster"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal"
          className="absolute right-4 top-4 w-8 h-8 rounded-full bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#707EAE] hover:text-[#1B2559] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F7FE] text-[#4318FF] text-[11px] font-bold uppercase tracking-wider mb-3">
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Selesai Membaca</span>
        </div>

        <h3
          id="guide-feedback-modal-title"
          className="text-lg font-extrabold text-[#1B2559] leading-snug pr-6"
        >
          Apakah panduan ini membantu kamu?
        </h3>
        <p className="text-xs text-[#707EAE] mt-1 line-clamp-2">{guideTitle}</p>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] border border-[#E9EDF7] px-4 py-3">
          <span className="text-xs font-semibold text-[#2B3674]">
            Beri suka jika artikel ini bermanfaat
          </span>
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={liking}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              liked
                ? 'bg-rose-500 text-white shadow-sm'
                : 'bg-white border border-[#E2E8F0] text-[#1B2559] hover:border-rose-300 hover:text-rose-600'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            <span>{liked ? 'Disukai' : 'Suka'}</span>
            <span className="opacity-80">({likesCount})</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#1B2559] mb-1">
              Nama (opsional)
            </label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={60}
              placeholder="Contoh: Raka / Pengunjung"
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-sm text-[#1B2559] focus:outline-none focus:ring-2 focus:ring-[#4318FF]/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#1B2559] mb-1">
              Komentar atau pertanyaan (opsional)
            </label>
            <textarea
              rows={3}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={800}
              placeholder="Tulis pendapat atau masukan singkatmu di sini..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-sm text-[#1B2559] focus:outline-none focus:ring-2 focus:ring-[#4318FF]/30 resize-none"
            />
          </div>

          {errorMsg && <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>}
          {doneMsg && <p className="text-xs font-semibold text-emerald-600">{doneMsg}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#707EAE] hover:bg-[#F4F7FE] transition-colors cursor-pointer"
            >
              Lewati
            </button>
            <button
              type="submit"
              disabled={submitting || !commentText.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#4318FF] hover:bg-[#3311DB] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Kirim Komentar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
