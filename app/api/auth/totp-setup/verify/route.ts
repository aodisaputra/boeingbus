import { NextResponse } from "next/server"
import { completeTotpSetup } from "@/lib/totp-setup"
import { logActivity } from "@/lib/activity-log"
import { attachAuthSessionCookie } from "@/lib/auth-session"

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const token = String(body?.token || "").trim()
  const totpToken = String(body?.totpToken || "").trim()
  const newPassword = String(body?.newPassword || "")
  const confirmPassword = String(body?.confirmPassword || "")

  if (!token) {
    return NextResponse.json({ message: "Token aktivasi tidak valid." }, { status: 400 })
  }

  const result = await completeTotpSetup({
    rawToken: token,
    totpToken,
    newPassword,
    confirmPassword,
  })

  if (!result.success) {
    return NextResponse.json({ message: result.message }, { status: 400 })
  }

  await logActivity({
    userId: result.user.id,
    action: "SECURITY",
    description: result.passwordUpdated
      ? "TOTP berhasil diaktifkan dan password diperbarui."
      : "TOTP berhasil diaktifkan ulang tanpa mengubah password.",
  })

  let response = NextResponse.json({
    message: result.message,
    autoLogin: true,
    redirectTo: "/dasbor",
  })

  try {
    await attachAuthSessionCookie(response, result.user)
  } catch (error) {
    console.error("Gagal membuat sesi otomatis setelah aktivasi TOTP:", error)
    response = NextResponse.json({
      message: `${result.message} Silakan login kembali.`,
      autoLogin: false,
      redirectTo: "/masuk",
    })
  }

  return response
}
