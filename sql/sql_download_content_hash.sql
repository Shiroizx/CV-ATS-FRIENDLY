-- ============================================================================
-- Migrasi Deduplikasi Kredit Download Berbasis Content Hash Harian (Reset 00:00 WIB)
-- Mengingat seluruh versi unik yang sudah dibayar hari ini di user_quotas / download_logs
-- (terpisah dari tabel user_resumes & qr_codes sehingga hapus + buat ulang tidak bisa akali limit)
-- Jalankan 1x di Supabase Dashboard -> SQL Editor (setelah sql_daily_quota_and_device_tracking.sql & sql_ai_quota_and_rate_limit.sql)
-- ============================================================================

-- 1. Tambahkan kolom downloaded_hashes ke download_logs (Guest) dan user_quotas (User)
ALTER TABLE public.download_logs
    ADD COLUMN IF NOT EXISTS downloaded_hashes jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.user_quotas
    ADD COLUMN IF NOT EXISTS downloaded_hashes jsonb NOT NULL DEFAULT '[]'::jsonb;

-- 2. Helper menambah hash unik ke array jsonb harian (dibatasi 200 entri terbaru per hari)
CREATE OR REPLACE FUNCTION public.append_unique_download_hash(
    p_hashes jsonb,
    p_hash text
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT CASE
        WHEN NULLIF(trim(COALESCE(p_hash, '')), '') IS NULL THEN
            CASE
                WHEN jsonb_typeof(p_hashes) = 'array' THEN p_hashes
                ELSE '[]'::jsonb
            END
        WHEN jsonb_typeof(p_hashes) = 'array' AND p_hashes @> jsonb_build_array(trim(p_hash)) THEN
            p_hashes
        ELSE (
            SELECT COALESCE(jsonb_agg(elem ORDER BY ord), '[]'::jsonb)
            FROM (
                SELECT elem, ord
                FROM (
                    SELECT value AS elem, ordinality AS ord
                    FROM jsonb_array_elements(
                        (CASE WHEN jsonb_typeof(p_hashes) = 'array' THEN p_hashes ELSE '[]'::jsonb END)
                        || jsonb_build_array(trim(p_hash))
                    ) WITH ORDINALITY
                ) s
                ORDER BY ord DESC
                LIMIT 200
            ) capped
        )
    END;
$$;

-- 3. Guest: cek status kuota + daftar hash yang sudah dibayar hari ini (reset 00:00 WIB)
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
    v_hashes jsonb;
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
            'custom_limit', NULL,
            'downloaded_hashes', '[]'::jsonb
        );
    END IF;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);

    IF v_row.quota_date IS DISTINCT FROM v_today THEN
        v_current_count := 0;
        v_hashes := '[]'::jsonb;
        UPDATE public.download_logs
        SET
            daily_count = 0,
            download_count = 0,
            downloaded_hashes = '[]'::jsonb,
            quota_date = v_today,
            device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
            device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
            device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
            device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END
        WHERE ip_address = v_ip AND fingerprint = v_fp;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
        v_hashes := CASE WHEN jsonb_typeof(v_row.downloaded_hashes) = 'array' THEN v_row.downloaded_hashes ELSE '[]'::jsonb END;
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
        'custom_limit', v_row.custom_limit,
        'downloaded_hashes', v_hashes
    );
END;
$$;

-- 4. Guest: catat download dengan deduplikasi content hash harian
DROP FUNCTION IF EXISTS public.check_guest_download(text, text, integer, integer, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.check_guest_download(text, text, integer, integer, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.check_guest_download(
    p_ip text,
    p_fingerprint text,
    p_max int DEFAULT NULL,
    p_cost int DEFAULT 1,
    p_device_model text DEFAULT '',
    p_device_os text DEFAULT '',
    p_device_browser text DEFAULT '',
    p_device_type text DEFAULT 'desktop',
    p_user_agent text DEFAULT '',
    p_content_hash text DEFAULT NULL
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
    v_hash text := NULLIF(trim(COALESCE(p_content_hash, '')), '');
    v_row public.download_logs%ROWTYPE;
    v_effective_max int;
    v_current_count int;
    v_hashes jsonb;
    v_already_paid boolean;
BEGIN
    INSERT INTO public.download_logs (
        ip_address,
        fingerprint,
        daily_count,
        download_count,
        total_count,
        quota_date,
        downloaded_hashes,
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
        '[]'::jsonb,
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
        v_hashes := '[]'::jsonb;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
        v_hashes := CASE WHEN jsonb_typeof(v_row.downloaded_hashes) = 'array' THEN v_row.downloaded_hashes ELSE '[]'::jsonb END;
    END IF;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);
    v_already_paid := v_hash IS NOT NULL AND (v_hashes @> jsonb_build_array(v_hash));

    IF v_already_paid THEN
        UPDATE public.download_logs
        SET
            daily_count = v_current_count,
            download_count = v_current_count,
            downloaded_hashes = v_hashes,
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
            'deduplicated', true,
            'charged_cost', 0,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'quota_date', v_today,
            'downloaded_hashes', v_hashes
        );
    END IF;

    IF v_current_count + v_cost > v_effective_max THEN
        UPDATE public.download_logs
        SET
            daily_count = v_current_count,
            download_count = v_current_count,
            downloaded_hashes = v_hashes,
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
            'deduplicated', false,
            'charged_cost', 0,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'quota_date', v_today,
            'downloaded_hashes', v_hashes
        );
    END IF;

    v_current_count := v_current_count + v_cost;
    v_hashes := public.append_unique_download_hash(v_hashes, v_hash);

    UPDATE public.download_logs
    SET
        daily_count = v_current_count,
        download_count = v_current_count,
        total_count = COALESCE(total_count, 0) + v_cost,
        downloaded_hashes = v_hashes,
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
        'deduplicated', false,
        'charged_cost', v_cost,
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'quota_date', v_today,
        'downloaded_hashes', v_hashes
    );
END;
$$;

-- 5. User Terdaftar: cek status kuota + daftar hash yang sudah dibayar hari ini (reset 00:00 WIB)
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
    v_hashes jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'count', 0,
            'max', v_global_max,
            'remaining', v_global_max,
            'total_downloads', 0,
            'quota_date', v_today,
            'custom_limit', NULL,
            'downloaded_hashes', '[]'::jsonb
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
        downloaded_hashes,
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
        '[]'::jsonb,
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
        v_hashes := '[]'::jsonb;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
        v_hashes := CASE WHEN jsonb_typeof(v_row.downloaded_hashes) = 'array' THEN v_row.downloaded_hashes ELSE '[]'::jsonb END;
    END IF;

    UPDATE public.user_quotas
    SET
        daily_count = v_current_count,
        downloaded_hashes = v_hashes,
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
        'custom_limit', v_row.custom_limit,
        'downloaded_hashes', v_hashes
    );
END;
$$;

-- 6. User Terdaftar: cek & catat kredit harian dengan deduplikasi content hash
DROP FUNCTION IF EXISTS public.consume_user_download(text, text, integer, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.consume_user_download(text, text, integer, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.consume_user_download(
    p_template_type text DEFAULT '',
    p_resume_name text DEFAULT '',
    p_cost int DEFAULT 1,
    p_device_model text DEFAULT '',
    p_device_os text DEFAULT '',
    p_device_browser text DEFAULT '',
    p_device_type text DEFAULT 'desktop',
    p_user_agent text DEFAULT '',
    p_content_hash text DEFAULT NULL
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
    v_hash text := NULLIF(trim(COALESCE(p_content_hash, '')), '');
    v_row public.user_quotas%ROWTYPE;
    v_legacy_total int := 0;
    v_effective_max int;
    v_current_count int;
    v_next_total int;
    v_hashes jsonb;
    v_already_paid boolean;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'deduplicated', false,
            'charged_cost', 0,
            'count', 0,
            'max', v_global_max,
            'remaining', 0,
            'total_downloads', 0,
            'quota_date', v_today,
            'downloaded_hashes', '[]'::jsonb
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
        downloaded_hashes,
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
        '[]'::jsonb,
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
        v_hashes := '[]'::jsonb;
    ELSE
        v_current_count := COALESCE(v_row.daily_count, 0);
        v_hashes := CASE WHEN jsonb_typeof(v_row.downloaded_hashes) = 'array' THEN v_row.downloaded_hashes ELSE '[]'::jsonb END;
    END IF;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);
    v_already_paid := v_hash IS NOT NULL AND (v_hashes @> jsonb_build_array(v_hash));

    IF v_already_paid THEN
        UPDATE public.user_quotas
        SET
            daily_count = v_current_count,
            downloaded_hashes = v_hashes,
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
            'allowed', true,
            'deduplicated', true,
            'charged_cost', 0,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'total_downloads', COALESCE(v_row.total_downloads, 0),
            'quota_date', v_today,
            'downloaded_hashes', v_hashes
        );
    END IF;

    IF v_current_count + v_cost > v_effective_max THEN
        UPDATE public.user_quotas
        SET
            daily_count = v_current_count,
            downloaded_hashes = v_hashes,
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
            'deduplicated', false,
            'charged_cost', 0,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'total_downloads', COALESCE(v_row.total_downloads, 0),
            'quota_date', v_today,
            'downloaded_hashes', v_hashes
        );
    END IF;

    v_current_count := v_current_count + v_cost;
    v_next_total := COALESCE(v_row.total_downloads, 0) + v_cost;
    v_hashes := public.append_unique_download_hash(v_hashes, v_hash);

    UPDATE public.user_quotas
    SET
        daily_count = v_current_count,
        total_downloads = v_next_total,
        downloaded_hashes = v_hashes,
        quota_date = v_today,
        device_model = CASE WHEN COALESCE(p_device_model, '') <> '' THEN p_device_model ELSE device_model END,
        device_os = CASE WHEN COALESCE(p_device_os, '') <> '' THEN p_device_os ELSE device_os END,
        device_browser = CASE WHEN COALESCE(p_device_browser, '') <> '' THEN p_device_browser ELSE device_browser END,
        device_type = CASE WHEN COALESCE(p_device_type, '') <> '' THEN p_device_type ELSE device_type END,
        user_agent = CASE WHEN COALESCE(p_user_agent, '') <> '' THEN p_user_agent ELSE user_agent END,
        last_active_at = now(),
        updated_at = now()
    WHERE user_id = v_uid;

    UPDATE auth.users
    SET raw_user_meta_data = jsonb_set(COALESCE(raw_user_meta_data, '{}'::jsonb), '{download_count}', to_jsonb(v_next_total))
    WHERE id = v_uid;

    IF COALESCE(p_template_type, '') <> '' THEN
        INSERT INTO public.download_history (user_id, template_type, resume_name)
        VALUES (v_uid, p_template_type, COALESCE(p_resume_name, ''));
    END IF;

    RETURN jsonb_build_object(
        'allowed', true,
        'deduplicated', false,
        'charged_cost', v_cost,
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'total_downloads', v_next_total,
        'quota_date', v_today,
        'downloaded_hashes', v_hashes
    );
END;
$$;

-- 7. Admin reset kuota juga membersihkan downloaded_hashes hari ini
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

    INSERT INTO public.user_quotas (user_id, daily_count, total_downloads, quota_date, downloaded_hashes, updated_at)
    VALUES (p_user_id, 0, COALESCE(v_legacy_total, 0), v_today, '[]'::jsonb, now())
    ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_quotas
    SET
        daily_count = CASE
            WHEN p_daily_count IS NOT NULL THEN GREATEST(0, p_daily_count)
            WHEN quota_date IS DISTINCT FROM v_today THEN 0
            ELSE daily_count
        END,
        downloaded_hashes = CASE
            WHEN p_daily_count IS NOT NULL AND p_daily_count = 0 THEN '[]'::jsonb
            WHEN quota_date IS DISTINCT FROM v_today THEN '[]'::jsonb
            ELSE COALESCE(downloaded_hashes, '[]'::jsonb)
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
    v_has_ai_col boolean;
BEGIN
    IF NOT is_admin() THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'download_logs'
          AND column_name = 'ai_daily_count'
    ) INTO v_has_ai_col;

    IF v_has_ai_col THEN
        UPDATE public.download_logs
        SET
            daily_count = 0,
            download_count = 0,
            downloaded_hashes = '[]'::jsonb,
            quota_date = v_today,
            ai_daily_count = 0,
            ai_quota_date = v_today,
            updated_at = now()
        WHERE ip_address = p_ip_address
          AND (p_fingerprint IS NULL OR fingerprint = p_fingerprint);
    ELSE
        UPDATE public.download_logs
        SET
            daily_count = 0,
            download_count = 0,
            downloaded_hashes = '[]'::jsonb,
            quota_date = v_today,
            updated_at = now()
        WHERE ip_address = p_ip_address
          AND (p_fingerprint IS NULL OR fingerprint = p_fingerprint);
    END IF;

    RETURN true;
END;
$$;
