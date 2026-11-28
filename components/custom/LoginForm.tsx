"use client";

import { useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Smartphone,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TurnstileWidget } from "@/components";
import AuthBackground from "./AuthBackground";

/* ── Types ───────────────────────────────────────────────────────────────── */
type Step = "credentials" | "totp";

type CredentialForm = {
  username: string;
  password: string;
};

/* ── Component ───────────────────────────────────────────────────────────── */
export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dasbor";

  /* Credentials step state */
  const [form, setForm] = useState<CredentialForm>({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);

  /* OTP step state */
  const [step, setStep] = useState<Step>("credentials");
  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(""));
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [needsTotpSetup, setNeedsTotpSetup] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);

  /* Shared state */
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const captchaRequired = Boolean(turnstileSiteKey);

  const isCredentialsValid =
    form.username.trim() !== "" && form.password.trim() !== "";
  const otpValue = otpDigits.join("");
  const isOtpComplete = otpValue.length === 6 && /^\d{6}$/.test(otpValue);
  const isCaptchaReady = !captchaRequired || turnstileToken !== "";

  function resetTurnstile() {
    setTurnstileToken("");
    setTurnstileReset((value) => value + 1);
  }

  /* ── Helpers ──────────────────────────────────────────────────────────── */
  function handleOtpInput(index: number, value: string) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setError(null);
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (otpDigits[index]) {
        const next = [...otpDigits];
        next[index] = "";
        setOtpDigits(next);
      } else if (index > 0) {
        otpRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpPaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length > 0) {
      const next = Array(6).fill("");
      pasted.split("").forEach((d, i) => { next[i] = d; });
      setOtpDigits(next);
      otpRefs.current[Math.min(pasted.length, 5)]?.focus();
    }
  }

  /* ── Phase 1: Submit credentials ─────────────────────────────────────── */
  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isCredentialsValid || !isCaptchaReady) return;

    setError(null);
    setLoading(true);

    const res = await signIn("credentials", {
      username: form.username.trim(),
      password: form.password,
      turnstileToken,
      redirect: false,
    });

    setLoading(false);

    if (!res) {
      setError("Terjadi kesalahan jaringan. Coba lagi.");
      return;
    }

    if (res.ok) {
      // 2FA not enabled — session created, proceed
      router.push(callbackUrl);
      router.refresh();
      return;
    }

    // NextAuth serialises the thrown Error message into res.error
    if (res.error === "TOTP_REQUIRED") {
      setOtpDigits(Array(6).fill(""));
      setNeedsTotpSetup(false);
      resetTurnstile();
      setStep("totp");
      setTimeout(() => otpRefs.current[0]?.focus(), 120);
      return;
    }

    if (res.error === "TOTP_SETUP_REQUIRED") {
      setNeedsTotpSetup(true);
      setError("Akun belum mengaktifkan TOTP. Aktifkan TOTP terlebih dahulu untuk melanjutkan.");
      resetTurnstile();
      return;
    }

    if (res.error === "TURNSTILE_REQUIRED" || res.error === "TURNSTILE_INVALID") {
      resetTurnstile();
      setError("Verifikasi captcha gagal. Silakan selesaikan captcha dan coba lagi.");
      return;
    }

    setError("Username atau password yang Anda masukkan salah.");
  }

  async function handleStartTotpSetup() {
    if (!isCaptchaReady || setupLoading) {
      setError("Selesaikan verifikasi captcha terlebih dahulu.");
      return;
    }

    setSetupLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/totp-setup/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.username.trim(),
          password: form.password,
          turnstileToken,
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok || !payload?.token) {
        setError(payload?.message || "Gagal memulai aktivasi TOTP.")
        resetTurnstile()
        return
      }
      router.push(`/aktivasi-totp?token=${encodeURIComponent(payload.token)}`)
    } catch {
      setError("Gagal memulai aktivasi TOTP.")
      resetTurnstile()
    } finally {
      setSetupLoading(false)
    }
  }

  /* ── Phase 2: Submit OTP ─────────────────────────────────────────────── */
  async function handleTotpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isOtpComplete || !isCaptchaReady) return;

    setError(null);
    setLoading(true);

    const res = await signIn("credentials", {
      username: form.username.trim(),
      password: form.password,
      totpToken: otpValue,
      turnstileToken,
      redirect: false,
    });

    setLoading(false);

    if (res?.ok) {
      router.push(callbackUrl);
      router.refresh();
      return;
    }

    // Wrong OTP — clear digits and refocus
    setOtpDigits(Array(6).fill(""));
    resetTurnstile();
    setTimeout(() => otpRefs.current[0]?.focus(), 80);

    if (res?.error === "TOTP_INVALID") {
      setError("Kode TOTP tidak valid atau sudah kedaluwarsa. Coba kode berikutnya.");
    } else if (res?.error === "TURNSTILE_REQUIRED" || res?.error === "TURNSTILE_INVALID") {
      setError("Verifikasi captcha gagal. Silakan selesaikan captcha dan coba lagi.");
    } else {
      setError("Autentikasi gagal. Silakan coba lagi.");
    }
  }

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden p-4 select-none">
      <AuthBackground />

      {/* Main Card */}
      <AnimatePresence mode="wait">
        {step === "credentials" ? (
          /* ─── Step 1: Credentials ─────────────────────────────────────── */
          <motion.div
            key="credentials"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="relative z-10 w-full max-w-[400px] rounded-2xl bg-white/85 backdrop-blur-xl p-6 sm:p-8 border border-gray-200/80 shadow-xl shadow-gray-900/5"
          >
            {/* Brand Header */}
            <div className="text-center mb-6">
              <Link href="/" className="inline-block group mb-3">
                <span className="text-2xl tracking-tight text-gray-900">
                  Boeing<span className="bg-gradient-to-tr from-green-600 to-green-900 font-bold bg-clip-text text-transparent">Bus</span>
                </span>
              </Link>
              <div className="flex justify-center mb-8">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-green-50 border border-green-200/60 text-green-800 text-[11px] font-medium tracking-wide">
                  <ShieldCheck className="w-3.5 h-3.5 text-green-700" />
                  Portal Internal Kernet &amp; Operator
                </span>
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-gray-900">
                Masuk ke Akun
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                Gunakan kredensial resmi Anda untuk melanjutkan
              </p>
            </div>

            {/* Login Form */}
            <form onSubmit={handleCredentialsSubmit} className="space-y-4">
              {/* Username */}
              <div className="space-y-1.5 text-left">
                <label className="text-xs text-gray-700">Username</label>
                <div className="relative group">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-green-700 transition-colors pointer-events-none" />
                  <input
                    id="login-username"
                    type="text"
                    value={form.username}
                    onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                    placeholder="Masukkan username"
                    required
                    disabled={loading}
                    autoComplete="username"
                    className="w-full rounded-xl border border-gray-200 bg-white/90 pl-10 pr-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 transition-all disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5 text-left">
                <label className="text-xs text-gray-700">Password</label>
                <div className="relative group">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-green-700 transition-colors pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Masukkan password"
                    required
                    disabled={loading}
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-gray-200 bg-white/90 pl-10 pr-11 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
                    tabIndex={-1}
                    aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {turnstileSiteKey && (
                <div className="flex justify-center">
                  <TurnstileWidget
                    resetKey={`credentials-${turnstileReset}`}
                    onVerify={setTurnstileToken}
                    onExpire={() => setTurnstileToken("")}
                  />
                </div>
              )}

              {/* Error */}
              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex items-center gap-2 rounded-xl bg-red-50/90 border border-red-200/80 px-3.5 py-2.5 text-xs text-red-700 font-medium"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {needsTotpSetup && (
                <button
                  type="button"
                  onClick={handleStartTotpSetup}
                  disabled={setupLoading || !isCaptchaReady}
                  className="w-full rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-semibold text-green-800 transition hover:bg-green-100 disabled:opacity-50"
                >
                  {setupLoading ? "Menyiapkan..." : "Aktifkan TOTP Sekarang"}
                </button>
              )}

              {/* Submit */}
              <button
                id="btn-login-submit"
                type="submit"
                disabled={loading || !isCredentialsValid || !isCaptchaReady}
                className="w-full mt-2 flex justify-center items-center gap-2 rounded-xl bg-gradient-to-tr from-green-600 via-green-700 to-green-900 hover:from-green-700 hover:to-green-950 py-2.5 text-sm font-semibold text-white shadow-md shadow-green-700/20 active:scale-[0.98] transition-all cursor-pointer disabled:pointer-events-none disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <LoaderCircle className="w-4 h-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <span>Masuk Sekarang</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer */}
            <div className="mt-6 pt-4 border-t border-gray-100 text-center">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 transition-colors font-medium group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                <span>Kembali ke Beranda BoeingBus</span>
              </Link>
            </div>
          </motion.div>
        ) : (
          /* ─── Step 2: TOTP OTP Input ─────────────────────────────────── */
          <motion.div
            key="totp"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="relative z-10 w-full max-w-[400px] rounded-2xl bg-white/85 backdrop-blur-xl p-6 sm:p-8 border border-gray-200/80 shadow-xl shadow-gray-900/5"
          >
            {/* Header */}
            <div className="text-center mb-7">
              <div className="flex justify-center mb-4">
                <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-green-50 to-emerald-100 border border-green-200/60 shadow-sm">
                  <Smartphone className="w-7 h-7 text-green-700" />
                </span>
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-gray-900">
                Verifikasi Dua Faktor
              </h1>
              <p className="text-xs text-gray-500 mt-2 leading-relaxed max-w-[300px] mx-auto">
                Buka aplikasi Google Authenticator atau Microsoft Authenticator dan masukkan kode 6 digit yang ditampilkan.
              </p>
            </div>

            {/* OTP Form */}
            <form onSubmit={handleTotpSubmit} className="space-y-5">
              {/* 6-digit pin input */}
              <div className="flex justify-center gap-2" onPaste={handleOtpPaste}>
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => { otpRefs.current[i] = el; }}
                    id={`otp-digit-${i}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    disabled={loading}
                    onChange={(e) => handleOtpInput(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                    aria-label={`Digit OTP ${i + 1}`}
                    className="w-11 h-13 text-center text-xl font-bold rounded-xl border-2 border-gray-200 bg-white/90 text-gray-900 outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 transition-all disabled:opacity-50 caret-transparent"
                    style={{ height: "3.25rem" }}
                  />
                ))}
              </div>

              {/* Separator with icon */}
              <div className="flex items-center gap-2 text-gray-300">
                <div className="flex-1 h-px bg-gray-100" />
                <KeyRound className="w-3.5 h-3.5 text-gray-300" />
                <div className="flex-1 h-px bg-gray-100" />
              </div>

              {turnstileSiteKey && (
                <div className="flex justify-center">
                  <TurnstileWidget
                    resetKey={`totp-${turnstileReset}`}
                    onVerify={setTurnstileToken}
                    onExpire={() => setTurnstileToken("")}
                  />
                </div>
              )}

              {/* Error */}
              <AnimatePresence mode="wait">
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex items-center gap-2 rounded-xl bg-red-50/90 border border-red-200/80 px-3.5 py-2.5 text-xs text-red-700 font-medium"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit */}
              <button
                id="btn-totp-submit"
                type="submit"
                disabled={loading || !isOtpComplete || !isCaptchaReady}
                className="w-full flex justify-center items-center gap-2 rounded-xl bg-gradient-to-tr from-green-600 via-green-700 to-green-900 hover:from-green-700 hover:to-green-950 py-2.5 text-sm font-semibold text-white shadow-md shadow-green-700/20 active:scale-[0.98] transition-all cursor-pointer disabled:pointer-events-none disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <LoaderCircle className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Verifikasi &amp; Masuk</span>
                  </>
                )}
              </button>
            </form>

            {/* Back */}
            <div className="mt-5 space-y-3 border-t border-gray-100 pt-4 text-center">
              <button
                id="btn-back-to-credentials"
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setError(null);
                  setNeedsTotpSetup(false);
                  setOtpDigits(Array(6).fill(""));
                  resetTurnstile();
                }}
                className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 transition-colors font-medium group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
                <span>Kembali &amp; ganti akun</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}