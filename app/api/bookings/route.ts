import { prisma } from "@/prisma/prisma"
import { passengerActor, systemActor } from "@/lib/audit-actor"
import { ActorType } from "@/lib/generated/prisma/client"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { NextResponse } from "next/server"
import {
  BookingStatus,
  ScheduleSeatStatus,
  SeatKind,
} from '@/lib/generated/prisma/client';
import { generateBookingCode } from "@/utils/generate"
import { createQrisTransaction, MidtransChargeError } from "@/lib/midtrans"
import { recordBookingHistory } from "@/lib/booking-history"
import { generateTicketsForBooking } from "@/lib/ticket"
import { createBookingAccessToken } from "@/lib/booking-access"
import { verifyTurnstileToken, getRequestIp } from "@/lib/turnstile"
import {
  capExpiryToBookingCutoff,
  paymentExpiresAt,
  runBookingCleanup,
} from "@/lib/booking-state"
import { isPastBookingCutoff } from "@/lib/wita-date"
import { INDONESIAN_PHONE_ERROR, normalizeIndonesianPhone } from "@/lib/phone"
import {
  attachSeatsToBooking,
  releaseSeatLock,
  snapshotSeatsForSchedule,
} from "@/lib/schedule-seat"
import { logActivity } from "@/lib/activity-log"
import { parseSort } from "@/lib/sort"

const MIDTRANS_ENABLED = process.env.NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS !== "false";

class BookingRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  if (!["ADM", "OPT"].includes(String(session.user.role))) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  const { searchParams } = new URL(req.url)

  const page = parseInt(searchParams.get("page") || "1")
  const limit = parseInt(searchParams.get("limit") || "10")
  const search = searchParams.get("search") || ""
  const status = searchParams.get("status") as BookingStatus | null
  const { sortBy, sortDir } = parseSort(
    searchParams,
    ["createdAt"] as const,
    "createdAt",
    "desc"
  )

  const skip = (page - 1) * limit
  await runBookingCleanup()

  const whereCondition = {
    AND: [
      status ? { status } : {},
      search ? {
        OR: [
          { name: { contains: search } },
          { bookingCode: { contains: search } },
          { phoneNumber: { contains: search } },
          { passengers: { some: { name: { contains: search } } } },
          { passengers: { some: { phoneNumber: { contains: search } } } },
        ]
      } : {}
    ]
  }

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where: whereCondition,
      skip,
      take: limit,
      orderBy: { createdAt: sortDir },
      include: {
        schedule: {
          select: {
            id: true,
            departureTime: true,
            arrivalTime: true,
            price: true,
            departureCity: { select: { name: true } },
            arrivalCity: { select: { name: true } },
            bus: { select: { name: true } },
          },
        },
      },
    }),
    prisma.booking.count({ where: whereCondition })
  ])

  return NextResponse.json({ data: bookings, total })
}

export async function POST(req: Request) {
  let cleanupScheduleId = ""
  let cleanupSeatLockToken = ""
  let cleanupSeatIds: string[] = []
  let bookingCommitted = false

  const releasePendingSeatLock = async () => {
    if (
      bookingCommitted ||
      !cleanupScheduleId ||
      !cleanupSeatLockToken ||
      cleanupSeatIds.length === 0
    ) {
      return
    }

    try {
      const released = await releaseSeatLock({
        scheduleId: cleanupScheduleId,
        token: cleanupSeatLockToken,
        seatIds: cleanupSeatIds,
        actor: passengerActor(),
      })
      if (released > 0) {
        console.warn("Lock kursi dilepas setelah booking gagal.", {
          scheduleId: cleanupScheduleId,
          released,
        })
      }
    } catch (releaseError) {
      console.error("Gagal melepas lock kursi setelah booking gagal:", releaseError)
    }
  }

  try {
    const body = await req.json()
    const {
      scheduleId,
      passengers: rawPassengers,
      name,
      phoneNumber,
      totalPeople,
      paymentMode,
      seatIds: rawSeatIds,
      seatLockToken,
      turnstileToken,
    } = body

    cleanupScheduleId = String(scheduleId || "")
    cleanupSeatIds = Array.isArray(rawSeatIds)
      ? rawSeatIds.map(String).filter(Boolean)
      : []
    cleanupSeatLockToken = String(seatLockToken || "").trim()

    const captcha = await verifyTurnstileToken(
      turnstileToken,
      getRequestIp(req)
    )
    if (!captcha.success) {
      return NextResponse.json(
        { message: captcha.message || "Verifikasi captcha gagal." },
        { status: 400 }
      )
    }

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

    if (paymentMode === "manual") {
      return NextResponse.json(
        {
          message:
            "Pembayaran manual hanya dapat dibuat melalui dashboard operator.",
        },
        { status: 400 }
      )
    }

    if (!MIDTRANS_ENABLED) {
      return NextResponse.json(
        { message: "Pembayaran QRIS sedang tidak tersedia." },
        { status: 503 }
      )
    }

    const requestedMode = "midtrans" as const

    const schedule = await prisma.schedule.findUnique({
      where: { id: scheduleId },
      include: {
        bus: {
          include: {
          },
        },
        departureCity: true,
        arrivalCity: true,
      },
    })

    if (!schedule) {
      return NextResponse.json({ message: "Jadwal keberangkatan tidak ditemukan." }, { status: 404 })
    }

    const hasSeatLock =
      requestedSeatIds.length > 0 && Boolean(String(seatLockToken || "").trim())

    if (isPastBookingCutoff(schedule.departureTime)) {
      return NextResponse.json(
        { message: "Pemesanan ditutup pada hari keberangkatan. Silakan pilih jadwal mulai besok." },
        { status: 400 }
      )
    }

    if (
      (!schedule.isActive || schedule.availabilityStatus !== "OPEN") &&
      !hasSeatLock
    ) {
      return NextResponse.json({ message: "Maaf, jadwal bus ini sudah ditutup." }, { status: 400 })
    }

    const scheduleSeatCount = await prisma.scheduleSeat.count({
      where: { scheduleId },
    })
    if (scheduleSeatCount === 0) {
      await snapshotSeatsForSchedule({
        scheduleId,
        busId: schedule.busId,
        actor: systemActor(),
      })
    }

    if (
      requestedSeatIds.length === 0 &&
      (schedule.seat_available < passengerCount || schedule.seat_available <= 0)
    ) {
      return NextResponse.json(
        {
          message: `Maaf, kapasitas kursi pada jadwal ini sudah tidak mencukupi. Sisa kursi tersedia: ${schedule.seat_available} kursi.`,
        },
        { status: 400 }
      )
    }

    const verifiedTotalPrice = schedule.price * passengerCount
    const bookingCode = generateBookingCode()

    let qrisData: Awaited<ReturnType<typeof createQrisTransaction>> | null = null
    let booking: any

    if (requestedMode === "midtrans") {
      // Buat booking + kunci kursi + charge Midtrans secara atomik.
      // Jika charge gagal, transaksi DB dibatalkan sehingga kursi tidak berkurang.
      const result = await prisma.$transaction(async (tx) => {
        const created = await tx.booking.create({
          data: {
            scheduleId,
            name: primaryPassenger.name,
            phoneNumber: primaryPassenger.phoneNumber || "",
            totalPeople: passengerCount,
            totalPrice: verifiedTotalPrice,
            status: BookingStatus.CONFIRMED,
            confirmedAt: new Date(),
            bookingCode,
            expiredAt: null,
            paymentProvider: "MIDTRANS",
            paymentMethod: "QRIS",
            notes: null,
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
          throw new BookingRequestError(409, "Kursi tidak mencukupi.")
        }

        const attachedSeats = await attachSeatsToBooking({
          tx,
          bookingId: created.id,
          scheduleId,
          seatIds,
          lockToken: seatLockToken ? String(seatLockToken) : undefined,
          holdStatus: ScheduleSeatStatus.LOCKED,
          holdExpiresAt: paymentExpiresAt(),
          actor: passengerActor(),
        })

        await generateTicketsForBooking({
          bookingId: created.id,
          actor: passengerActor(),
          seatAssignments: attachedSeats.map((seat) => ({
            scheduleSeatId: seat.id,
            seatName: seat.name,
          })),
          txClient: tx,
        })

        await recordBookingHistory({
          bookingId: created.id,
          status: BookingStatus.CONFIRMED,
          action: "CONFIRMED",
          actor: systemActor(),
          notes: "Booking Midtrans dikonfirmasi dan kursi dikunci.",
          txClient: tx,
        })

        const qris = await createQrisTransaction({
          orderId: bookingCode,
          grossAmount: verifiedTotalPrice,
          customerName: primaryPassenger.name,
          customerPhone: primaryPassenger.phoneNumber || "",
          busName: schedule.bus.name,
        })

        const pended = await tx.booking.update({
          where: { id: created.id },
          data: {
            status: BookingStatus.PENDING,
            expiredAt: capExpiryToBookingCutoff(paymentExpiresAt(), schedule.departureTime),
            paymentRef: qris.transactionId,
            statusNote: "Menunggu pembayaran QRIS Midtrans.",
          },
        })

        await recordBookingHistory({
          bookingId: pended.id,
          status: BookingStatus.PENDING,
          action: "PENDING",
          actor: systemActor(),
          notes: "Menunggu pembayaran QRIS Midtrans.",
          reasonCode: "WAITING_MIDTRANS_PAYMENT",
          reasonNote: "Menunggu pembayaran QRIS Midtrans.",
          txClient: tx,
        })

        return { booking: pended, qris }
      }, { timeout: 30000 })

      booking = result.booking
      qrisData = result.qris
      bookingCommitted = true
    }

    try {
      await logActivity({
        actorType: ActorType.PASSENGER,
        action: "CREATE",
        description: `Booking ${booking.bookingCode} dibuat untuk ${passengerCount} penumpang.`,
      })
    } catch (logError) {
      console.error("Booking berhasil, tetapi gagal mencatat activity log:", logError)
    }

    const accessToken = createBookingAccessToken(booking.bookingCode)

    return NextResponse.json(
      {
        message: "Pesanan berhasil dibuat. Silakan lakukan pembayaran QRIS.",
        data: booking,
        accessToken,
        payment: {
          mode: requestedMode,
          status: booking.status,
          amount: verifiedTotalPrice,
          qrisImageUrl: qrisData?.qrCodeUrl,
          expiresAt: booking.expiredAt?.toISOString?.() ?? booking.expiredAt,
        },
        qris: qrisData
          ? {
              qrString: qrisData.qrString,
              qrCodeUrl: qrisData.qrCodeUrl,
              expiryTime: booking.expiredAt,
              grossAmount: verifiedTotalPrice,
              transactionId: qrisData.transactionId,
              actionUrl: qrisData.actionUrl
            }
          : null,
      },
      { status: 201 }
    )
  } catch (error: any) {
    console.error("Gagal membuat pemesanan & transaksi QRIS:", error)

    const gatewayError = error instanceof MidtransChargeError
    const requestError = error instanceof BookingRequestError
    const status = requestError ? error.status : gatewayError ? error.status : 500

    return NextResponse.json(
      {
        message: requestError || gatewayError
          ? error.message
          : "Terjadi kesalahan saat memproses pemesanan dan pembayaran.",
        code: gatewayError ? error.code : undefined,
      },
      { status }
    )
  } finally {
    await releasePendingSeatLock()
  }
}
