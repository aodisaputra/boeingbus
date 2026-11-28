import { prisma, bookingStatus } from "@/prisma/prisma";
import { AuditActor, systemActor } from "./audit-actor";
import {
  BookingStatus,
  Prisma,
  ScheduleAvailability,
  ScheduleSeatStatus,
  SeatKind,
} from "@/lib/generated/prisma/client";
import { recordBookingHistory } from "./booking-history";
import { cancelTicketsForBooking } from "./ticket";
import {
  attachPreferencesToBooking,
  attachSeatsToBooking,
  releaseExpiredSeatLocks,
  releaseSeatForTicketSeat,
  releaseSeatsForBookingSeat,
} from "./schedule-seat";
import { SYSTEM_REASON_CODES } from "@/data/booking-reasons";
import { bookingCutoffAt } from "@/lib/wita-date";

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const WAITING_EXPIRY_MINUTES = positiveNumber(
  process.env.WAITING_EXPIRY_MINUTES,
  60
);

export const PAYMENT_EXPIRY_MINUTES = positiveNumber(
  process.env.PAYMENT_EXPIRY_MINUTES,
  60
);

export function waitingExpiresAt(): Date {
  return new Date(Date.now() + WAITING_EXPIRY_MINUTES * 60 * 1000);
}

export function paymentExpiresAt(): Date {
  return new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000);
}

export function capExpiryToBookingCutoff(
  expiry: Date,
  departureTime: Date | string
): Date {
  const cutoff = bookingCutoffAt(departureTime);
  return new Date(Math.min(expiry.getTime(), cutoff.getTime() - 1));
}

export const BOARDABLE_STATUSES: BookingStatus[] = [
  BookingStatus.PAID,
];

export const REFUND_STATUSES: BookingStatus[] = [
  BookingStatus.REFUNDED,
];

export function isBoardableStatus(status: BookingStatus | string): boolean {
  return BOARDABLE_STATUSES.includes(status as BookingStatus);
}

type BookingSeatInfo = {
  id: string;
  scheduleId: string;
  totalPeople: number;
};

/**
 * Mengunci kursi secara kondisional. Aman dipanggil berulang kali.
 */
export async function lockSeatsForBooking(
  tx: Prisma.TransactionClient,
  booking: BookingSeatInfo
): Promise<{ success: boolean; message?: string }> {
  const assigned = await tx.scheduleSeat.count({
    where: {
      bookingId: booking.id,
      status: {
        in: [ScheduleSeatStatus.LOCKED, ScheduleSeatStatus.BOOKED],
      },
    },
  });

  if (assigned > 0) return { success: true };

  const preferences = await tx.bookingSeatPreference.count({
    where: { bookingId: booking.id },
  });

  try {
    if (preferences > 0) {
      await attachPreferencesToBooking({
        tx,
        bookingId: booking.id,
        scheduleId: booking.scheduleId,
        holdStatus: ScheduleSeatStatus.LOCKED,
        holdExpiresAt: paymentExpiresAt(),
        actor: systemActor(),
      });
      return { success: true };
    }

    const seats = await tx.scheduleSeat.findMany({
      where: {
        scheduleId: booking.scheduleId,
        kind: SeatKind.PASSENGER,
        status: ScheduleSeatStatus.AVAILABLE,
        bookingId: null,
      },
      orderBy: [{ row: "asc" }, { column: "asc" }],
      take: booking.totalPeople,
    });

    if (seats.length < booking.totalPeople) {
      return {
        success: false,
        message:
          "Maaf, kursi tidak mencukupi karena pemesanan lain diproses bersamaan.",
      };
    }

    await attachSeatsToBooking({
      tx,
      bookingId: booking.id,
      scheduleId: booking.scheduleId,
      seatIds: seats.map((seat) => seat.id),
      holdStatus: ScheduleSeatStatus.LOCKED,
      holdExpiresAt: paymentExpiresAt(),
      actor: systemActor(),
    });

    return { success: true };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Kursi tidak mencukupi.",
    };
  }
}

/**
 * Mengembalikan kursi per tiket yang benar-benar dikunci.
 */
export async function releaseSeatsForBooking(
  tx: Prisma.TransactionClient,
  booking: BookingSeatInfo
): Promise<boolean> {
  const seats = await tx.scheduleSeat.count({
    where: { bookingId: booking.id },
  });

  if (seats === 0) return false;

  await releaseSeatsForBookingSeat(tx, booking.id, systemActor());
  return true;
}

export async function releaseTicketSeat(
  tx: Prisma.TransactionClient,
  ticketId: string
): Promise<boolean> {
  return releaseSeatForTicketSeat(tx, ticketId, systemActor());
}

export async function deleteExpiredBookingById(
  bookingId: string,
  force = false
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (
      !booking ||
      (!force &&
        (!booking.expiredAt || booking.expiredAt.getTime() > Date.now())) ||
      !([
        BookingStatus.WAITING,
        BookingStatus.CONFIRMED,
        BookingStatus.PENDING,
      ] as BookingStatus[]).includes(booking.status)
    ) {
      return false;
    }

    await releaseSeatsForBooking(tx, booking);
    await tx.booking.delete({ where: { id: booking.id } });
    return true;
  });
}

export async function runBookingCleanup() {
  const now = new Date();
  await releaseExpiredSeatLocks();

  const expiredBookings = await prisma.booking.findMany({
    where: {
      status: {
        in: [
          BookingStatus.WAITING,
          BookingStatus.CONFIRMED,
          BookingStatus.PENDING,
        ],
      },
      expiredAt: { lte: now },
    },
    select: { id: true },
  });

  let deleted = 0;
  for (const booking of expiredBookings) {
    if (await deleteExpiredBookingById(booking.id)) deleted += 1;
  }

  await prisma.schedule.updateMany({
    where: {
      departureTime: { lte: now },
      availabilityStatus: ScheduleAvailability.OPEN,
    },
    data: {
      isActive: false,
      availabilityStatus: ScheduleAvailability.CLOSED,
    },
  });

  return { deleted };
}

export async function markBookingCancelled(
  bookingId: string,
  {
    actor = systemActor(),
    reasonCode,
    reasonNote,
  }: {
    actor?: AuditActor;
    reasonCode: string;
    reasonNote?: string | null;
  }
): Promise<boolean> {
  return await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) return false;

    const cancellable: BookingStatus[] = [
      BookingStatus.WAITING,
      BookingStatus.CONFIRMED,
      BookingStatus.PENDING,
    ];

    if (!cancellable.includes(booking.status)) return false;

    const updated = await tx.booking.updateMany({
      where: {
        id: booking.id,
        status: { in: cancellable },
      },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        expiredAt: null,
        cancelReason: reasonNote || reasonCode,
        cancelReasonCode: reasonCode,
        cancelReasonNote: reasonNote || null,
      },
    });

    if (updated.count === 0) return false;

    await releaseSeatsForBooking(tx, booking);

    await cancelTicketsForBooking({
      bookingId: booking.id,
      actor,
      reason: reasonNote || reasonCode,
      txClient: tx,
    });

    await recordBookingHistory({
      bookingId: booking.id,
      status: BookingStatus.CANCELLED,
      action: "CANCELLED",
      actor,
      notes: reasonNote || reasonCode,
      reasonCode,
      reasonNote,
      txClient: tx,
    });

    return true;
  });
}
