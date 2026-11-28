
import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/prisma/prisma"
import { runAutoScheduleGeneration } from "@/lib/schedule-auto"

export const runtime = "nodejs"
export const maxDuration = 60

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")

  if (
    !process.env.CRON_SECRET ||
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 }
    )
  }

  try {
    const result = await runAutoScheduleGeneration()

    console.log("[schedule-auto] Selesai:", result)

    if (result.failed > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Schedule generation completed with failures",
          result,
        },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "Schedule generation completed",
      result,
    })
  } catch (error) {
    console.error("[schedule-auto] Gagal:", error)

    return NextResponse.json(
      {
        success: false,
        message: "Schedule generation failed",
      },
      { status: 500 }
    )
  } finally {
    await prisma.$disconnect().catch(() => {})
  }
}
