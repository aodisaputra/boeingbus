import crypto from "crypto"
import bcrypt from "bcrypt"
import QRCode from "qrcode"
import { prisma } from "@/prisma/prisma"
import { buildTotpUri, generateTotpSecret, verifyTotpToken } from "./totp"
import { decryptTotpSecret, encryptTotpSecret } from "./totp-crypto"

export const TOTP_SETUP_TTL_HOURS = Number(
  process.env.AUTH_TOTP_SETUP_TTL_HOURS || 24
)

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export async function createTotpSetupSession(userId: string) {
  const rawToken = crypto.randomBytes(32).toString("base64url")
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(
    Date.now() + TOTP_SETUP_TTL_HOURS * 60 * 60 * 1000
  )

  await prisma.$transaction(async (tx) => {
    await tx.totpSetupSession.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    })
    await tx.totpSetupSession.create({
      data: { userId, tokenHash, expiresAt },
    })
  })

  return { token: rawToken, expiresAt }
}

export async function getTotpSetupSession(rawToken: string) {
  const session = await prisma.totpSetupSession.findUnique({
    where: { tokenHash: hashToken(rawToken.trim()) },
    include: { user: { include: { role: true } } },
  })

  if (!session || session.usedAt || session.expiresAt.getTime() <= Date.now()) {
    return null
  }

  return session
}

export async function prepareTotpSetup(rawToken: string) {
  const session = await getTotpSetupSession(rawToken)
  if (!session) {
    return { success: false as const, message: "Sesi aktivasi TOTP tidak valid atau sudah kedaluwarsa." }
  }

  const secret = generateTotpSecret()
  const uri = buildTotpUri(secret, session.user.name)
  const qrCodeDataUrl = await QRCode.toDataURL(uri, {
    width: 260,
    margin: 1,
    color: { dark: "#111827", light: "#ffffff" },
  })

  await prisma.user.update({
    where: { id: session.userId },
    data: { totpSecret: encryptTotpSecret(secret), totpEnabled: false },
  })

  return {
    success: true as const,
    secret,
    otpauthUri: uri,
    qrCodeDataUrl,
    name: session.user.fullName || session.user.name,
    expiresAt: session.expiresAt,
    mustChangePassword: session.user.mustChangePassword,
    requiresPasswordSetup: !session.user.isVerified,
  }
}

export async function completeTotpSetup({
  rawToken,
  totpToken,
  newPassword,
  confirmPassword,
}: {
  rawToken: string
  totpToken: string
  newPassword: string
  confirmPassword: string
}) {
  const session = await getTotpSetupSession(rawToken)
  if (!session) {
    return { success: false as const, message: "Sesi aktivasi TOTP tidak valid atau sudah kedaluwarsa." }
  }

  if (!/^\d{6}$/.test(totpToken)) {
    return { success: false as const, message: "Kode TOTP harus 6 digit." }
  }

  const requiresPasswordSetup = !session.user.isVerified

  if (requiresPasswordSetup) {
    if (newPassword.length < 8) {
      return { success: false as const, message: "Password baru minimal 8 karakter." }
    }

    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return {
        success: false as const,
        message: "Password baru harus mengandung huruf dan angka.",
      }
    }

    if (newPassword !== confirmPassword) {
      return { success: false as const, message: "Konfirmasi password tidak cocok." }
    }
  }

  if (!session.user.totpSecret) {
    return { success: false as const, message: "Secret TOTP belum dibuat. Muat ulang halaman." }
  }

  const valid = verifyTotpToken(
    decryptTotpSecret(session.user.totpSecret),
    totpToken,
    session.userId
  )

  if (!valid) {
    return { success: false as const, message: "Kode TOTP tidak valid atau sudah kedaluwarsa." }
  }

  const passwordHash = requiresPasswordSetup
    ? await bcrypt.hash(newPassword, 10)
    : null

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: session.userId },
      data: {
        ...(passwordHash ? { password: passwordHash } : {}),
        totpEnabled: true,
        isVerified: true,
        verifiedAt: session.user.verifiedAt || new Date(),
        ...(requiresPasswordSetup ? { mustChangePassword: false } : {}),
      },
    })
    await tx.totpSetupSession.deleteMany({
      where: { userId: session.userId },
    })
  })

  return {
    success: true as const,
    passwordUpdated: requiresPasswordSetup,
    user: {
      id: session.user.id,
      name: session.user.name,
      fullName: session.user.fullName,
      role: session.user.role.code,
    },
    message: requiresPasswordSetup
      ? "TOTP berhasil diaktifkan dan password diperbarui."
      : "TOTP berhasil diaktifkan ulang.",
  }
}

export async function resetUserTotp(userId: string) {
  return prisma.$transaction(async (tx) => {
    // Remove all activation sessions so old QR/activation links cannot be reused.
    await tx.totpSetupSession.deleteMany({ where: { userId } })

    return tx.user.update({
      where: { id: userId },
      data: {
        totpEnabled: false,
        // Rotate immediately. Clearing to null is not enough to guarantee that
        // an old authenticator QR cannot validate before a new setup starts.
        totpSecret: encryptTotpSecret(generateTotpSecret()),
      },
    })
  })
}
