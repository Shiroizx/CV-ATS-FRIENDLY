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
  mode?: 'summary' | 'experience';
  currentText?: string;
  context?: AiCvContext;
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

function getClientRateLimitKey(request: Request): string {
  const explicitKey = request.headers.get('x-ai-client-key')?.trim();
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  return explicitKey || forwarded || realIp || 'global-anon';
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function cleanModelOutput(raw: string): string {
  return raw
    .replace(/^```html\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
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
  if (mode !== 'summary' && mode !== 'experience') {
    return new Response(JSON.stringify({ error: 'Mode AI tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const cleanInput = stripHtmlTags(body.currentText || '').slice(0, 1500);
  const ctx = body.context || {};

  // Validasi sisi server agar AI hanya berjalan setelah data pelamar terisi
  if (mode === 'summary') {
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

  // Rate limit sisi server: maksimal 3 permintaan per menit per client
  const rateCheck = checkServerAiRateLimit(getClientRateLimitKey(request));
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
    mode === 'summary'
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
  const models = ['gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];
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
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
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
