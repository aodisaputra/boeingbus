"use client"

import { useMemo, useState } from "react"
import { useSession } from "next-auth/react"
import api from "@/lib/axios"
import { toast } from "sonner"
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  UserRound,
  XCircle,
} from "lucide-react"
import ConfirmDialog from "./ConfirmDialog"
import SettingsCard from "./SettingsCard"
import { Button } from "@/components/shadcn/button"
import { Input } from "@/components/shadcn/input"
import { Label } from "@/components/shadcn/label"
import { formatIndonesianPhoneInput, normalizeIndonesianPhone } from "@/lib/phone"
import {
  formatEmailInput,
  formatFullNameInput,
  formatUsernameInput,
  getPasswordChecks,
  getPasswordStrength,
  normalizeEmail,
  normalizeFullName,
  normalizeUsername,
  validateEmail,
  validateFullName,
  validatePasswordForm,
  validatePhone,
  validateUsername,
} from "@/lib/settings-validation"

function FieldMessage({
  error,
  hint,
}: {
  error?: string | null
  hint?: string
}) {
  if (error) {
    return <p className="text-[11px] font-medium text-red-600">{error}</p>
  }
  if (hint) {
    return <p className="text-[11px] text-gray-500">{hint}</p>
  }
  return null
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  visible,
  onToggle,
  autoComplete,
  error,
  hint,
  disabled,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  visible: boolean
  onToggle: () => void
  autoComplete: string
  error?: string | null
  hint?: string
  disabled?: boolean
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          className={error ? "border-red-300 pr-11 focus:border-red-500 focus:ring-red-500/10" : "pr-11"}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
          disabled={disabled}
          className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <FieldMessage error={error} hint={hint} />
    </div>
  )
}

export default function AccountSettings({
  initialFullName,
  initialPhone,
  username,
  email,
  roleName,
  section = "all",
}: {
  userId: string
  initialFullName: string
  initialPhone: string | null
  username: string
  email: string | null
  roleName: string
  section?: "all" | "profile" | "password"
}) {
  const { update: updateSession } = useSession()
  const [fullName, setFullName] = useState(initialFullName)
  const [phoneNumber, setPhoneNumber] = useState(
    initialPhone ? formatIndonesianPhoneInput(initialPhone) : ""
  )
  const [emailValue, setEmailValue] = useState(email || "")
  const [usernameValue, setUsernameValue] = useState(username)
  const [savingProfile, setSavingProfile] = useState(false)
  const [attemptedProfile, setAttemptedProfile] = useState(false)
  const [touchedProfile, setTouchedProfile] = useState<Record<string, boolean>>({})

  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordConfirmOpen, setPasswordConfirmOpen] = useState(false)
  const [attemptedPassword, setAttemptedPassword] = useState(false)

  const profileErrors = useMemo(
    () => ({
      fullName: validateFullName(fullName),
      username: validateUsername(usernameValue),
      email: validateEmail(emailValue),
      phone: validatePhone(phoneNumber),
    }),
    [fullName, usernameValue, emailValue, phoneNumber]
  )

  const passwordChecks = useMemo(
    () => getPasswordChecks(newPassword, currentPassword, confirmPassword),
    [newPassword, currentPassword, confirmPassword]
  )

  const passwordError = useMemo(
    () => validatePasswordForm(currentPassword, newPassword, confirmPassword),
    [currentPassword, newPassword, confirmPassword]
  )

  const passwordStrength = useMemo(
    () => getPasswordStrength(newPassword, currentPassword, confirmPassword),
    [newPassword, currentPassword, confirmPassword]
  )

  function showProfileError(field: "fullName" | "username" | "email" | "phone") {
    return attemptedProfile || touchedProfile[field]
      ? profileErrors[field]
      : null
  }

  async function saveProfile() {
    setAttemptedProfile(true)
    const error =
      profileErrors.fullName ||
      profileErrors.username ||
      profileErrors.email ||
      profileErrors.phone

    if (error) {
      toast.error(error)
      return
    }

    setSavingProfile(true)
    try {
      await api.patch("/api/settings/profile", {
        fullName: normalizeFullName(fullName),
        username: normalizeUsername(usernameValue),
        phoneNumber: normalizeIndonesianPhone(phoneNumber) || "",
        email: normalizeEmail(emailValue),
      })
      await updateSession({
        name: normalizeUsername(usernameValue),
        fullName: normalizeFullName(fullName),
        email: normalizeEmail(emailValue),
      })
      toast.success("Profil berhasil diperbarui.")
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Gagal memperbarui profil.")
    } finally {
      setSavingProfile(false)
    }
  }

  function requestPasswordReset() {
    setAttemptedPassword(true)
    if (passwordError) {
      toast.error(passwordError)
      return
    }
    setPasswordConfirmOpen(true)
  }

  async function savePassword() {
    setAttemptedPassword(true)
    if (passwordError) {
      toast.error(passwordError)
      return
    }

    setSavingPassword(true)
    try {
      await api.post("/api/settings/password", {
        currentPassword,
        newPassword,
        confirmPassword,
      })
      toast.success("Password berhasil diperbarui.")
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setAttemptedPassword(false)
      setPasswordConfirmOpen(false)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Gagal memperbarui password.")
    } finally {
      setSavingPassword(false)
    }
  }

  const currentPasswordError =
    attemptedPassword && !currentPassword ? "Password lama wajib diisi." : null
  const newPasswordError =
    attemptedPassword && !newPassword
      ? "Password baru wajib diisi."
      : attemptedPassword && passwordError && newPassword
        ? passwordError
        : null
  const confirmPasswordError =
    attemptedPassword && !confirmPassword
      ? "Konfirmasi password wajib diisi."
      : attemptedPassword && confirmPassword && newPassword !== confirmPassword
        ? "Konfirmasi password tidak cocok."
        : null

  return (
    <div className="space-y-5">
      {(section === "all" || section === "profile") && (
        <SettingsCard
          icon={<UserRound className="h-5 w-5" />}
          title="Profil Akun"
          description="Perbarui nama tampilan, username, email, dan nomor HP. Role tidak dapat diubah."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="settings-fullname">Nama Lengkap</Label>
              <Input
                id="settings-fullname"
                value={fullName}
                onChange={(event) => setFullName(formatFullNameInput(event.target.value))}
                onBlur={() => setTouchedProfile((prev) => ({ ...prev, fullName: true }))}
                placeholder="Nama lengkap"
                aria-invalid={showProfileError("fullName") ? true : undefined}
                className={showProfileError("fullName") ? "border-red-300 focus:border-red-500 focus:ring-red-500/10" : ""}
              />
              <FieldMessage
                error={showProfileError("fullName")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-phone">Nomor HP / WhatsApp</Label>
              <Input
                id="settings-phone"
                type="tel"
                value={phoneNumber}
                onChange={(event) =>
                  setPhoneNumber(formatIndonesianPhoneInput(event.target.value))
                }
                onBlur={() => setTouchedProfile((prev) => ({ ...prev, phone: true }))}
                placeholder="0812xxxxxxx"
                aria-invalid={showProfileError("phone") ? true : undefined}
                className={showProfileError("phone") ? "border-red-300 focus:border-red-500 focus:ring-red-500/10" : ""}
              />
              <FieldMessage
                error={showProfileError("phone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-email">Email</Label>
              <Input
                id="settings-email"
                type="email"
                value={emailValue}
                onChange={(event) => setEmailValue(formatEmailInput(event.target.value))}
                onBlur={() => setTouchedProfile((prev) => ({ ...prev, email: true }))}
                placeholder="nama@email.com"
                aria-invalid={showProfileError("email") ? true : undefined}
                className={showProfileError("email") ? "border-red-300 focus:border-red-500 focus:ring-red-500/10" : ""}
              />
              <FieldMessage
                error={showProfileError("email")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-username">Username</Label>
              <Input
                id="settings-username"
                value={usernameValue}
                onChange={(event) =>
                  setUsernameValue(formatUsernameInput(event.target.value))
                }
                onBlur={() => setTouchedProfile((prev) => ({ ...prev, username: true }))}
                placeholder="username"
                autoComplete="username"
                aria-invalid={showProfileError("username") ? true : undefined}
                className={showProfileError("username") ? "border-red-300 focus:border-red-500 focus:ring-red-500/10" : ""}
              />
              <FieldMessage
                error={showProfileError("username")}
                hint="3–32 karakter. Huruf kecil, angka, titik, underscore, atau hyphen."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-role">Role</Label>
              <Input id="settings-role" value={roleName} disabled />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4">
            <Button onClick={saveProfile} loading={savingProfile}>
              <Save className="h-4 w-4" />
              Simpan Profil
            </Button>
          </div>
        </SettingsCard>
      )}

      {(section === "all" || section === "password") && (
        <>
          <SettingsCard
            icon={<KeyRound className="h-5 w-5" />}
            title="Reset Password"
            description="Masukkan password lama untuk mengonfirmasi perubahan password akun."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <PasswordField
                id="settings-current-password"
                label="Password Lama"
                value={currentPassword}
                onChange={setCurrentPassword}
                visible={showCurrentPassword}
                onToggle={() => setShowCurrentPassword((value) => !value)}
                autoComplete="current-password"
                error={currentPasswordError}
                disabled={savingPassword}
              />
              <PasswordField
                id="settings-new-password"
                label="Password Baru"
                value={newPassword}
                onChange={setNewPassword}
                visible={showNewPassword}
                onToggle={() => setShowNewPassword((value) => !value)}
                autoComplete="new-password"
                error={newPasswordError}
                hint="Minimal 8 karakter."
                disabled={savingPassword}
              />
              <PasswordField
                id="settings-confirm-password"
                label="Konfirmasi Password Baru"
                value={confirmPassword}
                onChange={setConfirmPassword}
                visible={showConfirmPassword}
                onToggle={() => setShowConfirmPassword((value) => !value)}
                autoComplete="new-password"
                error={confirmPasswordError}
                disabled={savingPassword}
              />
            </div>

            <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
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
                  { label: "Berbeda dari password lama", valid: passwordChecks.different, required: true },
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

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
              <p className="text-[11px] text-gray-500" aria-live="polite">
                {savingPassword
                  ? "Memverifikasi password lama dan menyimpan password baru..."
                  : "Gunakan kombinasi huruf dan angka yang mudah Anda ingat."}
              </p>
              <Button onClick={requestPasswordReset} loading={savingPassword}>
                <KeyRound className="h-4 w-4" />
                {savingPassword ? "Menyimpan Password..." : "Reset Password"}
              </Button>
            </div>
          </SettingsCard>

          <ConfirmDialog
            open={passwordConfirmOpen}
            onClose={() => {
              if (!savingPassword) setPasswordConfirmOpen(false)
            }}
            onConfirm={savePassword}
            title="Reset Password?"
            description="Password akun akan diganti. Pastikan password baru sudah benar sebelum melanjutkan."
            confirmLabel="Reset Password"
            busy={savingPassword}
            busyLabel="Menyimpan password..."
            tone="primary"
          />
        </>
      )}
    </div>
  )
}
