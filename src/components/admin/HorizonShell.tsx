import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Bell,
  BookOpen,
  Globe,
  Home,
  Menu,
  MessageSquare,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { AdminTabId } from './adminTypes';

interface HorizonShellProps {
  activeTab: AdminTabId;
  onTabChange: (tab: AdminTabId) => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  loading: boolean;
  onRefresh: () => void;
  adminEmail?: string;
  needsSqlMigration: boolean;
  usersHittingLimit: number;
  guestsHittingLimit: number;
  limits: { user: number; guest: number };
  aiLimits: { user: number; guest: number };
  children: ReactNode;
}

interface SidebarMenuItem {
  id: AdminTabId;
  label: string;
  icon: typeof Home;
}

const MENU_ITEMS: SidebarMenuItem[] = [
  { id: 'overview', label: 'Main Dashboard', icon: Home },
  { id: 'users', label: 'Registered Users', icon: Users },
  { id: 'guests', label: 'Guest Downloads', icon: Globe },
  { id: 'visitors', label: 'Visitor & Bots', icon: Activity },
  { id: 'domains', label: 'QR & Domains', icon: QrCode },
  { id: 'guides', label: 'Panduan Karier', icon: BookOpen },
  { id: 'engagement', label: 'Ulasan & Interaksi', icon: MessageSquare },
  { id: 'settings', label: 'App Settings', icon: Settings },
];

const TAB_TITLES: Record<AdminTabId, string> = {
  overview: 'Main Dashboard',
  users: 'Registered Users',
  guests: 'Guest Downloads',
  visitors: 'Visitor & Bot Traffic',
  domains: 'QR & Domains',
  guides: 'Manajemen Panduan Karier',
  engagement: 'Statistik Panduan & Penilaian Layanan',
  settings: 'App Settings',
};

const SEARCH_PLACEHOLDERS: Record<AdminTabId, string> = {
  overview: 'Cari user, email, atau IP...',
  users: 'Cari email, nama, atau device...',
  guests: 'Cari IP, fingerprint, atau device...',
  visitors: 'Cari IP, email, path, negara, atau alasan bot...',
  domains: 'Cari di tab QR & Domains...',
  guides: 'Cari judul, slug, atau kategori panduan...',
  engagement: 'Cari slug panduan, komentar, atau ulasan layanan...',
  settings: 'Cari di daftar users / guests...',
};

export default function HorizonShell({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  loading,
  onRefresh,
  adminEmail,
  needsSqlMigration,
  usersHittingLimit,
  guestsHittingLimit,
  limits,
  aiLimits,
  children,
}: HorizonShellProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const alertCount =
    (needsSqlMigration ? 1 : 0) + (usersHittingLimit + guestsHittingLimit > 0 ? 1 : 0);

  const initials = (adminEmail || 'AD').slice(0, 2).toUpperCase();

  const renderSidebarContent = (onAfterSelect?: () => void) => (
    <div className="flex flex-col h-full bg-white text-[#1B2559] select-none">
      {/* Brand Lockup matching HORIZON FREE */}
      <div className="pt-8 pb-6 px-6 flex flex-col items-center">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-[22px] tracking-tight text-[#1B2559] hover:opacity-85 transition-opacity"
        >
          <span className="font-extrabold">FREEBUILD</span>
          <span className="font-normal">ADMIN</span>
        </Link>
        <div className="w-full h-px bg-[#E9EDF7] mt-7" />
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navigasi Admin" className="pl-7 pr-0 space-y-2.5 flex-1 overflow-y-auto">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                onAfterSelect?.();
              }}
              className="w-full flex items-center justify-between py-1.5 group cursor-pointer text-left"
            >
              <span className="flex items-center gap-4 min-w-0">
                <Icon
                  className={`w-5 h-5 shrink-0 transition-colors ${
                    isActive
                      ? 'text-[#422AFB]'
                      : 'text-[#8F9BBA] group-hover:text-[#1B2559]'
                  }`}
                />
                <span
                  className={`text-[15px] truncate transition-colors ${
                    isActive
                      ? 'font-bold text-[#1B2559]'
                      : 'font-medium text-[#8F9BBA] group-hover:text-[#1B2559]'
                  }`}
                >
                  {item.label}
                </span>
              </span>
              <span
                className={`w-[4px] h-[36px] rounded-[5px] transition-colors shrink-0 ${
                  isActive ? 'bg-[#422AFB]' : 'bg-transparent'
                }`}
              />
            </button>
          );
        })}

        <div className="pr-7 pt-3">
          <div className="h-px bg-[#E9EDF7] mb-3" />
          <Link
            to="/"
            className="w-full flex items-center gap-4 py-2 text-[#707EAE] hover:text-[#422AFB] transition-colors text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Kembali ke FreeBuild CV</span>
          </Link>
        </div>
      </nav>

      {/* Bottom Gradient Policy Card (Horizon SidebarCard style) */}
      <div className="px-5 pt-12 pb-6 mt-auto">
        <div
          className="relative rounded-[24px] px-4 pt-12 pb-5 text-center text-white"
          style={{ background: 'linear-gradient(135deg, #868CFF 0%, #4318FF 100%)' }}
        >
          <div
            className="w-[78px] h-[78px] rounded-full border-[5px] border-white flex items-center justify-center absolute -top-[39px] left-1/2 -translate-x-1/2 shadow-md"
            style={{ background: 'linear-gradient(135deg, #868CFF 0%, #4318FF 100%)' }}
          >
            <Sparkles className="w-7 h-7 text-white" />
          </div>
          <p className="text-base font-bold leading-snug mb-1.5">Kuota Reset 00:00 WIB</p>
          <p className="text-xs text-white/85 leading-relaxed mb-4">
            DL {limits.user} / {limits.guest} · AI {aiLimits.user} / {aiLimits.guest}
          </p>
          <button
            type="button"
            onClick={() => {
              onTabChange('settings');
              onAfterSelect?.();
            }}
            className="w-full py-2.5 px-4 rounded-[16px] bg-white/20 hover:bg-white/30 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Atur Kuota Global
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-[100dvh] bg-[#F4F7FE] text-[#1B2559] flex"
      style={{ fontFamily: '"DM Sans", "Plus Jakarta Sans", system-ui, sans-serif' }}
    >
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden xl:block w-[290px] shrink-0 fixed inset-y-0 left-0 z-40 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)]">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileDrawerOpen && (
        <div className="xl:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#1B2559]/30 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-[285px] max-w-[85vw] h-full bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Tutup menu sidebar"
              className="absolute top-4 right-4 p-2 rounded-xl text-[#8F9BBA] hover:text-[#1B2559] hover:bg-[#F4F7FE] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent(() => setMobileDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 xl:ml-[290px] flex flex-col">
        {/* Top Floating Blurred Navbar */}
        <header className="sticky top-0 z-30 px-4 sm:px-6 xl:px-[30px] pt-3 sm:pt-4">
          <div className="rounded-[16px] bg-[#F4F7FE]/80 backdrop-blur-[20px] px-3 sm:px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#707EAE] mb-1">
                <span>Pages</span>
                <span>/</span>
                <span className="text-[#1B2559]">{TAB_TITLES[activeTab]}</span>
              </div>
              <h1 className="text-[26px] sm:text-[32px] font-bold tracking-[-0.02em] leading-[1.15] text-[#1B2559] truncate">
                {TAB_TITLES[activeTab]}
              </h1>
            </div>

            {/* Right Floating White Pill Capsule (Search + Controls + Avatar) */}
            <div className="bg-white rounded-[30px] p-2 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.18)] flex items-center gap-2 w-full md:w-auto">
              <div className="flex items-center gap-2 bg-[#F4F7FE] rounded-[30px] px-3.5 py-2 flex-1 md:w-[210px] lg:w-[235px]">
                <Search className="w-4 h-4 text-[#1B2559] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={SEARCH_PLACEHOLDERS[activeTab]}
                  className="bg-transparent text-sm text-[#1B2559] placeholder:text-[#8F9BBA] outline-none w-full min-w-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="text-[#8F9BBA] hover:text-[#1B2559] cursor-pointer"
                    aria-label="Hapus pencarian"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="xl:hidden p-2 rounded-full text-[#8F9BBA] hover:text-[#1B2559] hover:bg-[#F4F7FE] transition-colors cursor-pointer"
                aria-label="Buka menu navigasi admin"
              >
                <Menu className="w-4 h-4" />
              </button>

              {/* Refresh Button */}
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                title="Muat ulang data"
                className="p-2 rounded-full text-[#8F9BBA] hover:text-[#422AFB] hover:bg-[#F4F7FE] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#422AFB]' : ''}`} />
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((prev) => !prev);
                    setProfileOpen(false);
                  }}
                  title="Status Sistem & Notifikasi"
                  className="relative p-2 rounded-full text-[#8F9BBA] hover:text-[#422AFB] hover:bg-[#F4F7FE] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {alertCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#EE5D50]" />
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setNotifOpen(false)}
                    />
                    <div className="absolute right-0 mt-3 w-80 bg-white rounded-[20px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.2)] p-5 z-50 border border-[#E9EDF7]">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-sm font-bold text-[#1B2559]">Notifikasi Sistem</p>
                        <span className="text-[11px] font-semibold text-[#422AFB] bg-[#E9E3FF] px-2 py-0.5 rounded-full">
                          {alertCount} info
                        </span>
                      </div>
                      <div className="space-y-2.5 text-xs">
                        {needsSqlMigration ? (
                          <div className="p-3 rounded-xl bg-[#FFF6DA] text-[#1B2559]">
                            <p className="font-bold text-[#B7791F]">Migrasi SQL Belum Lengkap</p>
                            <p className="text-[#707EAE] mt-0.5">
                              Jalankan skrip SQL kuota harian, AI, dan content-hash di Supabase SQL Editor.
                            </p>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl bg-[#E6FAF5] text-[#1B2559]">
                            <p className="font-bold text-[#01B574]">Skema Kuota &amp; AI Aktif</p>
                            <p className="text-[#707EAE] mt-0.5">
                              Sinkronisasi kuota harian &amp; rate limit berjalan normal.
                            </p>
                          </div>
                        )}
                        <div className="p-3 rounded-xl bg-[#F4F7FE] text-[#1B2559]">
                          <p className="font-bold">Batas Kuota Hari Ini</p>
                          <p className="text-[#707EAE] mt-0.5">
                            {usersHittingLimit} user &amp; {guestsHittingLimit} guest sudah mencapai batas download hari ini.
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Admin Avatar */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  aria-label="Menu akun admin"
                  className="w-10 h-10 rounded-full bg-[#11047A] hover:bg-[#422AFB] text-white text-xs font-bold flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  {initials}
                </button>

                {profileOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setProfileOpen(false)}
                    />
                    <div className="absolute right-0 mt-3 w-64 bg-white rounded-[20px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.2)] p-4 z-50 border border-[#E9EDF7]">
                      <div className="pb-3 mb-2 border-b border-[#E9EDF7]">
                        <p className="text-sm font-bold text-[#1B2559]">Admin Panel</p>
                        <p className="text-xs text-[#8F9BBA] truncate mt-0.5">
                          {adminEmail || 'Administrator'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          onTabChange('settings');
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#1B2559] hover:bg-[#F4F7FE] transition-colors cursor-pointer"
                      >
                        Pengaturan Kuota Global
                      </button>
                      <Link
                        to="/"
                        onClick={() => setProfileOpen(false)}
                        className="block w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#422AFB] hover:bg-[#E9E3FF]/50 transition-colors mt-1"
                      >
                        Kembali ke Beranda →
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 px-4 sm:px-6 xl:px-[30px] pt-5 pb-10 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
