import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
    Users,
    Plus,
    Pencil,
    Trash2,
    Globe,
    RefreshCw,
    Settings,
    SlidersHorizontal,
    Loader2,
    Sparkles,
    Download,
    ShieldAlert,
} from "lucide-react";
import Swal from "sweetalert2";
import { useAuth } from "../contexts/AuthContext";
import {
    DEFAULT_GUEST_DAILY_LIMIT,
    DEFAULT_USER_DAILY_LIMIT,
    getDownloadLimits,
} from "../lib/downloadCredit";
import {
    DEFAULT_GUEST_AI_DAILY_LIMIT,
    DEFAULT_USER_AI_DAILY_LIMIT,
    getAiLimits,
} from "../lib/aiQuota";
import {
    matchesVisitorFilter,
    type VisitorSessionRow,
} from "../lib/visitorDetection";
import AdminQRDomainsTab from "../components/AdminQRDomainsTab";
import HorizonShell from "../components/admin/HorizonShell";
import HorizonOverview from "../components/admin/HorizonOverview";
import AdminVisitorsTab from "../components/admin/AdminVisitorsTab";
import AdminGuidesTab from "../components/admin/AdminGuidesTab";
import AdminFeedbackTab from "../components/admin/AdminFeedbackTab";
import DeviceBadge from "../components/admin/DeviceBadge";
import {
    computeAdminDashboardMetrics,
    type AdminTabId,
    type AppUser,
    type GuestDownload,
    type QrDomainSummaryStats,
} from "../components/admin/adminTypes";

function escapeAttr(val: string): string {
    return val
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

export default function AdminDashboardPage() {
    const { user: authUser } = useAuth();
    const [users, setUsers] = useState<AppUser[]>([]);
    const [guests, setGuests] = useState<GuestDownload[]>([]);
    const [visitors, setVisitors] = useState<VisitorSessionRow[]>([]);
    const [visitorDays, setVisitorDays] = useState<number>(7);
    const [needsVisitorSqlSetup, setNeedsVisitorSqlSetup] = useState(false);
    const [qrStats, setQrStats] = useState<QrDomainSummaryStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [guidesRefreshSignal, setGuidesRefreshSignal] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [activeTab, setActiveTab] = useState<AdminTabId>("overview");
    const [needsSqlMigration, setNeedsSqlMigration] = useState(false);

    const [limits, setLimits] = useState({
        guest: DEFAULT_GUEST_DAILY_LIMIT,
        user: DEFAULT_USER_DAILY_LIMIT,
    });
    const [aiLimits, setAiLimits] = useState({
        guest: DEFAULT_GUEST_AI_DAILY_LIMIT,
        user: DEFAULT_USER_AI_DAILY_LIMIT,
    });
    const [savingLimits, setSavingLimits] = useState(false);

    const fetchQrSummaryQuiet = useCallback(async () => {
        try {
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData.session?.access_token;
            if (!token) return;
            const res = await fetch("/api/admin-qr-domains", {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) return;
            const payload = (await res.json().catch(() => null)) as {
                ok?: boolean;
                items?: Array<{ is_active?: boolean; public_domain?: string; scan_count?: number }>;
            } | null;
            if (!payload?.ok || !Array.isArray(payload.items)) return;
            setQrStats({
                total: payload.items.length,
                activeCount: payload.items.filter((i) => i.is_active).length,
                partnerCount: payload.items.filter((i) => i.public_domain === "narainstitute.net").length,
                totalScans: payload.items.reduce((acc, i) => acc + (i.scan_count || 0), 0),
            });
        } catch {
            // Silent summary fallback
        }
    }, []);

    const fetchUsers = useCallback(async (quiet = false) => {
        try {
            if (!quiet) setLoading(true);
            const [res, currentLimits, currentAiLimits] = await Promise.all([
                supabase.rpc("get_users_list"),
                getDownloadLimits(),
                getAiLimits(),
            ]);
            setLimits(currentLimits);
            setAiLimits(currentAiLimits);

            if (res.error) throw res.error;
            const rows = (res.data || []) as AppUser[];
            setUsers(rows);
            if (rows.length > 0 && (typeof rows[0].daily_count === "undefined" || typeof rows[0].ai_daily_count === "undefined")) {
                setNeedsSqlMigration(true);
            } else {
                setNeedsSqlMigration(false);
            }
        } catch (error: unknown) {
            console.error("Error fetching users:", error);
            if (!quiet) {
                const message = error instanceof Error ? error.message : "Pastikan Anda memiliki hak akses admin.";
                Swal.fire({
                    icon: "error",
                    title: "Gagal Mengambil Data User",
                    text: message,
                });
            }
        } finally {
            if (!quiet) setLoading(false);
        }
    }, []);

    const fetchGuests = useCallback(async (quiet = false) => {
        try {
            if (!quiet) setLoading(true);
            const [res, currentLimits, currentAiLimits] = await Promise.all([
                supabase.rpc("get_guest_downloads"),
                getDownloadLimits(),
                getAiLimits(),
            ]);
            setLimits(currentLimits);
            setAiLimits(currentAiLimits);

            if (res.error) throw res.error;
            const rows = (res.data || []) as GuestDownload[];
            setGuests(rows);
            if (rows.length > 0 && (typeof rows[0].daily_downloads === "undefined" || typeof rows[0].ai_daily_count === "undefined")) {
                setNeedsSqlMigration(true);
            }
        } catch (error: unknown) {
            console.error("Error fetching guests:", error);
            if (!quiet) {
                Swal.fire("Error", "Gagal mengambil data guest", "error");
            }
        } finally {
            if (!quiet) setLoading(false);
        }
    }, []);

    const fetchSettings = useCallback(async () => {
        try {
            setLoading(true);
            const [dlData, aiData] = await Promise.all([getDownloadLimits(), getAiLimits()]);
            setLimits(dlData);
            setAiLimits(aiData);
        } catch (error) {
            console.error("Error fetching settings:", error);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchVisitors = useCallback(async (daysParam = visitorDays, quiet = false) => {
        try {
            if (!quiet) setLoading(true);
            const { data, error } = await supabase.rpc("get_visitor_logs", { p_days: daysParam });
            if (error) {
                if (
                    error.message.includes("Could not find the function") ||
                    error.message.includes("does not exist")
                ) {
                    setNeedsVisitorSqlSetup(true);
                    setVisitors([]);
                    return;
                }
                throw error;
            }
            setNeedsVisitorSqlSetup(false);
            setVisitors((data || []) as VisitorSessionRow[]);
        } catch (error: unknown) {
            console.error("Error fetching visitor logs:", error);
            if (!quiet) {
                Swal.fire("Error", "Gagal mengambil data telemetry visitor", "error");
            }
        } finally {
            if (!quiet) setLoading(false);
        }
    }, [visitorDays]);

    const refreshAllOverview = useCallback(async () => {
        setLoading(true);
        try {
            await Promise.all([
                fetchUsers(true),
                fetchGuests(true),
                fetchQrSummaryQuiet(),
                fetchVisitors(visitorDays, true),
            ]);
        } finally {
            setLoading(false);
        }
    }, [fetchUsers, fetchGuests, fetchQrSummaryQuiet, fetchVisitors, visitorDays]);

    useEffect(() => {
        document.title = "Admin Dashboard - FreeBuild CV";
        if (activeTab === "overview") {
            void refreshAllOverview();
        } else if (activeTab === "users") {
            void fetchUsers();
        } else if (activeTab === "guests") {
            void fetchGuests();
        } else if (activeTab === "visitors") {
            void fetchVisitors(visitorDays);
        } else if (activeTab === "settings") {
            void fetchSettings();
        }
    }, [activeTab, refreshAllOverview, fetchUsers, fetchGuests, fetchVisitors, visitorDays, fetchSettings]);

    const q = searchQuery.trim().toLowerCase();

    const filteredOverviewVisitors = useMemo(
        () => visitors.filter((row) => matchesVisitorFilter(row, "all", q)),
        [visitors, q]
    );

    const filteredUsers = useMemo(
        () =>
            users.filter((u) => {
                if (!q) return true;
                return (
                    u.email.toLowerCase().includes(q) ||
                    (u.raw_user_meta_data?.username || "").toLowerCase().includes(q) ||
                    (u.raw_user_meta_data?.full_name || "").toLowerCase().includes(q) ||
                    (u.device_model || "").toLowerCase().includes(q) ||
                    (u.device_os || "").toLowerCase().includes(q)
                );
            }),
        [users, q]
    );

    const filteredGuests = useMemo(
        () =>
            guests.filter((g) => {
                if (!q) return true;
                return (
                    g.ip_address.toLowerCase().includes(q) ||
                    (g.fingerprint || "").toLowerCase().includes(q) ||
                    (g.device_model || "").toLowerCase().includes(q) ||
                    (g.device_os || "").toLowerCase().includes(q)
                );
            }),
        [guests, q]
    );

    const metrics = useMemo(
        () =>
            computeAdminDashboardMetrics({
                users,
                guests,
                userDlLimit: limits.user,
                guestDlLimit: limits.guest,
            }),
        [users, guests, limits.user, limits.guest]
    );

    const handleCreateUser = async () => {
        const { value: formValues } = await Swal.fire({
            title: "Tambah User Baru",
            html:
                '<input id="swal-input1" class="swal2-input" placeholder="Nama Lengkap">' +
                '<input id="swal-input2" class="swal2-input" placeholder="Email (Wajib)" type="email">' +
                '<input id="swal-input3" class="swal2-input" placeholder="Password (Wajib)" type="password">' +
                '<div style="text-align: left; margin-top: 10px; margin-left: 10px;"><label><input id="swal-input4" type="checkbox"> Jadikan Admin</label></div>',
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: "Simpan",
            cancelButtonText: "Batal",
            preConfirm: () => {
                const name = (document.getElementById("swal-input1") as HTMLInputElement).value;
                const email = (document.getElementById("swal-input2") as HTMLInputElement).value;
                const password = (document.getElementById("swal-input3") as HTMLInputElement).value;
                const isAdmin = (document.getElementById("swal-input4") as HTMLInputElement).checked;

                if (!email || !password) {
                    Swal.showValidationMessage("Email & Password wajib diisi");
                    return false;
                }
                return { name, email, password, isAdmin };
            },
        });

        if (formValues) {
            setIsSubmitting(true);
            try {
                const { error } = await supabase.rpc("admin_create_user", {
                    p_email: formValues.email,
                    p_password: formValues.password,
                    p_name: formValues.name,
                    p_is_admin: formValues.isAdmin,
                });

                if (error) throw error;

                Swal.fire("Berhasil!", "User baru telah ditambahkan.", "success");
                void fetchUsers();
            } catch (error: unknown) {
                const message = error instanceof Error ? error.message : "Gagal menambahkan user";
                Swal.fire("Error", message, "error");
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleEditUser = async (user: AppUser) => {
        const currentDaily = user.daily_count ?? 0;
        const currentCustomLimit =
            user.custom_limit !== null && user.custom_limit !== undefined ? String(user.custom_limit) : "";
        const currentAiDaily = user.ai_daily_count ?? 0;
        const currentAiCustomLimit =
            user.ai_custom_limit !== null && user.ai_custom_limit !== undefined ? String(user.ai_custom_limit) : "";

        const { value: formValues } = await Swal.fire({
            title: "Edit User & Kuota",
            html:
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:0 22px 4px;">Nama Lengkap</div>` +
                `<input id="swal-input1" class="swal2-input" style="margin-top:0;" placeholder="Nama Lengkap" value="${escapeAttr(user.raw_user_meta_data?.full_name || "")}">` +
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:10px 22px 4px;">Email</div>` +
                `<input id="swal-input2" class="swal2-input" style="margin-top:0;" placeholder="Email" value="${escapeAttr(user.email)}" type="email">` +
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:10px 22px 4px;">Password Baru (opsional)</div>` +
                `<input id="swal-input3" class="swal2-input" style="margin-top:0;" placeholder="Kosongkan bila tidak diubah" type="password">` +
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:10px 22px 4px;">Download Hari Ini / Limit Download Khusus (default ${limits.user})</div>` +
                `<div style="display:flex;gap:8px;margin:0 22px;">` +
                `<input id="swal-input5" class="swal2-input" style="margin:0;width:50%;" type="number" min="0" value="${currentDaily}">` +
                `<input id="swal-input6" class="swal2-input" style="margin:0;width:50%;" type="number" min="0" placeholder="Default (${limits.user})" value="${escapeAttr(currentCustomLimit)}">` +
                `</div>` +
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:10px 22px 4px;">AI Hari Ini / Limit AI Khusus (default ${aiLimits.user})</div>` +
                `<div style="display:flex;gap:8px;margin:0 22px;">` +
                `<input id="swal-input7" class="swal2-input" style="margin:0;width:50%;" type="number" min="0" value="${currentAiDaily}">` +
                `<input id="swal-input8" class="swal2-input" style="margin:0;width:50%;" type="number" min="0" placeholder="Default (${aiLimits.user})" value="${escapeAttr(currentAiCustomLimit)}">` +
                `</div>` +
                `<div style="text-align:left;margin:12px 22px 0;"><label style="font-size:13px;"><input id="swal-input4" type="checkbox" ${user.raw_user_meta_data?.is_admin ? "checked" : ""}> Jadikan Admin</label></div>`,
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: "Simpan",
            cancelButtonText: "Batal",
            preConfirm: () => {
                const name = (document.getElementById("swal-input1") as HTMLInputElement).value;
                const email = (document.getElementById("swal-input2") as HTMLInputElement).value;
                const password = (document.getElementById("swal-input3") as HTMLInputElement).value;
                const isAdmin = (document.getElementById("swal-input4") as HTMLInputElement).checked;
                const dailyCount = Math.max(0, parseInt((document.getElementById("swal-input5") as HTMLInputElement).value, 10) || 0);
                const customLimitRaw = (document.getElementById("swal-input6") as HTMLInputElement).value.trim();
                const aiDailyCount = Math.max(0, parseInt((document.getElementById("swal-input7") as HTMLInputElement).value, 10) || 0);
                const aiCustomLimitRaw = (document.getElementById("swal-input8") as HTMLInputElement).value.trim();

                if (!email) {
                    Swal.showValidationMessage("Email wajib diisi");
                    return false;
                }

                let customLimit: number | null = null;
                if (customLimitRaw !== "") {
                    const parsed = parseInt(customLimitRaw, 10);
                    if (Number.isNaN(parsed) || parsed < 0) {
                        Swal.showValidationMessage("Limit download khusus harus angka >= 0");
                        return false;
                    }
                    customLimit = parsed;
                }

                let aiCustomLimit: number | null = null;
                if (aiCustomLimitRaw !== "") {
                    const parsed = parseInt(aiCustomLimitRaw, 10);
                    if (Number.isNaN(parsed) || parsed < 0) {
                        Swal.showValidationMessage("Limit AI khusus harus angka >= 0");
                        return false;
                    }
                    aiCustomLimit = parsed;
                }

                return { name, email, password, isAdmin, dailyCount, customLimit, aiDailyCount, aiCustomLimit };
            },
        });

        if (formValues) {
            setIsSubmitting(true);
            try {
                const { error: userError } = await supabase.rpc("admin_update_user", {
                    p_user_id: user.id,
                    p_email: formValues.email,
                    p_password: formValues.password === "" ? null : formValues.password,
                    p_name: formValues.name,
                    p_is_admin: formValues.isAdmin,
                    p_download_count: null,
                });
                if (userError) throw userError;

                const { error: quotaError } = await supabase.rpc("admin_update_user_quota", {
                    p_user_id: user.id,
                    p_daily_count: formValues.dailyCount,
                    p_custom_limit: formValues.customLimit,
                    p_clear_custom_limit: formValues.customLimit === null,
                });
                if (quotaError) throw quotaError;

                const { error: aiQuotaError } = await supabase.rpc("admin_update_user_ai_quota", {
                    p_user_id: user.id,
                    p_ai_daily_count: formValues.aiDailyCount,
                    p_ai_custom_limit: formValues.aiCustomLimit,
                    p_clear_ai_custom_limit: formValues.aiCustomLimit === null,
                });
                if (aiQuotaError) throw aiQuotaError;

                Swal.fire("Berhasil!", "Data user dan kuota harian telah diupdate.", "success");
                void fetchUsers();
            } catch (error: unknown) {
                const message = error instanceof Error ? error.message : "Gagal mengubah user";
                Swal.fire("Error", message, "error");
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleResetUserQuota = async (user: AppUser) => {
        const { isConfirmed } = await Swal.fire({
            title: "Reset Kuota Harian User?",
            text: `Reset pemakaian download & AI hari ini untuk ${user.email} kembali ke 0?`,
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#422AFB",
            cancelButtonColor: "#6b7280",
            confirmButtonText: "Ya, Reset!",
            cancelButtonText: "Batal",
        });

        if (!isConfirmed) return;

        setIsSubmitting(true);
        try {
            const { error } = await supabase.rpc("admin_reset_user_quota", {
                p_user_id: user.id,
            });
            if (error) throw error;

            Swal.fire("Berhasil!", "Kuota harian user telah direset ke 0.", "success");
            void fetchUsers();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : "Gagal mereset kuota user";
            Swal.fire("Gagal", message, "error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteUser = async (userId: string, email: string) => {
        const { isConfirmed } = await Swal.fire({
            title: "Hapus User?",
            text: `Anda yakin ingin menghapus akun ${email}? Tindakan ini tidak dapat dibatalkan!`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#EE5D50",
            cancelButtonColor: "#6b7280",
            confirmButtonText: "Ya, Hapus!",
            cancelButtonText: "Batal",
        });

        if (isConfirmed) {
            setIsSubmitting(true);
            try {
                const { error } = await supabase.rpc("admin_delete_user", {
                    p_user_id: userId,
                });

                if (error) throw error;

                Swal.fire("Terhapus!", "Akun telah dihapus.", "success");
                void fetchUsers();
            } catch (error: unknown) {
                const message = error instanceof Error ? error.message : "Terjadi kesalahan saat menghapus";
                Swal.fire("Gagal", message, "error");
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleResetGuest = async (guest: GuestDownload) => {
        const fpText = guest.fingerprint ? ` (${guest.fingerprint})` : "";
        const { isConfirmed } = await Swal.fire({
            title: "Reset Kuota Guest?",
            text: `Reset kuota harian untuk ${guest.ip_address}${fpText} kembali ke 0?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#422AFB",
            cancelButtonColor: "#6b7280",
            confirmButtonText: "Ya, Reset!",
            cancelButtonText: "Batal",
        });

        if (isConfirmed) {
            setIsSubmitting(true);
            try {
                const { error } = await supabase.rpc("admin_reset_guest_download", {
                    p_ip_address: guest.ip_address,
                    p_fingerprint: guest.fingerprint ?? null,
                });

                if (error) throw error;

                Swal.fire("Berhasil!", "Kuota harian guest ini telah direset ke 0.", "success");
                void fetchGuests();
            } catch (error: unknown) {
                const message = error instanceof Error ? error.message : "Terjadi kesalahan saat mereset kuota";
                Swal.fire("Gagal", message, "error");
            } finally {
                setIsSubmitting(false);
            }
        }
    };

    const handleSetGuestLimit = async (guest: GuestDownload) => {
        const currentCustom =
            guest.custom_limit !== null && guest.custom_limit !== undefined ? String(guest.custom_limit) : "";
        const currentAiCustom =
            guest.ai_custom_limit !== null && guest.ai_custom_limit !== undefined ? String(guest.ai_custom_limit) : "";

        const { value: limitForm, isConfirmed } = await Swal.fire({
            title: "Atur Limit Harian Guest",
            html:
                `<p style="font-size:13px;color:#4b5563;margin-bottom:10px;">IP: <code>${escapeAttr(guest.ip_address)}</code>` +
                (guest.fingerprint ? ` · FP: <code>${escapeAttr(guest.fingerprint)}</code>` : "") +
                `</p>` +
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:0 22px 4px;">Limit Download/Hari (kosongkan = default ${limits.guest})</div>` +
                `<input id="swal-guest-limit" class="swal2-input" style="margin-top:0;" type="number" min="0" placeholder="Default (${limits.guest})" value="${escapeAttr(currentCustom)}">` +
                `<div style="text-align:left;font-size:12px;color:#6b7280;margin:10px 22px 4px;">Limit AI/Hari (kosongkan = default ${aiLimits.guest})</div>` +
                `<input id="swal-guest-ai-limit" class="swal2-input" style="margin-top:0;" type="number" min="0" placeholder="Default (${aiLimits.guest})" value="${escapeAttr(currentAiCustom)}">`,
            showCancelButton: true,
            confirmButtonText: "Simpan Limit",
            cancelButtonText: "Batal",
            preConfirm: () => {
                const rawDl = (document.getElementById("swal-guest-limit") as HTMLInputElement).value.trim();
                const rawAi = (document.getElementById("swal-guest-ai-limit") as HTMLInputElement).value.trim();
                let dlLimit: number | null = null;
                let aiLimit: number | null = null;
                if (rawDl !== "") {
                    const parsed = parseInt(rawDl, 10);
                    if (Number.isNaN(parsed) || parsed < 0) {
                        Swal.showValidationMessage("Limit download harus angka >= 0");
                        return false;
                    }
                    dlLimit = parsed;
                }
                if (rawAi !== "") {
                    const parsed = parseInt(rawAi, 10);
                    if (Number.isNaN(parsed) || parsed < 0) {
                        Swal.showValidationMessage("Limit AI harus angka >= 0");
                        return false;
                    }
                    aiLimit = parsed;
                }
                return { dlLimit, aiLimit };
            },
        });

        if (!isConfirmed || !limitForm) return;

        setIsSubmitting(true);
        try {
            const { error } = await supabase.rpc("admin_set_guest_limit", {
                p_ip_address: guest.ip_address,
                p_fingerprint: guest.fingerprint ?? "",
                p_custom_limit: limitForm.dlLimit,
                p_clear_custom_limit: limitForm.dlLimit === null,
            });
            if (error) throw error;

            const { error: aiErr } = await supabase.rpc("admin_set_guest_ai_limit", {
                p_ip_address: guest.ip_address,
                p_fingerprint: guest.fingerprint ?? "",
                p_ai_custom_limit: limitForm.aiLimit,
                p_clear_ai_custom_limit: limitForm.aiLimit === null,
            });
            if (aiErr) throw aiErr;

            Swal.fire("Berhasil!", "Limit harian Download & AI guest berhasil diperbarui.", "success");
            void fetchGuests();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : "Gagal mengatur limit guest";
            Swal.fire("Gagal", message, "error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSaveLimits = async (e: React.FormEvent) => {
        e.preventDefault();
        setSavingLimits(true);
        try {
            const updates = await Promise.all([
                supabase.rpc("admin_update_setting", {
                    p_key: "guest_download_limit",
                    p_value: limits.guest.toString(),
                }),
                supabase.rpc("admin_update_setting", {
                    p_key: "user_download_limit",
                    p_value: limits.user.toString(),
                }),
                supabase.rpc("admin_update_setting", {
                    p_key: "guest_ai_limit",
                    p_value: aiLimits.guest.toString(),
                }),
                supabase.rpc("admin_update_setting", {
                    p_key: "user_ai_limit",
                    p_value: aiLimits.user.toString(),
                }),
            ]);

            const failed = updates.find((res) => res.error);
            if (failed?.error) throw failed.error;

            Swal.fire("Berhasil", "Batas kuota Download & AI harian global berhasil diperbarui!", "success");
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : "Gagal memperbarui limit";
            Swal.fire("Gagal", message, "error");
        } finally {
            setSavingLimits(false);
        }
    };

    const handleRefreshActive = () => {
        if (activeTab === "overview") void refreshAllOverview();
        else if (activeTab === "users") void fetchUsers();
        else if (activeTab === "guests") void fetchGuests();
        else if (activeTab === "visitors") void fetchVisitors(visitorDays);
        else if (activeTab === "guides") setGuidesRefreshSignal((n) => n + 1);
        else if (activeTab === "engagement") setGuidesRefreshSignal((n) => n + 1);
        else if (activeTab === "settings") void fetchSettings();
    };

    return (
        <HorizonShell
            activeTab={activeTab}
            onTabChange={(tab) => {
                setActiveTab(tab);
                setSearchQuery("");
            }}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            loading={loading}
            onRefresh={handleRefreshActive}
            adminEmail={authUser?.email}
            needsSqlMigration={needsSqlMigration}
            usersHittingLimit={metrics.usersHittingLimit}
            guestsHittingLimit={metrics.guestsHittingLimit}
            limits={limits}
            aiLimits={aiLimits}
        >
            {needsSqlMigration && (
                <div className="mb-5 rounded-[20px] border border-[#FFB547]/40 bg-[#FFF6DA] px-5 py-4 text-sm text-[#1B2559] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-[#B7791F] shrink-0 mt-0.5" />
                    <div>
                        Skrip SQL kuota harian &amp; kuota AI belum lengkap dijalankan di Supabase. Jalankan berurutan:{" "}
                        <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded text-xs font-semibold">
                            sql/sql_daily_quota_and_device_tracking.sql
                        </code>
                        ,{" "}
                        <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded text-xs font-semibold">
                            sql/sql_ai_quota_and_rate_limit.sql
                        </code>
                        , lalu{" "}
                        <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded text-xs font-semibold">
                            sql/sql_download_content_hash.sql
                        </code>{" "}
                        di Supabase SQL Editor.
                    </div>
                </div>
            )}

            {activeTab === "overview" ? (
                <HorizonOverview
                    metrics={metrics}
                    users={filteredUsers}
                    guests={filteredGuests}
                    visitors={filteredOverviewVisitors}
                    needsVisitorSqlSetup={needsVisitorSqlSetup}
                    qrStats={qrStats}
                    limits={limits}
                    aiLimits={aiLimits}
                    onNavigateTab={(tab) => {
                        setActiveTab(tab);
                        setSearchQuery("");
                    }}
                    onCreateUser={handleCreateUser}
                />
            ) : activeTab === "visitors" ? (
                <AdminVisitorsTab
                    rows={visitors}
                    loading={loading}
                    days={visitorDays}
                    searchQuery={searchQuery}
                    needsSqlSetup={needsVisitorSqlSetup}
                    onDaysChange={(nextDays) => setVisitorDays(nextDays)}
                    onRefresh={() => void fetchVisitors(visitorDays)}
                />
            ) : activeTab === "domains" ? (
                <AdminQRDomainsTab
                    externalSearchQuery={searchQuery}
                    onStatsChange={setQrStats}
                />
            ) : activeTab === "guides" ? (
                <AdminGuidesTab
                    externalSearchQuery={searchQuery}
                    refreshSignal={guidesRefreshSignal}
                />
            ) : activeTab === "engagement" ? (
                <AdminFeedbackTab
                    externalSearchQuery={searchQuery}
                    refreshSignal={guidesRefreshSignal}
                />
            ) : activeTab === "settings" ? (
                <div className="max-w-3xl bg-white rounded-[20px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] overflow-hidden p-6 sm:p-8 animate-fadeIn">
                    <div className="mb-6 pb-5 border-b border-[#E9EDF7]">
                        <h2 className="text-xl font-bold text-[#1B2559] flex items-center gap-2.5">
                            <span className="w-10 h-10 rounded-full bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
                                <Settings className="w-5 h-5" />
                            </span>
                            Konfigurasi Batas Kuota Harian
                        </h2>
                        <p className="text-sm text-[#707EAE] mt-2">
                            Atur batas kuota download &amp; AI harian default. Seluruh kuota direset otomatis setiap pukul{" "}
                            <strong className="text-[#1B2559]">00:00 WIB</strong>. Limit khusus per-user atau per-guest dapat diatur di tab masing-masing.
                        </p>
                    </div>

                    {loading ? (
                        <div className="py-12 text-center text-[#A3AED0]">
                            <Loader2 className="w-8 h-8 animate-spin text-[#422AFB] mx-auto mb-2" />
                            Memuat konfigurasi...
                        </div>
                    ) : (
                        <form onSubmit={handleSaveLimits} className="space-y-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-[#1B2559] mb-2">
                                        Guest Daily Download Limit
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={limits.guest}
                                        onChange={(e) =>
                                            setLimits({ ...limits, guest: parseInt(e.target.value, 10) || 0 })
                                        }
                                        className="w-full px-4 py-3 bg-[#F4F7FE] border border-[#E9EDF7] rounded-[16px] text-sm font-bold text-[#1B2559] focus:ring-2 focus:ring-[#422AFB] focus:bg-white outline-none transition-colors tabular-nums"
                                        required
                                    />
                                    <p className="text-xs text-[#A3AED0] mt-1.5">
                                        Default: 6/hari (kombinasi IP + Fingerprint, reset 00:00 WIB).
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-[#1B2559] mb-2">
                                        Registered User Daily Download Limit
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={limits.user}
                                        onChange={(e) =>
                                            setLimits({ ...limits, user: parseInt(e.target.value, 10) || 0 })
                                        }
                                        className="w-full px-4 py-3 bg-[#F4F7FE] border border-[#E9EDF7] rounded-[16px] text-sm font-bold text-[#1B2559] focus:ring-2 focus:ring-[#422AFB] focus:bg-white outline-none transition-colors tabular-nums"
                                        required
                                    />
                                    <p className="text-xs text-[#A3AED0] mt-1.5">
                                        Default: 12/hari untuk akun terdaftar (reset 00:00 WIB).
                                    </p>
                                </div>
                            </div>

                            <div className="pt-5 border-t border-[#E9EDF7] grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-[#422AFB] mb-2">
                                        Guest AI Daily Limit
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={aiLimits.guest}
                                        onChange={(e) =>
                                            setAiLimits({ ...aiLimits, guest: parseInt(e.target.value, 10) || 0 })
                                        }
                                        className="w-full px-4 py-3 bg-[#F4F7FE] border border-[#E9EDF7] rounded-[16px] text-sm font-bold text-[#1B2559] focus:ring-2 focus:ring-[#422AFB] focus:bg-white outline-none transition-colors tabular-nums"
                                        required
                                    />
                                    <p className="text-xs text-[#A3AED0] mt-1.5">
                                        Default: 5x/hari untuk tamu (rate limit 3x/menit).
                                    </p>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-[#422AFB] mb-2">
                                        User AI Daily Limit
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={aiLimits.user}
                                        onChange={(e) =>
                                            setAiLimits({ ...aiLimits, user: parseInt(e.target.value, 10) || 0 })
                                        }
                                        className="w-full px-4 py-3 bg-[#F4F7FE] border border-[#E9EDF7] rounded-[16px] text-sm font-bold text-[#1B2559] focus:ring-2 focus:ring-[#422AFB] focus:bg-white outline-none transition-colors tabular-nums"
                                        required
                                    />
                                    <p className="text-xs text-[#A3AED0] mt-1.5">
                                        Default: 10x/hari untuk akun terdaftar (reset 00:00 WIB).
                                    </p>
                                </div>
                            </div>

                            <div className="pt-5 border-t border-[#E9EDF7] flex justify-end">
                                <button
                                    type="submit"
                                    disabled={savingLimits}
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#422AFB] hover:bg-[#3311DB] text-white rounded-[16px] text-sm font-bold transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                    {savingLimits ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <RefreshCw className="w-4 h-4" />
                                    )}
                                    Simpan Perubahan
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            ) : (
                <div className="space-y-5 animate-fadeIn">
                    {/* Top Mini Statistics Bar for Users / Guests Tab */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 flex-1">
                            <div className="bg-white rounded-[20px] px-5 py-4 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-full bg-[#F4F7FE] text-[#422AFB] flex items-center justify-center shrink-0">
                                    {activeTab === "users" ? <Users className="w-5 h-5" /> : <Globe className="w-5 h-5" />}
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-[#A3AED0]">
                                        Total {activeTab === "users" ? "Users" : "Guests"}
                                    </p>
                                    <p className="text-xl font-bold text-[#1B2559] tabular-nums">
                                        {activeTab === "users" ? users.length : guests.length}
                                    </p>
                                </div>
                            </div>

                            <div className="bg-white rounded-[20px] px-5 py-4 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-3.5">
                                <div className="w-11 h-11 rounded-full bg-[#E6FAF5] text-[#01B574] flex items-center justify-center shrink-0">
                                    <Download className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-[#A3AED0]">Download Hari Ini</p>
                                    <p className="text-xl font-bold text-[#1B2559] tabular-nums">
                                        {activeTab === "users"
                                            ? users.reduce((acc, u) => acc + (u.daily_count ?? 0), 0)
                                            : guests.reduce((acc, g) => acc + (g.daily_downloads ?? 0), 0)}
                                    </p>
                                </div>
                            </div>

                            <div className="bg-white rounded-[20px] px-5 py-4 shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] flex items-center gap-3.5 col-span-2 sm:col-span-1">
                                <div className="w-11 h-11 rounded-full bg-[#E9E3FF] text-[#422AFB] flex items-center justify-center shrink-0">
                                    <Sparkles className="w-5 h-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-medium text-[#A3AED0]">AI Hari Ini</p>
                                    <p className="text-xl font-bold text-[#1B2559] tabular-nums">
                                        {activeTab === "users"
                                            ? users.reduce((acc, u) => acc + (u.ai_daily_count ?? 0), 0)
                                            : guests.reduce((acc, g) => acc + (g.ai_daily_count ?? 0), 0)}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {activeTab === "users" && (
                            <button
                                type="button"
                                onClick={handleCreateUser}
                                disabled={isSubmitting}
                                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#422AFB] hover:bg-[#3311DB] text-white rounded-[16px] text-sm font-bold shadow-[14px_17px_40px_4px_rgba(66,42,251,0.18)] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Tambah User</span>
                            </button>
                        )}
                    </div>

                    {/* Horizon Data Table Card */}
                    <div className="bg-white rounded-[20px] shadow-[14px_17px_40px_4px_rgba(112,144,176,0.08)] overflow-hidden">
                        <div className="px-6 py-5 border-b border-[#E9EDF7] flex items-center justify-between gap-3 flex-wrap">
                            <div>
                                <h2 className="text-lg font-bold text-[#1B2559]">
                                    {activeTab === "users" ? "Daftar Pengguna Terdaftar" : "Daftar Pengunjung (IP + Fingerprint)"}
                                </h2>
                                <p className="text-xs text-[#A3AED0] mt-0.5">
                                    Menampilkan {activeTab === "users" ? filteredUsers.length : filteredGuests.length} entri · Reset otomatis pukul 00:00 WIB
                                </p>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    {activeTab === "users" ? (
                                        <tr className="border-b border-[#E9EDF7] text-[11px] font-bold uppercase tracking-wider text-[#A3AED0]">
                                            <th className="px-6 py-4">User</th>
                                            <th className="px-4 py-4">Role</th>
                                            <th className="px-4 py-4 hidden lg:table-cell">Perangkat</th>
                                            <th className="px-4 py-4">Kuota Hari Ini</th>
                                            <th className="px-4 py-4 hidden sm:table-cell">Dibuat Pada</th>
                                            <th className="px-6 py-4 text-right">Aksi</th>
                                        </tr>
                                    ) : (
                                        <tr className="border-b border-[#E9EDF7] text-[11px] font-bold uppercase tracking-wider text-[#A3AED0]">
                                            <th className="px-6 py-4">IP &amp; Fingerprint</th>
                                            <th className="px-4 py-4 hidden md:table-cell">Perangkat</th>
                                            <th className="px-4 py-4">Kuota Hari Ini</th>
                                            <th className="px-4 py-4 hidden sm:table-cell">Terakhir Akses</th>
                                            <th className="px-6 py-4 text-right">Aksi</th>
                                        </tr>
                                    )}
                                </thead>
                                <tbody className="divide-y divide-[#E9EDF7]">
                                    {loading && (activeTab === "users" ? users.length : guests.length) === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-12 text-center text-[#A3AED0]">
                                                <Loader2 className="w-8 h-8 animate-spin text-[#422AFB] mx-auto mb-2" />
                                                Memuat data...
                                            </td>
                                        </tr>
                                    ) : (activeTab === "users" ? filteredUsers.length : filteredGuests.length) === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-6 py-12 text-center text-[#A3AED0]">
                                                {activeTab === "users" ? (
                                                    <Users className="w-10 h-10 text-[#A3AED0]/50 mx-auto mb-2" />
                                                ) : (
                                                    <Globe className="w-10 h-10 text-[#A3AED0]/50 mx-auto mb-2" />
                                                )}
                                                {activeTab === "users"
                                                    ? "Tidak ada data pengguna ditemukan."
                                                    : "Tidak ada catatan download guest ditemukan."}
                                            </td>
                                        </tr>
                                    ) : activeTab === "users" ? (
                                        filteredUsers.map((u) => {
                                            const dailyCount = u.daily_count ?? 0;
                                            const maxLimit = u.effective_limit ?? u.custom_limit ?? limits.user;
                                            const totalCount =
                                                u.total_downloads ?? u.raw_user_meta_data?.download_count ?? 0;
                                            const isReached = maxLimit > 0 ? dailyCount >= maxLimit : dailyCount > 0;
                                            const aiDaily = u.ai_daily_count ?? 0;
                                            const aiMax = u.ai_effective_limit ?? u.ai_custom_limit ?? aiLimits.user;
                                            const isAiReached = aiMax > 0 ? aiDaily >= aiMax : aiDaily > 0;

                                            return (
                                                <tr key={u.id} className="hover:bg-[#F4F7FE]/60 transition-colors">
                                                    <td className="px-6 py-4">
                                                        <div className="font-bold text-[#1B2559]">
                                                            {u.raw_user_meta_data?.username ||
                                                                u.raw_user_meta_data?.full_name ||
                                                                "Tanpa Nama"}
                                                        </div>
                                                        <div className="text-[#A3AED0] text-xs mt-0.5">{u.email}</div>
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        {u.raw_user_meta_data?.is_admin ? (
                                                            <span className="px-2.5 py-1 bg-[#FEEFEE] text-[#EE5D50] text-xs font-bold rounded-full">
                                                                Admin
                                                            </span>
                                                        ) : (
                                                            <span className="px-2.5 py-1 bg-[#E6FAF5] text-[#01B574] text-xs font-bold rounded-full">
                                                                User
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-4 hidden lg:table-cell">
                                                        <DeviceBadge
                                                            model={u.device_model}
                                                            os={u.device_os}
                                                            browser={u.device_browser}
                                                            type={u.device_type}
                                                        />
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span
                                                                className={`px-2.5 py-0.5 text-xs font-bold rounded-full tabular-nums ${
                                                                    isReached
                                                                        ? "bg-[#FEEFEE] text-[#EE5D50]"
                                                                        : "bg-[#E6FAF5] text-[#01B574]"
                                                                }`}
                                                            >
                                                                DL: {dailyCount}/{maxLimit}
                                                            </span>
                                                            <span
                                                                className={`px-2.5 py-0.5 text-xs font-bold rounded-full tabular-nums ${
                                                                    isAiReached
                                                                        ? "bg-[#FEEFEE] text-[#EE5D50]"
                                                                        : "bg-[#E9E3FF] text-[#422AFB]"
                                                                }`}
                                                            >
                                                                AI: {aiDaily}/{aiMax}
                                                            </span>
                                                            {(u.custom_limit !== null && u.custom_limit !== undefined) ||
                                                            (u.ai_custom_limit !== null && u.ai_custom_limit !== undefined) ? (
                                                                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#FFF6DA] text-[#B7791F] rounded-full">
                                                                    Custom
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                        <div className="text-[11px] font-medium text-[#A3AED0] mt-1 tabular-nums">
                                                            Total: {totalCount} DL · {u.ai_total_count ?? 0} AI
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-4 hidden sm:table-cell whitespace-nowrap text-xs font-semibold text-[#707EAE]">
                                                        {new Date(u.created_at).toLocaleDateString("id-ID", {
                                                            year: "numeric",
                                                            month: "short",
                                                            day: "numeric",
                                                        })}
                                                    </td>
                                                    <td className="px-6 py-4 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleResetUserQuota(u)}
                                                                disabled={isSubmitting}
                                                                className="p-2 text-[#01B574] bg-[#E6FAF5] hover:bg-[#01B574] hover:text-white rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
                                                                title="Reset Kuota Hari Ini"
                                                            >
                                                                <RefreshCw className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditUser(u)}
                                                                disabled={isSubmitting}
                                                                className="p-2 text-[#422AFB] bg-[#F4F7FE] hover:bg-[#E9E3FF] rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
                                                                title="Edit User & Limit"
                                                            >
                                                                <Pencil className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteUser(u.id, u.email)}
                                                                disabled={isSubmitting}
                                                                className="p-2 text-[#EE5D50] bg-[#FEEFEE] hover:bg-[#EE5D50] hover:text-white rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
                                                                title="Hapus User"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        filteredGuests.map((g) => {
                                            const rowKey = g.guest_key || `${g.ip_address}::${g.fingerprint || ""}`;
                                            const dailyCount = g.daily_downloads ?? g.total_downloads ?? 0;
                                            const maxLimit = g.effective_limit ?? g.custom_limit ?? limits.guest;
                                            const isReached = maxLimit > 0 ? dailyCount >= maxLimit : dailyCount > 0;
                                            const aiDaily = g.ai_daily_count ?? 0;
                                            const aiMax = g.ai_effective_limit ?? g.ai_custom_limit ?? aiLimits.guest;
                                            const isAiReached = aiMax > 0 ? aiDaily >= aiMax : aiDaily > 0;

                                            return (
                                                <tr key={rowKey} className="hover:bg-[#F4F7FE]/60 transition-colors">
                                                    <td className="px-6 py-4 border-l-[3px] border-l-[#422AFB]">
                                                        <div className="font-mono font-bold text-[#1B2559] text-sm">
                                                            {g.ip_address}
                                                        </div>
                                                        {g.fingerprint && (
                                                            <div className="font-mono text-[11px] text-[#A3AED0] mt-0.5">
                                                                FP: {g.fingerprint}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-4 hidden md:table-cell">
                                                        <DeviceBadge
                                                            model={g.device_model}
                                                            os={g.device_os}
                                                            browser={g.device_browser}
                                                            type={g.device_type}
                                                        />
                                                    </td>
                                                    <td className="px-4 py-4">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span
                                                                className={`px-2.5 py-0.5 text-xs font-bold rounded-full tabular-nums ${
                                                                    isReached
                                                                        ? "bg-[#FEEFEE] text-[#EE5D50]"
                                                                        : "bg-[#E6FAF5] text-[#01B574]"
                                                                }`}
                                                            >
                                                                DL: {dailyCount}/{maxLimit}
                                                            </span>
                                                            <span
                                                                className={`px-2.5 py-0.5 text-xs font-bold rounded-full tabular-nums ${
                                                                    isAiReached
                                                                        ? "bg-[#FEEFEE] text-[#EE5D50]"
                                                                        : "bg-[#E9E3FF] text-[#422AFB]"
                                                                }`}
                                                            >
                                                                AI: {aiDaily}/{aiMax}
                                                            </span>
                                                            {(g.custom_limit !== null && g.custom_limit !== undefined) ||
                                                            (g.ai_custom_limit !== null && g.ai_custom_limit !== undefined) ? (
                                                                <span className="px-2 py-0.5 text-[10px] font-bold bg-[#FFF6DA] text-[#B7791F] rounded-full">
                                                                    Custom
                                                                </span>
                                                            ) : null}
                                                        </div>
                                                        <div className="text-[11px] font-medium text-[#A3AED0] mt-1 tabular-nums">
                                                            Total: {g.total_downloads} DL · {g.ai_total_count ?? 0} AI
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-4 hidden sm:table-cell whitespace-nowrap text-xs font-semibold text-[#707EAE]">
                                                        {g.last_download
                                                            ? new Date(g.last_download).toLocaleString("id-ID", {
                                                                  year: "numeric",
                                                                  month: "short",
                                                                  day: "numeric",
                                                                  hour: "2-digit",
                                                                  minute: "2-digit",
                                                              })
                                                            : "-"}
                                                    </td>
                                                    <td className="px-6 py-4 text-right whitespace-nowrap">
                                                        <div className="flex items-center justify-end gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSetGuestLimit(g)}
                                                                disabled={isSubmitting}
                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#422AFB] bg-[#F4F7FE] hover:bg-[#E9E3FF] rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
                                                                title="Atur Limit Harian Guest"
                                                            >
                                                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                                                Limit
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleResetGuest(g)}
                                                                disabled={isSubmitting}
                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#01B574] bg-[#E6FAF5] hover:bg-[#01B574] hover:text-white rounded-[10px] transition-colors disabled:opacity-50 cursor-pointer"
                                                                title="Reset Kuota Guest"
                                                            >
                                                                <RefreshCw className="w-3.5 h-3.5" />
                                                                Reset
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </HorizonShell>
    );
}
