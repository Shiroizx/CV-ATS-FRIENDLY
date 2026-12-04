-- ============================================================================
-- CMS PANDUAN KARIER SETUP — FreeBuild CV (Supabase PostgreSQL + Storage)
-- ============================================================================
-- Jalankan 1x (idempoten) di Supabase Dashboard -> SQL Editor.
-- Mengatur:
--   1. Tabel public.career_guides + trigger updated_at + indeks listing publik
--   2. Kebijakan RLS ketat (publik hanya baca yg terbit & tanggal WIB <= hari ini; Admin pakai app_metadata.is_admin)
--   3. RPC public.get_public_career_guides() (cold-start check total_count + filter tanggal tayang WIB)
--   4. Bucket Storage publik 'panduan-images' khusus file image/webp (maks 5MB)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.career_guides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    seo_title TEXT,
    category TEXT NOT NULL DEFAULT 'CV & ATS',
    badge TEXT,
    read_minutes INTEGER NOT NULL DEFAULT 5 CHECK (read_minutes >= 1 AND read_minutes <= 120),
    display_order INTEGER NOT NULL DEFAULT 0,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    published_at DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
    updated_at_date DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
    author TEXT NOT NULL DEFAULT 'Tim Redaksi FreeBuild CV',
    author_title TEXT,
    author_specialty TEXT,
    author_bio TEXT,
    cover_image_url TEXT,
    cover_image_alt TEXT,
    cover_image_caption TEXT,
    excerpt TEXT NOT NULL,
    meta_description TEXT NOT NULL,
    cta_label TEXT NOT NULL DEFAULT 'Buat CV ATS Gratis',
    cta_path TEXT NOT NULL DEFAULT '/builder',
    executive_points JSONB NOT NULL DEFAULT '[]'::jsonb,
    key_takeaways JSONB NOT NULL DEFAULT '[]'::jsonb,
    focus_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    content_html TEXT NOT NULL DEFAULT '',
    sections JSONB NOT NULL DEFAULT '[]'::jsonb,
    faqs JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_guides_public_listing
    ON public.career_guides (is_published, published_at DESC, display_order ASC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_career_guides_slug
    ON public.career_guides (slug);

CREATE OR REPLACE FUNCTION public.touch_career_guides_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_career_guides_updated_at ON public.career_guides;
CREATE TRIGGER trg_career_guides_updated_at
    BEFORE UPDATE ON public.career_guides
    FOR EACH ROW
    EXECUTE FUNCTION public.touch_career_guides_updated_at();

ALTER TABLE public.career_guides ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "career_guides_public_read" ON public.career_guides;
CREATE POLICY "career_guides_public_read"
    ON public.career_guides
    FOR SELECT
    TO anon, authenticated
    USING (
        is_published = TRUE
        AND published_at <= (now() AT TIME ZONE 'Asia/Jakarta')::date
    );

DROP POLICY IF EXISTS "career_guides_admin_all" ON public.career_guides;
CREATE POLICY "career_guides_admin_all"
    ON public.career_guides
    FOR ALL
    TO authenticated
    USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE)
    WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE);

CREATE OR REPLACE FUNCTION public.get_public_career_guides()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT jsonb_build_object(
        'total_count', (SELECT COUNT(*)::bigint FROM public.career_guides),
        'items', COALESCE(
            (
                SELECT jsonb_agg(row_to_json(g))
                FROM (
                    SELECT
                        id,
                        slug,
                        title,
                        seo_title,
                        category,
                        badge,
                        read_minutes,
                        display_order,
                        is_featured,
                        is_published,
                        published_at,
                        updated_at_date,
                        author,
                        author_title,
                        author_specialty,
                        author_bio,
                        cover_image_url,
                        cover_image_alt,
                        cover_image_caption,
                        excerpt,
                        meta_description,
                        cta_label,
                        cta_path,
                        executive_points,
                        key_takeaways,
                        focus_keywords,
                        keywords,
                        content_html,
                        sections,
                        faqs,
                        created_at,
                        updated_at
                    FROM public.career_guides
                    WHERE is_published = TRUE
                      AND published_at <= (now() AT TIME ZONE 'Asia/Jakarta')::date
                    ORDER BY is_featured DESC, display_order ASC, published_at DESC, updated_at DESC
                ) g
            ),
            '[]'::jsonb
        )
    );
$$;

REVOKE ALL ON FUNCTION public.get_public_career_guides() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_career_guides() TO anon, authenticated, service_role;

-- ============================================================================
-- STORAGE BUCKET: panduan-images (Wajib image/webp, maks 5MB per file)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('panduan-images', 'panduan-images', TRUE, 5242880, ARRAY['image/webp'])
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/webp'];

DROP POLICY IF EXISTS "panduan_images_public_read" ON storage.objects;
CREATE POLICY "panduan_images_public_read"
    ON storage.objects
    FOR SELECT
    TO public
    USING (bucket_id = 'panduan-images');

DROP POLICY IF EXISTS "panduan_images_admin_insert" ON storage.objects;
CREATE POLICY "panduan_images_admin_insert"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'panduan-images'
        AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE
    );

DROP POLICY IF EXISTS "panduan_images_admin_update" ON storage.objects;
CREATE POLICY "panduan_images_admin_update"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'panduan-images'
        AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE
    )
    WITH CHECK (
        bucket_id = 'panduan-images'
        AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE
    );

DROP POLICY IF EXISTS "panduan_images_admin_delete" ON storage.objects;
CREATE POLICY "panduan_images_admin_delete"
    ON storage.objects
    FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'panduan-images'
        AND COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE
    );
