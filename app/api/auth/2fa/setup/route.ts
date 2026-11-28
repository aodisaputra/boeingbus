/**
 * app/api/auth/2fa/setup/route.ts
 * ─────────────────────────────────────────────
 * POST  → Generate a new TOTP secret for the authenticated user.
 *         Returns { secret, otpauthUri, qrCodeDataUrl }
 *         Does NOT enable 2FA yet — the client must confirm with a valid
 *         token first via the /verify endpoint below.
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/prisma/prisma";
import { generateTotpSecret, buildTotpUri } from "@/lib/totp";
import { encryptTotpSecret } from "@/lib/totp-crypto";
import QRCode from "qrcode";

export async function POST(_req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const secret = generateTotpSecret();
  const uri = buildTotpUri(secret, session.user.name ?? session.user.id);

  await prisma.$transaction([
    prisma.totpSetupSession.deleteMany({ where: { userId: session.user.id } }),
    prisma.user.update({
      where: { id: session.user.id },
      data: { totpSecret: encryptTotpSecret(secret), totpEnabled: false },
    }),
  ]);

  // Render the QR code as a base64 data URL for the browser
  const qrCodeDataUrl = await QRCode.toDataURL(uri, {
    width: 240,
    margin: 1,
    color: { dark: "#1a1a1a", light: "#ffffff" },
  });

  return NextResponse.json(
    { secret, otpauthUri: uri, qrCodeDataUrl },
    { status: 200 }
  );
}
