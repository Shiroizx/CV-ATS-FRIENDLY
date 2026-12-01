import { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  Calendar,
  CheckCircle2,
  Eye,
  FileStack,
  Globe,
  MapPin,
  MoreHorizontal,
  Plus,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  computeVisitorDailySeries,
  computeVisitorMetrics,
  matchesVisitorFilter,
  VISITOR_CLASSIFICATION_BADGES,
  type VisitorSessionRow,
} from '../../lib/visitorDetection';
import type {
  AdminDashboardMetrics,
  AdminTabId,
  AppUser,
  DailySeriesPoint,
  GuestDownload,
  QrDomainSummaryStats,
} from './adminTypes';

interface HorizonOverviewProps {
  metrics: AdminDashboardMetrics;
  users: AppUser[];
  guests: GuestDownload[];
  visitors: VisitorSessionRow[];
  needsVisitorSqlSetup?: boolean;
  qrStats: QrDomainSummaryStats | null;
  limits: { user: number; guest: number };
  aiLimits: { user: number; guest: number };
  onNavigateTab: (tab: AdminTabId) => void;
  onCreateUser: () => void;
}

const HORIZON_CARD =
  'bg-white rounded-[20px] p-5 sm:p-6 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)]';

function buildSmoothSvgPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function SplineActivityChart({ series }: { series: DailySeriesPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number>(series.length - 1);
  const activeIdx = Math.min(Math.max(0, hoveredIdx), Math.max(0, series.length - 1));

  const { userPath, guestPath, userPts, guestPts } = useMemo(() => {
    const width = 420;
    const padX = 22;
    const topY = 26;
    const bottomY = 148;
    const maxVal = Math.max(
      1,
      ...series.map((s) => Math.max(s.usersActive, s.guestsActive))
    );
    const stepX = series.length > 1 ? (width - padX * 2) / (series.length - 1) : 0;

    const uPts = series.map((s, idx) => ({
      x: padX + idx * stepX,
      y: bottomY - (s.usersActive / maxVal) * (bottomY - topY),
    }));
    const gPts = series.map((s, idx) => ({
      x: padX + idx * stepX,
      y: bottomY - (s.guestsActive / maxVal) * (bottomY - topY),
    }));

    return {
      userPath: buildSmoothSvgPath(uPts),
      guestPath: buildSmoothSvgPath(gPts),
      userPts: uPts,
      guestPts: gPts,
    };
  }, [series]);

  const activePoint = series[activeIdx];
  const activeCoord = userPts[activeIdx];

  return (
    <div className="w-full">
      <svg
        viewBox="0 0 420 182"
        className="w-full h-[185px] overflow-visible"
        role="img"
        aria-label="Grafik aktivitas pengguna dan guest 7 hari terakhir"
      >
        <defs>
          <filter id="horizon-line-glow" x="-10%" y="-20%" width="120%" height="150%">
            <feDropShadow dx="0" dy="8" stdDeviation="5" floodColor="#4318FF" floodOpacity="0.16" />
          </filter>
        </defs>

        <path
          d={guestPath}
          fill="none"
          stroke="#39B8FF"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d={userPath}
          fill="none"
          stroke="#4318FF"
          strokeWidth="3.5"
          strokeLinecap="round"
          filter="url(#horizon-line-glow)"
        />

        {activeCoord && activePoint && (
          <g>
            <circle
              cx={activeCoord.x}
              cy={activeCoord.y}
              r="5.5"
              fill="#FFFFFF"
              stroke="#4318FF"
              strokeWidth="3"
            />
            <g transform={`translate(${Math.min(340, Math.max(4, activeCoord.x - 38))}, ${Math.max(0, activeCoord.y - 32)})`}>
              <rect width="76" height="22" rx="8" fill="#4318FF" />
              <text
                x="38"
                y="14.5"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10.5"
                fontWeight="700"
              >
                {activePoint.usersActive}U · {activePoint.guestsActive}G
              </text>
            </g>
          </g>
        )}

        {series.map((item, idx) => {
          const x = userPts[idx]?.x ?? 0;
          return (
            <g key={item.dateKey}>
              <text
                x={x}
                y="174"
                textAnchor="middle"
                fill={idx === activeIdx ? '#1B2559' : '#A3AED0'}
                fontSize="11"
                fontWeight={idx === activeIdx ? '700' : '500'}
              >
                {item.label}
              </text>
              <rect
                x={x - 24}
                y="0"
                width="48"
                height="180"
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onClick={() => setHoveredIdx(idx)}
              />
            </g>
          );
        })}

        {guestPts[activeIdx] && (
          <circle
            cx={guestPts[activeIdx].x}
            cy={guestPts[activeIdx].y}
            r="4"
            fill="#FFFFFF"
            stroke="#39B8FF"
            strokeWidth="2.5"
          />
        )}
      </svg>
    </div>
  );
}

function PieDonutChart({
  userSharePct,
  guestSharePct,
  idleSharePct,
}: {
  userSharePct: number;
  guestSharePct: number;
  idleSharePct: number;
}) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;

  const userLen = (userSharePct / 100) * circumference;
  const guestLen = (guestSharePct / 100) * circumference;
  const idleLen = (idleSharePct / 100) * circumference;

  return (
    <svg viewBox="0 0 140 140" className="w-36 h-36 mx-auto -rotate-90" role="img" aria-label="Proporsi pengguna vs guest">
      <circle
        cx="70"
        cy="70"
        r={radius}
        fill="none"
        stroke="#EFF4FB"
        strokeWidth="36"
      />
      {idleLen > 0 ? (
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#EFF4FB"
          strokeWidth="36"
        />
      ) : (
        <>
          {guestLen > 0 && (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#6AD2FF"
              strokeWidth="36"
              strokeDasharray={`${guestLen} ${circumference}`}
              strokeDashoffset={-userLen}
            />
          )}
          {userLen > 0 && (
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#4318FF"
              strokeWidth="36"
              strokeDasharray={`${userLen} ${circumference}`}
              strokeDashoffset={0}
            />
          )}
        </>
      )}
    </svg>
  );
}

export default function HorizonOverview({
  metrics,
  users,
  guests,
  visitors,
  needsVisitorSqlSetup = false,
  qrStats,
  limits,
  aiLimits,
  onNavigateTab,
  onCreateUser,
}: HorizonOverviewProps) {
  const [visitorFilter, setVisitorFilter] = useState<'all' | 'humans' | 'bots'>('all');

  const maxStackedVal = Math.max(
    1,
    ...metrics.series7d.map((d) => d.userDl + d.guestDl + d.totalAi)
  );
  const maxDeviceVal = Math.max(1, ...metrics.deviceBars.map((b) => b.count));

  const visitorSummary = useMemo(() => computeVisitorMetrics(visitors), [visitors]);
  const visitorSeries7d = useMemo(() => computeVisitorDailySeries(visitors, 7), [visitors]);
  const maxVisitorDayVal = useMemo(() => {
    const vals = visitorSeries7d.map((day) => {
      if (visitorFilter === 'humans') return day.humanUsers + day.humanGuests;
      if (visitorFilter === 'bots') return day.bots;
      return day.total;
    });
    return Math.max(1, ...vals);
  }, [visitorSeries7d, visitorFilter]);

  const filteredOverviewVisitors = useMemo(
    () => visitors.filter((row) => matchesVisitorFilter(row, visitorFilter)).slice(0, 5),
    [visitors, visitorFilter]
  );

  const recentUsers = users.slice(0, 5);
  const recentGuests = guests.slice(0, 5);

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Row 1: 6 MiniStatistics KPI Cards (Horizon UI Exact Layout) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-5">
        <div
          onClick={() => onNavigateTab('users')}
          className="bg-white rounded-[20px] px-5 py-[18px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div className="w-14 h-14 rounded-full bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0] truncate">Total Users</p>
            <p className="text-2xl font-bold text-[#1B2559] tabular-nums mt-0.5">
              {metrics.totalUsers}
            </p>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab('guests')}
          className="bg-white rounded-[20px] px-5 py-[18px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div className="w-14 h-14 rounded-full bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
            <Globe className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0] truncate">Total Guests</p>
            <p className="text-2xl font-bold text-[#1B2559] tabular-nums mt-0.5">
              {metrics.totalGuests}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[20px] px-5 py-[18px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0] truncate">Download Hari Ini</p>
            <p className="text-2xl font-bold text-[#1B2559] tabular-nums mt-0.5">
              {metrics.totalDailyDl}
            </p>
            <p className="text-[11px] font-medium text-[#A3AED0] mt-0.5">
              <span className="font-bold text-[#01B574]">
                {limits.user}/{limits.guest}
              </span>{' '}
              kuota harian
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[20px] px-5 py-[18px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0] truncate">AI Usage Hari Ini</p>
            <p className="text-2xl font-bold text-[#1B2559] tabular-nums mt-0.5">
              {metrics.totalDailyAi}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F4F7FE] text-[#422AFB] text-[11px] font-bold shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
            {aiLimits.user}/{aiLimits.guest}
          </span>
        </div>

        <div
          onClick={() => onNavigateTab('domains')}
          className="bg-white rounded-[20px] px-5 py-[18px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-4 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <div
            className="w-14 h-14 rounded-full text-white flex items-center justify-center shrink-0 shadow-sm"
            style={{ background: 'linear-gradient(90deg, #4481EB 0%, #04BEFE 100%)' }}
          >
            <QrCode className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0] truncate">QR &amp; Domains</p>
            <p className="text-2xl font-bold text-[#1B2559] tabular-nums mt-0.5">
              {qrStats ? qrStats.total : '0'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-[20px] px-5 py-[18px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
            <FileStack className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A3AED0] truncate">Total Output</p>
            <p className="text-2xl font-bold text-[#1B2559] tabular-nums mt-0.5">
              {metrics.totalAllTimeOutputs.toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* Row 2: TotalSpent-style Spline Curve + WeeklyRevenue-style Stacked Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={HORIZON_CARD}>
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[7px] bg-[#F4F7FE] text-[#A3AED0] text-xs font-semibold">
              <Calendar className="w-3.5 h-3.5" />7 Hari Terakhir (WIB)
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('users')}
              title="Lihat Users"
              className="w-[37px] h-[37px] rounded-[10px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#422AFB] flex items-center justify-center transition-colors cursor-pointer"
            >
              <BarChart3 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-5 items-stretch">
            <div className="sm:w-36 shrink-0 flex flex-col justify-between pt-2">
              <div>
                <p className="text-[34px] font-bold text-[#1B2559] leading-none tabular-nums">
                  {metrics.totalDailyDl + metrics.totalDailyAi}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-xs font-medium text-[#A3AED0]">Aksi Hari Ini</span>
                  <span className="text-xs font-bold text-[#01B574]">
                    {metrics.userSharePct}% User
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 mt-4 text-sm font-bold text-[#01B574]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Kuota Aktif</span>
                </div>
              </div>

              <div className="flex sm:flex-col gap-3 mt-4 text-xs text-[#707EAE]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4318FF]" />
                  User Aktif
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#39B8FF]" />
                  Guest Aktif
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <SplineActivityChart series={metrics.series7d} />
            </div>
          </div>
        </div>

        <div className={HORIZON_CARD}>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg sm:text-[20px] font-bold text-[#1B2559] leading-tight">
                Distribusi Download &amp; AI
              </h2>
              <p className="text-xs text-[#A3AED0] mt-0.5">
                Perbandingan User DL, Guest DL, dan AI per hari WIB
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              title="Pengaturan Kuota"
              className="w-[37px] h-[37px] rounded-[10px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#422AFB] flex items-center justify-center transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>

          <div className="h-[195px] flex items-end justify-between gap-2 sm:gap-4 px-2 pt-4">
            {metrics.series7d.map((day) => {
              const total = day.userDl + day.guestDl + day.totalAi;
              const barPct = total > 0 ? Math.max(18, Math.round((total / maxStackedVal) * 100)) : 20;
              const userPct = total > 0 ? (day.userDl / total) * 100 : 0;
              const guestPct = total > 0 ? (day.guestDl / total) * 100 : 0;
              const aiPct = total > 0 ? Math.max(0, 100 - userPct - guestPct) : 100;

              return (
                <div
                  key={day.dateKey}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                >
                  <div className="hidden group-hover:flex flex-col items-center absolute -top-2 z-20 pointer-events-none bg-[#1B2559] text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg whitespace-nowrap shadow-lg">
                    <span>
                      User {day.userDl} · Guest {day.guestDl} · AI {day.totalAi}
                    </span>
                  </div>
                  <div className="w-3 sm:w-4 h-[145px] rounded-full bg-[#EFF4FB] flex flex-col justify-end overflow-hidden">
                    <div
                      className="w-full rounded-full overflow-hidden flex flex-col justify-end transition-all duration-300"
                      style={{ height: `${barPct}%` }}
                    >
                      {aiPct > 0 && (
                        <div
                          className="w-full bg-[#E1E9F8]"
                          style={{ height: `${aiPct}%` }}
                        />
                      )}
                      {guestPct > 0 && (
                        <div
                          className="w-full bg-[#6AD2FF]"
                          style={{ height: `${guestPct}%` }}
                        />
                      )}
                      {userPct > 0 && (
                        <div
                          className="w-full bg-[#5E37FF]"
                          style={{ height: `${userPct}%` }}
                        />
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-[#A3AED0] mt-2.5">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Analisis Visitor (User & Guest Asli vs Bot & Crawler) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Left: 7-Day Human vs Bot Stacked Traffic Chart + Interactive Filter */}
        <div className={HORIZON_CARD}>
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-[20px] font-bold text-[#1B2559] leading-tight">
                  Analisis Visitor (Asli vs Bot)
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E6FAF5] text-[#01B574] text-[11px] font-bold">
                  {visitorSummary.humanRatePct}% Asli
                </span>
              </div>
              <p className="text-xs text-[#A3AED0] mt-0.5">
                Pelacakan sesi 7 hari terakhir (termasuk guest tanpa download)
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex p-1 rounded-full bg-[#F4F7FE] gap-0.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'humans', label: 'Asli' },
                    { id: 'bots', label: 'Bot' },
                  ] as const
                ).map((opt) => {
                  const active = visitorFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setVisitorFilter(opt.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? opt.id === 'bots'
                            ? 'bg-[#EE5D50] text-white'
                            : opt.id === 'humans'
                              ? 'bg-[#01B574] text-white'
                              : 'bg-[#4318FF] text-white'
                          : 'text-[#707EAE] hover:text-[#1B2559]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('visitors')}
                title="Buka tab lengkap Visitor & Bots"
                className="w-[34px] h-[34px] rounded-[10px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#422AFB] flex items-center justify-center transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {needsVisitorSqlSetup ? (
            <div className="rounded-[16px] bg-[#FFF6DA] border border-[#FFB547]/40 p-4 flex items-start gap-3 text-xs text-[#1B2559]">
              <ShieldAlert className="w-4 h-4 text-[#B7791F] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Tabel visitor belum aktif di Supabase</p>
                <p className="text-[#707EAE] mt-0.5">
                  Jalankan <code className="font-mono bg-white px-1 rounded">sql/sql_visitor_tracking.sql</code> untuk mengaktifkan grafik &amp; filter bot real-time.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-5 items-stretch">
              <div className="sm:w-44 shrink-0 flex flex-col justify-between">
                <div>
                  <p className="text-[32px] font-bold text-[#1B2559] leading-none tabular-nums">
                    {visitorFilter === 'humans'
                      ? visitorSummary.humanTotal
                      : visitorFilter === 'bots'
                        ? visitorSummary.botTotal
                        : visitorSummary.totalSessions}
                  </p>
                  <p className="text-xs font-medium text-[#A3AED0] mt-1.5">
                    {visitorFilter === 'humans'
                      ? 'Sesi Pengunjung Asli'
                      : visitorFilter === 'bots'
                        ? 'Sesi Bot & Suspek'
                        : `Total Sesi (${visitorSummary.totalPageViews} views)`}
                  </p>
                </div>

                <div className="space-y-2 mt-4 text-xs">
                  <div className="flex items-center justify-between text-[#1B2559]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#707EAE]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#4318FF]" />
                      User Asli
                    </span>
                    <span className="font-bold tabular-nums">{visitorSummary.humanUsers}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#1B2559]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#707EAE]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#01B574]" />
                      Guest Asli
                    </span>
                    <span className="font-bold tabular-nums">{visitorSummary.humanGuests}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#1B2559]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#707EAE]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#EE5D50]" />
                      Bot / Suspek
                    </span>
                    <span className="font-bold tabular-nums text-[#EE5D50]">
                      {visitorSummary.botTotal}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex-1 min-w-0 h-[185px] flex items-end justify-between gap-2 sm:gap-3 pt-4">
                {visitorSeries7d.map((day) => {
                  const visibleHumans =
                    visitorFilter === 'bots' ? 0 : day.humanUsers + day.humanGuests;
                  const visibleBots = visitorFilter === 'humans' ? 0 : day.bots;
                  const visibleTotal = visibleHumans + visibleBots;
                  const barPct =
                    visibleTotal > 0
                      ? Math.max(16, Math.round((visibleTotal / maxVisitorDayVal) * 100))
                      : 10;

                  const userPct = visibleTotal > 0 ? (day.humanUsers / visibleTotal) * 100 : 0;
                  const guestPct = visibleTotal > 0 ? (day.humanGuests / visibleTotal) * 100 : 0;
                  const botPct =
                    visibleTotal > 0 ? Math.max(0, 100 - (visitorFilter === 'bots' ? 0 : userPct + guestPct)) : 0;

                  return (
                    <div
                      key={day.dateKey}
                      className="flex-1 flex flex-col items-center h-full justify-end group relative"
                    >
                      <div className="hidden group-hover:flex flex-col items-center absolute -top-2 z-20 pointer-events-none bg-[#1B2559] text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg whitespace-nowrap shadow-lg">
                        <span>
                          User {day.humanUsers} · Guest {day.humanGuests} · Bot {day.bots}
                        </span>
                      </div>
                      <div className="w-3 sm:w-4 h-[140px] rounded-full bg-[#EFF4FB] flex flex-col justify-end overflow-hidden">
                        <div
                          className="w-full rounded-full overflow-hidden flex flex-col justify-end transition-all duration-300"
                          style={{ height: `${barPct}%` }}
                        >
                          {visibleTotal === 0 ? (
                            <div className="w-full h-full bg-[#E1E9F8]" />
                          ) : (
                            <>
                              {visitorFilter !== 'humans' && botPct > 0 && (
                                <div
                                  className="w-full bg-[#EE5D50]"
                                  style={{ height: `${botPct}%` }}
                                />
                              )}
                              {visitorFilter !== 'bots' && guestPct > 0 && (
                                <div
                                  className="w-full bg-[#01B574]"
                                  style={{ height: `${guestPct}%` }}
                                />
                              )}
                              {visitorFilter !== 'bots' && userPct > 0 && (
                                <div
                                  className="w-full bg-[#4318FF]"
                                  style={{ height: `${userPct}%` }}
                                />
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-[#A3AED0] mt-2">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Top Paths + Recent Live Visitor Feed (Filtered Asli / Bot) */}
        <div className={`${HORIZON_CARD} px-0 overflow-hidden flex flex-col justify-between`}>
          <div>
            <div className="px-6 flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-lg sm:text-[20px] font-bold text-[#1B2559]">
                  Pengunjung Terbaru
                </h2>
                <p className="text-xs text-[#A3AED0] mt-0.5">
                  Filter aktif:{' '}
                  <strong className="text-[#1B2559]">
                    {visitorFilter === 'humans'
                      ? 'Hanya User & Guest Asli'
                      : visitorFilter === 'bots'
                        ? 'Bot & Crawler Saja'
                        : 'Semua Traffic'}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('visitors')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#422AFB] text-xs font-bold transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Kelola Visitor
              </button>
            </div>

            {visitorSummary.topPaths.length > 0 && (
              <div className="px-6 pb-3 flex flex-wrap gap-1.5">
                {visitorSummary.topPaths.slice(0, 4).map((p) => (
                  <span
                    key={p.path}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F7FE] text-[11px] font-mono font-semibold text-[#1B2559]"
                  >
                    <span>{p.path}</span>
                    <span className="text-[#01B574] font-bold">{p.humanSessions}</span>
                    {p.botSessions > 0 && (
                      <span className="text-[#EE5D50] font-bold">/ {p.botSessions}b</span>
                    )}
                  </span>
                ))}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-y border-[#E9EDF7] text-[11px] font-bold uppercase tracking-wider text-[#A3AED0]">
                    <th className="px-6 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Identitas</th>
                    <th className="px-4 py-2.5">Halaman</th>
                    <th className="px-6 py-2.5 text-right">Aktif</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOverviewVisitors.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-8 text-center text-xs text-[#A3AED0]">
                        {needsVisitorSqlSetup
                          ? 'Belum ada data (aktifkan migrasi SQL visitor terlebih dahulu).'
                          : 'Belum ada sesi visitor pada filter ini.'}
                      </td>
                    </tr>
                  ) : (
                    filteredOverviewVisitors.map((row) => {
                      const visual = VISITOR_CLASSIFICATION_BADGES[row.classification];
                      return (
                        <tr
                          key={row.id}
                          onClick={() => onNavigateTab('visitors')}
                          className="hover:bg-[#F4F7FE]/60 transition-colors cursor-pointer"
                        >
                          <td className="px-6 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${visual.badgeClass}`}
                            >
                              {row.is_bot ? <Bot className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                              {visual.label}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-xs text-[#1B2559] truncate max-w-[160px]">
                              {row.user_email || row.ip_address || 'unknown'}
                            </div>
                            {(row.city || row.country) && (
                              <div className="inline-flex items-center gap-0.5 text-[10px] text-[#707EAE]">
                                <MapPin className="w-2.5 h-2.5" />
                                {[row.city, row.country].filter(Boolean).join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="inline-flex items-center gap-1 font-mono text-xs text-[#1B2559] truncate max-w-[130px]">
                              <Eye className="w-3 h-3 text-[#422AFB] shrink-0" />
                              <span className="truncate">{row.last_path || '/'}</span>
                            </div>
                          </td>
                          <td className="px-6 py-2.5 text-right text-xs font-semibold text-[#707EAE] whitespace-nowrap">
                            {new Date(row.last_seen_at).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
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
      </div>

      {/* Row 4: CheckTable (Recent Users) + DailyTraffic (Devices) + PieCard (User vs Guest) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Check Table Style: Recent Users */}
        <div className={`${HORIZON_CARD} px-0 overflow-hidden`}>
          <div className="px-6 flex items-center justify-between mb-4">
            <h2 className="text-lg sm:text-[22px] font-bold text-[#1B2559]">
              Registered Users
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('users')}
              className="w-[37px] h-[37px] rounded-[10px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#422AFB] flex items-center justify-center transition-colors cursor-pointer"
              title="Buka tab Registered Users"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E9EDF7] text-[11px] font-bold uppercase tracking-wider text-[#A3AED0]">
                  <th className="px-6 py-3">User</th>
                  <th className="px-4 py-3">DL</th>
                  <th className="px-4 py-3">AI</th>
                  <th className="px-6 py-3 text-right">Bergabung</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-sm text-[#A3AED0]">
                      Belum ada pengguna terdaftar.
                    </td>
                  </tr>
                ) : (
                  recentUsers.map((u) => {
                    const dl = u.daily_count ?? 0;
                    const maxDl = u.effective_limit ?? u.custom_limit ?? limits.user;
                    const ai = u.ai_daily_count ?? 0;
                    const maxAi = u.ai_effective_limit ?? u.ai_custom_limit ?? aiLimits.user;
                    const display =
                      u.raw_user_meta_data?.username ||
                      u.raw_user_meta_data?.full_name ||
                      u.email;
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-[#F4F7FE]/60 transition-colors cursor-pointer"
                        onClick={() => onNavigateTab('users')}
                      >
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded-[5px] flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                u.raw_user_meta_data?.is_admin
                                  ? 'bg-[#422AFB] text-white'
                                  : 'bg-[#E9E3FF] text-[#422AFB]'
                              }`}
                            >
                              {u.raw_user_meta_data?.is_admin ? 'A' : 'U'}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-[#1B2559] truncate max-w-[180px]">
                                {display}
                              </p>
                              <p className="text-[11px] text-[#A3AED0] truncate max-w-[180px]">
                                {u.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-bold text-[#1B2559] tabular-nums whitespace-nowrap">
                          {dl}/{maxDl}
                        </td>
                        <td className="px-4 py-3 font-bold text-[#422AFB] tabular-nums whitespace-nowrap">
                          {ai}/{maxAi}
                        </td>
                        <td className="px-6 py-3 text-right font-semibold text-[#707EAE] text-xs whitespace-nowrap">
                          {new Date(u.created_at).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 2 Mini Cards: Device Traffic + Account Proportion Pie */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className={`${HORIZON_CARD} flex flex-col justify-between`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#A3AED0]">Perangkat Tercatat</p>
                <div className="flex items-baseline gap-1.5 mt-1">
                  <span className="text-[32px] font-bold text-[#1B2559] leading-none tabular-nums">
                    {metrics.mobileCount + metrics.desktopCount + metrics.tabletCount}
                  </span>
                  <span className="text-xs font-medium text-[#A3AED0]">Device</span>
                </div>
              </div>
              <span className="text-xs font-bold text-[#01B574]">
                {metrics.mobilePct}% Mobile
              </span>
            </div>

            <div className="h-[175px] flex items-end justify-between gap-2.5 pt-6">
              {metrics.deviceBars.map((bar) => {
                const heightPct =
                  bar.count > 0 ? Math.max(14, Math.round((bar.count / maxDeviceVal) * 100)) : 8;
                return (
                  <div
                    key={bar.label}
                    className="flex-1 flex flex-col items-center h-full justify-end group"
                  >
                    <span className="text-[10px] font-bold text-[#422AFB] opacity-0 group-hover:opacity-100 transition-opacity mb-1 tabular-nums">
                      {bar.count}
                    </span>
                    <div
                      className="w-full max-w-[18px] rounded-t-[8px] transition-all duration-300"
                      style={{
                        height: `${heightPct}%`,
                        background:
                          bar.count > 0
                            ? 'linear-gradient(180deg, #4318FF 0%, rgba(67, 24, 255, 0.28) 100%)'
                            : '#EFF4FB',
                      }}
                    />
                    <span className="text-[10px] font-medium text-[#A3AED0] mt-2">
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`${HORIZON_CARD} flex flex-col justify-between`}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-base font-bold text-[#1B2559]">Proporsi Akun</p>
              <span className="text-xs font-bold text-[#A3AED0]">Live DB</span>
            </div>

            <PieDonutChart
              userSharePct={metrics.userSharePct}
              guestSharePct={metrics.guestSharePct}
              idleSharePct={metrics.idleSharePct}
            />

            <div className="bg-white rounded-[20px] shadow-[0px_18px_40px_rgba(112,144,176,0.12)] px-4 py-3 mt-3 flex items-center justify-around border border-[#F4F7FE]">
              <div className="text-center">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3AED0]">
                  <span className="w-2 h-2 rounded-full bg-[#4318FF]" />
                  <span>Users</span>
                </div>
                <p className="text-lg font-bold text-[#1B2559] tabular-nums">
                  {metrics.userSharePct}%
                </p>
              </div>
              <div className="w-px h-8 bg-[#E9EDF7]" />
              <div className="text-center">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3AED0]">
                  <span className="w-2 h-2 rounded-full bg-[#6AD2FF]" />
                  <span>Guests</span>
                </div>
                <p className="text-lg font-bold text-[#1B2559] tabular-nums">
                  {metrics.guestSharePct}%
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Complex Table Style (Guests Quota Progress) + Quick Config Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className={`${HORIZON_CARD} px-0 overflow-hidden`}>
          <div className="px-6 flex items-center justify-between mb-4">
            <h2 className="text-lg sm:text-[22px] font-bold text-[#1B2559]">
              Guest Downloads Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('guests')}
              className="w-[37px] h-[37px] rounded-[10px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#422AFB] flex items-center justify-center transition-colors cursor-pointer"
              title="Buka tab Guest Downloads"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E9EDF7] text-[11px] font-bold uppercase tracking-wider text-[#A3AED0]">
                  <th className="px-6 py-3">IP Address</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Akses Terakhir</th>
                  <th className="px-6 py-3">Kuota DL</th>
                </tr>
              </thead>
              <tbody>
                {recentGuests.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-sm text-[#A3AED0]">
                      Belum ada catatan aktivitas guest.
                    </td>
                  </tr>
                ) : (
                  recentGuests.map((g) => {
                    const dl = g.daily_downloads ?? 0;
                    const max = g.effective_limit ?? g.custom_limit ?? limits.guest;
                    const reached = max > 0 ? dl >= max : dl > 0;
                    const pct = max > 0 ? Math.min(100, Math.round((dl / max) * 100)) : 0;
                    const key = g.guest_key || `${g.ip_address}::${g.fingerprint || ''}`;
                    return (
                      <tr
                        key={key}
                        className="hover:bg-[#F4F7FE]/60 transition-colors cursor-pointer"
                        onClick={() => onNavigateTab('guests')}
                      >
                        <td className="px-6 py-3 font-mono text-xs font-bold text-[#1B2559]">
                          {g.ip_address}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {reached ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EE5D50]">
                              <AlertCircle className="w-4 h-4" /> Limit
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#01B574]">
                              <CheckCircle2 className="w-4 h-4" /> Aktif
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold text-[#707EAE] whitespace-nowrap">
                          {g.last_download
                            ? new Date(g.last_download).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                              })
                            : '-'}
                        </td>
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-2 rounded-full bg-[#EFF4FB] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  reached ? 'bg-[#EE5D50]' : 'bg-[#422AFB]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-[#1B2559] tabular-nums">
                              {dl}/{max}
                            </span>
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

        {/* Quick Control & System Status Card */}
        <div className={`${HORIZON_CARD} flex flex-col justify-between gap-5`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg sm:text-[22px] font-bold text-[#1B2559]">
                Ringkasan Sistem &amp; Aksi Cepat
              </h2>
              <span className="px-3 py-1 rounded-full bg-[#E9E3FF] text-[#422AFB] text-xs font-bold">
                WIB Auto-Reset
              </span>
            </div>
            <p className="text-sm text-[#707EAE] leading-relaxed">
              Kelola kuota harian Download &amp; AI, akun pengguna terdaftar, perangkat guest, serta domain kustom QR Code secara terpusat.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
              <div className="rounded-[16px] bg-[#F4F7FE] p-3.5">
                <p className="text-[11px] font-semibold text-[#A3AED0]">Limit DL User</p>
                <p className="text-xl font-bold text-[#1B2559] tabular-nums mt-0.5">
                  {limits.user}/hr
                </p>
              </div>
              <div className="rounded-[16px] bg-[#F4F7FE] p-3.5">
                <p className="text-[11px] font-semibold text-[#A3AED0]">Limit DL Guest</p>
                <p className="text-xl font-bold text-[#1B2559] tabular-nums mt-0.5">
                  {limits.guest}/hr
                </p>
              </div>
              <div className="rounded-[16px] bg-[#F4F7FE] p-3.5">
                <p className="text-[11px] font-semibold text-[#A3AED0]">Limit AI User</p>
                <p className="text-xl font-bold text-[#422AFB] tabular-nums mt-0.5">
                  {aiLimits.user}/hr
                </p>
              </div>
              <div className="rounded-[16px] bg-[#F4F7FE] p-3.5">
                <p className="text-[11px] font-semibold text-[#A3AED0]">Limit AI Guest</p>
                <p className="text-xl font-bold text-[#422AFB] tabular-nums mt-0.5">
                  {aiLimits.guest}/hr
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E9EDF7]">
            <button
              type="button"
              onClick={onCreateUser}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[16px] bg-[#422AFB] hover:bg-[#3311DB] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah User
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('visitors')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[16px] bg-[#E6FAF5] hover:bg-[#D5F5EC] text-[#018A58] text-sm font-semibold transition-colors cursor-pointer"
            >
              <Activity className="w-4 h-4" />
              Visitor ({visitorSummary.humanTotal} Asli · {visitorSummary.botTotal} Bot)
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('domains')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[16px] bg-[#F4F7FE] hover:bg-[#E9EDF7] text-[#1B2559] text-sm font-semibold transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-[#422AFB]" />
              QR ({qrStats?.total ?? 0}) · {qrStats?.totalScans ?? 0} Scan
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[16px] border border-[#E9EDF7] hover:bg-[#F4F7FE] text-[#707EAE] hover:text-[#1B2559] text-sm font-semibold transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              Atur Kuota
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
