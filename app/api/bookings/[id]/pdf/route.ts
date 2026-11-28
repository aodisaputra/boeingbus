import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateBookingTicketsPdf } from "@/lib/ticket-pdf";
import { verifyBookingAccessToken } from "@/lib/booking-access";
import { prisma } from "@/prisma/prisma";
import { BookingStatus } from "@/lib/generated/prisma/client";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    select: { status: true, bookingCode: true },
  });

  if (!booking) {
    return NextResponse.json({ message: "Booking tidak ditemukan." }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  const privileged = Boolean(
    session?.user?.id && ["ADM", "OPT"].includes(String(session.user.role))
  );
  const token = new URL(req.url).searchParams.get("token");

  if (
    !privileged &&
    !verifyBookingAccessToken(token, booking.bookingCode)
  ) {
    return NextResponse.json(
      { message: "Akses tiket tidak valid atau sudah kedaluwarsa." },
      { status: 401 }
    );
  }

  if (booking.status !== BookingStatus.PAID) {
    return NextResponse.json(
      { message: "Tiket PDF hanya tersedia setelah pembayaran lunas." },
      { status: 403 }
    );
  }

  const ticketId = new URL(req.url).searchParams.get("ticketId");
  const result = await generateBookingTicketsPdf(id, ticketId);

  if (!result) {
    return NextResponse.json(
      { message: "Belum ada tiket lunas yang dapat dicetak." },
      { status: 404 }
    );
  }

  const download = new URL(req.url).searchParams.get("download") === "1";
  const disposition = download ? "attachment" : "inline";

  return new NextResponse(Buffer.from(result.bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${disposition}; filename="${result.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
