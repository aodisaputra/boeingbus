import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcrypt";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/prisma/prisma";
import { logActivity } from "@/lib/activity-log";
import { validatePasswordForm } from "@/lib/settings-validation";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const currentPassword = String(body?.currentPassword || "");
  const newPassword = String(body?.newPassword || "");
  const confirmPassword = String(body?.confirmPassword || "");

  const passwordError = validatePasswordForm(
    currentPassword,
    newPassword,
    confirmPassword
  );

  if (passwordError) {
    return NextResponse.json({ message: passwordError }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { password: true },
  });

  if (!user) {
    return NextResponse.json({ message: "User tidak ditemukan." }, { status: 404 });
  }

  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) {
    return NextResponse.json(
      { message: "Password lama tidak sesuai." },
      { status: 400 }
    );
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: { password: await bcrypt.hash(newPassword, 10) },
  });

  await logActivity({
    userId: session.user.id,
    action: "ACCOUNT",
    description: "Memperbarui password akun.",
  });

  return NextResponse.json({ message: "Password berhasil diperbarui." });
}
