import { prisma } from "@/prisma/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity-log";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const isAdmin = session.user.role === "ADM";
    const isSelf = session.user.id === id;

    if (!isAdmin && !isSelf) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const rawPhone = body?.phoneNumber;

    if (rawPhone !== undefined && rawPhone !== null && typeof rawPhone !== "string") {
      return NextResponse.json(
        { message: "Nomor telepon tidak valid." },
        { status: 400 }
      );
    }

    const phoneNumber =
      typeof rawPhone === "string" && rawPhone.trim() !== ""
        ? rawPhone.trim()
        : null;

    const user = await prisma.user.update({
      where: { id },
      data: { phoneNumber },
      select: {
        id: true,
        name: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        role: { select: { id: true, name: true, code: true } },
      },
    });

    return NextResponse.json({ message: "Nomor operator diperbarui.", data: user });
  } catch (error: any) {
    console.error("Gagal memperbarui nomor pengguna:", error);
    return NextResponse.json(
      { message: error?.message || "Gagal memperbarui nomor pengguna." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  if (session.user.role !== "ADM") {
    return NextResponse.json({ message: "Akses hanya untuk Administrator." }, { status: 403 });
  }

  const { id } = await params;

  if (id === session.user.id) {
    return NextResponse.json(
      { message: "Tidak dapat menghapus akun sendiri dari halaman ini." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          scheduleAssignments: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ message: "User tidak ditemukan." }, { status: 404 });
  }

  if (user._count.scheduleAssignments > 0) {
    return NextResponse.json(
      {
        message:
          "User masih memiliki penugasan jadwal. Pindahkan data tersebut sebelum menghapus.",
      },
      { status: 400 }
    );
  }

  await prisma.user.delete({ where: { id } });

  await logActivity({
    userId: session.user.id,
    action: "DELETE",
    description: `Menghapus user ${user.name} (${user.email}).`,
  });

  return NextResponse.json({ message: "User berhasil dihapus." });
}
