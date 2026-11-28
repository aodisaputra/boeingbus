import { NextResponse } from "next/server"
import bcrypt from "bcrypt"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/prisma/prisma"
import { logActivity } from "@/lib/activity-log"
import { generateRandomPassword } from "@/lib/password"
import { generateTotpSecret } from "@/lib/totp"
import { encryptTotpSecret } from "@/lib/totp-crypto"

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }
  if (session.user.role !== "ADM") {
    return NextResponse.json(
      { message: "Akses hanya untuk Administrator." },
      { status: 403 }
    )
  }

  const { id } = await params
  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true },
  })

  if (!user) {
    return NextResponse.json({ message: "User tidak ditemukan." }, { status: 404 })
  }

  const generatedPassword = generateRandomPassword()
  const passwordHash = await bcrypt.hash(generatedPassword, 10)

  await prisma.$transaction([
    prisma.totpSetupSession.deleteMany({ where: { userId: user.id } }),
    prisma.user.update({
      where: { id: user.id },
      data: {
        password: passwordHash,
        mustChangePassword: true,
        isVerified: false,
        totpEnabled: false,
        totpSecret: encryptTotpSecret(generateTotpSecret()),
        deletionRequestedAt: null,
      },
    }),
  ])

  await logActivity({
    userId: session.user.id,
    action: "SECURITY",
    description: `Reset akun untuk user ${user.name}.`,
  })

  return NextResponse.json({
    message:
      "Akun berhasil direset. Berikan password sementara ini kepada user untuk aktivasi ulang TOTP dan pembuatan password baru.",
    generatedPassword,
  })
}
