export const AI_PROGRESS_STEP_INTERVAL_MS = 2000;

export type AiProgressIconKey = 'document' | 'scan' | 'analyze' | 'keywords' | 'summary';

export interface AiProgressStepSpec {
  iconKey: AiProgressIconKey;
  title: string;
  subtitle: string;
  progress: number;
}

export const CV_REVIEW_PROGRESS_STEPS: AiProgressStepSpec[] = [
  {
    iconKey: 'document',
    title: 'Memuat dokumen CV Anda...',
    subtitle: 'Menyiapkan isi teks PDF agar siap diperiksa tahap demi tahap.',
    progress: 20,
  },
  {
    iconKey: 'scan',
    title: 'Memeriksa struktur & keterbacaan ATS...',
    subtitle: 'Mengecek kelengkapan kontak, susunan bagian, dan kerapian alur teks.',
    progress: 42,
  },
  {
    iconKey: 'analyze',
    title: 'Menganalisis pengalaman & pencapaian...',
    subtitle: 'Menilai relevansi tanggung jawab, keahlian, dan dampak kerja.',
    progress: 64,
  },
  {
    iconKey: 'keywords',
    title: 'Menyesuaikan dengan target posisi...',
    subtitle: 'Mengevaluasi kata kunci bidang pekerjaan yang paling berpengaruh.',
    progress: 82,
  },
  {
    iconKey: 'summary',
    title: 'Menyusun skor & rangkuman akhir...',
    subtitle: 'Merangkai hasil audit beserta saran optimasi untuk Anda.',
    progress: 96,
  },
];

export const CV_SUMMARY_PROGRESS_STEPS: AiProgressStepSpec[] = [
  {
    iconKey: 'document',
    title: 'Memuat data diri Anda...',
    subtitle: 'Mengambil nama, riwayat studi, dan keahlian utama.',
    progress: 20,
  },
  {
    iconKey: 'scan',
    title: 'Membaca pengalaman & pelatihan...',
    subtitle: 'Memilih poin terkuat yang layak ditonjolkan di awal CV.',
    progress: 42,
  },
  {
    iconKey: 'analyze',
    title: 'Menyusun alur ringkasan profil...',
    subtitle: 'Merangkai 3–4 kalimat padat tanpa bahasa klise.',
    progress: 64,
  },
  {
    iconKey: 'keywords',
    title: 'Menyelaraskan istilah bidang Anda...',
    subtitle: 'Menjaga kata kunci tetap alami dan ramah sistem ATS.',
    progress: 82,
  },
  {
    iconKey: 'summary',
    title: 'Merapikan draf akhir ringkasan...',
    subtitle: 'Memastikan format teks siap tampil rapi di preview PDF.',
    progress: 96,
  },
];

export const CV_EXPERIENCE_PROGRESS_STEPS: AiProgressStepSpec[] = [
  {
    iconKey: 'document',
    title: 'Membaca draf deskripsi Anda...',
    subtitle: 'Menangkap konteks peran, tempat kerja, dan tanggung jawab.',
    progress: 20,
  },
  {
    iconKey: 'scan',
    title: 'Mengidentifikasi tugas & kontribusi...',
    subtitle: 'Memisahkan aktivitas utama agar jelas terbaca rekruter.',
    progress: 42,
  },
  {
    iconKey: 'analyze',
    title: 'Mengolah kata kerja aktif ATS...',
    subtitle: 'Memperkuat struktur kalimat awal pada setiap poin.',
    progress: 64,
  },
  {
    iconKey: 'keywords',
    title: 'Menyelaraskan keahlian relevan...',
    subtitle: 'Menghubungkan peran dengan tools yang Anda kuasai.',
    progress: 82,
  },
  {
    iconKey: 'summary',
    title: 'Merapikan daftar poin akhir...',
    subtitle: 'Memastikan format bullet list ringkas dan profesional.',
    progress: 96,
  },
];

/**
 * Mengembalikan indeks tahap berikutnya dengan looping otomatis kembali ke 0 setelah tahap terakhir.
 */
export function getNextAiStepIndex(currentIndex: number, totalSteps: number): number {
  if (totalSteps <= 0) return 0;
  return (Math.max(0, currentIndex) + 1) % totalSteps;
}
