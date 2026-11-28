import { prisma } from "@/prisma/prisma"
import { parseSort } from "@/lib/sort"
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import bcrypt from "bcrypt"
import { authOptions } from "@/lib/auth"
import { logActivity } from "@/lib/activity-log"
import { generateRandomPassword } from "@/lib/password"

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      )
    }

    if (session.user.role !== "ADM") {
      return NextResponse.json(
        { error: "Akses hanya untuk Administrator." },
        { status: 403 }
      )
    }

    const { searchParams } = new URL(req.url)
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "10")
    const search = searchParams.get("search") || ""
    const roleId = searchParams.get("roleId") || ""
    const status = searchParams.get("status") || ""
  const { sortBy, sortDir } = parseSort(searchParams, ["createdAt"] as const, "createdAt", "desc")
    
    const skip = (page - 1) * limit

    const whereCondition: any = {
      ...(roleId ? { roleId } : {}),
      ...(status === "verified"
        ? { isVerified: true, deletionRequestedAt: null }
        : status === "unverified"
          ? { isVerified: false, deletionRequestedAt: null }
          : status === "deletion_requested"
            ? { deletionRequestedAt: { not: null } }
            : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { fullName: { contains: search } },
              { email: { contains: search } },
              { phoneNumber: { contains: search } },
            ],
          }
        : {}),
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where: whereCondition,
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          fullName: true,
          email: true,
          phoneNumber: true,
          isVerified: true,
          verifiedAt: true,
          totpEnabled: true,
          mustChangePassword: true,
          deletionRequestedAt: true,
          role: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: sortDir },
      }),
      prisma.user.count({ where: whereCondition })
    ])

    return NextResponse.json({
      data: users,
      total,
    })
  } catch (err) {
    console.error("API Error:", err)
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (session.user.role !== "ADM") {
    return NextResponse.json({ message: "Akses hanya untuk Administrator." }, { status: 403 })
  }

  try {
    const body = await req.json()
    const name = String(body?.name || "").trim()
    const roleId = String(body?.roleId || "")

    if (!name || !roleId) {
      return NextResponse.json(
        { message: "Nama user dan role wajib diisi." },
        { status: 400 }
      )
    }

    const role = await prisma.role.findUnique({ where: { id: roleId } })
    if (!role) {
      return NextResponse.json({ message: "Role tidak ditemukan." }, { status: 404 })
    }

    if (role.code === "ADM") {
      return NextResponse.json(
        { message: "Role Administrator tidak dapat dibuat dari halaman ini." },
        { status: 403 }
      )
    }

    const duplicate = await prisma.user.findUnique({
      where: { name },
      select: { name: true },
    })

    if (duplicate) {
      return NextResponse.json(
        { message: "Username sudah digunakan." },
        { status: 409 }
      )
    }

    const generatedPassword = generateRandomPassword()

    const hashedPassword = await bcrypt.hash(generatedPassword, 10)
    const user = await prisma.user.create({
      data: {
        name,
        fullName: name,
        email: null,
        phoneNumber: null,
        password: hashedPassword,
        roleId,
        isVerified: false,
        verifiedAt: null,
        mustChangePassword: true,
      },
      select: {
        id: true,
        name: true,
        fullName: true,
        email: true,
        phoneNumber: true,
        isVerified: true,
        totpEnabled: true,
        mustChangePassword: true,
        deletionRequestedAt: true,
        role: { select: { id: true, name: true, code: true } },
      },
    })

    await logActivity({
      userId: session.user.id,
      action: "CREATE",
      description: `Membuat user ${user.name} (${role.name}).`,
    })

    return NextResponse.json(
      {
        message: "User berhasil dibuat. Berikan password sementara kepada user.",
        data: user,
        generatedPassword,
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error("Gagal membuat user:", error)
    return NextResponse.json(
      { message: error?.message || "Gagal membuat user." },
      { status: 500 }
    )
  }
}