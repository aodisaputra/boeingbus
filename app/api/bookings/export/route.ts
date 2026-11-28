import { prisma } from "@/prisma/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";
import { BookingStatus } from "@/lib/generated/prisma/client";
import { getReasonLabel } from "@/data/booking-reasons";
import {
  buildCsv,
  buildExportFilename,
  formatDateWITA,
  formatDateTimeWITA,
  formatTimeWITA,
  parseDateOnly,
} from "@/lib/booking-export";

type ExportBooking = {
  id: string;
  bookingCode: string;
  name: string;
  phoneNumber: string;
  totalPeople: number;
  totalPrice: number;
  status: string;
  paidAt: Date | null;
  createdAt: Date;
  cancelledAt: Date | null;
  cancelReason: string | null;
  cancelReasonCode: string | null;
  cancelReasonNote: string | null;
  refundReason: string | null;
  refundReasonCode: string | null;
  refundReasonNote: string | null;
  refundedAt: Date | null;
  paymentMethod: string | null;
  paymentRef: string | null;
  notes: string | null;
  schedule: {
    id: string;
    departureTime: Date;
    arrivalTime: Date;
    price: number;
    departureCity: { name: string };
    arrivalCity: { name: string };
    bus: {
      id: string;
      name: string;
    };
  };
};

function groupBookings(bookings: ExportBooking[]) {
  const busMap = new Map<string, any>();

  for (const booking of bookings) {
    const bus = booking.schedule.bus;
    const routeKey = `${booking.schedule.departureCity.name} -> ${booking.schedule.arrivalCity.name}`;
    const scheduleKey = booking.schedule.id;

    if (!busMap.has(bus.id)) {
      busMap.set(bus.id, {
        busId: bus.id,
        bus: bus.name,
        routes: new Map<string, any>(),
      });
    }

    const busGroup = busMap.get(bus.id);

    if (!busGroup.routes.has(routeKey)) {
      busGroup.routes.set(routeKey, {
        route: routeKey,
        departureCity: booking.schedule.departureCity.name,
        arrivalCity: booking.schedule.arrivalCity.name,
        schedules: new Map<string, any>(),
      });
    }

    const routeGroup = busGroup.routes.get(routeKey);

    if (!routeGroup.schedules.has(scheduleKey)) {
      routeGroup.schedules.set(scheduleKey, {
        scheduleId: booking.schedule.id,
        departureTime: booking.schedule.departureTime,
        arrivalTime: booking.schedule.arrivalTime,
        departureDate: formatDateWITA(booking.schedule.departureTime),
        departureTimeLabel: formatTimeWITA(booking.schedule.departureTime),
        price: booking.schedule.price,
        bookings: [] as any[],
      });
    }

    routeGroup.schedules.get(scheduleKey).bookings.push({
      id: booking.id,
      bookingCode: booking.bookingCode,
      name: booking.name,
      phoneNumber: booking.phoneNumber,
      totalPeople: booking.totalPeople,
      totalPrice: booking.totalPrice,
      status: booking.status,
      paidAt: booking.paidAt,
      paymentMethod: booking.paymentMethod,
      paymentRef: booking.paymentRef,
      notes: booking.notes,
    });
  }

  return Array.from(busMap.values()).map((busGroup) => ({
    ...busGroup,
    routes: (Array.from(busGroup.routes.values()) as any[]).map((routeGroup) => ({
      ...routeGroup,
      schedules: Array.from(routeGroup.schedules.values()),
    })),
  }));
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const role = session.user.role;
    if (role !== "ADM" && role !== "OPT") {
      return NextResponse.json(
        { message: "Akses export hanya untuk Admin dan Operator." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate")?.trim() || null;
    const endDate = searchParams.get("endDate")?.trim() || null;
    const preview = searchParams.get("preview") === "1";
    const statusesParam = searchParams.get("statuses") || "PAID";
    const requestedStatuses = statusesParam
      .split(",")
      .map((status) => status.trim())
      .filter((status): status is BookingStatus =>
        Object.values(BookingStatus).includes(status as BookingStatus)
      );
    const statuses = requestedStatuses.length > 0 ? requestedStatuses : [BookingStatus.PAID];

    let start: Date | null = null;
    let end: Date | null = null;

    try {
      if (startDate) start = parseDateOnly(startDate, false);
      if (endDate) end = parseDateOnly(endDate, true);
    } catch (error: any) {
      return NextResponse.json(
        { message: error?.message || "Tanggal tidak valid." },
        { status: 400 }
      );
    }

    if (start && end && start.getTime() > end.getTime()) {
      return NextResponse.json(
        { message: "Tanggal mulai tidak boleh lebih besar dari tanggal akhir." },
        { status: 400 }
      );
    }

    const scheduleFilter: any = {};
    if (start || end) {
      scheduleFilter.departureTime = {
        ...(start ? { gte: start } : {}),
        ...(end ? { lte: end } : {}),
      };
    }

    const where: any = {
      status: { in: statuses },
    };
    if (Object.keys(scheduleFilter).length > 0) {
      where.schedule = scheduleFilter;
    }

    const bookings = (await prisma.booking.findMany({
      where,
      include: {
        schedule: {
          include: {
            departureCity: { select: { name: true } },
            arrivalCity: { select: { name: true } },
            bus: true,
          },
        },
      },
      orderBy: [
        { schedule: { bus: { name: "asc" } } },
        { schedule: { departureCity: { name: "asc" } } },
        { schedule: { arrivalCity: { name: "asc" } } },
        { schedule: { departureTime: "asc" } },
        { name: "asc" },
      ],
    })) as unknown as ExportBooking[];

    const totalBookings = bookings.length;
    const totalPassengers = bookings.reduce(
      (sum, booking) => sum + booking.totalPeople,
      0
    );
    const totalRevenue = bookings.reduce(
      (sum, booking) => sum + booking.totalPrice,
      0
    );

    if (preview) {
      return NextResponse.json(
        {
          filters: { startDate, endDate },
          summary: { totalBookings, totalPassengers, totalRevenue },
          groups: groupBookings(bookings),
        },
        { status: 200 }
      );
    }

    const headers = [
      "No",
      "Kode Pemesanan",
      "Rute Perjalanan",
      "Unit Bis",
      "Harga Tiket",
      "Status Pemesanan",
      "Total Penumpang",
      "Total Pembayaran",
      "Tanggal Pembayaran",
      "Metode Pembayaran",
      "Tanggal Pembatalan",
      "Alasan Pembatalan",
      "Kode Alasan Pembatalan",
      "Tanggal Refund",
      "Alasan Refund",
      "Kode Alasan Refund",
    ];

    const rows = bookings.map((booking, index) => {
      const cancelled = Boolean(booking.cancelledAt);
      const cancelReason =
        cancelled
          ? booking.cancelReasonNote ||
            getReasonLabel(booking.cancelReasonCode) ||
            booking.cancelReason
          : null;
      const refundReason =
        booking.refundReasonNote ||
        getReasonLabel(booking.refundReasonCode) ||
        booking.refundReason;

      return [
        index + 1,
        booking.bookingCode,
        `${booking.schedule.departureCity.name} → ${booking.schedule.arrivalCity.name}`,
        booking.schedule.bus.name,
        booking.schedule.price,
        booking.status,
        booking.totalPeople,
        booking.totalPrice,
        formatDateTimeWITA(booking.paidAt),
        booking.paymentMethod || "-",
        formatDateTimeWITA(booking.cancelledAt),
        cancelReason || "-",
        cancelled ? booking.cancelReasonCode || "-" : "-",
        formatDateTimeWITA(booking.refundedAt),
        refundReason || "-",
        booking.refundReasonCode || "-",
      ];
    });

    const csv = buildCsv(headers, rows);
    const filename = buildExportFilename(startDate, endDate);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error: any) {
    console.error("Gagal membuat export booking:", error);
    return NextResponse.json(
      { message: error?.message || "Gagal membuat export booking." },
      { status: 500 }
    );
  }
}
