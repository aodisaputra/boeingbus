/**
 * app/api/auth/2fa/verify/route.ts
 * ─────────────────────────────────────────────
 * POST  → Confirm a TOTP token during 2FA setup.
 *         Body: { token: string }
 *
 *         • If valid → sets totpEnabled = true in the database.
 *         • If invalid → returns 400.
 *
 * This endpoint requires an active session (user must already be logged in
 * or be completing the initial enable-2FA flow from their dashboard).
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/prisma/prisma";
import { verifyTotpToken } from "@/lib/totp";
import { decryptTotpSecret } from "@/lib/totp-crypto";
import { logActivity } from "@/lib/activity-log";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const token = String(body?.token ?? "").trim();

  if (!token || token.length !== 6) {
    return NextResponse.json(
      { message: "Kode OTP harus 6 digit." },
      { status: 400 }
    );
  }

  // Fetch user with their pending secret
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, totpSecret: true, totpEnabled: true },
  });

  if (!user?.totpSecret) {
    return NextResponse.json(
      { message: "Tidak ada secret TOTP yang tersimpan. Lakukan setup ulang." },
      { status: 400 }
    );
  }

  if (user.totpEnabled) {
    return NextResponse.json(
      { message: "2FA sudah aktif." },
      { status: 400 }
    );
  }

  const isValid = verifyTotpToken(
    decryptTotpSecret(user.totpSecret),
    token,
    user.id
  );

  if (!isValid) {
    return NextResponse.json(
      { message: "Kode OTP tidak valid atau sudah kedaluwarsa. Coba lagi." },
      { status: 400 }
    );
  }

  await prisma.$transaction([
    prisma.totpSetupSession.deleteMany({ where: { userId: user.id } }),
    prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: true },
    }),
  ]);

  await logActivity({
    userId: session.user.id,
    action: "SECURITY",
    description: "Mengaktifkan autentikasi dua faktor.",
  });

  return NextResponse.json(
    { message: "Autentikasi dua faktor berhasil diaktifkan." },
    { status: 200 }
  );
}
