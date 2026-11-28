import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prisma, roleCode } from "@/prisma/prisma";
import { verifyTurnstileToken, getRequestIp } from "@/lib/turnstile";

export async function POST(_req: Request) {
  return NextResponse.json(
    { message: "Pendaftaran publik dinonaktifkan. Hubungi administrator untuk membuat akun." },
    { status: 403 }
  );

  /* Legacy signup disabled. Akun baru hanya dibuat melalui dashboard admin.
  try {
    const { email, password, name, turnstileToken } = await req.json();

    const captcha = await verifyTurnstileToken(
      turnstileToken,
      getRequestIp(req)
    );
    if (!captcha.success) {
      return NextResponse.json(
        { message: captcha.message || "Verifikasi captcha gagal." },
        { status: 400 }
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { message: "Email and password required" },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error("Email already registered");
    }
    const defaultRole = await prisma.role.findFirst({
      where: { code: roleCode.STAFF },
    });

    if (!defaultRole) {
      throw new Error("Default role not found");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name: name || email.split("@")[0],
        email,
        password: hashedPassword,
        roleId: defaultRole.id,
      },
    });

    return NextResponse.json(
      { message: "User created", user },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { message: err.message || "Signup failed" },
      { status: 400 }
    );
  }
  */
}
