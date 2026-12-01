-- ============================================================================
-- Migrasi Fitur Tracking Visitor (User & Guest) + Deteksi & Filter Bot
-- Jalankan 1x di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Pastikan helper tanggal WIB tersedia
CREATE OR REPLACE FUNCTION public.jakarta_today()
RETURNS date
LANGUAGE sql
STABLE
AS $$
    SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date;
$$;

-- 2. Tabel sesi kunjungan harian (upsert per session_id + tanggal WIB)
CREATE TABLE IF NOT EXISTS public.visitor_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id text NOT NULL,
    visit_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
    visitor_kind text NOT NULL DEFAULT 'guest',
    classification text NOT NULL DEFAULT 'suspected_bot',
    is_bot boolean NOT NULL DEFAULT false,
    is_human_verified boolean NOT NULL DEFAULT false,
    bot_score int NOT NULL DEFAULT 0,
    detection_reason text NOT NULL DEFAULT '',
    user_id uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    user_email text NOT NULL DEFAULT '',
    ip_address text NOT NULL DEFAULT '',
    fingerprint text NOT NULL DEFAULT '',
    country text NOT NULL DEFAULT '',
    city text NOT NULL DEFAULT '',
    last_path text NOT NULL DEFAULT '/',
    visited_paths text[] NOT NULL DEFAULT ARRAY[]::text[],
    page_views int NOT NULL DEFAULT 1,
    interaction_events int NOT NULL DEFAULT 0,
    active_seconds int NOT NULL DEFAULT 0,
    device_model text NOT NULL DEFAULT '',
    device_os text NOT NULL DEFAULT '',
    device_browser text NOT NULL DEFAULT '',
    device_type text NOT NULL DEFAULT 'desktop',
    user_agent text NOT NULL DEFAULT '',
    referrer text NOT NULL DEFAULT '',
    first_seen_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_visitor_sessions_sid_date
ON public.visitor_sessions (session_id, visit_date);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_date_seen
ON public.visitor_sessions (visit_date DESC, last_seen_at DESC);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_class_date
ON public.visitor_sessions (classification, visit_date DESC);

ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;

-- 3. RPC upsert telemetry kunjungan (dipakai oleh /api/track-visit service_role maupun fallback client)
DROP FUNCTION IF EXISTS public.track_visitor_session(
    text, text, text, boolean, boolean, int, text, uuid, text, text, text, text, text, text, text, int, int, text, text, text, text, text, text
);

CREATE OR REPLACE FUNCTION public.track_visitor_session(
    p_session_id text,
    p_event_type text DEFAULT 'pageview',
    p_classification text DEFAULT 'suspected_bot',
    p_is_bot boolean DEFAULT false,
    p_is_human_verified boolean DEFAULT false,
    p_bot_score int DEFAULT 0,
    p_detection_reason text DEFAULT '',
    p_user_id uuid DEFAULT NULL,
    p_user_email text DEFAULT '',
    p_ip_address text DEFAULT '',
    p_fingerprint text DEFAULT '',
    p_country text DEFAULT '',
    p_city text DEFAULT '',
    p_path text DEFAULT '/',
    p_referrer text DEFAULT '',
    p_interaction_events int DEFAULT 0,
    p_active_seconds int DEFAULT 0,
    p_device_model text DEFAULT '',
    p_device_os text DEFAULT '',
    p_device_browser text DEFAULT '',
    p_device_type text DEFAULT 'desktop',
    p_user_agent text DEFAULT '',
    p_visitor_kind text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_auth_uid uuid := auth.uid();
    v_is_service boolean := (current_setting('role', true) = 'service_role');
    v_sid text := LEFT(COALESCE(NULLIF(TRIM(p_session_id), ''), 'anon-' || gen_random_uuid()::text), 120);
    v_path text := LEFT(COALESCE(NULLIF(TRIM(p_path), ''), '/'), 200);
    v_user_id uuid := NULL;
    v_user_email text := '';
    v_kind text := 'guest';
    v_class text := 'suspected_bot';
    v_is_bot boolean := COALESCE(p_is_bot, false);
    v_is_human boolean := COALESCE(p_is_human_verified, false);
    v_bot_score int := GREATEST(0, LEAST(COALESCE(p_bot_score, 0), 100));
    v_reason text := LEFT(COALESCE(p_detection_reason, ''), 200);
    v_pv_inc int := CASE WHEN p_event_type IN ('pageview', 'bot_hit') THEN 1 ELSE 0 END;
BEGIN
    IF v_auth_uid IS NOT NULL THEN
        v_user_id := v_auth_uid;
        SELECT COALESCE(u.email::text, '') INTO v_user_email FROM auth.users u WHERE u.id = v_auth_uid;
        v_kind := 'user';
    ELSIF v_is_service AND p_user_id IS NOT NULL THEN
        v_user_id := p_user_id;
        v_user_email := LEFT(COALESCE(p_user_email, ''), 160);
        v_kind := 'user';
    ELSE
        v_kind := CASE WHEN p_visitor_kind = 'user' AND v_is_service THEN 'user' ELSE 'guest' END;
    END IF;

    IF p_classification IN ('human_user', 'human_guest', 'suspected_bot', 'bot') THEN
        v_class := p_classification;
    ELSIF v_is_bot OR v_bot_score >= 60 THEN
        v_class := 'bot';
        v_is_bot := true;
    ELSIF v_kind = 'user' AND (v_is_human OR v_bot_score < 25) THEN
        v_class := 'human_user';
        v_is_human := true;
    ELSIF v_is_human AND v_bot_score < 25 THEN
        v_class := 'human_guest';
    ELSE
        v_class := 'suspected_bot';
    END IF;

    INSERT INTO public.visitor_sessions (
        session_id,
        visit_date,
        visitor_kind,
        classification,
        is_bot,
        is_human_verified,
        bot_score,
        detection_reason,
        user_id,
        user_email,
        ip_address,
        fingerprint,
        country,
        city,
        last_path,
        visited_paths,
        page_views,
        interaction_events,
        active_seconds,
        device_model,
        device_os,
        device_browser,
        device_type,
        user_agent,
        referrer,
        first_seen_at,
        last_seen_at
    )
    VALUES (
        v_sid,
        v_today,
        v_kind,
        v_class,
        v_is_bot,
        v_is_human,
        v_bot_score,
        v_reason,
        v_user_id,
        v_user_email,
        LEFT(COALESCE(p_ip_address, ''), 80),
        LEFT(COALESCE(p_fingerprint, ''), 80),
        LEFT(COALESCE(p_country, ''), 16),
        LEFT(COALESCE(p_city, ''), 80),
        v_path,
        ARRAY[v_path],
        GREATEST(1, v_pv_inc),
        GREATEST(0, COALESCE(p_interaction_events, 0)),
        GREATEST(0, COALESCE(p_active_seconds, 0)),
        LEFT(COALESCE(p_device_model, ''), 120),
        LEFT(COALESCE(p_device_os, ''), 60),
        LEFT(COALESCE(p_device_browser, ''), 60),
        LEFT(COALESCE(NULLIF(p_device_type, ''), 'desktop'), 20),
        LEFT(COALESCE(p_user_agent, ''), 320),
        LEFT(COALESCE(p_referrer, ''), 240),
        now(),
        now()
    )
    ON CONFLICT (session_id, visit_date) DO UPDATE
    SET
        visitor_kind = CASE
            WHEN visitor_sessions.visitor_kind = 'user' OR EXCLUDED.visitor_kind = 'user' THEN 'user'
            ELSE 'guest'
        END,
        user_id = COALESCE(EXCLUDED.user_id, visitor_sessions.user_id),
        user_email = CASE
            WHEN EXCLUDED.user_email <> '' THEN EXCLUDED.user_email
            ELSE visitor_sessions.user_email
        END,
        -- Pertahankan status bot terkonfirmasi bila bot_score sebelumnya >= 70
        is_bot = CASE
            WHEN visitor_sessions.is_bot AND visitor_sessions.bot_score >= 70 THEN true
            ELSE EXCLUDED.is_bot
        END,
        is_human_verified = CASE
            WHEN visitor_sessions.is_bot AND visitor_sessions.bot_score >= 70 THEN false
            WHEN visitor_sessions.is_human_verified OR EXCLUDED.is_human_verified THEN true
            ELSE false
        END,
        bot_score = CASE
            WHEN visitor_sessions.is_bot AND visitor_sessions.bot_score >= 70 THEN visitor_sessions.bot_score
            WHEN EXCLUDED.is_human_verified AND NOT EXCLUDED.is_bot THEN LEAST(visitor_sessions.bot_score, EXCLUDED.bot_score)
            ELSE GREATEST(visitor_sessions.bot_score, EXCLUDED.bot_score)
        END,
        classification = CASE
            WHEN visitor_sessions.is_bot AND visitor_sessions.bot_score >= 70 THEN 'bot'
            WHEN EXCLUDED.is_bot THEN 'bot'
            WHEN (visitor_sessions.visitor_kind = 'user' OR EXCLUDED.visitor_kind = 'user')
                 AND (visitor_sessions.is_human_verified OR EXCLUDED.is_human_verified) THEN 'human_user'
            WHEN visitor_sessions.is_human_verified OR EXCLUDED.is_human_verified THEN 'human_guest'
            WHEN visitor_sessions.visitor_kind = 'user' OR EXCLUDED.visitor_kind = 'user' THEN 'human_user'
            ELSE EXCLUDED.classification
        END,
        detection_reason = CASE
            WHEN visitor_sessions.is_bot AND visitor_sessions.bot_score >= 70 THEN visitor_sessions.detection_reason
            WHEN EXCLUDED.detection_reason <> '' THEN EXCLUDED.detection_reason
            ELSE visitor_sessions.detection_reason
        END,
        ip_address = CASE
            WHEN EXCLUDED.ip_address <> '' AND EXCLUDED.ip_address <> 'unknown' THEN EXCLUDED.ip_address
            ELSE visitor_sessions.ip_address
        END,
        fingerprint = CASE
            WHEN EXCLUDED.fingerprint <> '' THEN EXCLUDED.fingerprint
            ELSE visitor_sessions.fingerprint
        END,
        country = CASE
            WHEN EXCLUDED.country <> '' THEN EXCLUDED.country
            ELSE visitor_sessions.country
        END,
        city = CASE
            WHEN EXCLUDED.city <> '' THEN EXCLUDED.city
            ELSE visitor_sessions.city
        END,
        last_path = EXCLUDED.last_path,
        visited_paths = CASE
            WHEN v_path = ANY(visitor_sessions.visited_paths) THEN visitor_sessions.visited_paths
            WHEN COALESCE(array_length(visitor_sessions.visited_paths, 1), 0) >= 25 THEN visitor_sessions.visited_paths
            ELSE visitor_sessions.visited_paths || v_path
        END,
        page_views = visitor_sessions.page_views + v_pv_inc,
        interaction_events = GREATEST(visitor_sessions.interaction_events, EXCLUDED.interaction_events),
        active_seconds = GREATEST(visitor_sessions.active_seconds, EXCLUDED.active_seconds),
        device_model = CASE WHEN EXCLUDED.device_model <> '' THEN EXCLUDED.device_model ELSE visitor_sessions.device_model END,
        device_os = CASE WHEN EXCLUDED.device_os <> '' THEN EXCLUDED.device_os ELSE visitor_sessions.device_os END,
        device_browser = CASE WHEN EXCLUDED.device_browser <> '' THEN EXCLUDED.device_browser ELSE visitor_sessions.device_browser END,
        device_type = CASE WHEN EXCLUDED.device_type <> '' THEN EXCLUDED.device_type ELSE visitor_sessions.device_type END,
        user_agent = CASE WHEN EXCLUDED.user_agent <> '' THEN EXCLUDED.user_agent ELSE visitor_sessions.user_agent END,
        referrer = CASE WHEN visitor_sessions.referrer <> '' THEN visitor_sessions.referrer ELSE EXCLUDED.referrer END,
        last_seen_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.track_visitor_session(
    text, text, text, boolean, boolean, int, text, uuid, text, text, text, text, text, text, text, int, int, text, text, text, text, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_visitor_session(
    text, text, text, boolean, boolean, int, text, uuid, text, text, text, text, text, text, text, int, int, text, text, text, text, text, text
) TO anon, authenticated, service_role;

-- 4. Admin RPC: Ambil daftar kunjungan berdasarkan rentang hari terakhir (default 7 hari)
DROP FUNCTION IF EXISTS public.get_visitor_logs(int);
CREATE OR REPLACE FUNCTION public.get_visitor_logs(p_days int DEFAULT 7)
RETURNS TABLE (
    id uuid,
    session_id text,
    visit_date date,
    visitor_kind text,
    classification text,
    is_bot boolean,
    is_human_verified boolean,
    bot_score int,
    detection_reason text,
    user_id uuid,
    user_email text,
    ip_address text,
    fingerprint text,
    country text,
    city text,
    last_path text,
    visited_paths text[],
    page_views int,
    interaction_events int,
    active_seconds int,
    device_model text,
    device_os text,
    device_browser text,
    device_type text,
    user_agent text,
    referrer text,
    first_seen_at timestamptz,
    last_seen_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_days int := GREATEST(1, LEAST(COALESCE(p_days, 7), 90));
    v_since date := public.jakarta_today() - (GREATEST(1, LEAST(COALESCE(p_days, 7), 90)) - 1);
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    RETURN QUERY
    SELECT
        v.id,
        v.session_id,
        v.visit_date,
        v.visitor_kind,
        v.classification,
        v.is_bot,
        v.is_human_verified,
        v.bot_score,
        v.detection_reason,
        v.user_id,
        v.user_email,
        v.ip_address,
        v.fingerprint,
        v.country,
        v.city,
        v.last_path,
        v.visited_paths,
        v.page_views,
        v.interaction_events,
        v.active_seconds,
        v.device_model,
        v.device_os,
        v.device_browser,
        v.device_type,
        v.user_agent,
        v.referrer,
        v.first_seen_at,
        v.last_seen_at
    FROM public.visitor_sessions v
    WHERE v.visit_date >= v_since
    ORDER BY v.last_seen_at DESC
    LIMIT 1500;
END;
$$;

REVOKE ALL ON FUNCTION public.get_visitor_logs(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_visitor_logs(int) TO authenticated;

-- 5. Admin RPC: Bersihkan log bot / log lama (>30 hari) / semua log visitor
DROP FUNCTION IF EXISTS public.admin_purge_visitor_logs(text);
CREATE OR REPLACE FUNCTION public.admin_purge_visitor_logs(p_mode text DEFAULT 'bots')
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_deleted int := 0;
    v_cutoff date := public.jakarta_today() - 30;
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    IF p_mode = 'bots' THEN
        DELETE FROM public.visitor_sessions
        WHERE classification IN ('bot', 'suspected_bot');
        GET DIAGNOSTICS v_deleted = ROW_COUNT;
    ELSIF p_mode = 'old_30d' THEN
        DELETE FROM public.visitor_sessions
        WHERE visit_date < v_cutoff;
        GET DIAGNOSTICS v_deleted = ROW_COUNT;
    ELSIF p_mode = 'all' THEN
        DELETE FROM public.visitor_sessions;
        GET DIAGNOSTICS v_deleted = ROW_COUNT;
    ELSE
        RAISE EXCEPTION 'Mode tidak dikenal: %', p_mode;
    END IF;

    RETURN v_deleted;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_purge_visitor_logs(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_purge_visitor_logs(text) TO authenticated;
