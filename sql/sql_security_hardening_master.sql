-- ============================================================================
-- MASTER SECURITY HARDENING MIGRATION — FreeBuild CV (Supabase PostgreSQL)
-- ============================================================================
-- Jalankan 1x (idempoten) di Supabase Dashboard -> SQL Editor.
-- Menutup celah KRITIS & TINGGI hasil audit keamanan menyeluruh:
--   1. Migrasi aman is_admin & partner flags dari raw_user_meta_data -> raw_app_meta_data
--   2. Fix bug NULL 3-valued logic pada is_admin() + REVOKE FROM PUBLIC/anon
--   3. Fix RLS download_history & pecah RLS qr_codes (hapus FOR ALL -> SELECT & DELETE)
--   4. Hardening save_user_qr (hapus bypass domainMode='default' & spoof org_slug)
--   5. Tabel & RPC rate limiter terdistribusi (public.security_rate_limits)
--   6. Kunci verify_qr_password & track_visitor_session khusus service_role
--   7. RPC konsumsi & refund kuota AI server-side (api/ai-cv.ts)
--   8. Hapus kepercayaan parameter p_max pada check_guest_download
--   9. SET search_path pada seluruh fungsi SECURITY DEFINER
--  10. CHECK constraints anti-flooding & hardening MIME Storage (blokir SVG)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. MIGRASI AMAN ADMIN & PARTNER FLAGS -> raw_app_meta_data (Server-Only)
-- ----------------------------------------------------------------------------
-- Salin status admin eksisting ke raw_app_meta_data agar akun admin tidak terkunci keluar
UPDATE auth.users
SET raw_app_meta_data = jsonb_set(
    COALESCE(raw_app_meta_data, '{}'::jsonb),
    '{is_admin}',
    'true'::jsonb,
    true
)
WHERE COALESCE((raw_user_meta_data->>'is_admin')::boolean, false) = true
  AND COALESCE((raw_app_meta_data->>'is_admin')::boolean, false) = false;

-- Salin metadata partner eksisting (Nara Institute) ke raw_app_meta_data
UPDATE auth.users
SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_strip_nulls(
    jsonb_build_object(
        'is_partner_account', true,
        'partner_org', NULLIF(trim(COALESCE(raw_user_meta_data->>'partner_org', '')), ''),
        'partner_org_name', NULLIF(trim(COALESCE(raw_user_meta_data->>'partner_org_name', '')), ''),
        'partner_domain', NULLIF(trim(COALESCE(raw_user_meta_data->>'partner_domain', '')), ''),
        'laravel_user_id', NULLIF(trim(COALESCE(raw_user_meta_data->>'laravel_user_id', '')), ''),
        'partner_role', NULLIF(trim(COALESCE(raw_user_meta_data->>'partner_role', '')), ''),
        'partner_dashboard_url', NULLIF(trim(COALESCE(raw_user_meta_data->>'partner_dashboard_url', '')), ''),
        'partner_switch_url', NULLIF(trim(COALESCE(raw_user_meta_data->>'partner_switch_url', '')), '')
    )
)
WHERE COALESCE((raw_user_meta_data->>'is_partner_account')::boolean, false) = true
  AND COALESCE((raw_app_meta_data->>'is_partner_account')::boolean, false) = false;

-- Bersihkan key is_admin dari raw_user_meta_data agar tidak ada klaim palsu yang tersisa
UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data - 'is_admin'
WHERE raw_user_meta_data ? 'is_admin';

-- ----------------------------------------------------------------------------
-- 2. FIX KRITIS: public.is_admin() (Anti NULL-Bypass + Baca raw_app_meta_data)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_is_admin boolean := false;
BEGIN
    IF v_uid IS NULL THEN
        RETURN false;
    END IF;

    SELECT COALESCE((u.raw_app_meta_data->>'is_admin')::boolean, false)
    INTO v_is_admin
    FROM auth.users u
    WHERE u.id = v_uid;

    RETURN COALESCE(v_is_admin, false);
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. HARDENING RLS download_history & public.log_download
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can view all download history" ON public.download_history;
CREATE POLICY "Admins can view all download history"
ON public.download_history FOR SELECT
TO authenticated
USING (
    (auth.jwt() -> 'app_metadata' ->> 'is_admin') = 'true'
);

CREATE OR REPLACE FUNCTION public.log_download(
    p_template_type text,
    p_resume_name text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan untuk mencatat riwayat unduhan.';
    END IF;

    INSERT INTO public.download_history (user_id, template_type, resume_name)
    VALUES (
        v_uid,
        left(COALESCE(NULLIF(trim(p_template_type), ''), 'unknown'), 64),
        left(COALESCE(trim(p_resume_name), ''), 200)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.log_download(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.log_download(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.log_download(text, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. HARDENING SELURUH ADMIN RPC (IS NOT TRUE + SET search_path + REVOKE PUBLIC)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_create_user(
    p_email text,
    p_password text,
    p_name text DEFAULT '',
    p_is_admin boolean DEFAULT false
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    new_user_id uuid;
    encrypted_pw text;
BEGIN
    IF public.is_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    new_user_id := gen_random_uuid();
    encrypted_pw := crypt(p_password, gen_salt('bf'));

    INSERT INTO auth.users (
        instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, recovery_sent_at, last_sign_in_at,
        raw_app_meta_data, raw_user_meta_data,
        created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
    ) VALUES (
        '00000000-0000-0000-0000-000000000000',
        new_user_id,
        'authenticated',
        'authenticated',
        lower(trim(p_email)),
        encrypted_pw,
        now(), now(), now(),
        jsonb_build_object(
            'provider', 'email',
            'providers', jsonb_build_array('email'),
            'is_admin', COALESCE(p_is_admin, false)
        ),
        jsonb_build_object('full_name', left(COALESCE(trim(p_name), ''), 160)),
        now(), now(), '', '', '', ''
    );

    INSERT INTO auth.identities (
        id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) VALUES (
        gen_random_uuid(),
        new_user_id,
        jsonb_build_object('sub', new_user_id::text, 'email', lower(trim(p_email))),
        'email',
        new_user_id::text,
        now(), now(), now()
    );

    RETURN new_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_user(text, text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_create_user(text, text, text, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text, text, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_user(
    p_user_id uuid,
    p_email text,
    p_password text DEFAULT NULL,
    p_name text DEFAULT NULL,
    p_is_admin boolean DEFAULT NULL,
    p_download_count int DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    current_user_meta jsonb;
    current_app_meta jsonb;
    new_user_meta jsonb;
    new_app_meta jsonb;
BEGIN
    IF public.is_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    SELECT COALESCE(raw_user_meta_data, '{}'::jsonb), COALESCE(raw_app_meta_data, '{}'::jsonb)
    INTO current_user_meta, current_app_meta
    FROM auth.users
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User tidak ditemukan.';
    END IF;

    new_user_meta := current_user_meta - 'is_admin';
    new_app_meta := current_app_meta;

    IF p_name IS NOT NULL THEN
        new_user_meta := jsonb_set(new_user_meta, '{full_name}', to_jsonb(left(trim(p_name), 160)), true);
    END IF;

    IF p_download_count IS NOT NULL THEN
        new_user_meta := jsonb_set(new_user_meta, '{download_count}', to_jsonb(GREATEST(0, p_download_count)), true);
    END IF;

    IF p_is_admin IS NOT NULL THEN
        new_app_meta := jsonb_set(new_app_meta, '{is_admin}', to_jsonb(p_is_admin), true);
    END IF;

    UPDATE auth.users
    SET
        email = COALESCE(NULLIF(lower(trim(p_email)), ''), email),
        raw_user_meta_data = new_user_meta,
        raw_app_meta_data = new_app_meta,
        updated_at = now()
    WHERE id = p_user_id;

    IF p_email IS NOT NULL AND length(trim(p_email)) > 0 THEN
        UPDATE auth.identities
        SET identity_data = jsonb_set(COALESCE(identity_data, '{}'::jsonb), '{email}', to_jsonb(lower(trim(p_email))), true)
        WHERE user_id = p_user_id;
    END IF;

    IF p_password IS NOT NULL AND length(p_password) > 0 THEN
        UPDATE auth.users
        SET encrypted_password = crypt(p_password, gen_salt('bf'))
        WHERE id = p_user_id;
    END IF;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user(uuid, text, text, text, boolean, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_user(uuid, text, text, text, boolean, int) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, boolean, int) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
    IF public.is_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    IF p_user_id = auth.uid() THEN
        RAISE EXCEPTION 'Admin cannot delete their own account.';
    END IF;

    DELETE FROM auth.users WHERE id = p_user_id;
    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_setting(p_key text, p_value jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
    IF public.is_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    INSERT INTO public.app_settings (setting_key, setting_value, updated_at)
    VALUES (left(trim(p_key), 100), p_value, now())
    ON CONFLICT (setting_key) DO UPDATE
    SET setting_value = EXCLUDED.setting_value,
        updated_at = EXCLUDED.updated_at;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_setting(text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_update_setting(text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_update_setting(text, jsonb) TO authenticated;

-- Perbarui get_users_list agar memproyeksikan status is_admin dari raw_app_meta_data (otoritatif)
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
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('user_download_limit', 12), 12);
    v_global_ai_max int := COALESCE(public.get_app_limit_int('user_ai_limit', 10), 10);
BEGIN
    IF public.is_admin() IS NOT TRUE THEN
        RAISE EXCEPTION 'Access denied. Only admins can perform this action.';
    END IF;

    RETURN QUERY
    SELECT
        u.id,
        u.email::text,
        u.created_at,
        (COALESCE(u.raw_user_meta_data, '{}'::jsonb) - 'is_admin')
            || jsonb_build_object('is_admin', COALESCE((u.raw_app_meta_data->>'is_admin')::boolean, false)) AS raw_user_meta_data,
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

REVOKE ALL ON FUNCTION public.get_users_list() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_users_list() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_users_list() TO authenticated;

-- Cabut izin PUBLIC/anon & kunci search_path pada seluruh admin RPC & helper SECURITY DEFINER lainnya
DO $$
DECLARE
    fn_sig text;
    admin_fns text[] := ARRAY[
        'public.get_guest_downloads()',
        'public.admin_reset_guest_download(text)',
        'public.admin_reset_guest_download(text, text)',
        'public.admin_set_guest_limit(text, text, integer, boolean)',
        'public.admin_set_guest_ai_limit(text, text, integer, boolean)',
        'public.admin_update_user_quota(uuid, integer, integer, boolean)',
        'public.admin_update_user_ai_quota(uuid, integer, integer, boolean)',
        'public.admin_reset_user_quota(uuid)',
        'public.get_spk_user_analytics()',
        'public.get_visitor_logs(integer)',
        'public.admin_purge_visitor_logs(text)'
    ];
    auth_only_fns text[] := ARRAY[
        'public.owns_resume(uuid)',
        'public.get_user_quota_status(text, text, text, text, text)',
        'public.consume_user_download(integer, text, text, text, text, text, text)',
        'public.get_user_ai_quota_status()',
        'public.consume_user_ai_quota(text, text, text, text, text)'
    ];
    search_path_fns text[] := ARRAY[
        'public.get_app_limit_int(text, integer)',
        'public.get_guest_quota_status(text, text, text, text, text, text, text)',
        'public.get_guest_ai_quota_status(text, text, text, text, text, text, text)',
        'public.consume_guest_ai_quota(text, text, text, text, text, text, text)'
    ];
BEGIN
    FOREACH fn_sig IN ARRAY admin_fns LOOP
        BEGIN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn_sig);
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn_sig);
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn_sig);
            EXECUTE format('ALTER FUNCTION %s SET search_path = public, auth, extensions, pg_temp', fn_sig);
        EXCEPTION WHEN undefined_function THEN
            NULL;
        END;
    END LOOP;

    FOREACH fn_sig IN ARRAY auth_only_fns LOOP
        BEGIN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn_sig);
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', fn_sig);
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn_sig);
            EXECUTE format('ALTER FUNCTION %s SET search_path = public, auth, extensions, pg_temp', fn_sig);
        EXCEPTION WHEN undefined_function THEN
            NULL;
        END;
    END LOOP;

    FOREACH fn_sig IN ARRAY search_path_fns LOOP
        BEGIN
            EXECUTE format('ALTER FUNCTION %s SET search_path = public, auth, extensions, pg_temp', fn_sig);
        EXCEPTION WHEN undefined_function THEN
            NULL;
        END;
    END LOOP;

    -- Cabut RPC pengungkap email berdasarkan username (get_email_by_username) dari anon/authenticated
    BEGIN
        EXECUTE 'REVOKE ALL ON FUNCTION public.get_email_by_username(text) FROM PUBLIC';
        EXECUTE 'REVOKE ALL ON FUNCTION public.get_email_by_username(text) FROM anon';
        EXECUTE 'REVOKE ALL ON FUNCTION public.get_email_by_username(text) FROM authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_email_by_username(text) TO service_role';
        EXECUTE 'ALTER FUNCTION public.get_email_by_username(text) SET search_path = public, auth, pg_temp';
    EXCEPTION WHEN undefined_function THEN
        NULL;
    END;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. KUNCI RLS public.qr_codes (Hanya SELECT & DELETE; INSERT/UPDATE Wajib via save_user_qr)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users manage own qr codes" ON public.qr_codes;
DROP POLICY IF EXISTS "Users select own qr codes" ON public.qr_codes;
DROP POLICY IF EXISTS "Users delete own qr codes" ON public.qr_codes;

CREATE POLICY "Users select own qr codes"
ON public.qr_codes
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users delete own qr codes"
ON public.qr_codes
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Perketat _decode_verify_qr_partner_token (wajib action = 'launch' bila tercantum)
CREATE OR REPLACE FUNCTION public._decode_verify_qr_partner_token(
    p_token text,
    p_domain text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_parts text[];
    v_header_b64 text;
    v_payload_b64 text;
    v_sig_b64 text;
    v_payload_json jsonb;
    v_domain text;
    v_exp bigint;
    v_action text;
    v_partner public.qr_partner_domains%ROWTYPE;
    v_expected_sig text;
    v_payload_norm text;
BEGIN
    IF p_token IS NULL OR length(trim(p_token)) < 20 OR length(trim(p_token)) > 4096 THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Token partner kosong atau tidak valid.');
    END IF;

    v_parts := string_to_array(trim(p_token), '.');
    IF array_length(v_parts, 1) <> 3 THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Format token partner tidak valid.');
    END IF;

    v_header_b64 := v_parts[1];
    v_payload_b64 := v_parts[2];
    v_sig_b64 := v_parts[3];

    v_payload_norm := replace(replace(v_payload_b64, '-', '+'), '_', '/');
    WHILE length(v_payload_norm) % 4 <> 0 LOOP
        v_payload_norm := v_payload_norm || '=';
    END LOOP;

    BEGIN
        v_payload_json := convert_from(decode(v_payload_norm, 'base64'), 'UTF8')::jsonb;
    EXCEPTION WHEN OTHERS THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Payload token partner rusak.');
    END;

    v_action := lower(trim(COALESCE(v_payload_json->>'action', 'launch')));
    IF v_action <> 'launch' THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Jenis token partner tidak sesuai untuk menyimpan QR.');
    END IF;

    v_domain := lower(trim(COALESCE(NULLIF(trim(p_domain), ''), v_payload_json->>'domain', '')));
    IF v_domain = '' THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Domain partner tidak ditemukan pada token.');
    END IF;

    SELECT * INTO v_partner
    FROM public.qr_partner_domains
    WHERE lower(domain) = v_domain
      AND is_active = true
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Domain partner tidak terdaftar atau nonaktif.');
    END IF;

    IF v_partner.shared_secret IS NULL
       OR length(trim(v_partner.shared_secret)) < 16
       OR v_partner.shared_secret = 'GANTI_DENGAN_SECRET_YANG_SAMA_DI_LARAVEL_DAN_SUPABASE' THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Secret integrasi domain partner belum dikonfigurasi.');
    END IF;

    v_expected_sig := rtrim(
        replace(
            replace(
                encode(hmac(v_header_b64 || '.' || v_payload_b64, v_partner.shared_secret, 'sha256'), 'base64'),
                '+', '-'
            ),
            '/', '_'
        ),
        '='
    );

    IF v_sig_b64 <> v_expected_sig THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Tanda tangan token partner tidak valid.');
    END IF;

    v_exp := COALESCE((v_payload_json->>'exp')::bigint, 0);
    IF v_exp <= extract(epoch FROM now())::bigint THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Sesi tautan dari Dashboard Partner sudah kedaluwarsa. Buka ulang tombol Buat/Edit vCard.');
    END IF;

    IF lower(trim(COALESCE(v_payload_json->>'domain', ''))) <> lower(v_partner.domain) THEN
        RETURN jsonb_build_object('valid', false, 'error', 'Token tidak berlaku untuk domain yang dipilih.');
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'domain', v_partner.domain,
        'org_slug', v_partner.org_slug,
        'org_name', v_partner.org_name,
        'waive_credit', v_partner.waive_credit,
        'allowed_qr_types', to_jsonb(v_partner.allowed_qr_types),
        'payload', v_payload_json
    );
END;
$$;

REVOKE ALL ON FUNCTION public._decode_verify_qr_partner_token(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._decode_verify_qr_partner_token(text, text) FROM anon;
REVOKE ALL ON FUNCTION public._decode_verify_qr_partner_token(text, text) FROM authenticated;

-- Pastikan helper validasi subdomain tersedia sebelum save_user_qr
CREATE OR REPLACE FUNCTION public.is_valid_qr_subdomain_slug(p_slug text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_clean text;
BEGIN
    v_clean := lower(trim(COALESCE(p_slug, '')));
    IF length(v_clean) < 3 OR length(v_clean) > 32 THEN
        RETURN false;
    END IF;
    IF v_clean !~ '^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$' THEN
        RETURN false;
    END IF;
    IF v_clean = ANY (ARRAY[
        'www', 'api', 'app', 'admin', 'auth', 'login', 'register', 'cdn',
        'static', 'assets', 'mail', 'smtp', 'imap', 'pop', 'ftp', 'ns1', 'ns2',
        'vercel', 'supabase', 'freebuildcv', 'dashboard', 'settings', 'builder',
        'qr', 'q', 'help', 'support', 'status', 'blog', 'docs', 'cpanel',
        'webmail', 'whm', 'autodiscover', 'autoconfig', 'cpcalendars',
        'cpcontacts', 'webdisk', 'exam', 'assessment', 'portal', 'client'
    ]) THEN
        RETURN false;
    END IF;
    RETURN true;
END;
$$;

-- Hapus overload lama save_user_qr sebelum membuat ulang dengan RETURNS TABLE terbaru
DROP FUNCTION IF EXISTS public.save_user_qr(uuid, text, text, text, jsonb, jsonb, boolean, text);
DROP FUNCTION IF EXISTS public.save_user_qr(uuid, text, text, text, jsonb, jsonb, boolean, text, text, text, text, text);

-- Perketat save_user_qr: selalu validasi short_code (tanpa celah domainMode='default'),
-- cocokkan domain email dengan split_part, dan blokir spoof org_slug di freebuildcv.tech
CREATE OR REPLACE FUNCTION public.save_user_qr(
    p_id uuid DEFAULT NULL,
    p_short_code text DEFAULT NULL,
    p_qr_type text DEFAULT 'url',
    p_title text DEFAULT '',
    p_content_data jsonb DEFAULT '{}'::jsonb,
    p_style_options jsonb DEFAULT '{}'::jsonb,
    p_password_enabled boolean DEFAULT false,
    p_new_password text DEFAULT NULL,
    p_public_domain text DEFAULT 'freebuildcv.tech',
    p_partner_token text DEFAULT NULL,
    p_org_slug text DEFAULT NULL,
    p_external_owner_ref text DEFAULT NULL
)
RETURNS TABLE (
    id uuid,
    short_code text,
    public_domain text,
    org_slug text,
    external_owner_ref text,
    qr_type text,
    title text,
    content_data jsonb,
    style_options jsonb,
    requires_password boolean,
    is_active boolean,
    scan_count int,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
    v_user_id uuid := auth.uid();
    v_user_email text := '';
    v_existing_hash text;
    v_existing_domain text;
    v_existing_org text;
    v_existing_ext_ref text;
    v_new_hash text;
    v_saved_id uuid;
    v_clean_title text;
    v_clean_slug text;
    v_domain text;
    v_partner public.qr_partner_domains%ROWTYPE;
    v_token_check jsonb;
    v_domain_allowed boolean := false;
    v_final_org text;
    v_final_ext_ref text;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Autentikasi diperlukan untuk menyimpan QR Code.';
    END IF;

    IF p_qr_type NOT IN ('url', 'vcard', 'business') THEN
        RAISE EXCEPTION 'Jenis QR tidak didukung: %', p_qr_type;
    END IF;

    SELECT lower(trim(COALESCE(u.email, ''))) INTO v_user_email
    FROM auth.users u
    WHERE u.id = v_user_id;

    v_clean_title := left(COALESCE(trim(p_title), ''), 200);
    v_domain := lower(trim(COALESCE(NULLIF(trim(p_public_domain), ''), 'freebuildcv.tech')));

    IF p_id IS NOT NULL THEN
        SELECT qr.password_hash, lower(qr.public_domain), qr.org_slug, qr.external_owner_ref
        INTO v_existing_hash, v_existing_domain, v_existing_org, v_existing_ext_ref
        FROM public.qr_codes qr
        WHERE qr.id = p_id AND qr.user_id = v_user_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'QR Code tidak ditemukan atau Anda tidak memiliki akses.';
        END IF;
    END IF;

    IF v_domain <> 'freebuildcv.tech' THEN
        SELECT * INTO v_partner
        FROM public.qr_partner_domains
        WHERE lower(domain) = v_domain
          AND is_active = true
        LIMIT 1;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Domain "%" tidak terdaftar atau tidak aktif.', v_domain;
        END IF;

        IF NOT (p_qr_type = ANY(v_partner.allowed_qr_types)) THEN
            RAISE EXCEPTION 'Domain "%" hanya diizinkan untuk jenis QR: %.', v_domain, array_to_string(v_partner.allowed_qr_types, ', ');
        END IF;

        IF p_partner_token IS NOT NULL AND length(trim(p_partner_token)) > 0 THEN
            v_token_check := public._decode_verify_qr_partner_token(p_partner_token, v_domain);
            IF COALESCE((v_token_check->>'valid')::boolean, false) THEN
                v_domain_allowed := true;
                v_final_org := v_partner.org_slug;
                v_final_ext_ref := COALESCE(
                    NULLIF(trim(v_token_check->'payload'->>'external_user_id'), ''),
                    v_existing_ext_ref
                );
            END IF;
        END IF;

        IF NOT v_domain_allowed AND v_partner.allowed_email_domain IS NOT NULL AND v_user_email <> '' THEN
            IF split_part(v_user_email, '@', 2) = lower(trim(v_partner.allowed_email_domain)) THEN
                v_domain_allowed := true;
                v_final_org := v_partner.org_slug;
                v_final_ext_ref := v_existing_ext_ref;
            END IF;
        END IF;

        IF NOT v_domain_allowed AND p_id IS NOT NULL AND v_existing_domain = v_domain THEN
            IF NOT v_partner.require_launch_token THEN
                v_domain_allowed := true;
                v_final_org := COALESCE(v_existing_org, v_partner.org_slug);
                v_final_ext_ref := v_existing_ext_ref;
            END IF;
        END IF;

        IF NOT v_domain_allowed THEN
            RAISE EXCEPTION 'Akses ditolak: Anda harus membuka builder melalui dashboard resmi % atau masuk dengan email resmi untuk menggunakan domain %.', v_partner.org_name, v_domain;
        END IF;
    ELSE
        -- Domain publik standar tidak boleh memalsukan org_slug / external_owner_ref partner
        v_final_org := NULL;
        v_final_ext_ref := NULL;
    END IF;

    v_clean_slug := lower(trim(COALESCE(p_short_code, '')));

    IF p_id IS NOT NULL THEN
        IF NOT p_password_enabled THEN
            v_new_hash := NULL;
        ELSIF p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0 THEN
            IF length(trim(p_new_password)) < 6 THEN
                RAISE EXCEPTION 'Kata sandi QR baru minimal 6 karakter.';
            END IF;
            v_new_hash := crypt(p_new_password, gen_salt('bf'));
        ELSE
            v_new_hash := v_existing_hash;
        END IF;

        IF length(v_clean_slug) > 0 THEN
            IF NOT public.is_valid_qr_subdomain_slug(v_clean_slug) THEN
                RAISE EXCEPTION 'Nama slug/subdomain "%" tidak valid atau dicadangkan oleh sistem.', v_clean_slug;
            END IF;
            IF EXISTS (
                SELECT 1 FROM public.qr_codes qr2
                WHERE lower(qr2.short_code) = v_clean_slug
                  AND lower(qr2.public_domain) = v_domain
                  AND qr2.id <> p_id
            ) THEN
                RAISE EXCEPTION 'Nama domain "%.%" sudah digunakan oleh QR lain.', v_clean_slug, v_domain;
            END IF;
        END IF;

        UPDATE public.qr_codes qr
        SET
            short_code = COALESCE(NULLIF(v_clean_slug, ''), qr.short_code),
            public_domain = v_domain,
            org_slug = v_final_org,
            external_owner_ref = v_final_ext_ref,
            qr_type = p_qr_type,
            title = v_clean_title,
            content_data = p_content_data,
            style_options = p_style_options,
            password_hash = v_new_hash,
            updated_at = now()
        WHERE qr.id = p_id AND qr.user_id = v_user_id
        RETURNING qr.id INTO v_saved_id;
    ELSE
        IF NOT public.is_valid_qr_subdomain_slug(v_clean_slug) THEN
            RAISE EXCEPTION 'Nama slug/subdomain "%" tidak valid atau dicadangkan oleh sistem.', v_clean_slug;
        END IF;

        IF EXISTS (
            SELECT 1 FROM public.qr_codes qr2
            WHERE lower(qr2.short_code) = v_clean_slug
              AND lower(qr2.public_domain) = v_domain
        ) THEN
            RAISE EXCEPTION 'Nama domain "%.%" sudah digunakan oleh QR lain.', v_clean_slug, v_domain;
        END IF;

        IF p_password_enabled AND p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0 THEN
            IF length(trim(p_new_password)) < 6 THEN
                RAISE EXCEPTION 'Kata sandi QR minimal 6 karakter.';
            END IF;
            v_new_hash := crypt(p_new_password, gen_salt('bf'));
        ELSE
            v_new_hash := NULL;
        END IF;

        INSERT INTO public.qr_codes (
            user_id, short_code, public_domain, org_slug, external_owner_ref,
            qr_type, title, content_data, style_options, password_hash
        )
        VALUES (
            v_user_id, v_clean_slug, v_domain, v_final_org, v_final_ext_ref,
            p_qr_type, v_clean_title, p_content_data, p_style_options, v_new_hash
        )
        RETURNING qr_codes.id INTO v_saved_id;
    END IF;

    RETURN QUERY
    SELECT
        qr.id, qr.short_code, qr.public_domain, qr.org_slug, qr.external_owner_ref,
        qr.qr_type, qr.title, qr.content_data, qr.style_options,
        (qr.password_hash IS NOT NULL) AS requires_password,
        qr.is_active, qr.scan_count, qr.created_at, qr.updated_at
    FROM public.qr_codes qr
    WHERE qr.id = v_saved_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_user_qr(uuid, text, text, text, jsonb, jsonb, boolean, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_user_qr(uuid, text, text, text, jsonb, jsonb, boolean, text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.save_user_qr(uuid, text, text, text, jsonb, jsonb, boolean, text, text, text, text, text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. RATE LIMITER TERDISTRIBUSI (PostgreSQL Fallback + Anti Brute-Force)
--    & KUNCI verify_qr_password + track_visitor_session KHUSUS service_role
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.security_rate_limits (
    rl_key text PRIMARY KEY,
    hit_count int NOT NULL DEFAULT 1,
    reset_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_security_rate_limits_reset_at
    ON public.security_rate_limits (reset_at);

ALTER TABLE public.security_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.security_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_security_rate_limit(
    p_key text,
    p_max int DEFAULT 10,
    p_window_seconds int DEFAULT 60
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_now timestamptz := now();
    v_max int := GREATEST(1, COALESCE(p_max, 10));
    v_win int := GREATEST(1, LEAST(COALESCE(p_window_seconds, 60), 86400));
    v_key text := left(COALESCE(NULLIF(trim(p_key), ''), 'unknown'), 180);
    v_count int;
    v_reset timestamptz;
    v_retry int;
BEGIN
    -- Bersihkan entri kadaluwarsa secara berkala (ringan)
    DELETE FROM public.security_rate_limits
    WHERE reset_at < v_now - interval '5 minutes';

    INSERT INTO public.security_rate_limits (rl_key, hit_count, reset_at)
    VALUES (v_key, 1, v_now + make_interval(secs => v_win))
    ON CONFLICT (rl_key) DO UPDATE
    SET
        hit_count = CASE
            WHEN public.security_rate_limits.reset_at <= v_now THEN 1
            ELSE public.security_rate_limits.hit_count + 1
        END,
        reset_at = CASE
            WHEN public.security_rate_limits.reset_at <= v_now THEN v_now + make_interval(secs => v_win)
            ELSE public.security_rate_limits.reset_at
        END
    RETURNING hit_count, reset_at INTO v_count, v_reset;

    v_retry := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_reset - v_now)))::int);

    IF v_count > v_max THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'count', v_count,
            'remaining', 0,
            'retry_after_seconds', v_retry
        );
    END IF;

    RETURN jsonb_build_object(
        'allowed', true,
        'count', v_count,
        'remaining', GREATEST(0, v_max - v_count),
        'retry_after_seconds', 0
    );
END;
$$;

REVOKE ALL ON FUNCTION public.check_security_rate_limit(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_security_rate_limit(text, int, int) TO service_role;

-- Cabut akses anon/authenticated langsung pada verify_qr_password (wajib lewat /api/verify-qr-password)
DO $$
BEGIN
    BEGIN
        EXECUTE 'REVOKE ALL ON FUNCTION public.verify_qr_password(text, text, text) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.verify_qr_password(text, text, text) TO service_role';
    EXCEPTION WHEN undefined_function THEN NULL;
    END;
    BEGIN
        EXECUTE 'REVOKE ALL ON FUNCTION public.verify_qr_password(text, text) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.verify_qr_password(text, text) TO service_role';
    EXCEPTION WHEN undefined_function THEN NULL;
    END;
END;
$$;

-- Cabut akses anon/authenticated langsung pada track_visitor_session (wajib lewat /api/track-visit)
DO $$
BEGIN
    BEGIN
        EXECUTE 'REVOKE ALL ON FUNCTION public.track_visitor_session(text, text, text, boolean, boolean, int, text, uuid, text, text, text, text, text, text, text, int, int, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated';
        EXECUTE 'GRANT EXECUTE ON FUNCTION public.track_visitor_session(text, text, text, boolean, boolean, int, text, uuid, text, text, text, text, text, text, text, int, int, text, text, text, text, text, text) TO service_role';
    EXCEPTION WHEN undefined_function THEN NULL;
    END;
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. SERVER-SIDE AI QUOTA CONSUMPTION & REFUND (Dipanggil api/ai-cv.ts)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.consume_user_ai_quota_server(
    p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_today date := public.jakarta_today();
    v_global_max int := COALESCE(public.get_app_limit_int('user_ai_limit', 10), 10);
    v_row public.user_quotas%ROWTYPE;
    v_effective_max int;
    v_current_count int;
    v_next_total int;
BEGIN
    IF p_user_id IS NULL THEN
        RETURN jsonb_build_object('allowed', false, 'count', 0, 'max', v_global_max, 'remaining', 0);
    END IF;

    INSERT INTO public.user_quotas (
        user_id, daily_count, total_downloads, quota_date,
        ai_daily_count, ai_total_count, ai_quota_date, last_active_at, updated_at
    )
    VALUES (p_user_id, 0, 0, v_today, 0, 0, v_today, now(), now())
    ON CONFLICT (user_id) DO NOTHING;

    SELECT * INTO v_row
    FROM public.user_quotas
    WHERE user_id = p_user_id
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
        WHERE user_id = p_user_id;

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
        last_active_at = now(),
        updated_at = now()
    WHERE user_id = p_user_id;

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

REVOKE ALL ON FUNCTION public.consume_user_ai_quota_server(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_user_ai_quota_server(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.refund_user_ai_quota_server(
    p_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_today date := public.jakarta_today();
BEGIN
    IF p_user_id IS NULL THEN RETURN; END IF;

    UPDATE public.user_quotas
    SET
        ai_daily_count = CASE WHEN ai_quota_date = v_today THEN GREATEST(0, COALESCE(ai_daily_count, 0) - 1) ELSE ai_daily_count END,
        ai_total_count = GREATEST(0, COALESCE(ai_total_count, 0) - 1),
        updated_at = now()
    WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.refund_user_ai_quota_server(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_user_ai_quota_server(uuid) TO service_role;

-- ----------------------------------------------------------------------------
-- 8. FIX BYPASS p_max PADA check_guest_download (Abaikan p_max dari Client!)
-- ----------------------------------------------------------------------------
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
SET search_path = public, pg_temp
AS $$
DECLARE
    v_today date := public.jakarta_today();
    -- Abaikan p_max dari client agar tidak bisa dimanipulasi menjadi angka besar
    v_global_max int := COALESCE(public.get_app_limit_int('guest_download_limit', 6), 6);
    v_fp text := left(COALESCE(NULLIF(trim(p_fingerprint), ''), 'unknown'), 128);
    v_ip text := left(COALESCE(NULLIF(trim(p_ip), ''), 'unknown'), 80);
    v_cost int := GREATEST(1, LEAST(COALESCE(p_cost, 1), 10));
    v_hash text := left(NULLIF(trim(COALESCE(p_content_hash, '')), ''), 128);
    v_row public.download_logs%ROWTYPE;
    v_effective_max int;
    v_current_count int;
    v_hashes jsonb;
    v_already_paid boolean;
BEGIN
    INSERT INTO public.download_logs (
        ip_address, fingerprint, download_count, daily_count, total_count, quota_date,
        downloaded_hashes, device_model, device_os, device_browser, device_type, user_agent, updated_at
    )
    VALUES (
        v_ip, v_fp, 0, 0, 0, v_today, '[]'::jsonb,
        left(COALESCE(p_device_model, ''), 120),
        left(COALESCE(p_device_os, ''), 120),
        left(COALESCE(p_device_browser, ''), 120),
        left(COALESCE(NULLIF(p_device_type, ''), 'desktop'), 32),
        left(COALESCE(p_user_agent, ''), 320),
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
        v_hashes := CASE
            WHEN jsonb_typeof(v_row.downloaded_hashes) = 'array' THEN v_row.downloaded_hashes
            ELSE '[]'::jsonb
        END;
    END IF;

    v_effective_max := COALESCE(v_row.custom_limit, v_global_max);
    v_already_paid := v_hash IS NOT NULL AND (v_hashes ? v_hash);

    IF v_already_paid THEN
        UPDATE public.download_logs
        SET
            daily_count = v_current_count,
            download_count = v_current_count,
            quota_date = v_today,
            downloaded_hashes = v_hashes,
            updated_at = now()
        WHERE id = v_row.id;

        RETURN jsonb_build_object(
            'allowed', true,
            'deduplicated', true,
            'charged_cost', 0,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'total_downloads', GREATEST(COALESCE(v_row.total_count, 0), v_current_count),
            'quota_date', v_today,
            'downloaded_hashes', v_hashes
        );
    END IF;

    IF v_current_count + v_cost > v_effective_max THEN
        UPDATE public.download_logs
        SET daily_count = v_current_count, download_count = v_current_count, quota_date = v_today, downloaded_hashes = v_hashes, updated_at = now()
        WHERE id = v_row.id;

        RETURN jsonb_build_object(
            'allowed', false,
            'deduplicated', false,
            'charged_cost', 0,
            'count', v_current_count,
            'max', v_effective_max,
            'remaining', GREATEST(0, v_effective_max - v_current_count),
            'total_downloads', GREATEST(COALESCE(v_row.total_count, 0), v_current_count),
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
        total_count = GREATEST(COALESCE(total_count, 0), COALESCE(download_count, 0)) + v_cost,
        quota_date = v_today,
        downloaded_hashes = v_hashes,
        updated_at = now()
    WHERE id = v_row.id;

    RETURN jsonb_build_object(
        'allowed', true,
        'deduplicated', false,
        'charged_cost', v_cost,
        'count', v_current_count,
        'max', v_effective_max,
        'remaining', GREATEST(0, v_effective_max - v_current_count),
        'total_downloads', GREATEST(COALESCE(v_row.total_count, 0), COALESCE(v_row.download_count, 0)) + v_cost,
        'quota_date', v_today,
        'downloaded_hashes', v_hashes
    );
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. CHECK CONSTRAINTS ANTI-DB-FLOODING (NOT VALID agar aman untuk data lama)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    -- user_resumes (kolom resmi: resume_name, cm_data, portfolio_data)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_resumes' AND column_name = 'resume_name')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_resumes_name_len') THEN
        ALTER TABLE public.user_resumes ADD CONSTRAINT chk_user_resumes_name_len CHECK (length(COALESCE(resume_name, '')) <= 200) NOT VALID;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_resumes' AND column_name = 'cm_data')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_resumes_cm_data_size') THEN
        ALTER TABLE public.user_resumes ADD CONSTRAINT chk_user_resumes_cm_data_size CHECK (cm_data IS NULL OR octet_length(cm_data::text) <= 262144) NOT VALID;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_resumes' AND column_name = 'portfolio_data')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_resumes_portfolio_size') THEN
        ALTER TABLE public.user_resumes ADD CONSTRAINT chk_user_resumes_portfolio_size CHECK (portfolio_data IS NULL OR octet_length(portfolio_data::text) <= 524288) NOT VALID;
    END IF;

    -- qr_codes
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'qr_codes' AND column_name = 'public_domain')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_qr_codes_field_lens') THEN
        ALTER TABLE public.qr_codes ADD CONSTRAINT chk_qr_codes_field_lens CHECK (
            length(COALESCE(short_code, '')) <= 64
            AND length(COALESCE(title, '')) <= 200
            AND length(COALESCE(public_domain, '')) <= 120
        ) NOT VALID;
    END IF;

    -- download_history
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'download_history' AND column_name = 'resume_name')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_download_history_lens') THEN
        ALTER TABLE public.download_history ADD CONSTRAINT chk_download_history_lens CHECK (
            length(COALESCE(template_type, '')) <= 64
            AND length(COALESCE(resume_name, '')) <= 200
        ) NOT VALID;
    END IF;

    -- download_logs
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'download_logs' AND column_name = 'downloaded_hashes')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_download_logs_sizes') THEN
        ALTER TABLE public.download_logs ADD CONSTRAINT chk_download_logs_sizes CHECK (
            length(COALESCE(ip_address, '')) <= 80
            AND length(COALESCE(fingerprint, '')) <= 128
            AND (downloaded_hashes IS NULL OR octet_length(downloaded_hashes::text) <= 32768)
        ) NOT VALID;
    END IF;

    -- user_quotas
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'user_quotas' AND column_name = 'downloaded_hashes')
       AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_quotas_hashes_size') THEN
        ALTER TABLE public.user_quotas ADD CONSTRAINT chk_user_quotas_hashes_size CHECK (
            downloaded_hashes IS NULL OR octet_length(downloaded_hashes::text) <= 32768
        ) NOT VALID;
    END IF;

    -- app_settings
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'app_settings') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_app_settings_sizes') THEN
            ALTER TABLE public.app_settings ADD CONSTRAINT chk_app_settings_sizes CHECK (
                length(COALESCE(setting_key, '')) <= 100
                AND octet_length(setting_value::text) <= 4096
            ) NOT VALID;
        END IF;
    END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. HARDENING SUPABASE STORAGE BUCKET (Blokir SVG, Batas 5 MB)
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp']
WHERE id IN ('profile-photos', 'portfolio-images');
