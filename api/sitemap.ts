import { CAREER_GUIDES } from '../src/data/careerGuidesData.js';
import { buildSitemapXml } from '../src/lib/seoCore.js';
import { selectPublicGuidesFromRpcResult } from './_guideMapper.js';
import { createSupabaseAdmin } from './_partnerAuth.js';

export async function GET(): Promise<Response> {
  let guides = CAREER_GUIDES;
  const supabaseAdmin = createSupabaseAdmin();

  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin.rpc('get_public_career_guides');
      if (!error && data) {
        guides = selectPublicGuidesFromRpcResult(data, CAREER_GUIDES);
      }
    } catch {
      // Tetap kembalikan sitemap bawaan jika koneksi database sementara bermasalah
    }
  }

  const xml = buildSitemapXml(guides);
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
