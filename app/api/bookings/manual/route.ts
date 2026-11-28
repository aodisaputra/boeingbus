import { prisma } from "@/prisma/prisma"
import { userActor } from "@/lib/audit-actor"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import {
  BookingStatus,
  ScheduleSeatStatus,
  SeatKind,
} from "@/lib/generated/prisma/client"
import { generateBookingCode } from "@/utils/generate"
import {
  generateTicketsForBooking,
  markTicketsPaidForBooking,
} from "@/lib/ticket"
import { recordBookingHistory } from "@/lib/booking-history"
import {
  attachSeatsToBooking,
  createSeatPreferencesForBooking,
  snapshotSeatsForSchedule,
} from "@/lib/schedule-seat"
import { logActivity } from "@/lib/activity-log"
import {
  capExpiryToBookingCutoff,
  paymentExpiresAt,
  waitingExpiresAt,
} from "@/lib/booking-state"
import { isPastBookingCutoff } from "@/lib/wita-date"
import { INDONESIAN_PHONE_ERROR, normalizeIndonesianPhone } from "@/lib/phone"

// ── GET: Jadwal aktif milik operator (untuk dropdown form) ─────────────────
export async function GET(_req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const schedules = await prisma.schedule.findMany({
    where: {
      isActive: true,
      availabilityStatus: "OPEN",
    },
    orderBy: { departureTime: "asc" },
    select: {
      id: true,
      departureTime: true,
      arrivalTime: true,
      price: true,
      seat_available: true,
      departureCity: { select: { name: true } },
      arrivalCity: { select: { name: true } },
      bus: { select: { name: true } },
    },
  })

  return NextResponse.json({ data: schedules })
}

// ── POST: Buat booking manual (langsung PAID, tanpa QRIS) ──────────────────
export async function POST(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const actorName = session.user.name || "OPERATOR"

  try {
    const body = await req.json()
    const {
      scheduleId,
      passengers: rawPassengers,
      name,
      phoneNumber,
      totalPeople,
      paymentMethod = "CASH",
      paymentStatus = "PAID",
      seatIds: rawSeatIds,
      notes,
    } = body

    const fallbackCount = Math.max(1, parseInt(String(totalPeople || "1"), 10) || 1)
    const passengers = Array.isArray(rawPassengers) && rawPassengers.length > 0
      ? rawPassengers.map((passenger: any) => ({
          name: String(passenger?.name || "").trim(),
          phoneNumber: String(passenger?.phoneNumber || "").trim() || null,
        }))
      : Array.from({ length: fallbackCount }, (_, index) => ({
          name: index === 0 ? String(name || "").trim() : `${String(name || "Penumpang").trim()} ${index + 1}`,
          phoneNumber: index === 0 ? String(phoneNumber || "").trim() || null : null,
        }))

    if (
      !scheduleId ||
      passengers.length < 1 ||
      passengers.some((passenger: any) => !passenger.name) ||
      !passengers[0].phoneNumber
    ) {
      return NextResponse.json(
        { message: "Nama dan nomor HP penumpang pertama wajib diisi." },
        { status: 400 }
      )
    }

    const invalidPhone = passengers.find(
      (passenger: any) =>
        passenger.phoneNumber &&
        !normalizeIndonesianPhone(passenger.phoneNumber)
    )
    if (invalidPhone) {
      return NextResponse.json(
        { message: INDONESIAN_PHONE_ERROR },
        { status: 400 }
      )
    }

    for (const passenger of passengers) {
      passenger.phoneNumber = passenger.phoneNumber
        ? normalizeIndonesianPhone(passenger.phoneNumber)
        : null
    }

    const passengerCount = passengers.length
    const primaryPassenger = passengers[0]
    const requestedSeatIds = Array.isArray(rawSeatIds)
      ? rawSeatIds.map(String)
      : []

    if (
      requestedSeatIds.length > 0 &&
      requestedSeatIds.length !== passengerCount
    ) {
      return NextResponse.json(
        { message: "Jumlah kursi harus sama dengan jumlah penumpang." },
        { status: 400 }
      )
    }

    const allowedPaymentMethods = ["QRIS", "CASH", "TRANSFER"]
    const requestedPaymentStatus = String(paymentStatus).toUpperCase()
    const allowedStatuses = ["WAITING", "PENDING", "PAID"]

    if (!allowedPaymentMethods.includes(String(paymentMethod).toUpperCase())) {
      return NextResponse.json(
        { message: "Metode pembayaran hanya QRIS, CASH, atau TRANSFER." },
        { status: 400 }
      )
    }

    if (!allowedStatuses.includes(requestedPaymentStatus)) {
      return NextResponse.json(
        { message: "Status pembayaran hanya WAITING, PENDING, atau PAID." },
        { status: 400 }
      )
    }

    // Ambil jadwal
    const schedule = await prisma.schedule.findUnique({
      where: { id: scheduleId },
      include: { bus: true, departureCity: true, arrivalCity: true },
    })

    if (!schedule) {
      return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 })
    }

    if (isPastBookingCutoff(schedule.departureTime)) {
      return NextResponse.json(
        { message: "Pemesanan ditutup pada hari keberangkatan. Silakan pilih jadwal mulai besok." },
        { status: 400 }
      )
    }

    if (!schedule.isActive || schedule.availabilityStatus !== "OPEN") {
      return NextResponse.json(
        { message: "Jadwal ini sudah ditutup." },
        { status: 400 }
      )
    }

    if (requestedSeatIds.length === 0 && schedule.seat_available < passengerCount) {
      return NextResponse.json(
        {
          message: `Kursi tidak mencukupi. Tersisa ${schedule.seat_available} kursi, diminta ${passengerCount}.`,
        },
        { status: 400 }
      )
    }

    const scheduleSeatCount = await prisma.scheduleSeat.count({
      where: { scheduleId },
    })
    if (scheduleSeatCount === 0) {
      await snapshotSeatsForSchedule({
        scheduleId,
        busId: schedule.busId,
        actor: userActor(session.user.id),
      })
    }

    const totalPrice = schedule.price * passengerCount
    const bookingCode = generateBookingCode()
    const targetStatus =
      requestedPaymentStatus === "WAITING"
        ? BookingStatus.WAITING
        : requestedPaymentStatus === "PENDING"
        ? BookingStatus.PENDING
        : BookingStatus.PAID
    const isPaid = targetStatus === BookingStatus.PAID
    const isPending = targetStatus === BookingStatus.PENDING
    const isWaiting = targetStatus === BookingStatus.WAITING

    // Transaksi atomik: buat booking + atur kursi
    const booking = await prisma.$transaction(async (tx) => {
      const newBooking = await tx.booking.create({
        data: {
          scheduleId,
          name: primaryPassenger.name,
          phoneNumber: primaryPassenger.phoneNumber || "",
          totalPeople: passengerCount,
          totalPrice,
          status: targetStatus,
          bookingCode,
          paymentProvider: "MANUAL",
          paymentMethod: String(paymentMethod).trim().toUpperCase(),
          confirmedAt: isWaiting ? null : new Date(),
          paidAt: isPaid ? new Date() : null,
          expiredAt: isPaid
            ? null
            : isWaiting
              ? capExpiryToBookingCutoff(waitingExpiresAt(), schedule.departureTime)
              : capExpiryToBookingCutoff(paymentExpiresAt(), schedule.departureTime),
          notes: notes?.trim() || null,
          passengers: {
            create: passengers.map((passenger: any, index: number) => ({
              passengerIndex: index + 1,
              name: passenger.name,
              phoneNumber: passenger.phoneNumber,
            })),
          },
        },
      })

      const seatIds =
        requestedSeatIds.length > 0
          ? requestedSeatIds
          : (
              await tx.scheduleSeat.findMany({
                where: {
                  scheduleId,
                  kind: SeatKind.PASSENGER,
                  status: ScheduleSeatStatus.AVAILABLE,
                },
                orderBy: [{ row: "asc" }, { column: "asc" }],
                take: passengerCount,
              })
            ).map((seat) => seat.id)

      if (seatIds.length !== passengerCount) {
        throw new Error("Kursi tidak mencukupi.")
      }

      if (isWaiting) {
        const preferredSeats = await createSeatPreferencesForBooking({
          tx,
          bookingId: newBooking.id,
          scheduleId,
          seatIds,
          actor: userActor(session.user.id),
        })

        await generateTicketsForBooking({
          bookingId: newBooking.id,
          actor: userActor(session.user.id),
          seatAssignments: preferredSeats.map((seat) => ({
            scheduleSeatId: null,
            seatName: seat.name,
          })),
          txClient: tx,
        })
      } else {
        const attachedSeats = await attachSeatsToBooking({
          tx,
          bookingId: newBooking.id,
          scheduleId,
          seatIds,
          holdStatus: isPaid
            ? ScheduleSeatStatus.BOOKED
            : ScheduleSeatStatus.LOCKED,
          holdExpiresAt: isPending ? paymentExpiresAt() : undefined,
          actor: userActor(session.user.id),
        })

        await generateTicketsForBooking({
          bookingId: newBooking.id,
          actor: userActor(session.user.id),
          seatAssignments: attachedSeats.map((seat) => ({
            scheduleSeatId: seat.id,
            seatName: seat.name,
          })),
          txClient: tx,
        })

        if (isPaid) {
          await markTicketsPaidForBooking({
            bookingId: newBooking.id,
            actor: userActor(session.user.id),
            txClient: tx,
          })
        }
      }

      return newBooking
    }, { timeout: 15000 })

    // Catat riwayat awal sesuai status pembayaran
    await recordBookingHistory({
      bookingId: booking.id,
      status: isPaid
        ? BookingStatus.PAID
        : isPending
        ? BookingStatus.PENDING
        : BookingStatus.WAITING,
      action: "CREATED",
      actor: userActor(session.user.id),
      notes: `Pemesanan manual dibuat dengan status ${targetStatus}.`,
    })

    if (isPaid) {
      await recordBookingHistory({
        bookingId: booking.id,
        status: BookingStatus.PAID,
        action: "PAID",
        actor: userActor(session.user.id),
        notes: `Pembayaran dikonfirmasi manual. Metode: ${paymentMethod}.`,
      })
    }

    await logActivity({
      userId: session.user.id,
      action: "CREATE",
      description: `Booking manual ${booking.bookingCode} dibuat (${passengerCount} penumpang, ${targetStatus}).`,
    })

    return NextResponse.json(
      { message: "Booking manual berhasil dibuat.", data: booking },
      { status: 201 }
    )
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Terjadi kesalahan."
    console.error("Manual booking error:", error)
    return NextResponse.json({ message: msg }, { status: 500 })
  }
}
