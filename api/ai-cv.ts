import { createSupabaseAdmin } from './_partnerAuth.js';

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

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 3;
const serverRateWindowMap = new Map<string, number[]>();

function checkServerAiRateLimit(clientKey: string): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  // Bersihkan entri kadaluarsa bila map membesar
  if (serverRateWindowMap.size > 500) {
    for (const [key, stamps] of serverRateWindowMap.entries()) {
      const valid = stamps.filter((ts) => ts > windowStart);
      if (valid.length === 0) serverRateWindowMap.delete(key);
      else serverRateWindowMap.set(key, valid);
    }
  }

  const existing = (serverRateWindowMap.get(clientKey) || []).filter((ts) => ts > windowStart);
  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = existing[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    serverRateWindowMap.set(clientKey, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  serverRateWindowMap.set(clientKey, existing);
  return { allowed: true, retryAfterSeconds: 0 };
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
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
      errorResponse: new Response(
        JSON.stringify({
          error: 'Silakan login terlebih dahulu untuk menggunakan fitur Cek CV AI.',
          requiresAuth: true,
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      ),
    };
  }

  const supabaseAdmin = createSupabaseAdmin();
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin.auth.getUser(bearer);
    if (error || !data?.user?.id) {
      return {
        errorResponse: new Response(
          JSON.stringify({
            error: 'Sesi login Anda tidak valid atau sudah berakhir. Silakan login kembali.',
            requiresAuth: true,
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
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
          errorResponse: new Response(
            JSON.stringify({
              error: 'Sesi login Anda tidak valid atau sudah berakhir. Silakan login kembali.',
              requiresAuth: true,
            }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          ),
        };
      }
      const userJson = (await authRes.json()) as { id?: string };
      if (userJson?.id) {
        return { userId: userJson.id };
      }
    } catch {
      return {
        errorResponse: new Response(
          JSON.stringify({ error: 'Gagal memverifikasi sesi login di server.' }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        ),
      };
    }
  }

  return {
    errorResponse: new Response(
      JSON.stringify({ error: 'Konfigurasi autentikasi server belum lengkap.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    ),
  };
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: 'GEMINI_API_KEY belum dikonfigurasi di server (.env.local atau Vercel Environment Variables).',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: AiCvRequestBody;
  try {
    body = (await request.json()) as AiCvRequestBody;
  } catch {
    return new Response(JSON.stringify({ error: 'Payload JSON tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const mode = body.mode;
  if (mode !== 'summary' && mode !== 'experience' && mode !== 'review') {
    return new Response(JSON.stringify({ error: 'Mode AI tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const cleanInput = stripHtmlTags(body.currentText || '').slice(0, 1500);
  const ctx = body.context || {};
  const cleanReviewText = (body.cvText || '').split('\0').join('').trim().slice(0, 16000);
  const targetRole = (body.targetRole || '').trim().slice(0, 120);
  const pageCount = typeof body.pageCount === 'number' && body.pageCount > 0 ? Math.min(20, Math.round(body.pageCount)) : 1;

  // Semua fitur AI (summary, experience, dan review) mewajibkan akun yang sudah login
  const authCheck = await verifyLoggedInReviewCaller(request);
  if ('errorResponse' in authCheck) {
    return authCheck.errorResponse;
  }
  const verifiedUserKey = `user:${authCheck.userId}`;

  // Validasi sisi server agar AI hanya berjalan setelah syarat tiap mode terpenuhi
  if (mode === 'review') {
    if (cleanReviewText.length < 80) {
      return new Response(
        JSON.stringify({
          error:
            'Teks PDF yang terbaca terlalu sedikit atau file berupa gambar scan. Pastikan file PDF memiliki teks asli minimal 80 karakter.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
  } else if (mode === 'summary') {
    const missing: string[] = [];
    if (!ctx.fullName?.trim()) missing.push('Nama Lengkap');
    if (!ctx.education?.trim()) missing.push('Pendidikan');
    if (!ctx.skills?.trim()) missing.push('Keahlian (Skills)');
    if (missing.length > 0) {
      return new Response(
        JSON.stringify({
          error: `Lengkapi terlebih dahulu: ${missing.join(', ')} sebelum menggunakan AI Ringkasan Profil.`,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
  } else {
    const missing: string[] = [];
    if (!ctx.company?.trim()) missing.push('Nama Perusahaan');
    if (!ctx.position?.trim()) missing.push('Posisi / Jabatan');
    if (cleanInput.length < 10) {
      missing.push('Draf Deskripsi Pekerjaan (wajib diisi terlebih dahulu, tidak boleh kosong)');
    }
    if (missing.length > 0) {
      return new Response(
        JSON.stringify({
          error: `Lengkapi terlebih dahulu: ${missing.join(', ')} sebelum menggunakan Rapikan dengan AI.`,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  // Rate limit sisi server: maksimal 3 permintaan per menit per akun user terverifikasi
  const rateCheck = checkServerAiRateLimit(verifiedUserKey);
  if (!rateCheck.allowed) {
    return new Response(
      JSON.stringify({
        error: `Terlalu banyak permintaan AI (maksimal 3x per menit). Silakan tunggu ${rateCheck.retryAfterSeconds} detik sebelum mencoba lagi.`,
        rateLimited: true,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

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
- Nama file: ${(body.fileName || 'cv.pdf').slice(0, 80)}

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

  // Prioritaskan model paling hemat & batas harian Free Tier terbesar (500 RPD, 15 RPM)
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
            signal: AbortSignal.timeout(mode === 'review' ? 22000 : 15000),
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

      const payload = (await geminiRes.json()) as {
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
        return new Response(JSON.stringify({ error: lastError }), {
          status: geminiRes.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = cleanModelOutput(rawText);

      if (!cleaned) {
        allLimitedOrBusy = false;
        return new Response(
          JSON.stringify({ error: 'Respons AI kosong, silakan coba lagi.' }),
          { status: 502, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (mode === 'review') {
        const parsedReview = parseReviewJsonFromModel(cleaned);
        if (!parsedReview) {
          lastStatus = 502;
          lastError = 'Format rangkuman AI tidak sesuai struktur. Mencoba ulang...';
          continue;
        }
        return new Response(
          JSON.stringify({ review: parsedReview, text: cleaned, model: modelName }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      return new Response(JSON.stringify({ text: cleaned, model: modelName }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (allLimitedOrBusy && (lastStatus === 429 || lastStatus === 503 || lastStatus === 504 || lastStatus === 404)) {
      return new Response(
        JSON.stringify({
          error:
            'Layanan AI gratis (Free Tier) sedang mencapai batas kuota atau penuh saat ini. Silakan coba lagi di hari lain atau lain waktu.',
          freeTierExhausted: true,
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: lastError }), {
      status: lastStatus,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi Gemini API.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
