import { useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Eye,
  FilterX,
  Globe,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { supabase } from '../../lib/supabase';
import {
  computeVisitorMetrics,
  matchesVisitorFilter,
  VISITOR_CLASSIFICATION_BADGES,
  type VisitorFilterMode,
  type VisitorSessionRow,
} from '../../lib/visitorDetection';
import DeviceBadge from './DeviceBadge';

interface AdminVisitorsTabProps {
  rows: VisitorSessionRow[];
  loading: boolean;
  days: number;
  searchQuery: string;
  needsSqlSetup: boolean;
  onDaysChange: (days: number) => void;
  onRefresh: () => void;
}

const CARD_CLASS =
  'bg-white rounded-[20px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)]';

const FILTER_OPTIONS: Array<{ id: VisitorFilterMode; label: string }> = [
  { id: 'all', label: 'Semua Traffic' },
  { id: 'humans', label: 'Hanya Asli (User & Guest)' },
  { id: 'users', label: 'User Terdaftar' },
  { id: 'guests', label: 'Guest Asli' },
  { id: 'bots', label: 'Bot & Suspek' },
];

export default function AdminVisitorsTab({
  rows,
  loading,
  days,
  searchQuery,
  needsSqlSetup,
  onDaysChange,
  onRefresh,
}: AdminVisitorsTabProps) {
  const [filterMode, setFilterMode] = useState<VisitorFilterMode>('humans');
  const [purging, setPurging] = useState(false);

  const summary = useMemo(() => computeVisitorMetrics(rows), [rows]);

  const filteredRows = useMemo(
    () => rows.filter((row) => matchesVisitorFilter(row, filterMode, searchQuery)),
    [rows, filterMode, searchQuery]
  );

  const countByMode: Record<VisitorFilterMode, number> = {
    all: summary.totalSessions,
    humans: summary.humanTotal,
    users: summary.humanUsers,
    guests: summary.humanGuests,
    bots: summary.botTotal,
  };

  const handlePurgeBots = async () => {
    const confirmed = await Swal.fire({
      title: 'Bersihkan Log Bot & Suspek?',
      text: `Hapus ${summary.botTotal} sesi bot/crawler/suspek dari tabel visitor_sessions? Data manusia asli tetap aman.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#EE5D50',
      confirmButtonText: 'Ya, Bersihkan',
      cancelButtonText: 'Batal',
    });

    if (!confirmed.isConfirmed) return;

    setPurging(true);
    try {
      const { data, error } = await supabase.rpc('admin_purge_visitor_logs', { p_mode: 'bots' });
      if (error) throw error;
      Swal.fire('Berhasil', `${typeof data === 'number' ? data : 0} log bot dibersihkan.`, 'success');
      onRefresh();
    } catch (err: unknown) {
      Swal.fire(
        'Gagal',
        err instanceof Error ? err.message : 'Gagal membersihkan log bot.',
        'error'
      );
    } finally {
      setPurging(false);
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {needsSqlSetup && (
        <div className="rounded-[20px] border border-[#FFB547]/40 bg-[#FFF6DA] px-5 py-4 text-sm text-[#1B2559] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#B7791F] shrink-0 mt-0.5" />
          <div>
            Tabel &amp; RPC tracking visitor belum terpasang di Supabase. Jalankan skrip{' '}
            <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded text-xs font-semibold">
              sql/sql_visitor_tracking.sql
            </code>{' '}
            di Supabase SQL Editor agar seluruh pengunjung User, Guest, dan Bot terekam real-time.
          </div>
        </div>
      )}

      {/* 4 Horizon KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${CARD_CLASS} px-5 py-4 flex items-center gap-3.5`}>
          <div className="w-11 h-11 rounded-full bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0]">Total Sesi ({days}h)</p>
            <p className="text-xl font-bold text-[#1B2559] tabular-nums">{summary.totalSessions}</p>
            <p className="text-[11px] font-semibold text-[#707EAE] truncate">
              {summary.totalPageViews} total page views
            </p>
          </div>
        </div>

        <div className={`${CARD_CLASS} px-5 py-4 flex items-center gap-3.5`}>
          <div className="w-11 h-11 rounded-full bg-[#E6FAF5] text-[#01B574] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0]">Pengunjung Asli</p>
            <p className="text-xl font-bold text-[#01B574] tabular-nums">{summary.humanTotal}</p>
            <p className="text-[11px] font-semibold text-[#707EAE] truncate">
              {summary.humanUsers} User · {summary.humanGuests} Guest
            </p>
          </div>
        </div>

        <div className={`${CARD_CLASS} px-5 py-4 flex items-center gap-3.5`}>
          <div className="w-11 h-11 rounded-full bg-[#FEEFEE] text-[#EE5D50] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0]">Bot &amp; Suspek</p>
            <p className="text-xl font-bold text-[#EE5D50] tabular-nums">{summary.botTotal}</p>
            <p className="text-[11px] font-semibold text-[#707EAE] truncate">
              {summary.confirmedBots} Bot · {summary.suspectedBots} Pasif
            </p>
          </div>
        </div>

        <div className={`${CARD_CLASS} px-5 py-4 flex items-center gap-3.5`}>
          <div className="w-11 h-11 rounded-full bg-[#E9E3FF] text-[#422AFB] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0]">Rasio Traffic Asli</p>
            <p className="text-xl font-bold text-[#1B2559] tabular-nums">
              {summary.humanRatePct}%
            </p>
            <p className="text-[11px] font-semibold text-[#707EAE] truncate">
              {summary.humanRatePct >= 50 ? 'Dominan Manusia' : 'Banyak Bot / Pasif'}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Pills + Date Range + Bot Cleanup Controls */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="bg-white rounded-full p-1.5 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-1 overflow-x-auto max-w-full">
          {FILTER_OPTIONS.map((opt) => {
            const active = filterMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? opt.id === 'bots'
                      ? 'bg-[#EE5D50] text-white shadow-xs'
                      : opt.id === 'humans'
                        ? 'bg-[#01B574] text-white shadow-xs'
                        : 'bg-[#422AFB] text-white shadow-xs'
                    : 'text-[#707EAE] hover:text-[#1B2559] hover:bg-[#F4F7FE]'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F4F7FE] text-[#1B2559]'
                  }`}
                >
                  {countByMode[opt.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-white rounded-[16px] p-1 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] inline-flex items-center gap-1">
            {[
              { value: 1, label: 'Hari Ini' },
              { value: 7, label: '7 Hari' },
              { value: 30, label: '30 Hari' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onDaysChange(opt.value)}
                className={`px-3 py-1.5 rounded-[12px] text-xs font-bold cursor-pointer transition-colors ${
                  days === opt.value
                    ? 'bg-[#F4F7FE] text-[#422AFB]'
                    : 'text-[#707EAE] hover:text-[#1B2559]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {summary.botTotal > 0 && (
            <button
              type="button"
              disabled={purging || loading}
              onClick={() => void handlePurgeBots()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[16px] bg-[#FEEFEE] hover:bg-[#EE5D50] text-[#EE5D50] hover:text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {purging ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              Bersihkan Bot ({summary.botTotal})
            </button>
          )}
        </div>
      </div>

      {/* Top Visited Routes Strip */}
      {summary.topPaths.length > 0 && (
        <div className={`${CARD_CLASS} p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#A3AED0]">
              Rute Halaman Terpopuler ({days} Hari Terakhir)
            </span>
            <span className="text-[11px] font-semibold text-[#707EAE]">
              Menampilkan pemisahan Asli vs Bot per rute
            </span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {summary.topPaths.map((p) => (
              <div
                key={p.path}
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#F4F7FE] text-xs"
              >
                <span className="font-mono font-bold text-[#1B2559]">{p.path}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#E6FAF5] text-[#01B574] font-bold tabular-nums">
                  {p.humanSessions} Asli
                </span>
                {p.botSessions > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEEFEE] text-[#EE5D50] font-bold tabular-nums">
                    {p.botSessions} Bot
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Horizon Telemetry Table */}
      <div className={`${CARD_CLASS} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E9EDF7] text-[11px] font-bold text-[#A3AED0] uppercase tracking-wider">
                <th className="px-6 py-4">Status &amp; Deteksi</th>
                <th className="px-4 py-4">Identitas &amp; Lokasi</th>
                <th className="px-4 py-4">Halaman &amp; Aktivitas</th>
                <th className="px-4 py-4 hidden md:table-cell">Perangkat</th>
                <th className="px-6 py-4 text-right">Terakhir Aktif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EDF7]/70 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[#A3AED0]">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#422AFB] mb-2" />
                    Memuat data telemetry pengunjung...
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#F4F7FE] text-[#422AFB] mb-3">
                      <FilterX className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-[#1B2559]">
                      Tidak ada sesi pada filter ini
                    </p>
                    <p className="text-xs text-[#A3AED0] mt-1">
                      Coba ubah filter ke &ldquo;Semua Traffic&rdquo; atau perluas rentang hari.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const visual = VISITOR_CLASSIFICATION_BADGES[row.classification];
                  const locationText = [row.city, row.country].filter(Boolean).join(', ');

                  return (
                    <tr key={row.id} className="hover:bg-[#F4F7FE]/60 transition-colors">
                      <td className={`px-6 py-4 border-l-[3px] ${visual.borderClass}`}>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full ${visual.badgeClass}`}
                          >
                            {row.classification === 'human_user' ? (
                              <UserCheck className="w-3 h-3" />
                            ) : row.classification === 'human_guest' ? (
                              <Users className="w-3 h-3" />
                            ) : row.classification === 'bot' ? (
                              <Bot className="w-3 h-3" />
                            ) : (
                              <Globe className="w-3 h-3" />
                            )}
                            {visual.label}
                          </span>
                          <span className="text-[10px] font-bold text-[#A3AED0] tabular-nums">
                            Skor {row.bot_score}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[#707EAE] mt-1">
                          {row.detection_reason || '-'}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        {row.user_email ? (
                          <div className="font-bold text-[#1B2559] text-sm truncate max-w-[230px]">
                            {row.user_email}
                          </div>
                        ) : (
                          <div className="font-mono font-bold text-[#1B2559] text-sm">
                            {row.ip_address || 'unknown'}
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-[11px] text-[#A3AED0] mt-0.5 flex-wrap">
                          {row.user_email && row.ip_address && (
                            <span className="font-mono">{row.ip_address}</span>
                          )}
                          {row.fingerprint && (
                            <span className="font-mono">FP: {row.fingerprint.slice(0, 8)}</span>
                          )}
                          {locationText && (
                            <span className="inline-flex items-center gap-0.5 text-[#422AFB] font-semibold">
                              <MapPin className="w-3 h-3" />
                              {locationText}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#1B2559]">
                          <Eye className="w-3.5 h-3.5 text-[#422AFB] shrink-0" />
                          <span className="truncate max-w-[190px]" title={row.last_path}>
                            {row.last_path || '/'}
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-[#707EAE] mt-1 tabular-nums">
                          {row.page_views} views · {row.visited_paths?.length || 1} rute ·{' '}
                          {row.interaction_events} aksi ({row.active_seconds}d)
                        </div>
                      </td>

                      <td className="px-4 py-4 hidden md:table-cell">
                        <DeviceBadge
                          model={row.device_model}
                          os={row.device_os}
                          browser={row.device_browser}
                          type={row.device_type}
                        />
                      </td>

                      <td className="px-6 py-4 text-right whitespace-nowrap text-xs font-semibold text-[#707EAE]">
                        {row.last_seen_at
                          ? new Date(row.last_seen_at).toLocaleString('id-ID', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'}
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
