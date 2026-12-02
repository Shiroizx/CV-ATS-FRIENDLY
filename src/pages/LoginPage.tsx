import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldAlert, Loader2 } from "lucide-react";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { checkRateLimit, resetRateLimit, sanitizeInput } from "../lib/rateLimiter";
import { motion, AnimatePresence } from "motion/react";
import GoogleSignInButton from "../components/GoogleSignInButton";
import TurnstileWidget from "../components/TurnstileWidget";
import PortalAuthLayout from "../components/auth/PortalAuthLayout";
import { isTurnstileConfigured } from "../lib/turnstileConfig";

export default function LoginPage() {
    const [loginIdentifier, setLoginIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [lockoutSeconds, setLockoutSeconds] = useState(0);
    const [honeypot, setHoneypot] = useState("");
    const [hoveringCta, setHoveringCta] = useState(false);
    const [captchaToken, setCaptchaToken] = useState("");
    const [captchaResetKey, setCaptchaResetKey] = useState(0);
    const formRenderedAtRef = useRef(0);
    const lastSubmitRef = useRef(0);
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const turnstileActive = isTurnstileConfigured();

    useEffect(() => {
        formRenderedAtRef.current = Date.now();
    }, []);

    const rawFrom = (location.state as { from?: string } | null)?.from;
    const redirectTo =
        typeof rawFrom === "string" &&
        rawFrom.startsWith("/") &&
        !rawFrom.startsWith("//") &&
        !rawFrom.includes("\\")
            ? rawFrom
            : "/";
    const isFromQrFeature = redirectTo.startsWith("/qr-generator") || redirectTo.startsWith("/my-qr-codes");
    const isFromCvReviewFeature = redirectTo.startsWith("/cek-cv");

    // Lockout countdown timer
    useEffect(() => {
        if (lockoutSeconds <= 0) return;
        const timer = setInterval(() => {
            setLockoutSeconds(prev => {
                if (prev <= 1) { clearInterval(timer); return 0; }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [lockoutSeconds]);

    const formatCountdown = useCallback((secs: number) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }, []);

    useEffect(() => {
        document.title = "Login - FreeBuild CV";
        if (user) {
            navigate(redirectTo, { replace: true });
        }
    }, [user, navigate, redirectTo]);

    const handleForgotPassword = async () => {
        const { value: resetEmail } = await Swal.fire({
            title: "Reset Kata Sandi",
            input: "email",
            inputLabel: "Masukkan email akun Anda",
            inputPlaceholder: "nama@example.com",
            showCancelButton: true,
            confirmButtonText: "Kirim Tautan Reset",
            cancelButtonText: "Batal",
            customClass: {
                popup: "rounded-2xl",
                confirmButton: "px-5 py-2 rounded-xl font-semibold bg-zinc-900 text-white",
                cancelButton: "px-5 py-2 rounded-xl font-semibold bg-zinc-200 text-zinc-700",
            },
            buttonsStyling: false,
            inputValidator: (v) => {
                if (!v || !v.includes("@")) return "Masukkan alamat email yang valid.";
                return null;
            },
        });
        if (!resetEmail) return;

        await supabase.auth.resetPasswordForEmail(sanitizeInput(resetEmail).toLowerCase(), {
            redirectTo: `${window.location.origin}/settings`,
            ...(captchaToken ? { captchaToken } : {}),
        });
        // Pesan generik agar tidak membocorkan apakah email terdaftar atau tidak
        await Swal.fire({
            icon: "info",
            title: "Permintaan Diterima",
            text: "Jika email tersebut terdaftar di FreeBuild CV, tautan reset kata sandi telah dikirim ke kotak masuk Anda.",
            confirmButtonText: "Mengerti",
            customClass: {
                popup: "rounded-2xl",
                confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white",
            },
            buttonsStyling: false,
        });
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();

        // Honeypot & timing trap
        if (honeypot || (formRenderedAtRef.current > 0 && Date.now() - formRenderedAtRef.current < 800)) {
            return;
        }

        if (turnstileActive && !captchaToken) {
            Swal.fire({
                icon: 'warning',
                title: 'Verifikasi Keamanan Diperlukan',
                text: 'Silakan selesaikan verifikasi anti-bot (Turnstile) sebelum masuk.',
                confirmButtonText: 'Mengerti',
                customClass: { popup: 'rounded-2xl', confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white' },
                buttonsStyling: false
            });
            return;
        }

        // Debounce — prevent rapid double-submit (min 1.5s between attempts)
        const now = Date.now();
        if (now - lastSubmitRef.current < 1500) return;
        lastSubmitRef.current = now;

        // Rate limit check (lapis UX lokal; rate limit otoritatif juga ditegakkan di /api/auth-login)
        const rl = checkRateLimit('login', 5, 5 * 60 * 1000, 2 * 60 * 1000);
        if (rl.isLimited) {
            setLockoutSeconds(rl.remainingSeconds);
            Swal.fire({
                icon: 'error',
                title: 'Terlalu Banyak Percobaan',
                text: `Akun Anda terkunci sementara. Coba lagi dalam ${formatCountdown(rl.remainingSeconds)}.`,
                confirmButtonText: 'Mengerti',
                customClass: { popup: 'rounded-2xl', confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-red-600 text-white' },
                buttonsStyling: false
            });
            return;
        }

        setLoading(true);
        const cleanIdentifier = sanitizeInput(loginIdentifier).slice(0, 160);
        const failLogin = (message: string, serverRetrySecs?: number) => {
            rl.record();
            setCaptchaToken("");
            setCaptchaResetKey((k) => k + 1);
            if (serverRetrySecs && serverRetrySecs > 0) {
                setLockoutSeconds(serverRetrySecs);
            }
            Swal.fire({
                icon: 'error',
                title: 'Login Gagal',
                text: message,
                confirmButtonText: 'Coba Lagi',
                customClass: {
                    popup: 'rounded-2xl',
                    confirmButton: 'px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white',
                },
                buttonsStyling: false
            });
            setLoading(false);
        };

        // 1. Jalur utama aman via /api/auth-login (rate limit server + honeypot + Turnstile + anti enumerasi email)
        let useClientFallback = false;
        try {
            const apiRes = await fetch('/api/auth-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                    identifier: cleanIdentifier,
                    password,
                    captchaToken: captchaToken || undefined,
                    hp_ref_code: honeypot,
                    formRenderedAt: formRenderedAtRef.current,
                }),
                signal: AbortSignal.timeout(12000),
            });

            if (apiRes.status === 404 || apiRes.status === 503) {
                useClientFallback = true;
            } else {
                const payload = (await apiRes.json().catch(() => null)) as {
                    ok?: boolean;
                    fallbackClientAuth?: boolean;
                    error?: string;
                    retryAfterSeconds?: number;
                    session?: { access_token: string; refresh_token: string };
                } | null;

                if (payload?.fallbackClientAuth) {
                    useClientFallback = true;
                } else if (!apiRes.ok || !payload?.ok || !payload.session) {
                    failLogin(
                        payload?.error || 'Email/username atau kata sandi tidak valid.',
                        payload?.retryAfterSeconds
                    );
                    return;
                } else {
                    const { error: sessErr } = await supabase.auth.setSession(payload.session);
                    if (sessErr) {
                        failLogin('Gagal mengaktifkan sesi login. Silakan coba lagi.');
                        return;
                    }
                    resetRateLimit('login');
                    Swal.fire({
                        icon: 'success',
                        title: 'Berhasil Login',
                        timer: 1500,
                        showConfirmButton: false,
                        customClass: { popup: 'rounded-2xl' }
                    });
                    navigate(redirectTo, { replace: true });
                    return;
                }
            }
        } catch {
            useClientFallback = true;
        }

        // 2. Fallback langsung ke Supabase Auth hanya bila endpoint lokal tidak aktif (wajib alamat email agar tidak membocorkan username)
        if (!useClientFallback || !cleanIdentifier.includes('@')) {
            failLogin('Email/username atau kata sandi tidak valid.');
            return;
        }

        const { error } = await supabase.auth.signInWithPassword({
            email: cleanIdentifier.toLowerCase(),
            password,
            options: captchaToken ? { captchaToken } : undefined,
        });

        if (error) {
            failLogin('Email/username atau kata sandi tidak valid.');
        } else {
            resetRateLimit('login');
            Swal.fire({
                icon: 'success',
                title: 'Berhasil Login',
                timer: 1500,
                showConfirmButton: false,
                customClass: { popup: 'rounded-2xl' }
            });
            navigate(redirectTo, { replace: true });
        }
    };

    return (
        <PortalAuthLayout
            hoveringCta={hoveringCta}
            topPromptText="Baru di FreeBuild CV?"
            topCtaLabel="Buat akun"
            topCtaTo="/register"
            topCtaState={{ from: redirectTo }}
        >
            {/* App Icon Badge */}
            <div className="portal-rise flex justify-center mb-5">
                <div className="w-12 h-12 rounded-[14px] bg-[#0B0B0F] shadow-[0_14px_30px_-8px_rgba(11,11,15,0.45)] flex items-center justify-center p-2.5">
                    <img src="/favicon.png" alt="FreeBuild CV" className="w-full h-full object-contain" />
                </div>
            </div>

            <div className="portal-rise text-center mb-6">
                <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-zinc-950 leading-tight">
                    Selamat datang kembali.
                </h1>
                <p className="text-sm text-zinc-500 mt-1.5">
                    Langkah karier Anda berikutnya menanti.
                </p>
            </div>

            {isFromQrFeature && (
                <div className="portal-rise mb-4 rounded-xl bg-cyan-50/90 border border-cyan-200 px-3.5 py-2.5 text-xs sm:text-sm text-cyan-950 text-center">
                    Silakan masuk atau daftar terlebih dahulu untuk mengunduh Kode QR Anda.
                </div>
            )}

            {isFromCvReviewFeature && (
                <div className="portal-rise mb-4 rounded-xl bg-indigo-50/90 border border-indigo-200 px-3.5 py-2.5 text-xs sm:text-sm text-indigo-950 text-center">
                    Silakan masuk atau daftar terlebih dahulu untuk menggunakan fitur <strong>Cek CV AI</strong>.
                </div>
            )}

            <form onSubmit={handleLogin} autoComplete="off" className="space-y-3">
                {/* Honeypot */}
                <div className="absolute opacity-0 pointer-events-none h-0 w-0 overflow-hidden" aria-hidden="true" tabIndex={-1}>
                    <label htmlFor="hp_ref_code_login">Reference Code</label>
                    <input type="text" id="hp_ref_code_login" name="hp_ref_code" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="new-password" />
                </div>

                <AnimatePresence>
                    {lockoutSeconds > 0 && (
                        <motion.div
                            className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                        >
                            <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
                            <p>Akun terkunci sementara. Coba lagi dalam <span className="font-bold">{formatCountdown(lockoutSeconds)}</span></p>
                        </motion.div>
                    )}
                </AnimatePresence>

                <label htmlFor="loginIdentifier" className="portal-field portal-rise">
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                    <input
                        type="text"
                        id="loginIdentifier"
                        required
                        maxLength={160}
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="Email atau username"
                        aria-label="Email atau username"
                    />
                </label>

                <div className="portal-field portal-rise">
                    <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                    <input
                        type={showPassword ? "text" : "password"}
                        id="password"
                        required
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password"
                        aria-label="Password"
                    />
                    <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-zinc-400 hover:text-zinc-700 transition-colors p-1 shrink-0 cursor-pointer"
                        tabIndex={-1}
                        aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                    >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>

                <div className="portal-rise flex items-center justify-end pt-0.5 pb-1">
                    <button
                        type="button"
                        onClick={() => void handleForgotPassword()}
                        className="text-xs font-medium text-zinc-500 hover:text-zinc-900 underline underline-offset-4 transition-colors cursor-pointer"
                    >
                        Lupa password?
                    </button>
                </div>

                <TurnstileWidget
                    onVerify={(token) => setCaptchaToken(token)}
                    onExpire={() => setCaptchaToken("")}
                    onError={() => setCaptchaToken("")}
                    resetKey={captchaResetKey}
                />

                <button
                    type="submit"
                    disabled={loading || lockoutSeconds > 0 || (turnstileActive && !captchaToken)}
                    onPointerEnter={() => setHoveringCta(true)}
                    onPointerLeave={() => setHoveringCta(false)}
                    className="portal-primary portal-rise"
                >
                    {loading ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Memproses...</span>
                        </>
                    ) : (
                        <>
                            <span>Masuk</span>
                            <ArrowRight className="w-4 h-4" />
                        </>
                    )}
                </button>
            </form>

            <div className="portal-rise flex items-center gap-3 my-4 text-xs text-zinc-400 font-medium">
                <span className="h-px flex-1 bg-zinc-200/80" />
                <span>atau</span>
                <span className="h-px flex-1 bg-zinc-200/80" />
            </div>

            <div className="portal-rise">
                <GoogleSignInButton redirectPath={redirectTo} label="Lanjutkan dengan Google" />
            </div>
        </PortalAuthLayout>
    );
}
