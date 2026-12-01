import { useEffect } from 'react';
import { Lock, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function PrivacyPage() {
    useEffect(() => {
        document.title = "Kebijakan Privasi - FreeBuild CV";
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
                        <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                            <Lock className="w-6 h-6 text-green-600" />
                        </div>
                        <h1 className="text-3xl font-bold text-gray-900">Kebijakan Privasi</h1>
                    </div>

                    <div className="prose prose-green max-w-none text-gray-600">
                        <p className="text-sm border-b pb-4 mb-6 text-gray-500">
                            Terakhir diperbarui: 1 Desember 2026
                        </p>

                        <p>
                            Privasi Anda sangat penting bagi kami di <strong>FreeBuild CV</strong> (<code>www.freebuildcv.tech</code>). Kebijakan Privasi ini menjelaskan jenis informasi yang kami kumpulkan, cara penggunaannya, serta hak Anda saat menggunakan layanan kami.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">1. Informasi yang Kami Kumpulkan</h2>
                        <p>Kami mengumpulkan informasi berikut saat Anda menggunakan situs web kami:</p>
                        <ul className="list-disc pl-5 mt-2 space-y-2">
                            <li><strong>Informasi Pendaftaran:</strong> Alamat email dan username saat Anda membuat akun.</li>
                            <li><strong>Data Curriculum Vitae (CV), Portofolio &amp; QR:</strong> Data pribadi, pendidikan, pengalaman kerja, gambar proyek, dan informasi vCard yang Anda masukkan ke dalam builder untuk keperluan penyimpanan cloud (khusus pengguna yang login).</li>
                            <li><strong>Log Penggunaan:</strong> Catatan unduhan (riwayat unduhan) beserta jenis template yang digunakan.</li>
                            <li><strong>IP Address, Device Fingerprint &amp; Informasi Perangkat:</strong> Digunakan untuk mengelola kuota unduhan harian secara adil (kombinasi IP + Fingerprint pada pengguna tamu serta identifikasi tipe perangkat/OS/browser) dan mencegah penyalahgunaan layanan.</li>
                        </ul>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">2. Bagaimana Kami Menggunakan Informasi Anda</h2>
                        <ul className="list-disc pl-5 mt-2 space-y-2">
                            <li>Menyediakan layanan utama untuk menyusun, menyimpan, dan mengekspor CV, Portofolio, serta QR Code.</li>
                            <li>Menyimpan riwayat dokumen Anda di cloud agar dapat diedit kembali lintas perangkat (khusus pengguna login).</li>
                            <li>Mengelola sistem kuota unduhan harian (reset otomatis setiap pukul 00:00 WIB) secara adil dan terukur.</li>
                            <li>Meningkatkan performa, kompatibilitas perangkat, dan keamanan layanan web kami.</li>
                        </ul>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">3. Keamanan Data Pembuatan CV</h2>
                        <p>
                            Bagi pengguna <strong>Guest</strong> (tanpa login), data yang diketikkan di dalam form CV hanya diproses secara lokal pada browser perangkat Anda melalui <em>Local Storage</em> dan <strong>tidak dikirim maupun disimpan</strong> ke server kami.
                        </p>
                        <p className="mt-2">
                            Bagi pengguna <strong>Terdaftar</strong>, data CV dan QR diunggah ke database Supabase yang dienkripsi dan diamankan dengan kebijakan <em>Row Level Security (RLS)</em> sehingga hanya akun Anda yang memiliki akses atas riwayat dokumen Anda sendiri.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">4. Cookie, Penyimpanan Lokal &amp; Google AdSense</h2>
                        <p>
                            FreeBuild CV menggunakan penyimpanan lokal browser dan cookie esensial untuk menjaga sesi login, menyimpan draf sementara, serta mencatat preferensi persetujuan cookie Anda.
                        </p>
                        <p className="mt-2">
                            Selain itu, kami bekerja sama dengan <strong>Google AdSense</strong> sebagai penyedia layanan iklan pihak ketiga untuk membantu mendanai operasional situs agar tetap gratis. Google menggunakan cookie (termasuk cookie DART) untuk menayangkan iklan kepada pengguna berdasarkan kunjungan ke situs ini dan situs web lain di internet. Anda dapat menonaktifkan penggunaan cookie iklan personalisasi melalui{' '}
                            <a
                                href="https://adssettings.google.com/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-green-600 hover:underline"
                            >
                                Setelan Iklan Google
                            </a>
                            . Penjelasan lengkap tersedia pada halaman{' '}
                            <Link to="/cookies" className="text-green-600 hover:underline">
                                Kebijakan Cookie
                            </Link>.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">5. Berbagi Informasi Pihak Ketiga</h2>
                        <p>
                            Kami <strong>tidak menjual, memperdagangkan, atau menyewakan</strong> informasi identitas pribadi maupun isi CV Anda kepada pihak ketiga mana pun. Data analitik yang dikumpulkan bersifat agregat untuk evaluasi trafik dan keandalan sistem.
                        </p>

                        <h2 className="text-xl font-bold text-gray-900 mt-8 mb-4">6. Penghapusan Data</h2>
                        <p>
                            Anda dapat mengajukan penghapusan akun beserta seluruh data CV dan QR yang tersimpan di server kami kapan saja melalui halaman{' '}
                            <Link to="/contact" className="text-green-600 hover:underline">
                                Kontak Kami
                            </Link>{' '}
                            atau email resmi kami.
                        </p>

                        <div className="mt-12 p-6 bg-gray-50 rounded-xl border border-gray-100">
                            <p className="text-sm m-0">
                                Jika Anda memiliki pertanyaan mengenai Kebijakan Privasi ini, hubungi kami di{' '}
                                <a href="mailto:support@freebuildcv.tech" className="text-green-600 hover:underline">
                                    support@freebuildcv.tech
                                </a>{' '}
                                atau kunjungi halaman{' '}
                                <Link to="/contact" className="text-green-600 hover:underline">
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
