import {
  INDONESIAN_PHONE_ERROR,
  normalizeIndonesianPhone,
} from "./phone"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/
const HAS_LETTER = /[A-Za-z]/
const HAS_UPPER = /[A-Z]/
const HAS_LOWER = /[a-z]/
const HAS_NUMBER = /\d/
const HAS_SYMBOL = /[^A-Za-z0-9]/

function titleCaseWord(word: string) {
  return word
    .split("-")
    .map((part) =>
      part
        ? part.charAt(0).toLocaleUpperCase("id-ID") +
          part.slice(1).toLocaleLowerCase("id-ID")
        : part
    )
    .join("-")
}

export function formatFullNameInput(value: string) {
  const cleaned = value.replace(/\s+/g, " ").replace(/^\s+/, "")
  return cleaned
    .split(" ")
    .map(titleCaseWord)
    .join(" ")
}

export function normalizeFullName(value: string) {
  return formatFullNameInput(value).trim()
}

export function formatUsernameInput(value: string) {
  return value
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 32)
}

export function normalizeUsername(value: string) {
  return formatUsernameInput(value).trim()
}

export function validateUsername(value: string) {
  const normalized = normalizeUsername(value)
  if (!normalized) return "Username wajib diisi."
  if (normalized.length < 3) return "Username minimal 3 karakter."
  if (normalized.length > 32) return "Username maksimal 32 karakter."
  if (!USERNAME_PATTERN.test(normalized)) {
    return "Username hanya boleh berisi huruf, angka, titik, underscore, dan hyphen."
  }
  return null
}

export function formatEmailInput(value: string) {
  return value.replace(/\s+/g, "").toLowerCase()
}

export function normalizeEmail(value: string) {
  return formatEmailInput(value).trim()
}

export function validateFullName(value: string) {
  const normalized = normalizeFullName(value)
  if (!normalized) return "Nama lengkap wajib diisi."
  if (normalized.length < 2) return "Nama lengkap minimal 2 karakter."
  if (normalized.length > 100) return "Nama lengkap maksimal 100 karakter."
  return null
}

export function validateEmail(value: string) {
  const normalized = normalizeEmail(value)
  if (!normalized) return null
  if (normalized.length > 254) return "Email maksimal 254 karakter."
  if (!EMAIL_PATTERN.test(normalized)) return "Format email tidak valid."
  return null
}

export function validatePhone(value: string) {
  if (!value.trim()) return null
  if (!normalizeIndonesianPhone(value)) return INDONESIAN_PHONE_ERROR
  return null
}

export function getPasswordChecks(
  newPassword: string,
  currentPassword: string,
  confirmPassword: string
) {
  return {
    length: newPassword.length >= 8,
    letter: HAS_LETTER.test(newPassword),
    upper: HAS_UPPER.test(newPassword),
    lower: HAS_LOWER.test(newPassword),
    number: HAS_NUMBER.test(newPassword),
    symbol: HAS_SYMBOL.test(newPassword),
    different: newPassword.length > 0 && newPassword !== currentPassword,
    match:
      confirmPassword.length > 0 && newPassword === confirmPassword,
  }
}

export function validatePasswordForm(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  if (!currentPassword) return "Password lama wajib diisi."
  if (!newPassword) return "Password baru wajib diisi."
  if (!confirmPassword) return "Konfirmasi password baru wajib diisi."
  if (!HAS_LETTER.test(newPassword) || !HAS_NUMBER.test(newPassword)) {
    return "Password baru harus mengandung huruf dan angka."
  }
  if (newPassword.length < 8) return "Password baru minimal 8 karakter."
  if (newPassword === currentPassword) {
    return "Password baru tidak boleh sama dengan password lama."
  }
  if (newPassword !== confirmPassword) {
    return "Konfirmasi password baru tidak cocok."
  }
  return null
}


export function getPasswordStrength(
  newPassword: string,
  currentPassword: string,
  confirmPassword: string
) {
  if (!newPassword) {
    return {
      score: 0,
      percent: 0,
      label: "Belum diisi",
      barClassName: "bg-gray-200",
      textClassName: "text-gray-400",
    }
  }

  const checks = getPasswordChecks(
    newPassword,
    currentPassword,
    confirmPassword
  )

  let score = 0
  if (checks.length) score += 1
  if (checks.letter && checks.number) score += 1
  if (checks.upper && checks.lower) score += 1
  if (checks.symbol) score += 1
  if (newPassword.length >= 12) score += 1

  if (score <= 1) {
    return {
      score,
      percent: 20,
      label: "Sangat Lemah",
      barClassName: "bg-red-500",
      textClassName: "text-red-600",
    }
  }
  if (score === 2) {
    return {
      score,
      percent: 40,
      label: "Lemah",
      barClassName: "bg-orange-500",
      textClassName: "text-orange-600",
    }
  }
  if (score === 3) {
    return {
      score,
      percent: 60,
      label: "Sedang",
      barClassName: "bg-amber-500",
      textClassName: "text-amber-600",
    }
  }
  if (score === 4) {
    return {
      score,
      percent: 80,
      label: "Kuat",
      barClassName: "bg-green-600",
      textClassName: "text-green-700",
    }
  }
  return {
    score,
    percent: 100,
    label: "Sangat Kuat",
    barClassName: "bg-emerald-600",
    textClassName: "text-emerald-700",
  }
}
