import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  HelpCircle,
  Mail,
  MapPin,
  MessageSquare,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { usePageSeo } from '../hooks/usePageSeo';
import { COMPANY_NAME, OFFICIAL_CONTACT_EMAIL } from '../lib/seo';

const SUPPORT_TOPICS = [
  'Pertanyaan Umum & Bantuan Akun',
  'Laporan Bug / Kendala Ekspor PDF',
  'Permintaan Privasi & Penghapusan Data',
  'Masalah Kuota Unduhan Harian',
  'Koreksi Artikel Panduan Karier',
  'Kerja Sama & Kemitraan',
] as const;

const QUICK_HELP_GUIDES = [
  {
    title: 'Penghapusan Akun & Data Pribadi',
    desc: 'Gunakan email akun yang terdaftar atau cantumkan alamat email akun tersebut pada pesan agar pengelola dapat memverifikasi dan menghapus riwayat CV maupun QR Anda.',
  },
  {
    title: 'Kuota Unduhan Harian (6 Tamu / 12 Akun)',
    desc: 'Kuota direset otomatis setiap pukul 00:00 WIB. Jika kuota tidak kembali atau muncul kendala validasi, sertakan info browser serta tangkapan layar pesan error.',
  },
  {
    title: 'Laporan Bug Tampilan & Ekspor PDF',
    desc: 'Sebutkan halaman yang bermasalah (misalnya ATS Builder, Portfolio Deck, atau QR Generator) serta jenis perangkat yang digunakan (Android, iPhone, atau Desktop).',
  },
  {
    title: 'Koreksi Materi Panduan & Kemitraan',
    desc: 'Sertakan tautan artikel di /panduan atau detail penawaran kemitraan agar dapat ditinjau oleh tim redaksi maupun pengelola platform.',
  },
] as const;

export default function ContactPage() {
  usePageSeo('/contact');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<string>(SUPPORT_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [formError, setFormError] = useState('');
  const [preparedDraft, setPreparedDraft] = useState<{
    subject: string;
    body: string;
    mailtoHref: string;
    gmailHref: string;
  } | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      // Abaikan bila izin clipboard dibatasi
    }
  };

  const handleCopyDraft = async () => {
    if (!preparedDraft) return;
    const text = `Kepada: ${OFFICIAL_CONTACT_EMAIL}\nSubjek: ${preparedDraft.subject}\n\n${preparedDraft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 2500);
    } catch {
      // Abaikan bila izin clipboard dibatasi
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim().length > 0) return;

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setFormError('Masukkan nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Masukkan alamat email yang valid agar kami dapat membalas pesan Anda.');
      return;
    }
    if (cleanMessage.length < 15) {
      setFormError('Tuliskan detail pertanyaan atau kendala minimal 15 karakter.');
      return;
    }

    setFormError('');
    const subject = `[FreeBuild CV] ${topic} - ${cleanName}`;
    const body = `Nama: ${cleanName}\nEmail Pengirim: ${cleanEmail}\nTopik: ${topic}\n\nPesan:\n${cleanMessage}`;
    const mailtoHref = `mailto:${OFFICIAL_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(OFFICIAL_CONTACT_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setPreparedDraft({ subject, body, mailtoHref, gmailHref });
    window.location.href = mailtoHref;
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] py-10 sm:py-14 px-4 sm:px-6 lg:px-8 text-zinc-900">
      <div className="max-w-5xl mx-auto space-y-8">
        <section className="bg-white rounded-3xl border border-zinc-200/90 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.18)] p-6 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-500"
            >
              <Link to="/" className="hover:text-blue-600 transition-colors">
                Beranda
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-zinc-900 font-semibold">Kontak Kami</span>
            </nav>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200/80 text-zinc-700 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          <div className="max-w-3xl mb-8">
            <span className="inline-block font-home-mono text-[11px] font-semibold uppercase tracking-wider text-blue-600 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full mb-3">
              Saluran Bantuan Resmi
            </span>
            <h1 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-950 tracking-tight leading-[1.15]">
              Kontak &amp; Dukungan FreeBuild CV
            </h1>
            <p className="text-zinc-600 text-base leading-relaxed mt-3 max-w-[64ch]">
              Punya pertanyaan seputar penyusunan CV ATS, kuota unduhan harian, permintaan hapus akun dan data, laporan bug ekspor PDF, atau koreksi artikel panduan? Hubungi pengelola FreeBuild CV melalui saluran resmi di bawah ini.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Kolom Kiri: Identitas & Saluran Resmi */}
            <aside className="lg:col-span-5 space-y-4">
              <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mb-3">
                  <Mail className="w-5 h-5" />
                </div>
                <h2 className="font-home-display font-bold text-zinc-900">
                  Email Dukungan Resmi
                </h2>
                <p className="text-sm text-zinc-700 mt-1 break-all font-semibold">
                  {OFFICIAL_CONTACT_EMAIL}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Email Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin Alamat Email</span>
                      </>
                    )}
                  </button>
                  <a
                    href={`mailto:${OFFICIAL_CONTACT_EMAIL}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Tulis Email Langsung</span>
                  </a>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80 space-y-3">
                <div className="flex items-center gap-2 font-home-display font-bold text-zinc-900">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span>Jam Operasional &amp; Estimasi Respon</span>
                </div>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  Pesan masuk ditinjau pada hari kerja (Senin–Jumat, 09.00–17.00 WIB) dengan estimasi balasan 1–2 hari kerja.
                </p>
                <div className="pt-3 border-t border-zinc-200/70 space-y-2 text-xs text-zinc-600">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>Operasional: Indonesia (www.freebuildcv.tech)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span>
                      Pengelola: <strong>{COMPANY_NAME}</strong> (Indonesia)
                    </span>
                  </div>
                </div>
              </div>
            </aside>

            {/* Kolom Kanan: Penyusun Pesan Kontak */}
            <div className="lg:col-span-7">
              <form
                onSubmit={handleSubmit}
                noValidate
                className="p-6 sm:p-7 rounded-2xl border border-zinc-200/90 bg-white space-y-4"
              >
                <div>
                  <h2 className="font-home-display text-lg font-bold text-zinc-900">
                    Siapkan Pesan ke Pengelola
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">
                    Isi formulir di bawah untuk menyusun draf email rapi, lalu kirim lewat aplikasi email perangkat Anda, Gmail Web, atau salin langsung ke clipboard.
                  </p>
                </div>

                {/* Honeypot anti-bot tersembunyi */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website-hp">Website</label>
                  <input
                    id="contact-website-hp"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-sm font-medium text-zinc-700 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Contoh: Raka Pratama"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-sm font-medium text-zinc-700 mb-1">
                      Alamat Email Anda
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-topic" className="block text-sm font-medium text-zinc-700 mb-1">
                    Topik Pesan
                  </label>
                  <select
                    id="contact-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                  >
                    {SUPPORT_TOPICS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-sm font-medium text-zinc-700 mb-1">
                    Detail Pesan
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={4}
                    maxLength={1500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan pertanyaan, detail kendala, atau tautan halaman terkait..."
                    className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white resize-y"
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs leading-relaxed"
                  >
                    {formError}
                  </div>
                )}

                {preparedDraft && (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-3">
                    <p className="leading-relaxed">
                      Draf pesan ke <strong>{OFFICIAL_CONTACT_EMAIL}</strong> siap dikirim. Jika aplikasi email di perangkat tidak terbuka otomatis, gunakan salah satu pilihan berikut:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={preparedDraft.gmailHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100/70 text-emerald-900 font-semibold transition-colors"
                      >
                        <span>Buka Draf di Gmail Web</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyDraft}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100/70 text-emerald-900 font-semibold transition-colors cursor-pointer"
                      >
                        {copiedDraft ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Format Pesan Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin Format Pesan</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Susun &amp; Kirim via Email</span>
                </button>

                <p className="flex items-start gap-2 text-[11px] text-zinc-500 leading-relaxed pt-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Nama dan alamat email Anda hanya dipakai untuk keperluan membalas pesan sesuai{' '}
                    <Link to="/privacy" className="text-blue-600 hover:underline font-medium">
                      Kebijakan Privasi
                    </Link>
                    . Halaman ini tidak menyimpan data pesan secara diam-diam.
                  </span>
                </p>
              </form>
            </div>
          </div>
        </section>

        {/* Panduan Cepat Sebelum Menghubungi */}
        <section className="bg-white rounded-3xl border border-zinc-200/90 shadow-2xs p-6 sm:p-10">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600 mb-2">
            <HelpCircle className="w-4 h-4" />
            <span>Panduan Cepat Sebelum Menghubungi</span>
          </div>
          <h2 className="font-home-display text-2xl font-extrabold text-zinc-950 tracking-tight mb-6">
            Informasi yang Sebaiknya Disertakan agar Lebih Cepat Ditangani
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {QUICK_HELP_GUIDES.map((item) => (
              <div
                key={item.title}
                className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80"
              >
                <h3 className="font-home-display text-base font-bold text-zinc-900 mb-1.5">
                  {item.title}
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
