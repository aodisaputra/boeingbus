"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  ShieldCheck,
  Smartphone,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { getPasswordChecks, getPasswordStrength } from "@/lib/settings-validation"
import AuthBackground from "./AuthBackground"

type PrepareResponse = {
  data?: {
    secret: string
    qrCodeDataUrl: string
    name: string
    expiresAt: string
    requiresPasswordSetup: boolean
  }
  message?: string
}

export default function SetupTotpClient({ token }: { token: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [setup, setSetup] = useState<PrepareResponse["data"] | null>(null)
  const [otp, setOtp] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!token) {
      setError("Token aktivasi tidak ditemukan.")
      setLoading(false)
      return
    }

    let active = true
    fetch("/api/auth/totp-setup/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as PrepareResponse
        if (!active) return
        if (!response.ok || !payload.data) {
          setError(payload.message || "Gagal menyiapkan TOTP.")
        } else {
          setSetup(payload.data)
        }
      })
      .catch(() => {
        if (active) setError("Gagal menyiapkan TOTP.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [token, retryKey])

  const requiresPasswordSetup = setup?.requiresPasswordSetup ?? true
  const passwordChecks = getPasswordChecks(newPassword, "", confirmPassword)
  const passwordStrength = getPasswordStrength(newPassword, "", confirmPassword)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!/^\d{6}$/.test(otp)) {
      setError("Kode TOTP harus 6 digit.")
      return
    }
    if (requiresPasswordSetup) {
      if (!passwordChecks.length) {
        setError("Password baru minimal 8 karakter.")
        return
      }
      if (!passwordChecks.letter || !passwordChecks.number) {
        setError("Password baru harus mengandung huruf dan angka.")
        return
      }
      if (newPassword !== confirmPassword) {
        setError("Konfirmasi password tidak cocok.")
        return
      }
    }

    setSaving(true)
    setError(null)
    try {
      const response = await fetch("/api/auth/totp-setup/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          totpToken: otp,
          newPassword,
          confirmPassword,
        }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(payload?.message || "Aktivasi TOTP gagal.")
        return
      }

      if (payload?.autoLogin === false) {
        setSuccess(true)
        return
      }

      router.replace(payload?.redirectTo || "/dasbor")
      router.refresh()
    } catch {
      setError("Aktivasi TOTP gagal.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
        <AuthBackground />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-gray-200 bg-white/85 p-8 text-center shadow-xl backdrop-blur-xl">
          <h1 className="mt-4 text-lg font-semibold text-gray-900">Menyiapkan Aktivasi TOTP</h1>
          <p className="mt-1 text-sm text-gray-500">
            Menyiapkan QR code, secret, dan formulir keamanan akun. Mohon tunggu sebentar.
          </p>
          <div className="mt-9 space-y-3">
            <div className="mx-auto h-40 w-40 animate-pulse rounded-2xl bg-gray-100" />
            <div className="h-10 animate-pulse rounded-xl bg-gray-100" />
            <div className="h-10 animate-pulse rounded-xl bg-gray-100" />
            <div className="h-11 animate-pulse rounded-xl bg-gray-100" />
          </div>
        </div>
      </main>
    )
  }

  if (success) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
        <AuthBackground />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-gray-200 bg-white/85 p-8 text-center shadow-xl backdrop-blur-xl">
          <CheckCircle2 className="mx-auto h-12 w-12 text-green-700" />
          <h1 className="mt-4 text-xl font-semibold text-gray-900">TOTP Berhasil Diaktifkan</h1>
          <p className="mt-2 text-sm text-gray-500">
            Akun Anda sudah terverifikasi. Login kembali menggunakan{" "}
            {requiresPasswordSetup ? "password baru" : "password saat ini"} dan kode authenticator.
          </p>
          <Link
            href="/masuk"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800"
          >
            Ke Halaman Login
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-gray-50/70 px-4 py-10">
      <AuthBackground />
      <div className="relative z-10 mx-auto max-w-2xl space-y-5">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gray-400">
                Keamanan Akun
              </p>
              <h1 className="text-xl font-semibold text-gray-900">Aktivasi TOTP</h1>
              <p className="mt-1 text-sm text-gray-500">
                {setup?.name ? `Halo ${setup.name}, ` : ""}
                pindai QR, masukkan kode 6 digit, lalu buat password baru.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
            {!setup && (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setLoading(true)
                  setRetryKey((value) => value + 1)
                }}
                className="rounded-lg border border-red-200 bg-white px-3 py-2 font-semibold text-red-700 hover:bg-red-100"
              >
                Coba Lagi
              </button>
            )}
          </div>
        )}

        {setup && (
          <form onSubmit={submit} className="space-y-5">
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-green-700" />
                <h2 className="text-sm font-semibold text-gray-900">1. Pindai QR Authenticator</h2>
              </div>
              <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
                <img
                  src={setup.qrCodeDataUrl}
                  alt="QR TOTP"
                  className="h-44 w-44 rounded-xl border border-gray-200 object-contain"
                />
                <div className="w-full min-w-0 flex-1 space-y-2">
                  <p className="text-xs text-gray-500">Atau masukkan secret manual:</p>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700">
                      {setup.secret}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(setup.secret)
                        toast.success("Secret TOTP disalin.")
                      }}
                      className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-50"
                      aria-label="Salin secret"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-400">
                    Gunakan Google Authenticator, Microsoft Authenticator, atau aplikasi TOTP lainnya.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-green-700" />
                <h2 className="text-sm font-semibold text-gray-900">
                  2. {requiresPasswordSetup ? "Verifikasi & Password Baru" : "Verifikasi TOTP"}
                </h2>
              </div>
              <div className="mt-4 space-y-4">
                {!requiresPasswordSetup && (
                  <div className="rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-xs leading-relaxed text-green-800">
                    Password akun tetap digunakan. Aktivasi ini hanya memperbarui TOTP dan mengonfirmasi password saat ini.
                  </div>
                )}
                <label className="block space-y-1.5 text-xs font-medium text-gray-700">
                  Kode TOTP 6 Digit
                  <input
                    value={otp}
                    disabled={saving}
                    onChange={(event) =>
                      setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    inputMode="numeric"
                    placeholder="000000"
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-center font-mono text-lg tracking-[0.35em] outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10"
                  />
                </label>
                {requiresPasswordSetup && (
                  <>
                <label className="block space-y-1.5 text-xs font-medium text-gray-700">
                  Password Baru
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      disabled={saving}
                      onChange={(event) => setNewPassword(event.target.value)}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 pr-12 text-sm outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 disabled:bg-gray-50 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((value) => !value)}
                      disabled={saving}
                      aria-label={showNewPassword ? "Sembunyikan password baru" : "Tampilkan password baru"}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
                <label className="block space-y-1.5 text-xs font-medium text-gray-700">
                  Konfirmasi Password Baru
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      disabled={saving}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 pr-12 text-sm outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 disabled:bg-gray-50 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((value) => !value)}
                      disabled={saving}
                      aria-label={showConfirmPassword ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                    >
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      Kekuatan Password
                    </p>
                    <p className={`text-xs font-semibold ${passwordStrength.textClassName}`}>
                      {passwordStrength.label}
                    </p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-200" aria-hidden="true">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${passwordStrength.barClassName}`}
                      style={{ width: `${Math.max(passwordStrength.percent, newPassword ? 8 : 0)}%` }}
                    />
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    {[
                      { label: "Minimal 8 karakter", valid: passwordChecks.length, required: true },
                      { label: "Huruf dan angka", valid: passwordChecks.letter && passwordChecks.number, required: true },
                      { label: "Huruf besar dan kecil", valid: passwordChecks.upper && passwordChecks.lower, required: false },
                      { label: "Simbol", valid: passwordChecks.symbol, required: false },
                      { label: "Konfirmasi cocok", valid: passwordChecks.match, required: true },
                    ].map((item) => (
                      <p
                        key={item.label}
                        className={`flex items-center gap-1.5 ${
                          item.valid ? "text-green-700" : "text-gray-500"
                        }`}
                      >
                        {item.valid ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-gray-400" />
                        )}
                        <span>{item.label}</span>
                        {!item.required && (
                          <span className="text-[9px] font-semibold uppercase tracking-wide text-gray-400">
                            Saran
                          </span>
                        )}
                      </p>
                    ))}
                  </div>
                  <p className="mt-3 text-[11px] text-gray-500">
                    Tambahkan huruf besar, simbol, atau panjang 12+ untuk keamanan lebih kuat.
                  </p>
                </div>
                  </>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                >
                  {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  {saving
                    ? "Memproses..."
                    : requiresPasswordSetup
                      ? "Aktifkan TOTP & Simpan Password"
                      : "Aktifkan Ulang TOTP"}
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </main>
  )
}
