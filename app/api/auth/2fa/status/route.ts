/**
 * app/api/auth/2fa/status/route.ts
 * ─────────────────────────────────────────────
 * GET  → Returns the 2FA status for the authenticated user.
 *         Response: { totpEnabled: boolean }
 */

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/prisma/prisma";

export async function GET(_req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { totpEnabled: true },
  });

  return NextResponse.json(
    { totpEnabled: user?.totpEnabled ?? false },
    { status: 200 }
  );
}
