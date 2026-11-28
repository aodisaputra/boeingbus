import { prisma } from "@/prisma/prisma"
import { verifyBookingAccessToken } from "@/lib/booking-access"
import {
  subscribePaymentEvent,
  type PaymentEventPayload,
} from "@/lib/payment-event-bus"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const TERMINAL_STATUSES = new Set(["PAID", "CANCELLED", "REFUNDED", "DELETED"])

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code = String(searchParams.get("code") || "").trim().toUpperCase()
  const token = searchParams.get("token")

  if (!code || !verifyBookingAccessToken(token, code)) {
    return new Response("Unauthorized", { status: 401 })
  }

  const booking = await prisma.booking.findUnique({
    where: { bookingCode: code },
    select: {
      bookingCode: true,
      status: true,
      statusNote: true,
      cancelReason: true,
      cancelReasonNote: true,
      refundReason: true,
      refundReasonNote: true,
    },
  })

  const encoder = new TextEncoder()
  let heartbeat: ReturnType<typeof setInterval> | null = null
  let unsubscribe: (() => void) | null = null
  let closed = false

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        )
      }

      const close = () => {
        if (closed) return
        closed = true
        if (heartbeat) clearInterval(heartbeat)
        unsubscribe?.()
        controller.close()
      }

      const sendStatus = (payload: Omit<PaymentEventPayload, "orderId" | "occurredAt">) => {
        send("payment", {
          orderId: code,
          occurredAt: new Date().toISOString(),
          ...payload,
        })
        if (TERMINAL_STATUSES.has(payload.status)) close()
      }

      send("ready", { bookingCode: code })

      if (!booking) {
        sendStatus({ status: "DELETED", reason: "Pemesanan tidak ditemukan." })
        return
      }

      const initialReason =
        booking.cancelReasonNote ||
        booking.cancelReason ||
        booking.refundReasonNote ||
        booking.refundReason ||
        booking.statusNote ||
        null

      sendStatus({
        status: booking.status as PaymentEventPayload["status"],
        reason: initialReason,
      })

      if (closed) return

      unsubscribe = subscribePaymentEvent(code, (payload) => {
        if (closed) return
        send("payment", payload)
        if (TERMINAL_STATUSES.has(payload.status)) close()
      })

      heartbeat = setInterval(() => {
        if (closed) return
        controller.enqueue(encoder.encode(`: heartbeat\n\n`))
      }, 15000)
    },
    cancel() {
      closed = true
      if (heartbeat) clearInterval(heartbeat)
      unsubscribe?.()
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}
