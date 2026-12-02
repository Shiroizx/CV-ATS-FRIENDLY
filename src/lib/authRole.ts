import type { User } from '@supabase/supabase-js';

/**
 * Memeriksa hak akses Admin secara ketat dari `app_metadata` (hanya bisa ditulis oleh server / service_role).
 * TIDAK PERNAH membaca `user_metadata` karena dapat dimodifikasi sendiri oleh pengguna lewat `auth.updateUser`.
 */
export function isAdminUser(
  user: Pick<User, 'app_metadata'> | null | undefined
): boolean {
  const appMeta = user?.app_metadata as Record<string, unknown> | undefined;
  return appMeta?.is_admin === true;
}

/**
 * Mengambil metadata akun partner terkelola dari `app_metadata` (terverifikasi server).
 */
export function getTrustedPartnerMetaSource(
  user: Pick<User, 'app_metadata'> | null | undefined
): Record<string, unknown> | undefined {
  return user?.app_metadata as Record<string, unknown> | undefined;
}
