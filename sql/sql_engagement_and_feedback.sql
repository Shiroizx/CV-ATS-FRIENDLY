-- ============================================================================
-- ENGAGEMENT PANDUAN, LIKE, KOMENTAR, CTA TRACKING & PENILAIAN LAYANAN
-- Jalankan 1x (idempoten) di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Log event per panduan (view manusia/bot, share, klik tombol CTA "Coba Langsung")
CREATE TABLE IF NOT EXISTS public.guide_engagement_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL,
    event_type text NOT NULL CHECK (event_type IN ('view', 'share', 'cta_click')),
    session_id text NOT NULL DEFAULT '',
    visitor_kind text NOT NULL DEFAULT 'guest' CHECK (visitor_kind IN ('user', 'guest')),
    classification text NOT NULL DEFAULT 'human_guest' CHECK (classification IN ('human_user', 'human_guest', 'suspected_bot', 'bot')),
    is_bot boolean NOT NULL DEFAULT false,
    bot_score int NOT NULL DEFAULT 0,
    detection_reason text NOT NULL DEFAULT '',
    cta_target text NOT NULL DEFAULT '',
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    ip_address text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guide_eng_slug_type_bot
    ON public.guide_engagement_events (slug, event_type, is_bot);

CREATE INDEX IF NOT EXISTS idx_guide_eng_created
    ON public.guide_engagement_events (created_at DESC);

ALTER TABLE public.guide_engagement_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guide_eng_admin_select" ON public.guide_engagement_events;
CREATE POLICY "guide_eng_admin_select"
    ON public.guide_engagement_events
    FOR SELECT
    TO authenticated
    USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE);

-- 2. Like per panduan (unik per slug + session_key)
CREATE TABLE IF NOT EXISTS public.guide_likes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL,
    session_key text NOT NULL,
    visitor_kind text NOT NULL DEFAULT 'guest' CHECK (visitor_kind IN ('user', 'guest')),
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (slug, session_key)
);

CREATE INDEX IF NOT EXISTS idx_guide_likes_slug
    ON public.guide_likes (slug);

ALTER TABLE public.guide_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guide_likes_admin_select" ON public.guide_likes;
CREATE POLICY "guide_likes_admin_select"
    ON public.guide_likes
    FOR SELECT
    TO authenticated
    USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE);

-- 3. Komentar per panduan
CREATE TABLE IF NOT EXISTS public.guide_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL,
    author_name text NOT NULL DEFAULT 'Pengunjung',
    comment_text text NOT NULL,
    visitor_kind text NOT NULL DEFAULT 'guest' CHECK (visitor_kind IN ('user', 'guest')),
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    session_key text NOT NULL DEFAULT '',
    is_visible boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guide_comments_slug_visible
    ON public.guide_comments (slug, is_visible, created_at DESC);

ALTER TABLE public.guide_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "guide_comments_public_read" ON public.guide_comments;
CREATE POLICY "guide_comments_public_read"
    ON public.guide_comments
    FOR SELECT
    TO anon, authenticated
    USING (is_visible = TRUE);

DROP POLICY IF EXISTS "guide_comments_admin_all" ON public.guide_comments;
CREATE POLICY "guide_comments_admin_all"
    ON public.guide_comments
    FOR ALL
    TO authenticated
    USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE)
    WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE);

-- 4. Penilaian & ulasan layanan (CV ATS, Creative CV, Portfolio, Cek CV, QR Generator)
CREATE TABLE IF NOT EXISTS public.service_feedback (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    service_key text NOT NULL CHECK (service_key IN ('cv_ats', 'creative_cv', 'portfolio', 'cek_cv', 'qr_generator')),
    action_label text NOT NULL DEFAULT '',
    rating int NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment text NOT NULL DEFAULT '',
    author_name text NOT NULL DEFAULT 'Pengunjung',
    visitor_kind text NOT NULL DEFAULT 'guest' CHECK (visitor_kind IN ('user', 'guest')),
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    user_email text NOT NULL DEFAULT '',
    session_key text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_feedback_key_created
    ON public.service_feedback (service_key, created_at DESC);

ALTER TABLE public.service_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_feedback_admin_all" ON public.service_feedback;
CREATE POLICY "service_feedback_admin_all"
    ON public.service_feedback
    FOR ALL
    TO authenticated
    USING (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE)
    WITH CHECK (COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean, false) = TRUE);

-- 5. RPC Agregat Publik (aman tanpa PII, terpisah human vs bot)
CREATE OR REPLACE FUNCTION public.get_public_guide_stats()
RETURNS TABLE (
    slug text,
    human_views bigint,
    bot_views bigint,
    shares bigint,
    cta_clicks bigint,
    likes_count bigint,
    comments_count bigint
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    WITH all_slugs AS (
        SELECT e.slug FROM public.guide_engagement_events e
        UNION
        SELECT l.slug FROM public.guide_likes l
        UNION
        SELECT c.slug FROM public.guide_comments c WHERE c.is_visible = TRUE
    ),
    ev AS (
        SELECT
            e.slug,
            COUNT(*) FILTER (WHERE e.event_type = 'view' AND e.is_bot = FALSE) AS human_views,
            COUNT(*) FILTER (WHERE e.event_type = 'view' AND e.is_bot = TRUE) AS bot_views,
            COUNT(*) FILTER (WHERE e.event_type = 'share' AND e.is_bot = FALSE) AS shares,
            COUNT(*) FILTER (WHERE e.event_type = 'cta_click' AND e.is_bot = FALSE) AS cta_clicks
        FROM public.guide_engagement_events e
        GROUP BY e.slug
    ),
    lk AS (
        SELECT l.slug, COUNT(*) AS likes_count
        FROM public.guide_likes l
        GROUP BY l.slug
    ),
    cm AS (
        SELECT c.slug, COUNT(*) AS comments_count
        FROM public.guide_comments c
        WHERE c.is_visible = TRUE
        GROUP BY c.slug
    )
    SELECT
        s.slug,
        COALESCE(ev.human_views, 0) AS human_views,
        COALESCE(ev.bot_views, 0) AS bot_views,
        COALESCE(ev.shares, 0) AS shares,
        COALESCE(ev.cta_clicks, 0) AS cta_clicks,
        COALESCE(lk.likes_count, 0) AS likes_count,
        COALESCE(cm.comments_count, 0) AS comments_count
    FROM all_slugs s
    LEFT JOIN ev ON ev.slug = s.slug
    LEFT JOIN lk ON lk.slug = s.slug
    LEFT JOIN cm ON cm.slug = s.slug;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_guide_stats() TO anon, authenticated;
