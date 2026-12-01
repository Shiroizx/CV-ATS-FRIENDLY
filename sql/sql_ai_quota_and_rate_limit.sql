-- ============================================================================
-- Migrasi Kuota AI Harian (Guest: 5/hari, User: 10/hari, Reset 00:00 WIB)
-- Menambahkan tracking & custom limit AI ke download_logs, user_quotas, & app_settings
-- Jalankan 1x di Supabase Dashboard -> SQL Editor (setelah sql_daily_quota_and_device_tracking.sql)
-- ============================================================================

-- 1. Default setting limit AI harian di app_settings
INSERT INTO public.app_settings (setting_key, setting_value, updated_at)
VALUES
    ('guest_ai_limit', '5'::jsonb, now()),
    ('user_ai_limit', '10'::jsonb, now())
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value,
    updated_at = EXCLUDED.updated_at;

-- 2. Tambahkan kolom kuota AI harian ke public.download_logs (Guest: IP + Fingerprint)
ALTER TABLE public.download_logs
    ADD COLUMN IF NOT EXISTS ai_daily_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ai_total_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ai_quota_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
    ADD COLUMN IF NOT EXISTS ai_custom_limit int NULL;

-- 3. Tambahkan kolom kuota AI harian ke public.user_quotas (User terdaftar)
ALTER TABLE public.user_quotas
    ADD COLUMN IF NOT EXISTS ai_daily_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ai_total_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS ai_quota_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
    ADD COLUMN IF NOT EXISTS ai_custom_limit int NULL;

-- 4. Guest AI: cek status kuota AI harian (tanpa menambah pemakaian)
DROP FUNCTION IF EXISTS public.get_guest_ai_quota_status(text, text);
CREATE OR REPLACE FUNCTION public.get_guest_ai_quota_status(
    p_ip text,
    p_fingerprint text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('guest_ai_limit', 5), 5);
    v_fp text := COALESCE(NULLIF(trim(p_fingerprint), ''), 'unknown');
    v_ip text := COALESCE(NULLIF(trim(p_ip), ''), 'unknown');
    v_row public.download_logs%ROWTYPE;
    v_effective_max int;
    v_current_count int;
BEGIN
    SELECT * INTO v_row
    FROM public.download_logs
    WHERE ip_address = v_ip AND fingerprint = v_fp
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'count', 0,
            'max', v_global_max,
            'remaining', v_global_max,
            'quota_date', v_today,
            'custom_limit', NULL
        );
    END IF;

    v_effective_max := COALESCE(v_row.ai_custom_limit, v_global_max);

    IF v_row.ai_quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
        UPDATE public.download_logs
        SET ai_daily_count = 0, ai_quota_date = v_today
        WHERE ip_address = v_ip AND fingerprint = v_fp;
    ELSE
        v_current_count := COALESCE(v_row.ai_daily_count, 0);
    END IF;

    RETURN jsonb_build_object(
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'quota_date', v_today,
        'custom_limit', v_row.ai_custom_limit
    );
END;
$$;

-- 5. Guest AI: cek & catat 1 pemakaian AI (IP + Fingerprint, reset 00:00 WIB)
DROP FUNCTION IF EXISTS public.consume_guest_ai_quota(text, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.consume_guest_ai_quota(
    p_ip text,
    p_fingerprint text,
    p_device_model text DEFAULT '',
    p_device_os text DEFAULT '',
    p_device_browser text DEFAULT '',
    p_device_type text DEFAULT 'desktop',
    p_user_agent text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('guest_ai_limit', 5), 5);
    v_fp text := COALESCE(NULLIF(trim(p_fingerprint), ''), 'unknown');
    v_ip text := COALESCE(NULLIF(trim(p_ip), ''), 'unknown');
    v_row public.download_logs%ROWTYPE;
    v_effective_max int;
    v_current_count int;
BEGIN
    INSERT INTO public.download_logs (
        ip_address,
        fingerprint,
        daily_count,
        download_count,
        total_count,
        quota_date,
        ai_daily_count,
        ai_total_count,
        ai_quota_date,
        device_model,
        device_os,
        device_browser,
        device_type,
        user_agent,
        updated_at
    )
    VALUES (
        v_ip,
        v_fp,
        0,
        0,
        0,
        v_today,
        0,
        0,
        v_today,
        COALESCE(p_device_model, ''),
        COALESCE(p_device_os, ''),
        COALESCE(p_device_browser, ''),
        COALESCE(NULLIF(p_device_type, ''), 'desktop'),
        COALESCE(p_user_agent, ''),
        now()
    )
    ON CONFLICT (ip_address, fingerprint) DO NOTHING;

    SELECT * INTO v_row
    FROM public.download_logs
    WHERE ip_address = v_ip AND fingerprint = v_fp
    FOR UPDATE;

    IF v_row.ai_quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
    ELSE
        v_current_count := COALESCE(v_row.ai_daily_count, 0);
    END IF;

    v_effective_max := COALESCE(v_row.ai_custom_limit, v_global_max);

    IF v_current_count + 1 > v_effective_max THEN
        UPDATE public.download_logs
        SET
            ai_daily_count = v_current_count,
            ai_quota_date = v_today,
            device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
            device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
            device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
            device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
            updated_at = now()
        WHERE ip_address = v_ip AND fingerprint = v_fp;

        RETURN jsonb_build_object(
            'allowed', false,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'quota_date', v_today
        );
    END IF;

    v_current_count := v_current_count + 1;

    UPDATE public.download_logs
    SET
        ai_daily_count = v_current_count,
        ai_total_count = COALESCE(ai_total_count, 0) + 1,
        ai_quota_date = v_today,
        device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
        device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
        device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
        device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
        user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
        updated_at = now()
    WHERE ip_address = v_ip AND fingerprint = v_fp;

    RETURN jsonb_build_object(
        'allowed', true,
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'quota_date', v_today
    );
END;
$$;

-- 6. User AI: cek status kuota AI harian (reset otomatis pukul 00:00 WIB)
DROP FUNCTION IF EXISTS public.get_user_ai_quota_status();
CREATE OR REPLACE FUNCTION public.get_user_ai_quota_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('user_ai_limit', 10), 10);
    v_row public.user_quotas%ROWTYPE;
    v_effective_max int;
    v_current_count int;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'count', 0,
            'max', v_global_max,
            'remaining', v_global_max,
            'total_ai', 0,
            'quota_date', v_today,
            'custom_limit', NULL
        );
    END IF;

    INSERT INTO public.user_quotas (user_id, daily_count, total_downloads, quota_date, ai_daily_count, ai_total_count, ai_quota_date)
    VALUES (v_uid, 0, 0, v_today, 0, 0, v_today)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_row
    FROM public.user_quotas
    WHERE user_id = v_uid
    FOR UPDATE;

    IF v_row.ai_quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
        UPDATE public.user_quotas
        SET ai_daily_count = 0, ai_quota_date = v_today
        WHERE user_id = v_uid;
    ELSE
        v_current_count := COALESCE(v_row.ai_daily_count, 0);
    END IF;

    v_effective_max := COALESCE(v_row.ai_custom_limit, v_global_max);

    RETURN jsonb_build_object(
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'total_ai', COALESCE(v_row.ai_total_count, 0),
        'quota_date', v_today,
        'custom_limit', v_row.ai_custom_limit
    );
END;
$$;

-- 7. User AI: cek & catat 1 pemakaian AI harian
DROP FUNCTION IF EXISTS public.consume_user_ai_quota(text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.consume_user_ai_quota(
    p_device_model text DEFAULT '',
    p_device_os text DEFAULT '',
    p_device_browser text DEFAULT '',
    p_device_type text DEFAULT 'desktop',
    p_user_agent text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('user_ai_limit', 10), 10);
    v_row public.user_quotas%ROWTYPE;
    v_effective_max int;
    v_current_count int;
    v_next_total int;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'count', 0,
            'max', v_global_max,
            'remaining', 0,
            'total_ai', 0,
            'quota_date', v_today
        );
    END IF;

    INSERT INTO public.user_quotas (
        user_id, daily_count, total_downloads, quota_date, ai_daily_count, ai_total_count, ai_quota_date,
        device_model, device_os, device_browser, device_type, user_agent, last_active_at, updated_at
    )
    VALUES (
        v_uid, 0, 0, v_today, 0, 0, v_today,
        COALESCE(p_device_model, ''), COALESCE(p_device_os, ''), COALESCE(p_device_browser, ''),
        COALESCE(NULLIF(p_device_type, ''), 'desktop'), COALESCE(p_user_agent, ''), now(), now()
    )
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_row
    FROM public.user_quotas
    WHERE user_id = v_uid
    FOR UPDATE;

    IF v_row.ai_quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
    ELSE
        v_current_count := COALESCE(v_row.ai_daily_count, 0);
    END IF;

    v_effective_max := COALESCE(v_row.ai_custom_limit, v_global_max);

    IF v_current_count + 1 > v_effective_max THEN
        UPDATE public.user_quotas
        SET ai_daily_count = v_current_count, ai_quota_date = v_today, last_active_at = now(), updated_at = now()
        WHERE user_id = v_uid;

        RETURN jsonb_build_object(
            'allowed', false,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'total_ai', COALESCE(v_row.ai_total_count, 0),
            'quota_date', v_today
        );
    END IF;

    v_current_count := v_current_count + 1;
    v_next_total := COALESCE(v_row.ai_total_count, 0) + 1;

    UPDATE public.user_quotas
    SET
        ai_daily_count = v_current_count,
        ai_total_count = v_next_total,
        ai_quota_date = v_today,
        device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
        device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
        device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
        device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
        user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
        last_active_at = now(),
        updated_at = now()
    WHERE user_id = v_uid;

    RETURN jsonb_build_object(
        'allowed', true,
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'total_ai', v_next_total,
        'quota_date', v_today
    );
END;
$$;

-- 8. Perbarui get_users_list dan get_guest_downloads agar turut mengembalikan kuota AI harian
DROP FUNCTION IF EXISTS public.get_users_list();
CREATE OR REPLACE FUNCTION public.get_users_list()
RETURNS TABLE (
    id uuid,
    email text,
    created_at timestamptz,
    raw_user_meta_data jsonb,
    daily_count int,
    total_downloads int,
    custom_limit int,
    effective_limit int,
    quota_date date,
    ai_daily_count int,
    ai_total_count int,
    ai_custom_limit int,
    ai_effective_limit int,
    device_model text,
    device_os text,
    device_browser text,
    device_type text,
    last_active_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('user_download_limit', 12), 12);
    v_global_ai_max int := COALESCE(public.get_app_limit_int('user_ai_limit', 10), 10);
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    RETURN QUERY
    SELECT
        u.id,
        u.email::text,
        u.created_at,
        u.raw_user_meta_data,
        CASE WHEN q.quota_date = v_today THEN COALESCE(q.daily_count, 0) ELSE 0 END AS daily_count,
        COALESCE(q.total_downloads, COALESCE((u.raw_user_meta_data->>'download_count')::int, 0)) AS total_downloads,
        q.custom_limit,
        COALESCE(q.custom_limit, v_global_max) AS effective_limit,
        COALESCE(q.quota_date, v_today) AS quota_date,
        CASE WHEN q.ai_quota_date = v_today THEN COALESCE(q.ai_daily_count, 0) ELSE 0 END AS ai_daily_count,
        COALESCE(q.ai_total_count, 0) AS ai_total_count,
        q.ai_custom_limit,
        COALESCE(q.ai_custom_limit, v_global_ai_max) AS ai_effective_limit,
        COALESCE(q.device_model, '') AS device_model,
        COALESCE(q.device_os, '') AS device_os,
        COALESCE(q.device_browser, '') AS device_browser,
        COALESCE(q.device_type, '') AS device_type,
        q.last_active_at
    FROM auth.users u
    LEFT JOIN public.user_quotas q ON q.user_id = u.id
    ORDER BY COALESCE(q.last_active_at, u.created_at) DESC;
END;
$$;

DROP FUNCTION IF EXISTS public.get_guest_downloads();
CREATE OR REPLACE FUNCTION public.get_guest_downloads()
RETURNS TABLE (
    guest_key text,
    ip_address text,
    fingerprint text,
    daily_downloads int,
    total_downloads bigint,
    custom_limit int,
    effective_limit int,
    quota_date date,
    ai_daily_count int,
    ai_total_count int,
    ai_custom_limit int,
    ai_effective_limit int,
    device_model text,
    device_os text,
    device_browser text,
    device_type text,
    last_download timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('guest_download_limit', 6), 6);
    v_global_ai_max int := COALESCE(public.get_app_limit_int('guest_ai_limit', 5), 5);
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    RETURN QUERY
    SELECT
        (d.ip_address || '::' || COALESCE(d.fingerprint, '')) AS guest_key,
        d.ip_address,
        COALESCE(d.fingerprint, '') AS fingerprint,
        CASE WHEN d.quota_date = v_today THEN COALESCE(d.daily_count, 0) ELSE 0 END AS daily_downloads,
        GREATEST(COALESCE(d.total_count, 0), COALESCE(d.download_count, 0))::bigint AS total_downloads,
        d.custom_limit,
        COALESCE(d.custom_limit, v_global_max) AS effective_limit,
        COALESCE(d.quota_date, v_today) AS quota_date,
        CASE WHEN d.ai_quota_date = v_today THEN COALESCE(d.ai_daily_count, 0) ELSE 0 END AS ai_daily_count,
        COALESCE(d.ai_total_count, 0) AS ai_total_count,
        d.ai_custom_limit,
        COALESCE(d.ai_custom_limit, v_global_ai_max) AS ai_effective_limit,
        COALESCE(d.device_model, '') AS device_model,
        COALESCE(d.device_os, '') AS device_os,
        COALESCE(d.device_browser, '') AS device_browser,
        COALESCE(d.device_type, '') AS device_type,
        d.updated_at AS last_download
    FROM public.download_logs d
    ORDER BY d.updated_at DESC NULLS LAST;
END;
$$;

-- 9. Admin RPC: Atur & reset kuota AI per-user dan per-guest
DROP FUNCTION IF EXISTS public.admin_update_user_ai_quota(uuid, integer, integer, boolean);
CREATE OR REPLACE FUNCTION public.admin_update_user_ai_quota(
    p_user_id uuid,
    p_ai_daily_count int DEFAULT NULL,
    p_ai_custom_limit int DEFAULT NULL,
    p_clear_ai_custom_limit boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    INSERT INTO public.user_quotas (user_id, daily_count, total_downloads, quota_date, ai_daily_count, ai_total_count, ai_quota_date, updated_at)
    VALUES (p_user_id, 0, 0, v_today, 0, 0, v_today, now())
    ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_quotas
    SET
        ai_daily_count = CASE
            WHEN p_ai_daily_count IS NOT NULL THEN GREATEST(0, p_ai_daily_count)
            WHEN ai_quota_date IS DISTINCT FROM v_today THEN 0
            ELSE ai_daily_count
        END,
        ai_quota_date = v_today,
        ai_custom_limit = CASE
            WHEN p_clear_ai_custom_limit THEN NULL
            WHEN p_ai_custom_limit IS NOT NULL THEN GREATEST(0, p_ai_custom_limit)
            ELSE ai_custom_limit
        END,
        updated_at = now()
    WHERE user_id = p_user_id;

    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_reset_user_quota(uuid);
CREATE OR REPLACE FUNCTION public.admin_reset_user_quota(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    PERFORM public.admin_update_user_quota(p_user_id, 0, NULL, false);
    PERFORM public.admin_update_user_ai_quota(p_user_id, 0, NULL, false);
    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_reset_guest_download(text, text);
CREATE OR REPLACE FUNCTION public.admin_reset_guest_download(
    p_ip_address text,
    p_fingerprint text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    UPDATE public.download_logs
    SET
        daily_count = 0,
        download_count = 0,
        quota_date = v_today,
        ai_daily_count = 0,
        ai_quota_date = v_today,
        updated_at = now()
    WHERE ip_address = p_ip_address
      AND (p_fingerprint IS NULL OR fingerprint = p_fingerprint);

    RETURN true;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_set_guest_ai_limit(text, text, integer, boolean);
CREATE OR REPLACE FUNCTION public.admin_set_guest_ai_limit(
    p_ip_address text,
    p_fingerprint text,
    p_ai_custom_limit int DEFAULT NULL,
    p_clear_ai_custom_limit boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    UPDATE public.download_logs
    SET
        ai_custom_limit = CASE
            WHEN p_clear_ai_custom_limit THEN NULL
            WHEN p_ai_custom_limit IS NOT NULL THEN GREATEST(0, p_ai_custom_limit)
            ELSE ai_custom_limit
        END,
        updated_at = now()
    WHERE ip_address = p_ip_address
      AND fingerprint = COALESCE(p_fingerprint, '');

    RETURN true;
END;
$$;
