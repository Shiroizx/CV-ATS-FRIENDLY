-- ============================================================================
-- Migrasi Sistem Kuota Harian (Reset 00:00 WIB), IP + Fingerprint Guest,
-- Tracking Tipe Perangkat (Device Model/OS/Browser), & Kontrol Limit Per-User/Guest
-- Jalankan 1x di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Helper tanggal hari ini zona waktu WIB (Asia/Jakarta)
CREATE OR REPLACE FUNCTION public.jakarta_today()
RETURNS date
LANGUAGE sql
STABLE
AS $$
    SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date;
$$;

-- 2. Perbarui default kuota global pada app_settings (Guest: 6/hari, User: 12/hari)
INSERT INTO public.app_settings (setting_key, setting_value, updated_at)
VALUES
    ('guest_download_limit', '6'::jsonb, now()),
    ('user_download_limit', '12'::jsonb, now())
ON CONFLICT (setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value,
    updated_at = EXCLUDED.updated_at;

-- 3. Upgrade tabel download_logs untuk guest (IP + Fingerprint + Device + Reset Harian)
CREATE TABLE IF NOT EXISTS public.download_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address text NOT NULL,
    fingerprint text NOT NULL DEFAULT '',
    download_count int NOT NULL DEFAULT 0,
    created_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.download_logs
    ADD COLUMN IF NOT EXISTS fingerprint text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS daily_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_count int NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS quota_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
    ADD COLUMN IF NOT EXISTS custom_limit int NULL,
    ADD COLUMN IF NOT EXISTS device_model text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS device_os text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS device_browser text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS device_type text NOT NULL DEFAULT 'desktop',
    ADD COLUMN IF NOT EXISTS user_agent text NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- Normalisasi & deduplikasi data lama berdasarkan kombinasi (ip_address, fingerprint)
DO $$
DECLARE
    v_today date := public.jakarta_today();
BEGIN
    UPDATE public.download_logs
    SET fingerprint = ''
    WHERE fingerprint IS NULL;

    -- Gabungkan baris duplikat (ip_address, fingerprint) bila ada sebelum membuat unique index
    WITH ranked AS (
        SELECT
            ctid,
            ip_address,
            fingerprint,
            ROW_NUMBER() OVER (
                PARTITION BY ip_address, fingerprint
                ORDER BY updated_at DESC NULLS LAST, ctid DESC
            ) AS rn,
            SUM(COALESCE(total_count, 0) + COALESCE(download_count, 0)) OVER (
                PARTITION BY ip_address, fingerprint
            ) AS merged_total
        FROM public.download_logs
    ),
    updated_keepers AS (
        UPDATE public.download_logs d
        SET
            total_count = GREATEST(d.total_count, r.merged_total),
            daily_count = CASE
                WHEN (d.updated_at AT TIME ZONE 'Asia/Jakarta')::date = v_today
                THEN GREATEST(d.daily_count, COALESCE(d.download_count, 0))
                ELSE 0
            END,
            download_count = CASE
                WHEN (d.updated_at AT TIME ZONE 'Asia/Jakarta')::date = v_today
                THEN GREATEST(d.daily_count, COALESCE(d.download_count, 0))
                ELSE 0
            END,
            quota_date = v_today
        FROM ranked r
        WHERE d.ctid = r.ctid AND r.rn = 1
    )
    DELETE FROM public.download_logs d
    USING ranked r
    WHERE d.ctid = r.ctid AND r.rn > 1;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_download_logs_ip_fp_unique
ON public.download_logs (ip_address, fingerprint);

ALTER TABLE public.download_logs ENABLE ROW LEVEL SECURITY;

-- 4. Tabel baru user_quotas untuk tracking kuota harian & perangkat pengguna terdaftar
CREATE TABLE IF NOT EXISTS public.user_quotas (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    daily_count int NOT NULL DEFAULT 0,
    total_downloads int NOT NULL DEFAULT 0,
    quota_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
    custom_limit int NULL,
    device_model text NOT NULL DEFAULT '',
    device_os text NOT NULL DEFAULT '',
    device_browser text NOT NULL DEFAULT '',
    device_type text NOT NULL DEFAULT 'desktop',
    user_agent text NOT NULL DEFAULT '',
    last_active_at timestamptz DEFAULT now(),
    updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.user_quotas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own quota" ON public.user_quotas;
CREATE POLICY "Users can view own quota"
ON public.user_quotas FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Backfill riwayat total_downloads awal dari auth.users ke user_quotas
INSERT INTO public.user_quotas (user_id, daily_count, total_downloads, quota_date, last_active_at, updated_at)
SELECT
    u.id,
    0,
    COALESCE((u.raw_user_meta_data->>'download_count')::int, 0),
    public.jakarta_today(),
    COALESCE(u.last_sign_in_at, u.created_at, now()),
    now()
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- 5. Helper internal membaca setting limit integer dengan fallback aman
CREATE OR REPLACE FUNCTION public.get_app_limit_int(p_key text, p_default int)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT COALESCE(
        NULLIF(regexp_replace(setting_value::text, '[^0-9]', '', 'g'), '')::int,
        p_default
    )
    FROM public.app_settings
    WHERE setting_key = p_key
    LIMIT 1;
$$;

-- 6. Guest: cek status kuota harian (tanpa menambah pemakaian) + update device bila baris sudah ada
DROP FUNCTION IF EXISTS public.get_guest_quota_status(text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.get_guest_quota_status(
    p_ip text,
    p_fingerprint text,
    p_device_model text DEFAULT '',
    p_device_os text DEFAULT '',
    p_device_browser text DEFAULT '',
    p_device_type text DEFAULT 'desktop'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('guest_download_limit', 6), 6);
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

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);

    IF v_row.quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
        UPDATE public.download_logs
        SET
            daily_count = 0,
            download_count = 0,
            quota_date = v_today,
            device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
            device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
            device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
            device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END
        WHERE ip_address = v_ip AND fingerprint = v_fp;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
        IF COALESCE(p_device_model, '') <> '' OR COALESCE(p_device_os, '') <> '' THEN
            UPDATE public.download_logs
            SET
                device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
                device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
                device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
                device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END
            WHERE ip_address = v_ip AND fingerprint = v_fp;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'quota_date', v_today,
        'custom_limit', v_row.custom_limit
    );
END;
$$;

-- 7. Guest: cek & catat download (kombinasi IP + Fingerprint, reset 00:00 WIB)
DROP FUNCTION IF EXISTS public.check_guest_download(text, text, integer);
DROP FUNCTION IF EXISTS public.check_guest_download(text, text, integer, integer, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.check_guest_download(
    p_ip text,
    p_fingerprint text,
    p_max int DEFAULT NULL,
    p_cost int DEFAULT 1,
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
    v_global_max int := COALESCE(p_max, public.get_app_limit_int('guest_download_limit', 6), 6);
    v_fp text := COALESCE(NULLIF(trim(p_fingerprint), ''), 'unknown');
    v_ip text := COALESCE(NULLIF(trim(p_ip), ''), 'unknown');
    v_cost int := GREATEST(1, COALESCE(p_cost, 1));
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

    IF v_row.quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
    END IF;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);

    IF v_current_count + v_cost > v_effective_max THEN
        UPDATE public.download_logs
        SET
            daily_count = v_current_count,
            download_count = v_current_count,
            quota_date = v_today,
            device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
            device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
            device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
            device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
            user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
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

    v_current_count := v_current_count + v_cost;

    UPDATE public.download_logs
    SET
        daily_count = v_current_count,
        download_count = v_current_count,
        total_count = COALESCE(total_count, 0) + v_cost,
        quota_date = v_today,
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

-- 8. User Terdaftar: cek status kuota harian + update tracking device
DROP FUNCTION IF EXISTS public.get_user_quota_status(text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.get_user_quota_status(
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
    v_global_max int := COALESCE(public.get_app_limit_int('user_download_limit', 12), 12);
    v_row public.user_quotas%ROWTYPE;
    v_legacy_total int := 0;
    v_effective_max int;
    v_current_count int;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'count', 0,
            'max', v_global_max,
            'remaining', v_global_max,
            'total_downloads', 0,
            'quota_date', v_today,
            'custom_limit', NULL
        );
    END IF;

    SELECT COALESCE((raw_user_meta_data->>'download_count')::int, 0)
    INTO v_legacy_total
    FROM auth.users
    WHERE id = v_uid;

    INSERT INTO public.user_quotas (
        user_id,
        daily_count,
        total_downloads,
        quota_date,
        device_model,
        device_os,
        device_browser,
        device_type,
        user_agent,
        last_active_at,
        updated_at
    )
    VALUES (
        v_uid,
        0,
        COALESCE(v_legacy_total, 0),
        v_today,
        COALESCE(p_device_model, ''),
        COALESCE(p_device_os, ''),
        COALESCE(p_device_browser, ''),
        COALESCE(NULLIF(p_device_type, ''), 'desktop'),
        COALESCE(p_user_agent, ''),
        now(),
        now()
    )
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_row
    FROM public.user_quotas
    WHERE user_id = v_uid
    FOR UPDATE;

    IF v_row.quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
    END IF;

    UPDATE public.user_quotas
    SET
        daily_count = v_current_count,
        quota_date = v_today,
        device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
        device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
        device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
        device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
        user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
        last_active_at = now(),
        updated_at = now()
    WHERE user_id = v_uid;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);

    RETURN jsonb_build_object(
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'total_downloads', COALESCE(v_row.total_downloads, 0),
        'quota_date', v_today,
        'custom_limit', v_row.custom_limit
    );
END;
$$;

-- 9. User Terdaftar: cek & catat pemakaian kredit harian + log riwayat + update device
DROP FUNCTION IF EXISTS public.consume_user_download(text, text, integer, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.consume_user_download(
    p_template_type text DEFAULT '',
    p_resume_name text DEFAULT '',
    p_cost int DEFAULT 1,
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
    v_global_max int := COALESCE(public.get_app_limit_int('user_download_limit', 12), 12);
    v_cost int := GREATEST(1, COALESCE(p_cost, 1));
    v_row public.user_quotas%ROWTYPE;
    v_legacy_total int := 0;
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
            'total_downloads', 0,
            'quota_date', v_today
        );
    END IF;

    SELECT COALESCE((raw_user_meta_data->>'download_count')::int, 0)
    INTO v_legacy_total
    FROM auth.users
    WHERE id = v_uid;

    INSERT INTO public.user_quotas (
        user_id,
        daily_count,
        total_downloads,
        quota_date,
        device_model,
        device_os,
        device_browser,
        device_type,
        user_agent,
        last_active_at,
        updated_at
    )
    VALUES (
        v_uid,
        0,
        COALESCE(v_legacy_total, 0),
        v_today,
        COALESCE(p_device_model, ''),
        COALESCE(p_device_os, ''),
        COALESCE(p_device_browser, ''),
        COALESCE(NULLIF(p_device_type, ''), 'desktop'),
        COALESCE(p_user_agent, ''),
        now(),
        now()
    )
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_row
    FROM public.user_quotas
    WHERE user_id = v_uid
    FOR UPDATE;

    IF v_row.quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
    END IF;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);

    IF v_current_count + v_cost > v_effective_max THEN
        UPDATE public.user_quotas
        SET
            daily_count = v_current_count,
            quota_date = v_today,
            device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
            device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
            device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
            device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
            user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
            last_active_at = now(),
            updated_at = now()
        WHERE user_id = v_uid;

        RETURN jsonb_build_object(
            'allowed', false,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'total_downloads', COALESCE(v_row.total_downloads, 0),
            'quota_date', v_today
        );
    END IF;

    v_current_count := v_current_count + v_cost;
    v_next_total := COALESCE(v_row.total_downloads, 0) + v_cost;

    UPDATE public.user_quotas
    SET
        daily_count = v_current_count,
        total_downloads = v_next_total,
        quota_date = v_today,
        device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
        device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
        device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
        device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
        user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
        last_active_at = now(),
        updated_at = now()
    WHERE user_id = v_uid;

    -- Sinkronkan ringkasan total ke raw_user_meta_data agar kompatibel dengan pembacaan lama
    UPDATE auth.users
    SET raw_user_meta_data = jsonb_set(COALESCE(raw_user_meta_data, '{}'::jsonb), '{download_count}', to_jsonb(v_next_total))
    WHERE id = v_uid;

    IF COALESCE(p_template_type, '') <> '' THEN
        INSERT INTO public.download_history (user_id, template_type, resume_name)
        VALUES (v_uid, p_template_type, COALESCE(p_resume_name, ''));
    END IF;

    RETURN jsonb_build_object(
        'allowed', true,
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'total_downloads', v_next_total,
        'quota_date', v_today
    );
END;
$$;

-- 10. Admin RPC: Daftar user beserta kuota harian, custom limit, dan info perangkat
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
        CASE
            WHEN q.quota_date = v_today THEN COALESCE(q.daily_count, 0)
            ELSE 0
        END AS daily_count,
        COALESCE(q.total_downloads, COALESCE((u.raw_user_meta_data->>'download_count')::int, 0)) AS total_downloads,
        q.custom_limit,
        COALESCE(q.custom_limit, v_global_max) AS effective_limit,
        COALESCE(q.quota_date, v_today) AS quota_date,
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

-- 11. Admin RPC: Atur kuota/limit per-user dan reset kuota harian per-user
DROP FUNCTION IF EXISTS public.admin_update_user_quota(uuid, integer, integer, boolean);
CREATE OR REPLACE FUNCTION public.admin_update_user_quota(
    p_user_id uuid,
    p_daily_count int DEFAULT NULL,
    p_custom_limit int DEFAULT NULL,
    p_clear_custom_limit boolean DEFAULT false
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_legacy_total int := 0;
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    SELECT COALESCE((raw_user_meta_data->>'download_count')::int, 0)
    INTO v_legacy_total
    FROM auth.users
    WHERE id = p_user_id;

    INSERT INTO public.user_quotas (user_id, daily_count, total_downloads, quota_date, updated_at)
    VALUES (p_user_id, 0, COALESCE(v_legacy_total, 0), v_today, now())
    ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_quotas
    SET
        daily_count = CASE
            WHEN p_daily_count IS NOT NULL THEN GREATEST(0, p_daily_count)
            WHEN quota_date IS DISTINCT FROM v_today THEN 0
            ELSE daily_count
        END,
        quota_date = v_today,
        custom_limit = CASE
            WHEN p_clear_custom_limit THEN NULL
            WHEN p_custom_limit IS NOT NULL THEN GREATEST(0, p_custom_limit)
            ELSE custom_limit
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
    RETURN public.admin_update_user_quota(p_user_id, 0, NULL, false);
END;
$$;

-- 12. Admin RPC: Daftar guest (IP + Fingerprint + Perangkat + Kuota Harian & Limit Khusus)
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
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    RETURN QUERY
    SELECT
        (d.ip_address || '::' || COALESCE(d.fingerprint, '')) AS guest_key,
        d.ip_address,
        COALESCE(d.fingerprint, '') AS fingerprint,
        CASE
            WHEN d.quota_date = v_today THEN COALESCE(d.daily_count, 0)
            ELSE 0
        END AS daily_downloads,
        GREATEST(COALESCE(d.total_count, 0), COALESCE(d.download_count, 0))::bigint AS total_downloads,
        d.custom_limit,
        COALESCE(d.custom_limit, v_global_max) AS effective_limit,
        COALESCE(d.quota_date, v_today) AS quota_date,
        COALESCE(d.device_model, '') AS device_model,
        COALESCE(d.device_os, '') AS device_os,
        COALESCE(d.device_browser, '') AS device_browser,
        COALESCE(d.device_type, '') AS device_type,
        d.updated_at AS last_download
    FROM public.download_logs d
    ORDER BY d.updated_at DESC NULLS LAST;
END;
$$;

-- 13. Admin RPC: Reset kuota harian per-guest (berdasarkan IP + Fingerprint, atau per IP bila fingerprint NULL)
DROP FUNCTION IF EXISTS public.admin_reset_guest_download(text);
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
        updated_at = now()
    WHERE ip_address = p_ip_address
      AND (p_fingerprint IS NULL OR fingerprint = p_fingerprint);

    RETURN true;
END;
$$;

-- 14. Admin RPC: Atur custom limit harian per-guest (IP + Fingerprint)
DROP FUNCTION IF EXISTS public.admin_set_guest_limit(text, text, integer, boolean);
CREATE OR REPLACE FUNCTION public.admin_set_guest_limit(
    p_ip_address text,
    p_fingerprint text,
    p_custom_limit int DEFAULT NULL,
    p_clear_custom_limit boolean DEFAULT false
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
        custom_limit = CASE
            WHEN p_clear_custom_limit THEN NULL
            WHEN p_custom_limit IS NOT NULL THEN GREATEST(0, p_custom_limit)
            ELSE custom_limit
        END,
        updated_at = now()
    WHERE ip_address = p_ip_address
      AND fingerprint = COALESCE(p_fingerprint, '');

    RETURN true;
END;
$$;
