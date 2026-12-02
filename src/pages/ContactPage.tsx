import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Mail, MessageSquare, Send } from 'lucide-react';

const OFFICIAL_EMAIL = 'support@freebuildcv.tech';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Pertanyaan Umum & Bantuan Akun');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    document.title = 'Kontak Kami - FreeBuild CV';
    window.scrollTo(0, 0);
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      // Abaikan bila clipboard tidak diizinkan
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`[FreeBuild CV] ${topic} - ${name.trim() || 'Pengguna'}`);
    const body = encodeURIComponent(
      `Nama: ${name.trim()}\nEmail Pengirim: ${email.trim()}\nTopik: ${topic}\n\nPesan:\n${message.trim()}`
    );
    window.location.href = `mailto:${OFFICIAL_EMAIL}?subject=${subject}&body=${body}`;
    setSubmitted(true);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] py-12 px-4 sm:px-6 lg:px-8 text-zinc-900">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-3xl border border-zinc-200/90 shadow-2xs p-6 sm:p-10">
          <div className="flex items-center gap-3 mb-6">
            <Link
              to="/"
              className="p-2 hover:bg-zinc-100 rounded-full transition-colors"
              aria-label="Kembali ke beranda"
            >
              <ArrowLeft className="w-5 h-5 text-zinc-600" />
            </Link>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Hubungi Pengelola
              </span>
              <h1 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-950">
                Kontak &amp; Dukungan
              </h1>
            </div>
          </div>

          <p className="text-zinc-600 text-base leading-relaxed mb-8">
            Punya pertanyaan terkait pembuatan CV, kuota unduhan harian, penghapusan data akun, pelaporan kendala teknis, atau kerja sama? Anda dapat menghubungi tim pengelola FreeBuild CV melalui saluran resmi di bawah ini.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Informasi Kontak */}
            <div className="md:col-span-5 space-y-4">
              <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mb-3">
                  <Mail className="w-5 h-5" />
                </div>
                <h2 className="font-home-display font-bold text-zinc-900">Email Dukungan Resmi</h2>
                <p className="text-sm text-zinc-600 mt-1 break-all font-medium">{OFFICIAL_EMAIL}</p>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition-colors cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Alamat Email</span>
                    </>
                  )}
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-zinc-200/80 space-y-2.5">
                <div className="flex items-center gap-2 font-home-display font-bold text-zinc-900">
                  <MessageSquare className="w-4 h-4 text-blue-600" />
                  <span>Estimasi Waktu Respon</span>
                </div>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  Kami meninjau pesan masuk pada hari kerja (Senin–Jumat, 09.00–17.00 WIB) dengan estimasi balasan 1–2 hari kerja.
                </p>
                <div className="pt-2 border-t border-zinc-200/70 text-xs text-zinc-500 space-y-1">
                  <p>
                    • Permintaan hapus akun / data: sertakan email akun terdaftar Anda.
                  </p>
                  <p>
                    • Laporan bug: sertakan tipe perangkat dan halaman tempat kendala muncul.
                  </p>
                </div>
              </div>
            </div>

            {/* Form Pesan */}
            <div className="md:col-span-7">
              <form
                onSubmit={handleSubmit}
                className="p-6 rounded-2xl border border-zinc-200/90 bg-white space-y-4"
              >
                <h2 className="font-home-display text-lg font-bold text-zinc-900">
                  Kirim Pesan Cepat
                </h2>

                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    Nama Lengkap
                  </label>
                  <input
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
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    Alamat Email Anda
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    Topik Pesan
                  </label>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white"
                  >
                    <option>Pertanyaan Umum &amp; Bantuan Akun</option>
                    <option>Laporan Bug / Masalah Ekspor PDF</option>
                    <option>Permintaan Privasi &amp; Penghapusan Data</option>
                    <option>Masalah Kuota Unduhan Harian</option>
                    <option>Kerja Sama &amp; Kemitraan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-zinc-700 mb-1">
                    Detail Pesan
                  </label>
                  <textarea
                    required
                    rows={4}
                    maxLength={1500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tuliskan pertanyaan atau detail kendala Anda..."
                    className="w-full px-3.5 py-2.5 text-sm bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white resize-y"
                  />
                </div>

                {submitted && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed">
                    Aplikasi email Anda dibuka dengan draf pesan ke <strong>{OFFICIAL_EMAIL}</strong>. Jika jendela email tidak muncul otomatis, silakan kirim langsung ke alamat tersebut.
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim via Email</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
