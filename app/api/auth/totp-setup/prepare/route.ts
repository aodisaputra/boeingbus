import { NextResponse } from "next/server"
import { prepareTotpSetup } from "@/lib/totp-setup"

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const token = String(body?.token || "").trim()

  if (!token) {
    return NextResponse.json({ message: "Token aktivasi tidak valid." }, { status: 400 })
  }

  const result = await prepareTotpSetup(token)

  if (!result.success) {
    return NextResponse.json({ message: result.message }, { status: 400 })
  }

  return NextResponse.json({ data: result })
}
