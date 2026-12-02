import { createSupabaseAdmin } from './_partnerAuth.js';
import {
  checkDistributedRateLimit,
  getTrustedClientIp,
  jsonSecurityResponse,
  readJsonBodyWithLimit,
} from './_security.js';

interface AiCvContext {
  fullName?: string;
  position?: string;
  company?: string;
  employmentType?: string;
  skills?: string;
  education?: string;
  experiencesSummary?: string;
  bootcamps?: string;
  awards?: string;
  hobbies?: string;
}

interface AiCvRequestBody {
  mode?: 'summary' | 'experience' | 'review';
  currentText?: string;
  context?: AiCvContext;
  cvText?: string;
  targetRole?: string;
  pageCount?: number;
  fileName?: string;
  hasScrambledStreamOrder?: boolean;
}

function stripHtmlTags(raw: string): string {
  return raw.slice(0, 20000).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function clampField(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.split('\0').join('').trim().slice(0, maxLen);
}

function cleanModelOutput(raw: string): string {
  return raw
    .replace(/^```html\s*/i, '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

function parseReviewJsonFromModel(raw: string): Record<string, unknown> | null {
  const cleaned = cleanModelOutput(raw);
  let candidate = cleaned;
  if (!candidate.startsWith('{')) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      candidate = cleaned.slice(start, end + 1);
    }
  }
  try {
    const parsed = JSON.parse(candidate) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.executiveSummary !== 'string' || !obj.executiveSummary.trim()) return null;
    return obj;
  } catch {
    return null;
  }
}

async function verifyLoggedInReviewCaller(
  request: Request
): Promise<{ userId: string } | { errorResponse: Response }> {
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!bearer) {
    return {
      errorResponse: jsonSecurityResponse(
        {
          error: 'Silakan login terlebih dahulu untuk menggunakan fitur AI.',
          requiresAuth: true,
        },
        401
      ),
    };
  }

  const supabaseAdmin = createSupabaseAdmin();
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin.auth.getUser(bearer);
    if (error || !data?.user?.id) {
      return {
        errorResponse: jsonSecurityResponse(
          {
            error: 'Sesi login Anda tidak valid atau sudah berakhir. Silakan login kembali.',
            requiresAuth: true,
          },
          401
        ),
      };
    }
    return { userId: data.user.id };
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (supabaseUrl && anonKey) {
    try {
      const authRes = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${bearer}`,
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!authRes.ok) {
        return {
          errorResponse: jsonSecurityResponse(
            {
              error: 'Sesi login Anda tidak valid atau sudah berakhir. Silakan login kembali.',
              requiresAuth: true,
            },
            401
          ),
        };
      }
      const userJson = (await authRes.json()) as { id?: string };
      if (userJson?.id) {
        return { userId: userJson.id };
      }
    } catch {
      return {
        errorResponse: jsonSecurityResponse(
          { error: 'Gagal memverifikasi sesi login di server.' },
          503
        ),
      };
    }
  }

  return {
    errorResponse: jsonSecurityResponse(
      { error: 'Konfigurasi autentikasi server belum lengkap.' },
      500
    ),
  };
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonSecurityResponse(
      {
        error: 'GEMINI_API_KEY belum dikonfigurasi di server (.env.local atau Vercel Environment Variables).',
      },
      500
    );
  }

  const supabaseAdmin = createSupabaseAdmin();
  const clientIp = getTrustedClientIp(request);

  // 1. Rate limit berbasis IP sebelum membaca payload/memanggil Auth API (anti-DDoS L7)
  const ipRate = await checkDistributedRateLimit({
    namespace: 'ai_cv_ip',
    key: clientIp,
    max: 20,
    windowSec: 60,
    supabaseAdmin,
  });
  if (!ipRate.allowed) {
    return jsonSecurityResponse(
      {
        error: `Terlalu banyak permintaan dari jaringan Anda. Coba lagi dalam ${ipRate.retryAfterSeconds} detik.`,
        rateLimited: true,
        retryAfterSeconds: ipRate.retryAfterSeconds,
      },
      429,
      { 'Retry-After': String(ipRate.retryAfterSeconds) }
    );
  }

  // 2. Verifikasi login SEBELUM parsing body JSON besar
  const authCheck = await verifyLoggedInReviewCaller(request);
  if ('errorResponse' in authCheck) {
    return authCheck.errorResponse;
  }

  // 3. Baca body JSON dengan batas maksimum 120 KB
  const parsedBody = await readJsonBodyWithLimit<AiCvRequestBody & Record<string, unknown>>(
    request,
    120_000
  );
  if (!parsedBody.ok) {
    return parsedBody.response;
  }
  const body = parsedBody.data;

  const mode = body.mode;
  if (mode !== 'summary' && mode !== 'experience' && mode !== 'review') {
    return jsonSecurityResponse({ error: 'Mode AI tidak valid.' }, 400);
  }

  const cleanInput = stripHtmlTags(clampField(body.currentText, 6000)).slice(0, 1500);
  const rawCtx = body.context && typeof body.context === 'object' ? body.context : {};
  const ctx: AiCvContext = {
    fullName: clampField(rawCtx.fullName, 120),
    position: clampField(rawCtx.position, 160),
    company: clampField(rawCtx.company, 160),
    employmentType: clampField(rawCtx.employmentType, 80),
    skills: clampField(rawCtx.skills, 1000),
    education: clampField(rawCtx.education, 1200),
    experiencesSummary: clampField(rawCtx.experiencesSummary, 2500),
    bootcamps: clampField(rawCtx.bootcamps, 1200),
    awards: clampField(rawCtx.awards, 1200),
    hobbies: clampField(rawCtx.hobbies, 400),
  };
  const cleanReviewText = clampField(body.cvText, 16000);
  const targetRole = clampField(body.targetRole, 120);
  const safeFileName = clampField(body.fileName, 80) || 'cv.pdf';
  const pageCount =
    typeof body.pageCount === 'number' && body.pageCount > 0
      ? Math.min(20, Math.round(body.pageCount))
      : 1;

  // 4. Validasi syarat tiap mode sebelum memotong kuota
  if (mode === 'review') {
    if (cleanReviewText.length < 80) {
      return jsonSecurityResponse(
        {
          error:
            'Teks PDF yang terbaca terlalu sedikit atau file berupa gambar scan. Pastikan file PDF memiliki teks asli minimal 80 karakter.',
        },
        400
      );
    }
  } else if (mode === 'summary') {
    const missing: string[] = [];
    if (!ctx.fullName) missing.push('Nama Lengkap');
    if (!ctx.education) missing.push('Pendidikan');
    if (!ctx.skills) missing.push('Keahlian (Skills)');
    if (missing.length > 0) {
      return jsonSecurityResponse(
        {
          error: `Lengkapi terlebih dahulu: ${missing.join(', ')} sebelum menggunakan AI Ringkasan Profil.`,
        },
        400
      );
    }
  } else {
    const missing: string[] = [];
    if (!ctx.company) missing.push('Nama Perusahaan');
    if (!ctx.position) missing.push('Posisi / Jabatan');
    if (cleanInput.length < 10) {
      missing.push('Draf Deskripsi Pekerjaan (wajib diisi terlebih dahulu, tidak boleh kosong)');
    }
    if (missing.length > 0) {
      return jsonSecurityResponse(
        {
          error: `Lengkapi terlebih dahulu: ${missing.join(', ')} sebelum menggunakan Rapikan dengan AI.`,
        },
        400
      );
    }
  }

  // 5. Rate limit terdistribusi sisi server: maks 3 permintaan per menit per akun user
  const userRate = await checkDistributedRateLimit({
    namespace: 'ai_cv_user',
    key: authCheck.userId,
    max: 3,
    windowSec: 60,
    supabaseAdmin,
  });
  if (!userRate.allowed) {
    return jsonSecurityResponse(
      {
        error: `Terlalu banyak permintaan AI (maksimal 3x per menit). Silakan tunggu ${userRate.retryAfterSeconds} detik sebelum mencoba lagi.`,
        rateLimited: true,
        retryAfterSeconds: userRate.retryAfterSeconds,
      },
      429,
      { 'Retry-After': String(userRate.retryAfterSeconds) }
    );
  }

  // 6. Penegakan kuota harian AI di sisi server (menutup bypass client JS)
  let serverQuotaConsumed = false;
  let quotaPayload: { count: number; max: number; remaining: number } | undefined;

  if (supabaseAdmin) {
    try {
      const { data: qData, error: qErr } = await supabaseAdmin.rpc('consume_user_ai_quota_server', {
        p_user_id: authCheck.userId,
      });
      if (!qErr && qData && typeof qData === 'object') {
        const q = qData as {
          allowed?: boolean;
          count?: number;
          max?: number;
          remaining?: number;
        };
        if (q.allowed === false) {
          return jsonSecurityResponse(
            {
              error: `Batas kredit AI harian Anda (${q.count ?? 10}/${q.max ?? 10}) sudah tercapai. Kuota direset setiap 00:00 WIB.`,
              quotaExceeded: true,
            },
            429
          );
        }
        if (q.allowed === true) {
          serverQuotaConsumed = true;
          quotaPayload = {
            count: Number(q.count ?? 0),
            max: Number(q.max ?? 10),
            remaining: Number(q.remaining ?? 0),
          };
        }
      }
    } catch {
      // Fallback mulus bila migrasi SQL consume_user_ai_quota_server belum dijalankan
    }
  }

  const refundQuotaIfConsumed = async () => {
    if (!serverQuotaConsumed || !supabaseAdmin) return;
    serverQuotaConsumed = false;
    try {
      await supabaseAdmin.rpc('refund_user_ai_quota_server', { p_user_id: authCheck.userId });
    } catch {
      // Abaikan error refund sekunder
    }
  };

  const prompt =
    mode === 'review'
      ? `Kamu adalah rekruter senior dan spesialis sistem ATS (Applicant Tracking System) lintas bidang yang objektif, inklusif, tajam, dan bebas kata-kata klise AI.
Pelamar di platform ini berasal dari BERBAGAI latar belakang di Indonesia maupun luar negeri — mulai dari Hukum/Legal, Logistik/Supply Chain, Sales/Marketing, Manajemen, Administrasi/Perkantoran, Accounting/Finance, Tenaga Pendidikan (Guru/Dosen), Kesehatan/Jasmani-Rohani, Keagamaan/Sosial, Psikologi, Konsultan, HR/People, Manufaktur, Kreatif, IT, hingga pelajar SMA/SMK maupun peran non-korporat — dalam Bahasa Indonesia maupun Bahasa Inggris/internasional.
Tugas: Analisis teks CV hasil ekstraksi PDF di bawah ini sesuai KONTEKS PROFESI & WILAYAH KANDIDAT (JANGAN berpatokan pada standar CV IT bila bukan pelamar IT), lalu kembalikan hasil dalam format JSON valid berbahasa Indonesia.

ATURAN PENILAIAN & ANTI-BIAS PROFESI (WAJIB DIIKUTI):
1. Teks CV di bawah SUDAH diurutkan sesuai posisi visual dari atas ke bawah halaman PDF. Nilailah posisi bagian BERDASARKAN urutan yang tampil di TEKS CV di bawah ini — JANGAN mengklaim Summary ada di bawah bila dalam TEKS CV ini posisinya sudah di atas setelah data diri.
2. Nilai berdasarkan KONTEKS PROFESI KANDIDAT:
   - Jangan pernah menggunakan tolok ukur CV IT untuk profesi non-IT (misalnya akuntan, staf hukum, sales, logistik, guru, tenaga keagamaan, psikolog, konsultan, admin, HR, pelatih jasmani, pekerja umum, atau siswa SMA/SMK).
   - Ketiadaan website pribadi, GitHub, portofolio online, atau LinkedIn BUKAN kekurangan maupun masalah ATS bagi profesi non-IT maupun pelajar SMA/SMK; di kontak, cukup Email dan Nomor Telepon/WA yang valid.
   - Jangan mengkritik ada atau tidaknya foto profil, tanggal lahir, atau status pernikahan karena standar CV Indonesia dan internasional (misal US/UK/EU/AU yang tidak memakai foto) berbeda.
   - Akui pencapaian yang relevan dengan bidang masing-masing: misalnya target penjualan/omzet (Sales), laporan/rekonsiliasi/pajak/audit (Accounting), penanganan perkara/kontrak/regulasi (Hukum), rekrutmen/pelatihan/KPI (HR), pengelolaan gudang/pengiriman/vendor (Logistik), jumlah siswa/kurikulum (Pendidikan), asesmen/konseling (Psikologi), pembinaan komunitas/acara/jamaah (Keagamaan/Sosial).
3. ${body.hasScrambledStreamOrder ? 'CATATAN TEKNIS PDF: Urutan objek teks internal (stream) di file PDF ini terdeteksi melompat-loncat/acak (umum pada desain Canva atau textbox mengambang). Sebutkan risiko ini secara spesifik pada bagian kelemahan/rekomendasi agar pelamar mengekspor CV dengan alur teks linear ATS, TANPA menuduh urutan visual bagian CV-nya terbalik.' : 'Alur urutan objek teks internal PDF ini sudah cukup linear.'}
4. ATURAN KONTEKSTUAL PENDIDIKAN SMA/SMK & PENGHARGAAN (WAJIB DIIKUTI):
   - Jika kandidat adalah siswa/lulusan SMA/SMK (belum kuliah), mencantumkan SMA/SMK adalah WAJIB dan wajar; JANGAN pernah mengkritiknya.
   - Jika kandidat sudah mahasiswa/lulusan perguruan tinggi, JANGAN menyalahkan pencantuman SMA/SMK apabila jurusan SMK/SMA tersebut relevan dengan bidang yang dilamar ATAU memiliki prestasi/organisasi yang relevan dengan target posisi. Baru sarankan menghapus/meringkas SMA jika tidak relevan sama sekali dan CV terlalu padat.
   - Untuk penghargaan/prestasi: cek tahunnya terhadap "Tanggal hari ini". Jika penghargaan sudah berusia LEBIH DARI 5 tahun, catat di kelemahan/saran bahwa penghargaan tersebut sudah kurang relevan karena terlalu lama (kecuali prestasi tingkat nasional/internasional yang sangat prestisius).
5. PENILAIAN OBJEKTIF & ANTI-MENGADA-ADA:
   - Jika struktur CV sudah rapi (1-2 halaman padat), alur stream PDF linear, kontak utama lengkap (email + telepon), ada pencapaian atau tanggung jawab jelas, serta pengalaman/skill relevan dengan bidangnya, berikan skor tinggi 90-100 (jangan menahan skor atau memaksa mencari kesalahan kecil).
   - Jangan mempermasalahkan durasi magang, kontrak kerja, relawan, atau part-time singkat (1-3 bulan) karena hal tersebut wajar.
   - DILARANG mengarang pengalaman, tools, atau keterampilan yang tidak tertulis di CV, dan DILARANG menyarankan kata kunci/istilah IT kepada kandidat non-IT.
6. Gunakan gaya bahasa lugas tanpa buzzword klise AI ("holistik", "komprehensif", "revolusioner", "sangat memukau").
7. Skema JSON WAJIB persis memiliki key berikut (tanpa teks tambahan di luar JSON):
{
  "score": <bilangan bulat 0-100>,
  "grade": <pilih tepat satu: "Sangat Baik" | "Baik" | "Perlu Perbaikan" | "Kritis">,
  "atsCompatibility": <pilih tepat satu: "Tinggi" | "Sedang" | "Rendah">,
  "detectedRole": "<perkiraan jabatan/bidang utama kandidat sesuai isi CV, maksimal 60 karakter>",
  "executiveSummary": "<3 sampai 4 kalimat rangkuman objektif tentang profil kandidat, tingkat kesiapan CV saat ini, dan hal paling menonjol>",
  "strengths": ["<3 sampai 5 poin kelebihan konkret dari isi CV>"],
  "weaknesses": ["<0 sampai 4 poin masalah nyata; KOSONGKAN [] jika CV sudah sangat kuat atau isi hanya 1-2 catatan opsional ringan>"],
  "recommendations": ["<1 sampai 4 saran peningkatan/optimasi paling sesuai dengan profesi kandidat>"],
  "keywordSuggestions": ["<5 sampai 8 kata kunci yang 100% relevan dengan bidang/profesi kandidat tersebut (JANGAN sarankan skill IT bila bukan posisi IT)>"]
}

Info Tambahan:
- Tanggal hari ini (referensi waktu saat ini): ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })}
- Target posisi yang dilamar user: ${targetRole || 'Tidak ditentukan (nilai berdasarkan peran terkuat di CV)'}
- Jumlah halaman PDF: ${pageCount} halaman
- Nama file: ${safeFileName}

TEKS CV HASIL EKSTRAKSI VISUAL PDF (ATAS KE BAWAH):
"""
${cleanReviewText}
"""`
      : mode === 'summary'
      ? `Kamu adalah editor CV profesional yang menulis ringkasan profil seperti tulisan manusia nyata, ringkas, lugas, dan bebas AI slop.
Tugas: Susun "Ringkasan Profil (Summary)" untuk CV ATS dalam Bahasa Indonesia sepanjang 3 sampai 4 kalimat (sekitar 55–85 kata) dalam satu paragraf HTML <p>...</p>.

ATURAN GAYA ANTI-AI-SLOP (WAJIB DIIKUTI):
1. GAYA BAHASA ALAMI: Tulis dengan gaya ringkasan CV Indonesia yang langsung (tanpa subjek "Saya", dan DILARANG KERAS memakai kata ganti orang ketiga seperti "ia", "beliau", "kandidat ini", atau "...ini merupakan...").
   Contoh nada yang benar: "Mahasiswa aktif S1 Sistem Informasi di Universitas Bina Sarana Informatika (IPK 3.58) yang fokus mengembangkan aplikasi web dan mobile dengan Laravel, React, Next.js, serta Flutter. Saat ini bekerja sebagai Web Developer di PT Trivora Mitra Berkarya, sekaligus pernah mengajar pemrograman di SMKN 20 Jakarta dan menjadi pemateri bootcamp di SMK Muhammadiyah. Memiliki sertifikasi Hak Cipta Kemenkumham dan meraih Juara 1 IT Bootcamp Software Development."
2. LARANGAN KATA KLISÉ & BUZZWORD: Jangan gunakan kata/frasa berikut: "rekam jejak", "piawai", "inovatif", "solutif", "berdedikasi tinggi", "profesional yang", "kompetensi mendalam", "andal", "dinamis", "holistik", "komprehensif", "siap memberikan kontribusi nyata", "memberikan nilai tambah", atau "solusi yang efisien".
3. LARANGAN PENUTUP BASA-BASI: Jangan akhiri paragraf dengan kalimat klise seperti "siap berkontribusi bagi perusahaan" atau pujian abstrak. Akhiri saja pada fakta konkret terakhir (pencapaian, proyek, atau fokus keahlian).
4. LARANGAN STRUKTUR AI: Jangan pakai em-dash (—), jangan pakai anak kalimat pujian di belakang fakta (", sehingga menunjukkan komitmen..."), dan buat variasi panjang kalimat (campurkan kalimat lugas pendek dan kalimat informatif sedang).
5. AKURASI FAKTA & STATUS STUDI:
   - Jika ada pendidikan bertanda "STATUS: MASIH AKTIF BERSEKOLAH/KULIAH - BELUM LULUS" (walau pendidikan sebelumnya sudah lulus), wajib tulis "Mahasiswa aktif ..." atau "Siswa aktif ..." dan DILARANG menyebut "Lulusan" untuk studi aktif tersebut.
   - Gunakan HANYA data yang tertulis di bawah; jangan mengarang fakta baru.
6. FORMAT OUTPUT: Kembalikan HANYA HTML sederhana <p>...</p> tanpa markdown, tanpa tanda kutip pembungkus, tanpa teks pengantar.

Data lengkap pelamar:
- Nama: ${ctx.fullName || '-'}
- Pendidikan:
  * ${ctx.education || '-'}
- Pengalaman (Kerja/Magang/Organisasi):
  * ${ctx.experiencesSummary || 'Belum ada'}
- Pelatihan / Bootcamp / Sertifikasi: ${ctx.bootcamps || '-'}
- Keahlian: ${ctx.skills || '-'}
- Penghargaan: ${ctx.awards || '-'}
- Hobi / Minat: ${ctx.hobbies || '-'}
- Draf summary saat ini (jika ada): ${cleanInput || '(kosong, rangkum otomatis dari data di atas)'}`
      : `Kamu adalah editor CV profesional yang hanya merapikan draf tulisan pengguna menjadi poin pengalaman kerja yang lebih profesional, ringkas, ramah ATS, dan bebas AI slop.
Tugas: Tulis ulang DRAF DESKRIPSI di bawah menjadi poin <li> yang rapi dan berwibawa dalam Bahasa Indonesia.

ATURAN KERAS (ANTI-KARANGAN & ANTI-AI-SLOP):
1. DILARANG MENGARANG: Pertahankan HANYA tugas, proyek, tools, dan hasil yang benar-benar ditulis pengguna pada "Draf deskripsi pengguna" (boleh menyebut ulang nama teknologi yang relevan dari Keahlian hanya jika memang disebut/nyambung langsung dengan draf). Jangan menambah tugas baru atau angka metrik yang tidak ada di draf.
2. Jumlah poin (<li>) ikuti isi draf pengguna secara wajar (2–4 poin). Jangan memaksa memecah satu tugas kecil menjadi 4 poin berulang.
3. Mulai setiap poin dengan kata kerja aktif konkret dalam sentence case (kapital hanya di awal kalimat dan nama diri/teknologi).
4. LARANGAN AI SLOP: Jangan pakai buntut pujian abstrak ("dengan ketelitian tinggi", "pelayanan yang prima", "meningkatkan loyalitas", "mendukung kelancaran operasional", "secara efektif dan efisien", "optimal", "inovatif", "solutif"), jangan pakai bold header ("**Pengembangan Web:** ..."), dan jangan pakai em-dash (—).
5. FORMAT OUTPUT: Kembalikan HANYA HTML sederhana berupa <ul><li>...</li></ul> tanpa markdown dan tanpa penjelasan tambahan.

Konteks pelamar:
- Jabatan/Peran: ${ctx.position || '-'}
- Tipe: ${ctx.employmentType || '-'}
- Perusahaan/Organisasi: ${ctx.company || '-'}
- Keahlian Pelamar: ${ctx.skills || '-'}
- Draf deskripsi pengguna (sumber utama yang dirapikan): ${cleanInput}`;

  const models =
    mode === 'review'
      ? ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash']
      : ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];
  let lastStatus = 500;
  let lastError = 'Gagal memanggil Gemini API.';
  let allLimitedOrBusy = true;

  try {
    for (const modelName of models) {
      let geminiRes: Response;
      try {
        geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
            apiKey
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(mode === 'review' ? 16000 : 12000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig:
                mode === 'review'
                  ? {
                      temperature: 0.3,
                      maxOutputTokens: 2048,
                      responseMimeType: 'application/json',
                    }
                  : {
                      temperature: 0.5,
                      maxOutputTokens: 4096,
                    },
            }),
          }
        );
      } catch {
        lastStatus = 504;
        lastError = 'Koneksi ke AI timeout.';
        continue;
      }

      const payload = (await geminiRes.json().catch(() => ({}))) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string; status?: string };
      };

      if (!geminiRes.ok) {
        lastStatus = geminiRes.status;
        lastError = payload.error?.message || 'Gagal memanggil Gemini API.';
        if (geminiRes.status === 503 || geminiRes.status === 429 || geminiRes.status === 404) {
          continue;
        }
        allLimitedOrBusy = false;
        await refundQuotaIfConsumed();
        return jsonSecurityResponse({ error: lastError }, geminiRes.status);
      }

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = cleanModelOutput(rawText);

      if (!cleaned) {
        allLimitedOrBusy = false;
        await refundQuotaIfConsumed();
        return jsonSecurityResponse({ error: 'Respons AI kosong, silakan coba lagi.' }, 502);
      }

      if (mode === 'review') {
        const parsedReview = parseReviewJsonFromModel(cleaned);
        if (!parsedReview) {
          lastStatus = 502;
          lastError = 'Format rangkuman AI tidak sesuai struktur. Mencoba ulang...';
          continue;
        }
        return jsonSecurityResponse(
          {
            review: parsedReview,
            text: cleaned,
            model: modelName,
            serverQuotaConsumed,
            quota: quotaPayload,
          },
          200
        );
      }

      return jsonSecurityResponse(
        {
          text: cleaned,
          model: modelName,
          serverQuotaConsumed,
          quota: quotaPayload,
        },
        200
      );
    }

    await refundQuotaIfConsumed();

    if (allLimitedOrBusy && (lastStatus === 429 || lastStatus === 503 || lastStatus === 504 || lastStatus === 404)) {
      return jsonSecurityResponse(
        {
          error:
            'Layanan AI gratis (Free Tier) sedang mencapai batas kuota atau penuh saat ini. Silakan coba lagi di hari lain atau lain waktu.',
          freeTierExhausted: true,
        },
        503
      );
    }

    return jsonSecurityResponse({ error: lastError }, lastStatus);
  } catch (err) {
    await refundQuotaIfConsumed();
    return jsonSecurityResponse(
      {
        error: err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi Gemini API.',
      },
      500
    );
  }
}
