import { encode } from "next-auth/jwt"
import type { NextResponse } from "next/server"

const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60

export type AutoLoginUser = {
  id: string
  name: string
  fullName?: string | null
  role: string
}

export async function attachAuthSessionCookie(
  response: NextResponse,
  user: AutoLoginUser
) {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET belum dikonfigurasi.")
  }

  const token = await encode({
    token: {
      sub: user.id,
      id: user.id,
      name: user.name,
      fullName: user.fullName ?? user.name,
      role: user.role,
    },
    secret,
    maxAge: SESSION_MAX_AGE_SECONDS,
  })

  const secure =
    (process.env.NEXTAUTH_URL || "").startsWith("https://") ||
    Boolean(process.env.VERCEL)

  response.cookies.set({
    name: secure
      ? "__Secure-next-auth.session-token"
      : "next-auth.session-token",
    value: token,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    maxAge: SESSION_MAX_AGE_SECONDS,
  })

  return response
}
