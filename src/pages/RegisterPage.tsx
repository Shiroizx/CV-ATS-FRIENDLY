import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, AtSign, Eye, EyeOff, Lock, Mail, ShieldAlert, Loader2 } from "lucide-react";
import Swal from "sweetalert2";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { checkRateLimit, sanitizeInput } from "../lib/rateLimiter";
import { motion, AnimatePresence } from "motion/react";
import GoogleSignInButton from "../components/GoogleSignInButton";
import TurnstileWidget from "../components/TurnstileWidget";
import PortalAuthLayout from "../components/auth/PortalAuthLayout";
import { isTurnstileConfigured } from "../lib/turnstileConfig";

export default function RegisterPage() {
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [loading, setLoading] = useState(false);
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
    const isRegistering = useRef(false);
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
            : "";
    const isFromQrFeature = redirectTo.startsWith("/qr-generator") || redirectTo.startsWith("/my-qr-codes");

    // Lockout countdown timer
    useEffect(() => {
        if (lockoutSeconds <= 0) return;
        const timer = setInterval(() => {
            setLockoutSeconds((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [lockoutSeconds]);

    const formatCountdown = useCallback((secs: number) => {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m}:${s.toString().padStart(2, "0")}`;
    }, []);

    useEffect(() => {
        document.title = "Daftar Akun - FreeBuild CV";
        if (user && !isRegistering.current) {
            navigate(redirectTo || "/builder", { replace: true });
        }
    }, [user, navigate, redirectTo]);

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();

        // Honeypot & timing trap
        if (honeypot || (formRenderedAtRef.current > 0 && Date.now() - formRenderedAtRef.current < 1200)) {
            return;
        }

        if (turnstileActive && !captchaToken) {
            Swal.fire({
                icon: "warning",
                title: "Verifikasi Keamanan Diperlukan",
                text: "Silakan selesaikan verifikasi anti-bot (Turnstile) sebelum mendaftar.",
                confirmButtonText: "Mengerti",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white",
                },
                buttonsStyling: false,
            });
            return;
        }

        // Debounce (min 2s between register attempts)
        const now = Date.now();
        if (now - lastSubmitRef.current < 2000) return;
        lastSubmitRef.current = now;

        // Rate limit check (3 attempts / 10 min, 5 min lockout)
        const rl = checkRateLimit("register", 3, 10 * 60 * 1000, 5 * 60 * 1000);
        if (rl.isLimited) {
            setLockoutSeconds(rl.remainingSeconds);
            Swal.fire({
                icon: "error",
                title: "Terlalu Banyak Percobaan",
                text: `Pendaftaran terkunci sementara untuk mencegah spam. Coba lagi dalam ${formatCountdown(rl.remainingSeconds)}.`,
                confirmButtonText: "Mengerti",
                customClass: { popup: "rounded-2xl", confirmButton: "px-6 py-2 rounded-xl font-semibold bg-red-600 text-white" },
                buttonsStyling: false,
            });
            return;
        }

        // Sanitize inputs
        const cleanEmail = sanitizeInput(email).toLowerCase();
        const cleanUsername = sanitizeInput(username)
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, "");

        if (password !== confirmPassword) {
            Swal.fire({
                icon: "warning",
                title: "Oops...",
                text: "Password dan Konfirmasi Password tidak cocok!",
                confirmButtonText: "Perbaiki",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white hover:bg-zinc-800",
                },
                buttonsStyling: false,
            });
            return;
        }

        if (password.length < 8) {
            Swal.fire({
                icon: "warning",
                title: "Oops...",
                text: "Password minimal harus 8 karakter!",
                confirmButtonText: "Perbaiki",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white hover:bg-zinc-800",
                },
                buttonsStyling: false,
            });
            return;
        }

        const usernameRegex = /^[a-z0-9_]{3,20}$/;
        if (!usernameRegex.test(cleanUsername)) {
            Swal.fire({
                icon: "warning",
                title: "Username Tidak Valid",
                text: "Username hanya boleh berisi huruf kecil, angka, garis bawah (_), dan harus antara 3 hingga 20 karakter.",
                confirmButtonText: "Perbaiki",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white hover:bg-zinc-800",
                },
                buttonsStyling: false,
            });
            return;
        }

        if (!termsAccepted) {
            Swal.fire({
                icon: "warning",
                title: "Oops...",
                text: "Tertarik menjadi bagian dari kami? Jangan lupa setujui Syarat dan Ketentuan.",
                confirmButtonText: "Tutup",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white hover:bg-zinc-800",
                },
                buttonsStyling: false,
            });
            return;
        }

        setLoading(true);
        isRegistering.current = true;

        rl.record(); // count every registration attempt

        const { error } = await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
                ...(captchaToken ? { captchaToken } : {}),
                data: {
                    username: cleanUsername,
                },
                emailRedirectTo: `${window.location.origin}/email-confirmed`,
            },
        });

        if (error) {
            isRegistering.current = false;
            setCaptchaToken("");
            setCaptchaResetKey((k) => k + 1);
            Swal.fire({
                icon: "error",
                title: "Pendaftaran Gagal",
                text: error.message,
                confirmButtonText: "Coba Lagi",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-red-600 text-white",
                },
                buttonsStyling: false,
            });
            setLoading(false);
        } else {
            // Jangan reset rate-limit pendaftaran setelah sukses agar mencegah pembuatan akun massal
            await supabase.auth.signOut();

            Swal.fire({
                icon: "success",
                title: "Pendaftaran Berhasil",
                text: "Akun Anda berhasil dibuat.",
                confirmButtonText: "Ke Halaman Login",
                customClass: {
                    popup: "rounded-2xl",
                    confirmButton: "px-6 py-2 rounded-xl font-semibold bg-zinc-900 text-white hover:bg-zinc-800",
                },
                buttonsStyling: false,
            }).then(() => {
                navigate("/login", { state: redirectTo ? { from: redirectTo } : undefined });
            });
            setLoading(false);
        }
    };

    return (
        <PortalAuthLayout
            hoveringCta={hoveringCta}
            topPromptText="Sudah punya akun?"
            topCtaLabel="Masuk di sini"
            topCtaTo="/login"
            topCtaState={redirectTo ? { from: redirectTo } : undefined}
        >
            {/* App Icon Badge */}
            <div className="portal-rise flex justify-center mb-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#0B0B0F] shadow-[0_14px_30px_-8px_rgba(11,11,15,0.45)] flex items-center justify-center p-2.5">
                    <img src="/favicon.png" alt="FreeBuild CV" className="w-full h-full object-contain" />
                </div>
            </div>

            <div className="portal-rise text-center mb-5">
                <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-zinc-950 leading-tight">
                    Buat akun baru.
                </h1>
                <p className="text-sm text-zinc-500 mt-1.5">
                    Daftar gratis dan mulai bangun CV ATS Anda.
                </p>
            </div>

            {isFromQrFeature && (
                <div className="portal-rise mb-4 rounded-xl bg-cyan-50/90 border border-cyan-200 px-3.5 py-2.5 text-xs sm:text-sm text-cyan-950 text-center">
                    Silakan daftar atau login terlebih dahulu untuk mengunduh Kode QR Anda.
                </div>
            )}

            <form onSubmit={handleRegister} autoComplete="off" className="space-y-3">
                {/* Honeypot */}
                <div className="absolute opacity-0 pointer-events-none h-0 w-0 overflow-hidden" aria-hidden="true" tabIndex={-1}>
                    <label htmlFor="hp_ref_code_reg">Reference Code</label>
                    <input type="text" id="hp_ref_code_reg" name="hp_ref_code" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} tabIndex={-1} autoComplete="new-password" />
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
                            <p>Pendaftaran terkunci sementara. Coba lagi dalam <span className="font-bold">{formatCountdown(lockoutSeconds)}</span></p>
                        </motion.div>
                    )}
                </AnimatePresence>

                <label htmlFor="email" className="portal-field portal-rise">
                    <Mail className="w-4 h-4 text-zinc-400 shrink-0" />
                    <input
                        type="email"
                        id="email"
                        required
                        maxLength={160}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email address"
                        aria-label="Email"
                    />
                </label>

                <div className="portal-rise">
                    <label htmlFor="username" className="portal-field">
                        <AtSign className="w-4 h-4 text-zinc-400 shrink-0" />
                        <input
                            type="text"
                            id="username"
                            required
                            maxLength={40}
                            value={username}
                            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                            placeholder="Username (huruf kecil, angka, _)"
                            aria-label="Username"
                        />
                    </label>
                </div>

                <div className="portal-field portal-rise">
                    <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                    <input
                        type={showPassword ? "text" : "password"}
                        id="password"
                        required
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Password (min. 8 karakter)"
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

                <div className="portal-field portal-rise">
                    <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                    <input
                        type={showConfirmPassword ? "text" : "password"}
                        id="confirmPassword"
                        required
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Konfirmasi password"
                        aria-label="Konfirmasi password"
                    />
                    <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="text-zinc-400 hover:text-zinc-700 transition-colors p-1 shrink-0 cursor-pointer"
                        tabIndex={-1}
                        aria-label={showConfirmPassword ? "Sembunyikan konfirmasi password" : "Lihat konfirmasi password"}
                    >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                </div>

                {confirmPassword && password !== confirmPassword && (
                    <p className="text-xs text-red-600 font-medium px-1">Password dan konfirmasi tidak cocok.</p>
                )}

                <div className="portal-rise pt-1 pb-0.5">
                    <label className="flex items-start gap-2.5 cursor-pointer group">
                        <div className="relative flex items-center justify-center mt-0.5 shrink-0">
                            <input
                                type="checkbox"
                                required
                                checked={termsAccepted}
                                onChange={(e) => setTermsAccepted(e.target.checked)}
                                className="peer w-4 h-4 rounded border border-zinc-300 bg-white/80 focus:ring-2 focus:ring-cyan-400/30 cursor-pointer transition-colors appearance-none checked:bg-zinc-900 checked:border-zinc-900"
                            />
                            <svg className="absolute w-3 h-3 text-white pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" viewBox="0 0 14 10" fill="none">
                                <path d="M1 5L4.5 8.5L13 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                        </div>
                        <span className="text-xs text-zinc-600 leading-relaxed select-none">
                            Saya setuju dengan{" "}
                            <Link to="/terms" target="_blank" className="font-medium text-zinc-900 hover:underline underline-offset-4">
                                Syarat &amp; Ketentuan
                            </Link>{" "}
                            serta{" "}
                            <Link to="/privacy" target="_blank" className="font-medium text-zinc-900 hover:underline underline-offset-4">
                                Kebijakan Privasi
                            </Link>
                        </span>
                    </label>
                </div>

                <TurnstileWidget
                    onVerify={(token) => setCaptchaToken(token)}
                    onExpire={() => setCaptchaToken("")}
                    onError={() => setCaptchaToken("")}
                    resetKey={captchaResetKey}
                />

                <button
                    type="submit"
                    disabled={loading || !termsAccepted || lockoutSeconds > 0 || (turnstileActive && !captchaToken)}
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
                            <span>Daftar Sekarang</span>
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
                <GoogleSignInButton redirectPath={redirectTo || "/builder"} label="Daftar dengan Google" />
            </div>
        </PortalAuthLayout>
    );
}
