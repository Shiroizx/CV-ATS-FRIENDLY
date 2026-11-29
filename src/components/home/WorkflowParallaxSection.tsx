import { FileEdit, QrCode, Share2 } from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    icon: FileEdit,
    title: 'Susun Data & Pengalaman',
    description:
      'Masukkan profil, ringkasan, pendidikan, dan pengalaman kerja melalui formulir ringkas dengan pratinjau langsung.',
    detail: 'Mendukung format CV ATS, Creative Management, serta Portfolio proyek.',
  },
  {
    icon: QrCode,
    title: 'Kustomisasi QR & Kartu Digital',
    description:
      'Ubah tautan, kartu nama vCard, atau profil bisnis ke dalam QR Code bergaya modern lengkap dengan logo dan domain khusus.',
    detail: 'Tersedia 5 gaya kartu: Default, Brutalism, Editorial, Executive Card, dan Bento Grid.',
  },
  {
    icon: Share2,
    title: 'Bagikan & Perbarui Kapan Saja',
    description:
      'Unduh PDF A4 atau file QR resolusi tinggi dalam satu klik. Perubahan isi halaman digital otomatis aktif tanpa cetak ulang QR.',
    detail: 'Dapat dilindungi kata sandi dan dipantau dari halaman Riwayat QR.',
  },
];

/**
 * Bagian alur kerja terhubung dengan garis progres GSAP ScrollTrigger scrub dan kartu parallax.
 */
export default function WorkflowParallaxSection() {
  return (
    <section
      id="workflow"
      data-gsap-section="workflow"
      className="relative py-20 sm:py-28 bg-white border-t border-zinc-200/70 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Kolom Kiri: Penjelasan Mengikuti Scroll */}
          <div
            data-workflow-parallax="left"
            className="lg:col-span-5 lg:sticky lg:top-24 will-change-transform"
          >
            <h2 className="font-home-display text-3xl sm:text-4xl font-extrabold text-zinc-900 tracking-tight leading-[1.15]">
              Dari penyusunan CV hingga identitas digital siap pindai
            </h2>
            <p className="text-zinc-600 text-base mt-4 max-w-[44ch] leading-relaxed">
              Setiap dokumen dan kartu QR terhubung rapi agar proses melamar kerja maupun berbagi profil profesional terasa ringan.
            </p>
            <div className="mt-7 p-4 rounded-2xl bg-slate-50 border border-zinc-200/80 max-w-sm">
              <p className="text-xs font-semibold text-zinc-900">Semua fitur langsung aktif di browser</p>
              <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                Mulai menyusun tanpa wajib membuat akun, lalu simpan secara online kapan pun dibutuhkan.
              </p>
            </div>
          </div>

          {/* Kolom Kanan: 3 Langkah Berurutan dengan Garis Scrubbed */}
          <div className="lg:col-span-7 relative">
            {/* Rel garis latar & garis progres terpusat tepat di sumbu yang sama dengan simpul */}
            <div
              aria-hidden="true"
              className="absolute left-4 sm:left-5 top-9 bottom-28 w-[2px] -translate-x-1/2 bg-zinc-200/80 rounded-full overflow-hidden"
            >
              <div
                data-workflow-line
                className="w-full h-full bg-blue-600 rounded-full origin-top will-change-transform"
              />
            </div>

            <div className="space-y-6">
              {WORKFLOW_STEPS.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    data-workflow-parallax-card
                    className="relative pl-10 sm:pl-12 will-change-transform"
                  >
                    {/* Simpul penanda sejajar pusat garis */}
                    <span
                      aria-hidden="true"
                      className="absolute left-4 sm:left-5 top-7 -translate-x-1/2 z-10 w-4 h-4 rounded-full bg-white border-[3px] border-blue-600 shadow-2xs"
                    />

                    <div
                      data-workflow-card
                      className="relative bg-white rounded-2xl border border-zinc-200/90 p-6 sm:p-7 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.12)] hover:border-blue-300/80 transition-colors"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2.5 mb-1.5">
                            <span className="font-home-mono text-[11px] font-semibold text-blue-600">
                              0{idx + 1}
                            </span>
                            <h3 className="font-home-display text-lg sm:text-xl font-bold text-zinc-900">
                              {item.title}
                            </h3>
                          </div>
                          <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                            {item.description}
                          </p>
                          <p className="text-xs font-medium text-zinc-500 mt-3 pt-3 border-t border-zinc-100">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
