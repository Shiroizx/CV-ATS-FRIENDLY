import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  MessageSquare,
  MousePointerClick,
  RefreshCw,
  Share2,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  adminDeleteComment,
  adminDeleteServiceFeedback,
  adminToggleCommentVisibility,
  fetchAdminEngagement,
  SERVICE_DISPLAY_LABELS,
  type AdminEngagementPayload,
  type ServiceKey,
} from '../../lib/engagementService';
import { showConfirm, showError, showSuccess } from '../../utils/swal';

interface AdminFeedbackTabProps {
  externalSearchQuery?: string;
  refreshSignal?: number;
}

const SERVICE_KEYS: ServiceKey[] = ['cv_ats', 'creative_cv', 'portfolio', 'cek_cv', 'qr_generator'];

/**
 * Tab Admin untuk memantau statistik pembaca asli vs bot, klik CTA panduan, like/komentar, dan rating seluruh layanan.
 */
export default function AdminFeedbackTab({
  externalSearchQuery = '',
  refreshSignal = 0,
}: AdminFeedbackTabProps) {
  const [data, setData] = useState<AdminEngagementPayload>({
    needsSqlSetup: false,
    guideStats: [],
    comments: [],
    feedback: [],
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [subTab, setSubTab] = useState<'guides' | 'comments' | 'feedback'>('guides');
  const [serviceFilter, setServiceFilter] = useState<'all' | ServiceKey>('all');

  const loadEngagement = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetchAdminEngagement();
      setData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data engagement.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEngagement();
  }, [loadEngagement, refreshSignal]);

  const queryLower = externalSearchQuery.trim().toLowerCase();

  const filteredGuideStats = useMemo(() => {
    const list = [...data.guideStats].sort((a, b) => b.human_views - a.human_views);
    if (!queryLower) return list;
    return list.filter((item) => item.slug.toLowerCase().includes(queryLower));
  }, [data.guideStats, queryLower]);

  const filteredComments = useMemo(() => {
    if (!queryLower) return data.comments;
    return data.comments.filter(
      (c) =>
        c.slug.toLowerCase().includes(queryLower) ||
        c.author_name.toLowerCase().includes(queryLower) ||
        c.comment_text.toLowerCase().includes(queryLower)
    );
  }, [data.comments, queryLower]);

  const filteredFeedback = useMemo(() => {
    return data.feedback.filter((f) => {
      if (serviceFilter !== 'all' && f.service_key !== serviceFilter) return false;
      if (!queryLower) return true;
      return (
        f.author_name.toLowerCase().includes(queryLower) ||
        f.comment.toLowerCase().includes(queryLower) ||
        (f.user_email || '').toLowerCase().includes(queryLower) ||
        SERVICE_DISPLAY_LABELS[f.service_key].toLowerCase().includes(queryLower)
      );
    });
  }, [data.feedback, serviceFilter, queryLower]);

  const totals = useMemo(() => {
    const humanViews = data.guideStats.reduce((sum, s) => sum + Number(s.human_views || 0), 0);
    const botViews = data.guideStats.reduce((sum, s) => sum + Number(s.bot_views || 0), 0);
    const ctaClicks = data.guideStats.reduce((sum, s) => sum + Number(s.cta_clicks || 0), 0);
    const shares = data.guideStats.reduce((sum, s) => sum + Number(s.shares || 0), 0);
    const likes = data.guideStats.reduce((sum, s) => sum + Number(s.likes_count || 0), 0);
    const avgRating =
      data.feedback.length > 0
        ? (
            data.feedback.reduce((sum, f) => sum + Number(f.rating || 0), 0) / data.feedback.length
          ).toFixed(1)
        : '0.0';
    return { humanViews, botViews, ctaClicks, shares, likes, avgRating };
  }, [data]);

  const handleToggleComment = async (id: string, currentVisible: boolean) => {
    try {
      await adminToggleCommentVisibility(id, !currentVisible);
      setData((prev) => ({
        ...prev,
        comments: prev.comments.map((c) =>
          c.id === id ? { ...c, is_visible: !currentVisible } : c
        ),
      }));
    } catch (err) {
      await showError('Gagal Mengubah Komentar', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteComment = async (id: string) => {
    const ok = await showConfirm('Hapus Komentar?', 'Komentar akan dihapus permanen.', 'Hapus', 'Batal');
    if (!ok.isConfirmed) return;
    try {
      await adminDeleteComment(id);
      setData((prev) => ({ ...prev, comments: prev.comments.filter((c) => c.id !== id) }));
      await showSuccess('Terhapus', 'Komentar berhasil dihapus.');
    } catch (err) {
      await showError('Gagal Menghapus', err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    const ok = await showConfirm('Hapus Ulasan?', 'Penilaian layanan akan dihapus permanen.', 'Hapus', 'Batal');
    if (!ok.isConfirmed) return;
    try {
      await adminDeleteServiceFeedback(id);
      setData((prev) => ({ ...prev, feedback: prev.feedback.filter((f) => f.id !== id) }));
      await showSuccess('Terhapus', 'Ulasan layanan berhasil dihapus.');
    } catch (err) {
      await showError('Gagal Menghapus', err instanceof Error ? err.message : 'Error');
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-[20px] p-12 text-center shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)]">
        <Loader2 className="w-8 h-8 animate-spin text-[#422AFB] mx-auto mb-3" />
        <p className="text-sm font-semibold text-[#707EAE]">Memuat statistik panduan &amp; ulasan layanan...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {data.needsSqlSetup && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="font-bold">Tabel Engagement &amp; Penilaian Belum Terpasang</p>
          <p className="text-xs mt-1">
            Jalankan file <code>sql/sql_engagement_and_feedback.sql</code> di Supabase Dashboard → SQL Editor agar statistik panduan, like, komentar, dan rating layanan mulai tersimpan.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { label: 'View Asli', value: totals.humanViews, icon: UserCheck, color: 'text-emerald-600 bg-emerald-50' },
          { label: 'View Bot', value: totals.botViews, icon: Bot, color: 'text-amber-600 bg-amber-50' },
          { label: 'Klik CTA', value: totals.ctaClicks, icon: MousePointerClick, color: 'text-[#422AFB] bg-[#F4F7FE]' },
          { label: 'Share Panduan', value: totals.shares, icon: Share2, color: 'text-sky-600 bg-sky-50' },
          { label: 'Total Like', value: totals.likes, icon: Heart, color: 'text-rose-600 bg-rose-50' },
          { label: 'Rating Layanan', value: `${totals.avgRating} / 5`, icon: Star, color: 'text-amber-500 bg-amber-50' },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-[20px] p-4 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-3"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>
              <card.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[#A3AED0]">{card.label}</p>
              <p className="text-lg font-extrabold text-[#1B2559]">{card.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Sub-navigation */}
      <div className="bg-white rounded-[20px] p-5 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F4F7FE]">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'guides' as const, label: `Statistik Panduan (${filteredGuideStats.length})` },
              { id: 'comments' as const, label: `Komentar Panduan (${filteredComments.length})` },
              { id: 'feedback' as const, label: `Penilaian Layanan (${filteredFeedback.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-[#422AFB] text-white'
                    : 'bg-[#F4F7FE] text-[#707EAE] hover:text-[#1B2559]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadEngagement()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-[#1B2559] hover:bg-[#F4F7FE] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>

        {/* 1. Statistik Per Panduan */}
        {subTab === 'guides' && (
          <div className="mt-4 overflow-x-auto">
            {filteredGuideStats.length === 0 ? (
              <p className="text-sm text-[#707EAE] py-8 text-center">
                Belum ada data kunjungan panduan yang tercatat.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E9EDF7] text-[#A3AED0] uppercase tracking-wider text-[11px]">
                    <th className="py-3 pr-4 font-bold">Slug Panduan</th>
                    <th className="py-3 px-3 font-bold text-right">View Asli</th>
                    <th className="py-3 px-3 font-bold text-right">View Bot</th>
                    <th className="py-3 px-3 font-bold text-right">Klik CTA</th>
                    <th className="py-3 px-3 font-bold text-right">Share</th>
                    <th className="py-3 px-3 font-bold text-right">Like</th>
                    <th className="py-3 pl-3 font-bold text-right">Komentar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F7FE]">
                  {filteredGuideStats.map((row) => (
                    <tr key={row.slug} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-4 font-bold text-[#1B2559]">{row.slug}</td>
                      <td className="py-3 px-3 text-right font-bold text-emerald-600">{row.human_views}</td>
                      <td className="py-3 px-3 text-right font-semibold text-amber-600">{row.bot_views}</td>
                      <td className="py-3 px-3 text-right font-bold text-[#422AFB]">{row.cta_clicks}</td>
                      <td className="py-3 px-3 text-right font-semibold text-[#1B2559]">{row.shares}</td>
                      <td className="py-3 px-3 text-right font-semibold text-rose-600">{row.likes_count}</td>
                      <td className="py-3 pl-3 text-right font-semibold text-[#707EAE]">{row.comments_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* 2. Moderasi Komentar Panduan */}
        {subTab === 'comments' && (
          <div className="mt-4 space-y-3">
            {filteredComments.length === 0 ? (
              <p className="text-sm text-[#707EAE] py-8 text-center">
                Belum ada komentar pada panduan.
              </p>
            ) : (
              filteredComments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-[#E9EDF7] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#1B2559]">{c.author_name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E9EDF7] text-[#422AFB]">
                        {c.visitor_kind === 'user' ? 'User' : 'Guest'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#707EAE] truncate">
                        /{c.slug}
                      </span>
                      {!c.is_visible && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Disembunyikan
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#2B3674]">{c.comment_text}</p>
                    <p className="text-[11px] text-[#A3AED0]">
                      {new Date(c.created_at).toLocaleString('id-ID')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleComment(c.id, Boolean(c.is_visible))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F4F7FE] text-xs font-bold text-[#1B2559] cursor-pointer"
                    >
                      {c.is_visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{c.is_visible ? 'Sembunyikan' : 'Tampilkan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteComment(c.id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                      title="Hapus komentar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* 3. Penilaian & Ulasan Semua Layanan */}
        {subTab === 'feedback' && (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setServiceFilter('all')}
                className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  serviceFilter === 'all' ? 'bg-[#1B2559] text-white' : 'bg-[#F4F7FE] text-[#707EAE]'
                }`}
              >
                Semua Layanan
              </button>
              {SERVICE_KEYS.map((key) => {
                const items = data.feedback.filter((f) => f.service_key === key);
                const avg =
                  items.length > 0
                    ? (items.reduce((s, f) => s + f.rating, 0) / items.length).toFixed(1)
                    : '-';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setServiceFilter(key)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      serviceFilter === key ? 'bg-[#1B2559] text-white' : 'bg-[#F4F7FE] text-[#707EAE]'
                    }`}
                  >
                    {SERVICE_DISPLAY_LABELS[key]} ({avg}★ · {items.length})
                  </button>
                );
              })}
            </div>

            {filteredFeedback.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#707EAE]">
                <MessageSquare className="w-8 h-8 text-[#A3AED0] mx-auto mb-2" />
                Belum ada penilaian layanan yang masuk.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredFeedback.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#E9EDF7] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#422AFB]/10 text-[#422AFB]">
                          {SERVICE_DISPLAY_LABELS[item.service_key]}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500 text-xs font-extrabold">
                          {Array.from({ length: item.rating }, (_, i) => (
                            <Star key={i} className="w-3.5 h-3.5 fill-current" />
                          ))}
                          <span className="ml-1 text-[#1B2559]">{item.rating}/5</span>
                        </span>
                        <span className="text-xs font-bold text-[#1B2559]">{item.author_name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#E2E8F0] text-[#707EAE]">
                          {item.visitor_kind === 'user' ? 'User' : 'Guest'}
                        </span>
                        {item.action_label && (
                          <span className="text-[11px] text-[#707EAE]">· {item.action_label}</span>
                        )}
                      </div>
                      {item.comment && (
                        <p className="text-sm text-[#2B3674] leading-relaxed">{item.comment}</p>
                      )}
                      <p className="text-[11px] text-[#A3AED0]">
                        {new Date(item.created_at).toLocaleString('id-ID')}
                        {item.user_email ? ` · ${item.user_email}` : ''}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteFeedback(item.id)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer self-start sm:self-center shrink-0"
                      title="Hapus ulasan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
