import { NextResponse } from "next/server"
import bcrypt from "bcrypt"
import { prisma } from "@/prisma/prisma"
import { verifyTurnstileToken, getRequestIp } from "@/lib/turnstile"
import { createTotpSetupSession } from "@/lib/totp-setup"
import { logActivity } from "@/lib/activity-log"

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const username = String(body?.username || "").trim()
  const password = String(body?.password || "")

  const captcha = await verifyTurnstileToken(
    body?.turnstileToken,
    getRequestIp(req)
  )
  if (!captcha.success) {
    return NextResponse.json(
      { message: captcha.message || "Verifikasi captcha gagal." },
      { status: 400 }
    )
  }

  if (!username || !password) {
    return NextResponse.json(
      { message: "Username dan password wajib diisi." },
      { status: 400 }
    )
  }

  const user = await prisma.user.findUnique({
    where: { name: username },
    include: { role: true },
  })

  if (!user) {
    return NextResponse.json(
      { message: "Username atau password salah." },
      { status: 401 }
    )
  }

  const valid = await bcrypt.compare(password, user.password)
  if (!valid) {
    return NextResponse.json(
      { message: "Username atau password salah." },
      { status: 401 }
    )
  }

  if (user.isVerified && user.totpEnabled) {
    return NextResponse.json(
      { message: "TOTP sudah aktif. Silakan login menggunakan kode authenticator." },
      { status: 409 }
    )
  }

  const setup = await createTotpSetupSession(user.id)

  await logActivity({
    userId: user.id,
    action: "SECURITY",
    description: "Memulai aktivasi TOTP.",
  })

  return NextResponse.json({
    message: "Sesi aktivasi TOTP dibuat.",
    token: setup.token,
    expiresAt: setup.expiresAt,
  })
}
