import { NextResponse } from "next/server"
import { prisma } from "@/prisma/prisma"
import { gatewayActor } from "@/lib/audit-actor"
import { BookingStatus } from "@/lib/generated/prisma/client"
import { verifyMidtransSignature, settleBookingPayment } from "@/lib/midtrans"
import {
  deleteExpiredBookingById,
  markBookingCancelled,
} from "@/lib/booking-state"
import { refundBooking } from "@/lib/refund"
import { SYSTEM_REASON_CODES } from "@/data/booking-reasons"
import { publishPaymentEvent } from "@/lib/payment-event-bus"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(req: Request) {
  let eventId: string | null = null
  let signatureValid = false

  const finish = async (
    processed: boolean,
    message: string,
    status = 200,
    error?: string
  ) => {
    if (eventId) {
      await prisma.paymentWebhookEvent.update({
        where: { id: eventId },
        data: {
          signatureValid,
          processed,
          message,
          error: error || null,
        },
      })
    }
    return NextResponse.json({ message }, { status })
  }

  try {
    const body = await req.json()
    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status,
      transaction_id,
      payment_type,
    } = body

    const orderId = String(order_id || "UNKNOWN").trim().toUpperCase()
    const numericGrossAmount = Number(gross_amount)

    const event = await prisma.paymentWebhookEvent.create({
      data: {
        orderId,
        transactionStatus: transaction_status ? String(transaction_status) : null,
        statusCode: status_code ? String(status_code) : null,
        fraudStatus: fraud_status ? String(fraud_status) : null,
        transactionId: transaction_id ? String(transaction_id) : null,
        paymentType: payment_type ? String(payment_type) : null,
        grossAmount: Number.isFinite(numericGrossAmount)
          ? Math.round(numericGrossAmount)
          : null,
        payload: body as any,
      },
    })
    eventId = event.id

    if (!order_id || !status_code || !gross_amount || !signature_key) {
      return finish(false, "Payload webhook tidak valid.", 400)
    }

    const isValid = verifyMidtransSignature(
      String(order_id),
      String(status_code),
      String(gross_amount),
      String(signature_key)
    )
    signatureValid = isValid

    if (!isValid) {
      await prisma.paymentWebhookEvent.update({
        where: { id: event.id },
        data: { signatureValid: false },
      })
      console.warn(`[Midtrans Webhook] Signature tidak valid untuk Order ID: ${order_id}`)
      return finish(
        false,
        "Signature Midtrans tidak valid. Pastikan MIDTRANS_SIGNATURE_SECRET_KEY sama dengan Signature Secret Key pada environment Midtrans yang digunakan.",
        403,
        "Signature mismatch with MIDTRANS_SIGNATURE_SECRET_KEY."
      )
    }

    const booking = await prisma.booking.findUnique({
      where: { bookingCode: orderId },
      include: { schedule: true },
    })

    if (!booking) {
      publishPaymentEvent({
        orderId,
        status: "DELETED",
        occurredAt: new Date().toISOString(),
      })
      console.warn(
        `[Midtrans Webhook] Booking ${orderId} sudah tidak ada (kemungkinan dihapus karena kedaluwarsa).`
      )
      return finish(true, "Pesanan sudah tidak tersedia.")
    }

    if (
      transaction_status === "settlement" ||
      (transaction_status === "capture" &&
        (fraud_status === "accept" || !fraud_status))
    ) {
      const isExpired =
        booking.expiredAt && new Date(booking.expiredAt).getTime() <= Date.now()

      if (
        isExpired &&
        (booking.status === BookingStatus.WAITING ||
          booking.status === BookingStatus.PENDING ||
          booking.status === BookingStatus.CONFIRMED)
      ) {
        await deleteExpiredBookingById(booking.id, true)
        publishPaymentEvent({
          orderId,
          status: "DELETED",
          reason: "Pembayaran melewati batas waktu.",
          occurredAt: new Date().toISOString(),
        })
        console.warn(
          `[Midtrans Webhook] Booking ${orderId} dihapus karena pembayaran melewati batas waktu.`
        )
        return finish(true, "Pemesanan dihapus karena melewati batas waktu.")
      }

      if (
        booking.status === BookingStatus.PENDING ||
        booking.status === BookingStatus.CONFIRMED ||
        booking.status === BookingStatus.PAID
      ) {
        const settlementResult = await settleBookingPayment({
          orderId,
          grossAmount: Number(gross_amount),
          transactionId: transaction_id,
          paymentMethod: payment_type === "qris" ? "QRIS" : "QRIS (Midtrans)",
        })

        if (!settlementResult.success) {
          console.warn(`[Midtrans Webhook] Settlement ditolak: ${settlementResult.message}`)
          return finish(
            false,
            settlementResult.message,
            settlementResult.code || 400,
            settlementResult.message
          )
        }

        publishPaymentEvent({
          orderId,
          status: "PAID",
          occurredAt: new Date().toISOString(),
        })
        return finish(true, "Pembayaran berhasil diverifikasi (Settlement).")
      }

      if (booking.status === BookingStatus.CANCELLED) {
        const refundResult = await refundBooking({
          bookingId: booking.id,
          reasonCode: SYSTEM_REASON_CODES.LATE_PAYMENT,
          reasonNote: "Pembayaran Midtrans diterima setelah booking dibatalkan.",
          actor: gatewayActor(),
          allowedStatuses: [BookingStatus.CANCELLED],
          skipReasonValidation: true,
        })

        publishPaymentEvent({
          orderId,
          status: "REFUNDED",
          reason: refundResult.message,
          occurredAt: new Date().toISOString(),
        })
        console.warn(
          `[Midtrans Webhook] Late payment untuk ${orderId}. Refund: ${refundResult.message}`
        )
        return finish(true, "Pembayaran diterima setelah batas waktu; refund diproses.")
      }

      return finish(true, `Settlement diabaikan untuk status ${booking.status}.`)
    }

    if (transaction_status === "pending") {
      publishPaymentEvent({
        orderId,
        status: "PENDING",
        occurredAt: new Date().toISOString(),
      })
      return finish(true, "Status pembayaran masih pending.")
    }

    if (transaction_status === "expire") {
      if (
        booking.status === BookingStatus.WAITING ||
        booking.status === BookingStatus.PENDING ||
        booking.status === BookingStatus.CONFIRMED
      ) {
        await deleteExpiredBookingById(booking.id, true)
      }
      publishPaymentEvent({
        orderId,
        status: "DELETED",
        reason: "Pembayaran kedaluwarsa.",
        occurredAt: new Date().toISOString(),
      })
      return finish(true, "Pemesanan dihapus karena pembayaran kedaluwarsa.")
    }

    if (
      transaction_status === "cancel" ||
      transaction_status === "deny" ||
      transaction_status === "failure"
    ) {
      const cancelReason = `Pembayaran ditolak atau dibatalkan oleh gateway (${transaction_status}).`

      if (
        booking.status === BookingStatus.WAITING ||
        booking.status === BookingStatus.CONFIRMED ||
        booking.status === BookingStatus.PENDING
      ) {
        await markBookingCancelled(booking.id, {
          actor: gatewayActor(),
          reasonCode: SYSTEM_REASON_CODES.GATEWAY_CANCELLED,
          reasonNote: cancelReason,
        })
      }

      publishPaymentEvent({
        orderId,
        status: "CANCELLED",
        reason: cancelReason,
        occurredAt: new Date().toISOString(),
      })
      return finish(true, "Status pesanan diperbarui menjadi CANCELLED.")
    }

    if (
      transaction_status === "refund" ||
      transaction_status === "partial_refund"
    ) {
      if (booking.status !== BookingStatus.REFUNDED) {
        await refundBooking({
          bookingId: booking.id,
          reasonCode: "REFUND_GATEWAY_CONFIRMED",
          reasonNote: "Refund dikonfirmasi dari notifikasi Midtrans.",
          actor: gatewayActor(),
          allowedStatuses: [BookingStatus.PAID, BookingStatus.CANCELLED],
          skipReasonValidation: true,
        })
      }

      publishPaymentEvent({
        orderId,
        status: "REFUNDED",
        occurredAt: new Date().toISOString(),
      })
      return finish(true, "Status refund diperbarui menjadi REFUNDED.")
    }

    return finish(
      true,
      `Notifikasi dengan status '${transaction_status}' diterima.`
    )
  } catch (error: any) {
    console.error("[Midtrans Webhook Error]:", error)
    if (eventId) {
      await prisma.paymentWebhookEvent.update({
        where: { id: eventId },
        data: {
          signatureValid,
          processed: false,
          error: error?.message || "Internal server error.",
        },
      }).catch(() => undefined)
    }
    return NextResponse.json(
      { message: error?.message || "Internal server error saat memproses notifikasi webhook." },
      { status: 500 }
    )
  }
}
