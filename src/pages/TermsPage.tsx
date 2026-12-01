import { useEffect } from 'react';
import { Shield, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function TermsPage() {
    useEffect(() => {
        document.title = "Syarat & Ketentuan - FreeBuild CV";
        window.scrollTo(0, 0);
    }, []);

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 md:p-10">
                    <div className="flex items-center gap-4 mb-8">
                        <Link to="/" className="p-2 hover:bg-gray-100 rounded-full transition-colors" aria-label="Kembali">
                            <ArrowLeft className="w-5 h-5 text-gray-600" />
                        </Link>
                        <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                            <Shield className="w-6 h-6 text-blue-600" />
                        </div>
                        <h1 className="text-3xl font-bold text-gray-900">Syarat &amp; Ketentuan</h1>
                    </div>

                    <div className="prose prose-blue max-w-none text-gray-600">
                        <p className="text-sm border-b pb-4 mb-6 text-gray-500">
                            Terakhir diperbarui: 1 Desember 2026
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">1. Penerimaan Syarat</h2>
                        <p>
                            Dengan mengakses dan menggunakan <strong>FreeBuild CV</strong> (<code>www.freebuildcv.tech</code>), Anda menyetujui untuk terikat oleh Syarat dan Ketentuan ini serta{' '}
                            <Link to="/privacy" className="text-blue-600 hover:underline">Kebijakan Privasi</Link> dan{' '}
                            <Link to="/cookies" className="text-blue-600 hover:underline">Kebijakan Cookie</Link> kami. Jika Anda tidak menyetujui bagian mana pun, harap hentikan penggunaan layanan.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">2. Deskripsi Layanan</h2>
                        <p>
                            FreeBuild CV menyediakan alat bantu berbasis web untuk menyusun, mempratinjau, dan mengunduh Curriculum Vitae (CV) ATS-Friendly, Portfolio Deck (PDF/PPTX), serta QR Code dan halaman profil digital secara gratis.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">3. Kewajiban Pengguna</h2>
                        <ul className="list-disc pl-5 mt-2 space-y-2">
                            <li>Anda bertanggung jawab penuh atas keakuratan dan legalitas data yang Anda masukkan ke dalam CV, portofolio, maupun tautan QR.</li>
                            <li>Anda dilarang menggunakan layanan untuk penipuan, pemalsuan identitas, penyebaran konten berbahaya, spam, atau aktivitas melanggar hukum.</li>
                            <li>Anda bertanggung jawab menjaga kerahasiaan kata sandi dan keamanan akses akun Anda.</li>
                        </ul>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">4. Kebijakan Kredit Download Harian</h2>
                        <p>
                            Kami menerapkan sistem kuota unduhan harian agar seluruh pengguna dapat mengakses layanan secara adil dan stabil:
                        </p>
                        <ul className="list-disc pl-5 mt-2 space-y-2">
                            <li><strong>Pengguna Tamu (Guest):</strong> Mendapatkan kuota default <strong>6 unduhan per hari</strong> berdasarkan kombinasi IP address dan <em>device fingerprint</em>.</li>
                            <li><strong>Pengguna Terdaftar:</strong> Mendapatkan kuota default <strong>12 unduhan per hari</strong> setelah masuk ke akun.</li>
                            <li><strong>Reset Otomatis:</strong> Kuota harian direset otomatis setiap hari pukul <strong>00:00 WIB</strong>.</li>
                            <li>Pengelola berhak menyesuaikan batas kuota secara global maupun per akun/perangkat bila ditemukan aktivitas otomatis atau penyalahgunaan sistem.</li>
                        </ul>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">5. Batasan Tanggung Jawab</h2>
                        <p>
                            FreeBuild CV disediakan "sebagaimana adanya". Kami berupaya menjaga ketersediaan dan akurasi format ATS, namun kami tidak menjamin hasil perekrutan, panggilan wawancara, atau penerimaan kerja dari penggunaan dokumen yang dibuat di platform ini.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">6. Perubahan Syarat</h2>
                        <p>
                            Kami berhak memperbarui Syarat dan Ketentuan ini sewaktu-waktu seiring pengembangan fitur. Perubahan berlaku segera setelah dipublikasikan di halaman ini.
                        </p>

                        <div className="mt-12 p-6 bg-gray-50 rounded-xl border border-gray-100">
                            <p className="text-sm m-0">
                                Jika Anda memiliki pertanyaan tentang Syarat dan Ketentuan ini, hubungi kami di{' '}
                                <a href="mailto:support@freebuildcv.tech" className="text-blue-600 hover:underline">
                                    support@freebuildcv.tech
                                </a>{' '}
                                atau melalui halaman{' '}
                                <Link to="/contact" className="text-blue-600 hover:underline">
                                    Kontak
                                </Link>.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
