"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  ShieldCheck,
  ShieldOff,
  ShieldAlert,
  Smartphone,
  KeyRound,
  LoaderCircle,
  CheckCircle2,
  Copy,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ConfirmDialog from "./ConfirmDialog";
import { Button } from "@/components/shadcn/button";
import { Badge } from "@/components/shadcn/badge";

/* ── Types ───────────────────────────────────────────────────────────────── */
type Panel = "idle" | "setup";

interface SetupData {
  secret: string;
  qrCodeDataUrl: string;
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

/** Animated 6-box OTP input */
function OtpInput({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  disabled: boolean;
}) {
  const refs: (HTMLInputElement | null)[] = Array(6).fill(null);

  function handleInput(i: number, raw: string) {
    const d = raw.replace(/\D/g, "").slice(-1);
    const next = [...value];
    next[i] = d;
    onChange(next);
    if (d && i < 5) refs[i + 1]?.focus();
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace") {
      if (value[i]) {
        const next = [...value];
        next[i] = "";
        onChange(next);
      } else if (i > 0) refs[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) refs[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < 5) refs[i + 1]?.focus();
  }

  function handlePaste(e: React.ClipboardEvent) {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    const next = Array(6).fill("");
    pasted.split("").forEach((d, i) => { next[i] = d; });
    onChange(next);
    refs[Math.min(pasted.length, 5)]?.focus();
  }

  return (
    <div className="flex gap-2 justify-center" onPaste={handlePaste}>
      {value.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs[i] = el; }}
          id={`2fa-otp-${i}`}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          disabled={disabled}
          onChange={(e) => handleInput(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          aria-label={`Digit ${i + 1}`}
          className="w-11 text-center text-xl font-bold rounded-xl border-2 border-gray-200 bg-white text-gray-900 outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10 transition-all disabled:opacity-50 caret-transparent"
          style={{ height: "3.25rem" }}
        />
      ))}
    </div>
  );
}

/* ── Main Component ─────────────────────────────────────────────────────── */
export default function TwoFactorSettings() {
  const [totpEnabled, setTotpEnabled] = useState<boolean | null>(null);
  const [panel, setPanel] = useState<Panel>("idle");
  const [loading, setLoading] = useState(false);
  const [otp, setOtp] = useState<string[]>(Array(6).fill(""));
  const [setupData, setSetupData] = useState<SetupData | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const otpValue = otp.join("");
  const isOtpComplete = /^\d{6}$/.test(otpValue);

  /* Fetch current 2FA status */
  const fetchStatus = useCallback(async () => {
    try {
      const { data } = await axios.get<{ totpEnabled: boolean }>("/api/auth/2fa/status");
      setTotpEnabled(data.totpEnabled);
    } catch {
      setTotpEnabled(false);
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  /* ── Setup Flow ─────────────────────────────────────────────────────── */
  async function startSetup() {
    setLoading(true);
    setOtp(Array(6).fill(""));
    try {
      const { data } = await axios.post<SetupData & { secret: string }>("/api/auth/2fa/setup");
      setSetupData({ secret: data.secret, qrCodeDataUrl: data.qrCodeDataUrl });
      setPanel("setup");
    } catch {
      toast.error("Gagal memulai setup 2FA. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  async function confirmSetup() {
    if (!isOtpComplete) return;
    setLoading(true);
    try {
      await axios.post("/api/auth/2fa/verify", { token: otpValue });
      toast.success("Autentikasi dua faktor berhasil diaktifkan! 🎉");
      setTotpEnabled(true);
      setPanel("idle");
      setSetupData(null);
    } catch (err: unknown) {
      const msg =
        axios.isAxiosError(err)
          ? err.response?.data?.message
          : undefined;
      toast.error(msg || "Kode OTP tidak valid. Coba lagi.");
      setOtp(Array(6).fill(""));
    } finally {
      setLoading(false);
    }
  }

  function cancelPanel() {
    setPanel("idle");
    setOtp(Array(6).fill(""));
    setSetupData(null);
  }

  function copySecret() {
    if (!setupData?.secret) return;
    navigator.clipboard.writeText(setupData.secret).then(() => {
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 1800);
    });
  }

  /* ── Render ──────────────────────────────────────────────────────────── */
  if (totpEnabled === null) {
    return (
      <div
        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 animate-pulse rounded-xl bg-gray-100" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-4 w-52 max-w-full animate-pulse rounded bg-gray-100" />
            <div className="h-3 w-72 max-w-full animate-pulse rounded bg-gray-100" />
            <div className="h-5 w-24 animate-pulse rounded-full bg-gray-100" />
          </div>
        </div>
        <p className="mt-4 text-[11px] font-medium text-gray-500">
          Memeriksa status autentikasi dua faktor...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 2FA Status Card */}
      <div
        className="rounded-2xl border border-gray-200 bg-white shadow-sm overflow-hidden"
        aria-busy={loading}
      >
        {/* Card header */}
        <div className="px-6 py-5 flex items-center gap-4">
          <span
            className={`flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl ${
              totpEnabled
                ? "bg-green-50 border border-green-200"
                : "bg-gray-50 border border-gray-200"
            }`}
          >
            {totpEnabled ? (
              <ShieldCheck className="w-6 h-6 text-green-600" />
            ) : (
              <ShieldOff className="w-6 h-6 text-gray-400" />
            )}
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-gray-900">
                Autentikasi Dua Faktor (2FA)
              </h2>
              <Badge
                variant="outline"
                className={
                  totpEnabled
                    ? "border-green-200 bg-green-50 text-green-700"
                    : "border-gray-200 bg-gray-50 text-gray-600"
                }
              >
                {totpEnabled ? (
                  <><CheckCircle2 className="w-3 h-3" /> Aktif</>
                ) : (
                  <><AlertCircle className="w-3 h-3" /> Tidak Aktif</>
                )}
              </Badge>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              {totpEnabled
                ? "Akun Anda dilindungi dengan TOTP melalui aplikasi authenticator."
                : "Aktifkan TOTP untuk lapisan keamanan tambahan saat login."}
            </p>
          </div>
          {/* Action button (idle state) */}
          {panel === "idle" && !totpEnabled && (
            <Button
              id="btn-enable-2fa"
              type="button"
              size="sm"
              onClick={startSetup}
              loading={loading}
              className="flex-shrink-0"
            >
              {loading ? "Memeriksa..." : "Aktifkan"}
            </Button>
          )}
        </div>

        {/* Expandable Panels */}
        <AnimatePresence>
          {/* ── Setup Panel ────────────────────────────────────────────── */}
          {panel === "setup" && setupData && (
            <motion.div
              key="setup-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="px-6 pb-6 border-t border-gray-100 pt-5 space-y-5">
                {/* Step badges */}
                <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                  <Smartphone className="w-4 h-4 text-green-600" />
                  <span>Ikuti langkah berikut untuk mengaktifkan 2FA</span>
                </div>

                {/* Step 1 – QR Code */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-gray-700">
                    1. Pindai QR code dengan aplikasi authenticator Anda
                  </p>
                  <div className="flex gap-4 items-start flex-wrap">
                    <div className="rounded-xl border border-gray-200 p-2 bg-white shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={setupData.qrCodeDataUrl}
                        alt="QR Code TOTP"
                        width={160}
                        height={160}
                        className="rounded-lg"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-[11px] text-gray-500">
                        Atau masukkan secret key ini secara manual:
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 min-w-0 text-[11px] font-mono bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700 truncate">
                          {setupData.secret}
                        </code>
                        <button
                          id="btn-copy-secret"
                          type="button"
                          onClick={copySecret}
                          className="shrink-0 p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 transition text-gray-500 hover:text-gray-800"
                          aria-label="Salin secret key"
                        >
                          {copyFeedback ? (
                            <CheckCircle2 className="w-4 h-4 text-green-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      <div className="flex flex-col gap-1">
                        <p className="text-[11px] text-gray-400">Kompatibel dengan:</p>
                        <div className="flex flex-wrap gap-1.5">
                          {["Google Authenticator", "Microsoft Authenticator", "Authy"].map((app) => (
                            <span key={app} className="text-[10px] px-2 py-0.5 rounded-full bg-green-50 border border-green-200/60 text-green-700 font-medium">
                              {app}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 2 – Verify */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-gray-700">
                    2. Masukkan kode 6 digit dari aplikasi untuk mengkonfirmasi
                  </p>
                  <OtpInput value={otp} onChange={setOtp} disabled={loading} />
                </div>

                <p className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500" aria-live="polite">
                  {loading && <LoaderCircle className="h-3.5 w-3.5 animate-spin text-green-600" />}
                  {loading ? "Memverifikasi kode OTP dan mengaktifkan 2FA..." : "Masukkan kode OTP untuk mengaktifkan 2FA."}
                </p>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    id="btn-confirm-setup-2fa"
                    onClick={confirmSetup}
                    loading={loading}
                    disabled={!isOtpComplete}
                    size="sm"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {loading ? "Memverifikasi..." : "Aktifkan 2FA"}
                  </Button>
                  <Button
                    id="btn-regenerate-qr"
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={startSetup}
                    disabled={loading}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Buat ulang QR
                  </Button>
                  <Button
                    id="btn-cancel-setup-2fa"
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={cancelPanel}
                    disabled={loading}
                    className="ml-auto"
                  >
                    Batal
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* Info card */}
      <div className="rounded-xl border border-gray-200 bg-gray-50/60 px-5 py-4 space-y-2">
        <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
          Cara kerja 2FA pada BoeingBus
        </p>
        <ul className="text-[11px] text-gray-500 space-y-1.5 list-disc list-inside leading-relaxed">
          <li>Setiap kali login, Anda perlu memasukkan kode 6 digit yang dihasilkan oleh aplikasi authenticator.</li>
          <li>Kode baru dibuat setiap 30 detik dan hanya berlaku satu kali.</li>
          <li>Seluruh verifikasi dilakukan di server — kode tidak pernah disimpan di browser.</li>
          <li>Secret key Anda disimpan secara aman di database dan tidak dapat dilihat kembali setelah setup.</li>
        </ul>
      </div>

    </div>
  );
}
