import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/prisma/prisma";
import { logActivity } from "@/lib/activity-log";
import {
  normalizeEmail,
  normalizeFullName,
  normalizeUsername,
  validateEmail,
  validateFullName,
  validateUsername,
} from "@/lib/settings-validation";
import { normalizeIndonesianPhone } from "@/lib/phone";

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const fullName = normalizeFullName(String(body?.fullName || ""));
  const username = normalizeUsername(String(body?.username || ""));
  const rawPhone = String(body?.phoneNumber || "").trim();
  const phoneNumber = rawPhone ? normalizeIndonesianPhone(rawPhone) : null;
  const email = normalizeEmail(String(body?.email || "")) || null;

  const fullNameError = validateFullName(fullName);
  if (fullNameError) {
    return NextResponse.json({ message: fullNameError }, { status: 400 });
  }

  const usernameError = validateUsername(username);
  if (usernameError) {
    return NextResponse.json({ message: usernameError }, { status: 400 });
  }

  if (rawPhone && !phoneNumber) {
    return NextResponse.json(
      {
        message:
          "Nomor HP/WhatsApp harus menggunakan format Indonesia, misalnya 0812xxxxxxx atau +62812xxxxxxx.",
      },
      { status: 400 }
    );
  }

  const emailError = validateEmail(email || "");
  if (emailError) {
    return NextResponse.json({ message: emailError }, { status: 400 });
  }

  const usernameExisting = await prisma.user.findFirst({
    where: { name: username, NOT: { id: session.user.id } },
    select: { id: true },
  });
  if (usernameExisting) {
    return NextResponse.json(
      { message: "Username sudah digunakan oleh akun lain." },
      { status: 400 }
    );
  }

  if (email) {
    const existing = await prisma.user.findFirst({
      where: { email, NOT: { id: session.user.id } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { message: "Email sudah digunakan oleh akun lain." },
        { status: 400 }
      );
    }
  }

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: { name: username, fullName, phoneNumber, email },
    select: {
      id: true,
      name: true,
      fullName: true,
      email: true,
      phoneNumber: true,
      role: { select: { name: true, code: true } },
    },
  });

  await logActivity({
    userId: session.user.id,
    action: "UPDATE",
    description:
      username !== session.user.name
        ? `Memperbarui username dari ${session.user.name} menjadi ${username}.`
        : "Memperbarui profil akun.",
  });

  return NextResponse.json({ message: "Profil berhasil diperbarui.", data: user });
}
