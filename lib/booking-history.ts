import { prisma } from "@/prisma/prisma";
import { BookingStatus, HistoryAction, Prisma } from "@/lib/generated/prisma/client";
import { AuditActor, systemActor } from "./audit-actor";

/**
 * Mencatat riwayat perubahan status pada pemesanan (BookingHistory).
 * Menampung tanggal & waktu perubahan secara otomatis (createdAt).
 */
export async function recordBookingHistory({
  bookingId,
  status,
  action,
  actor = systemActor(),
  notes,
  reasonCode,
  reasonNote,
  txClient,
}: {
  bookingId: string;
  status: BookingStatus;
  action: HistoryAction;
  actor?: AuditActor;
  notes?: string;
  reasonCode?: string | null;
  reasonNote?: string | null;
  txClient?: Prisma.TransactionClient;
}) {
  const db = txClient || prisma;

  return await db.bookingHistory.create({
    data: {
      bookingId,
      status,
      action,
      actorId: actor.actorId,
      actorType: actor.actorType,
      notes: notes || null,
      reasonCode: reasonCode || null,
      reasonNote: reasonNote || null,
    },
  });
}

/**
 * Helper untuk memastikan bahwa booking memiliki riwayat awal jika dibuat sebelum adanya skema history.
 */
export async function backfillBookingHistories(booking: any) {
  if (!booking?.id) return;

  const count = await prisma.bookingHistory.count({
    where: { bookingId: booking.id },
  });

  if (count > 0) return;

  const createdAt = booking.createdAt || new Date();
  const createdStatus =
    booking.confirmedAt || booking.paidAt
      ? BookingStatus.CONFIRMED
      : BookingStatus.WAITING;

  await prisma.bookingHistory.create({
    data: {
      bookingId: booking.id,
      status: createdStatus,
      action: "CREATED",
      ...systemActor(),
      notes: "Pemesanan tiket berhasil dibuat.",
      reasonCode: "WAITING_OPERATOR_CONFIRMATION",
      createdAt,
    },
  });

  if (booking.confirmedAt) {
    await prisma.bookingHistory.create({
      data: {
        bookingId: booking.id,
        status: BookingStatus.CONFIRMED,
        action: "CONFIRMED",
        ...systemActor(),
        notes: "Pemesanan dikonfirmasi.",
        createdAt: booking.confirmedAt,
      },
    });

    if (
      booking.status === BookingStatus.PENDING ||
      booking.paidAt
    ) {
      await prisma.bookingHistory.create({
        data: {
          bookingId: booking.id,
          status: BookingStatus.PENDING,
          action: "PENDING",
          ...systemActor(),
          notes: booking.statusNote || "Menunggu pembayaran.",
          reasonCode: "WAITING_PAYMENT_VERIFICATION",
          createdAt: new Date(new Date(booking.confirmedAt).getTime() + 1),
        },
      });
    }
  }

  if (booking.paidAt) {
    await prisma.bookingHistory.create({
      data: {
        bookingId: booking.id,
        status: BookingStatus.PAID,
        action: "PAID",
        ...systemActor(),
        notes: `Pembayaran tiket dikonfirmasi (${booking.paymentMethod || "QRIS"}).`,
        createdAt: booking.paidAt,
      },
    });
  }

  if (booking.cancelledAt) {
    await prisma.bookingHistory.create({
      data: {
        bookingId: booking.id,
        status: BookingStatus.CANCELLED,
        action: "CANCELLED",
        ...systemActor(),
        notes: booking.cancelReason || "Pesanan dibatalkan.",
        reasonCode: booking.cancelReasonCode,
        reasonNote: booking.cancelReasonNote,
        createdAt: booking.cancelledAt,
      },
    });
  }

  if (booking.refundedAt) {
    await prisma.bookingHistory.create({
      data: {
        bookingId: booking.id,
        status: BookingStatus.REFUNDED,
        action: "REFUNDED",
        ...systemActor(),
        notes: booking.refundReason || "Dana berhasil dikembalikan.",
        reasonCode: booking.refundReasonCode,
        reasonNote: booking.refundReasonNote,
        createdAt: booking.refundedAt,
      },
    });
  }
}
