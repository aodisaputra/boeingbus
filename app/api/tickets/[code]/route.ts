import { NextResponse } from "next/server";
import { prisma } from "@/prisma/prisma"
import { expireTicketsByArrival } from "@/lib/ticket"
import { HISTORY_ACTOR_SELECT } from "@/lib/history-select";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    await expireTicketsByArrival()
    const { code } = await params;

    if (!code) {
      return NextResponse.json({ message: "Kode tiket tidak valid." }, { status: 400 });
    }


    const ticket = await prisma.ticket.findUnique({
      where: { ticketCode: code.toUpperCase() },
      include: {
        booking: {
          include: {
            schedule: {
              include: {
                bus: true,
                departureCity: true,
                arrivalCity: true,
              },
            },
          },
        },
        histories: {
          include: { actor: { select: HISTORY_ACTOR_SELECT } },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ message: "Tiket tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ data: ticket }, { status: 200 });
  } catch (error: any) {
    console.error("Gagal mengambil data tiket:", error);
    return NextResponse.json(
      { message: error?.message || "Terjadi kesalahan internal saat mengambil data tiket." },
      { status: 500 }
    );
  }
}
