import { prisma, bookingStatus } from "@/prisma/prisma";
import { expireTicketsByArrival } from "@/lib/ticket";
import { gatewayActor, systemActor } from "@/lib/audit-actor";
import { HISTORY_ACTOR_SELECT } from "@/lib/history-select";
import { NextResponse } from "next/server";
import { getMidtransStatus, settleBookingPayment } from "@/lib/midtrans";
import { generateTicketsForBooking } from "@/lib/ticket";
import { backfillBookingHistories } from "@/lib/booking-history";
import { createBookingAccessToken, verifyBookingAccessToken } from "@/lib/booking-access";
import { verifyTurnstileToken, getRequestIp } from "@/lib/turnstile";
import { buildWhatsAppUrl } from "@/utils/whatsapp";
import { deleteExpiredBookingById } from "@/lib/booking-state";

const STATIC_QRIS_IMAGE =
  process.env.NEXT_PUBLIC_STATIC_QRIS_IMAGE || "/assets/images/qris_payment.jpeg";

const bookingInclude = {
  schedule: {
    select: {
      id: true,
      departureTime: true,
      arrivalTime: true,
      price: true,
      seat_available: true,
      isActive: true,
      availabilityStatus: true,
      departureCity: { select: { name: true } },
      arrivalCity: { select: { name: true } },
      bus: {
        select: {
          name: true,
        },
      },
    },
  },
  passengers: { orderBy: { passengerIndex: "asc" as const } },
  tickets: {
    include: {
      passenger: true,
      histories: { include: { actor: { select: HISTORY_ACTOR_SELECT } }, orderBy: { createdAt: "desc" as const } },
    },
    orderBy: { passengerIndex: "asc" as const },
  },
  histories: {
    include: { actor: { select: HISTORY_ACTOR_SELECT } },
    orderBy: { createdAt: "desc" as const },
  },
};

function formatRupiah(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(value);
}

function buildManualPaymentInfo(booking: any) {
  const operatorPhone = process.env.NEXT_PUBLIC_OPERATOR_WHATSAPP || null;

  const departure = booking.schedule?.departureTime
    ? new Date(booking.schedule.departureTime).toLocaleString("id-ID", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Makassar",
      })
    : "-";

  const message = [
    "Halo Operator BoeingBus, saya ingin konfirmasi pemesanan tiket.",
    `Kode Booking: ${booking.bookingCode}`,
    `Nama Pemesan: ${booking.name}`,
    `Rute: ${booking.schedule?.departureCity?.name ?? "-"} -> ${booking.schedule?.arrivalCity?.name ?? "-"}`,
    `Keberangkatan: ${departure} WITA`,
    `Jumlah Penumpang: ${booking.totalPeople} orang`,
    `Total Pembayaran: ${formatRupiah(booking.totalPrice)}`,
    "Saya akan melakukan pembayaran melalui QRIS statis yang disediakan. Mohon dibantu konfirmasinya.",
  ].join("\n");

  return {
    mode: "manual",
    status: booking.status,
    amount: booking.totalPrice,
    qrisImageUrl: STATIC_QRIS_IMAGE,
    expiresAt: booking.expiredAt,
    reasonCode: null,
    reasonNote: booking.statusNote,
    operator: {
      name: process.env.NEXT_PUBLIC_OPERATOR_NAME || "BoeingBus",
      phoneNumber: operatorPhone,
      whatsappUrl: buildWhatsAppUrl(operatorPhone, message),
    },
  };
}

export async function POST(req: Request) {
  try {
    const { bookingCode, turnstileToken, accessToken } = await req.json();

    if (!bookingCode?.trim()) {
      return NextResponse.json({ message: "Masukkan Kode Booking Anda terlebih dahulu." }, { status: 400 });
    }

    const code = bookingCode.trim().toUpperCase();

    // Lookup awal wajib captcha. Polling/refresh dapat memakai access token.
    if (!verifyBookingAccessToken(accessToken, code)) {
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
    }

    let booking: any = await prisma.booking.findUnique({
      where: { bookingCode: code },
      include: bookingInclude,
    });

    if (!booking) {
      return NextResponse.json({ message: "Data tiket tidak ditemukan." }, { status: 404 });
    }

    await expireTicketsByArrival(booking.id)

    if (
      booking.expiredAt &&
      new Date(booking.expiredAt).getTime() <= Date.now() &&
      [bookingStatus.WAITING, bookingStatus.CONFIRMED, bookingStatus.PENDING].includes(
        booking.status
      )
    ) {
      const deleted = await deleteExpiredBookingById(booking.id);
      if (deleted) {
        return NextResponse.json(
          {
            message:
              "Pemesanan telah dihapus karena melewati batas waktu konfirmasi/pembayaran.",
          },
          { status: 404 }
        );
      }
    }

    if (
      booking.status === bookingStatus.PENDING ||
      booking.status === bookingStatus.CONFIRMED
    ) {
      if (booking.paymentMethod !== "QRIS_STATIC") {
        const midtransData = await getMidtransStatus(code);
        if (
          midtransData &&
          (midtransData.transaction_status === "settlement" ||
            (midtransData.transaction_status === "capture" && midtransData.fraud_status === "accept"))
        ) {
          const settleRes = await settleBookingPayment({
            orderId: booking.bookingCode,
            grossAmount: Number(midtransData.gross_amount || booking.totalPrice),
            transactionId: midtransData.transaction_id,
            paymentMethod: "QRIS",
          });

          if (!settleRes.success) {
            return NextResponse.json(
              { message: settleRes.message || "Gagal memproses pembayaran tiket." },
              { status: 400 }
            );
          }
        } else if (midtransData && midtransData.transaction_status === "expire") {
          const deleted = await deleteExpiredBookingById(booking.id, true);
          if (deleted) {
            return NextResponse.json(
              { message: "Pemesanan telah dihapus karena pembayaran kedaluwarsa." },
              { status: 404 }
            );
          }
        }
      }

      booking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: bookingInclude,
      });
    }

    if (!booking) {
      return NextResponse.json({ message: "Data tiket tidak ditemukan." }, { status: 404 });
    }

    await expireTicketsByArrival(booking.id)

    // Pastikan tiket telah digenerate jika booking sudah lunas.
    if (
      booking.status === bookingStatus.PAID &&
      (!booking.tickets || booking.tickets.length === 0)
    ) {
      await generateTicketsForBooking({
        bookingId: booking.id,
        actor: systemActor(),
      });

      booking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: bookingInclude,
      });
    }

    // Pastikan riwayat status booking tersedia
    if (!booking.histories || booking.histories.length === 0) {
      await backfillBookingHistories(booking);
      booking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: bookingInclude,
      });
    }

    const payment =
      ["WAITING", "CONFIRMED", "PENDING"].includes(booking.status) &&
      booking.paymentMethod === "QRIS_STATIC"
        ? buildManualPaymentInfo(booking)
        : null;

    return NextResponse.json(
      {
        message: "Status tiket berhasil diambil.",
        data: booking,
        payment,
        accessToken: createBookingAccessToken(booking.bookingCode),
      },
      { status: 200 }
    );
  } catch (err: any) {
    console.error("Gagal memeriksa status pemesanan:", err);
    return NextResponse.json(
      { message: err?.message || "Terjadi kesalahan saat memeriksa status tiket." },
      { status: 500 }
    );
  }
}
