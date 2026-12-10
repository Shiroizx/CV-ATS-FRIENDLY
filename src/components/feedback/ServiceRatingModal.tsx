import { useEffect, useState } from 'react';
import { Loader2, Send, Star, X } from 'lucide-react';
import {
  SERVICE_DISPLAY_LABELS,
  submitServiceFeedback,
  type ServiceKey,
} from '../../lib/engagementService';

interface ServiceRatingModalProps {
  open: boolean;
  onClose: () => void;
  serviceKey: ServiceKey;
  actionLabel: string;
  defaultAuthorName?: string;
}

/**
 * Modal penilaian layanan opsional (bisa ditutup kapan saja) untuk user maupun guest setelah menyelesaikan aksi layanan.
 */
export default function ServiceRatingModal({
  open,
  onClose,
  serviceKey,
  actionLabel,
  defaultAuthorName = '',
}: ServiceRatingModalProps) {
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [authorName, setAuthorName] = useState<string>(defaultAuthorName);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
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

  const activeStar = hoverRating || rating;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await submitServiceFeedback({
        serviceKey,
        actionLabel,
        rating,
        comment: comment.trim(),
        authorName: authorName.trim(),
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal mengirim penilaian.');
        return;
      }
      setDoneMsg('Terima kasih atas penilaian kamu!');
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
      aria-labelledby="service-rating-modal-title"
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-[0_24px_60px_rgba(15,23,42,0.22)] p-6 relative animate__animated animate__fadeInUp animate__faster"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal penilaian"
          className="absolute right-4 top-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold uppercase tracking-wider mb-2.5">
          {SERVICE_DISPLAY_LABELS[serviceKey]}
        </span>

        <h3
          id="service-rating-modal-title"
          className="text-lg font-extrabold text-slate-900 pr-6 leading-snug"
        >
          Bagaimana pengalamanmu menggunakan layanan ini?
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          Penilaian ini bersifat opsional dan membantu kami meningkatkan kualitas layanan.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-50 border border-slate-200/80 py-4 px-3">
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  aria-label={`Beri ${star} bintang`}
                  className="p-1 transition-transform hover:scale-110 cursor-pointer"
                >
                  <Star
                    className={`w-8 h-8 transition-colors ${
                      star <= activeStar
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-slate-700 mt-2">
              {activeStar === 5
                ? 'Sangat Puas (5/5)'
                : activeStar === 4
                  ? 'Puas (4/5)'
                  : activeStar === 3
                    ? 'Cukup Baik (3/5)'
                    : activeStar === 2
                      ? 'Kurang Puas (2/5)'
                      : 'Perlu Perbaikan (1/5)'}
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama (opsional)
            </label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              maxLength={60}
              placeholder="Contoh: Nadia / Tamu"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Masukan atau saran (opsional)
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={600}
              placeholder="Ceritakan apa yang sudah bagus atau perlu diperbaiki..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
            />
          </div>

          {errorMsg && <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>}
          {doneMsg && <p className="text-xs font-semibold text-emerald-600">{doneMsg}</p>}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Nanti Saja
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Kirim Penilaian</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
