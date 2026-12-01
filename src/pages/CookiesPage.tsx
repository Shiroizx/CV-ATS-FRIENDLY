import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Cookie, Settings2 } from 'lucide-react';

export default function CookiesPage() {
  useEffect(() => {
    document.title = 'Kebijakan Cookie - FreeBuild CV';
    window.scrollTo(0, 0);
  }, []);

  const handleOpenBanner = () => {
    window.dispatchEvent(new CustomEvent('freebuild:open-cookie-banner'));
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 md:p-10">
          <div className="flex items-center gap-4 mb-8">
            <Link
              to="/"
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
              aria-label="Kembali"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
              <Cookie className="w-6 h-6 text-amber-600" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Kebijakan Cookie</h1>
          </div>

          <div className="prose prose-blue max-w-none text-gray-600 space-y-6">
            <p className="text-sm border-b pb-4 text-gray-500">
              Terakhir diperbarui: 1 Desember 2026
            </p>

            <p>
              Kebijakan Cookie ini menjelaskan bagaimana <strong>FreeBuild CV</strong> menggunakan cookie, <em>local storage</em>, <em>session storage</em>, dan teknologi serupa saat Anda mengunjungi atau menggunakan layanan kami di{' '}
              <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">www.freebuildcv.tech</code>.
            </p>

            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-3">1. Apa Itu Cookie &amp; Penyimpanan Lokal?</h2>
              <p>
                Cookie adalah berkas teks kecil yang disimpan oleh peramban (browser) di perangkat Anda saat mengakses sebuah situs web. Selain cookie, aplikasi web modern juga memanfaatkan <em>Local Storage</em> dan <em>Session Storage</em> untuk menyimpan draf pekerjaan Anda agar tidak hilang ketika halaman dimuat ulang.
              </p>
            </div>

            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-3">2. Jenis Cookie yang Kami Gunakan</h2>
              <ul className="list-disc pl-5 space-y-2.5">
                <li>
                  <strong>Cookie &amp; Penyimpanan Esensial:</strong> Diperlukan agar fitur inti situs berfungsi, seperti mempertahankan sesi masuk (login Supabase), menyimpan draf CV sementara di perangkat Anda, menyimpan preferensi persetujuan cookie, serta memvalidasi kuota unduhan harian secara adil.
                </li>
                <li>
                  <strong>Analitik Performa:</strong> Kami menggunakan analitik agregat (Vercel Analytics) untuk memahami jumlah kunjungan, halaman yang paling sering diakses, dan stabilitas aplikasi tanpa menjual data identitas pribadi Anda.
                </li>
                <li>
                  <strong>Cookie Periklanan Pihak Ketiga (Google AdSense):</strong> Situs ini menggunakan Google AdSense untuk menayangkan iklan guna menjaga layanan tetap gratis. Vendor pihak ketiga, termasuk Google, menggunakan cookie (termasuk cookie DART) untuk menayangkan iklan berdasarkan kunjungan Anda sebelumnya ke situs ini maupun situs lain di internet.
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-3">3. Mengelola Iklan Personalisasi Google</h2>
              <p>
                Penggunaan cookie periklanan oleh Google memungkinkan Google dan mitranya menayangkan iklan yang lebih relevan bagi Anda. Anda dapat menonaktifkan iklan yang dipersonalisasi kapan saja melalui halaman resmi{' '}
                <a
                  href="https://adssettings.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  Setelan Iklan Google (Google Ads Settings)
                </a>
                , atau mempelajari lebih lanjut di{' '}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  Kebijakan Periklanan Google
                </a>
                .
              </p>
            </div>

            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-3">4. Cara Mengatur atau Menghapus Cookie</h2>
              <p>
                Anda dapat mengatur preferensi cookie langsung di situs kami menggunakan tombol di bawah, atau memblokir/menghapus cookie melalui menu pengaturan privasi di browser Anda (Chrome, Edge, Firefox, maupun Safari). Menonaktifkan penyimpanan esensial dapat memengaruhi fitur simpan otomatis draf CV dan proses login.
              </p>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleOpenBanner}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Settings2 className="w-4 h-4" />
                  <span>Ubah Preferensi Cookie</span>
                </button>
              </div>
            </div>

            <div className="mt-8 p-5 bg-gray-50 rounded-xl border border-gray-100 text-sm">
              Pertanyaan lebih lanjut mengenai cookie atau privasi dapat dibaca di{' '}
              <Link to="/privacy" className="text-blue-600 hover:underline font-medium">
                Kebijakan Privasi
              </Link>{' '}
              atau diajukan melalui halaman{' '}
              <Link to="/contact" className="text-blue-600 hover:underline font-medium">
                Kontak Kami
              </Link>
              .
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
