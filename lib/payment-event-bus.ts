import { EventEmitter } from "events"

export type PaymentEventPayload = {
  orderId: string
  status: "PAID" | "CANCELLED" | "REFUNDED" | "DELETED" | "PENDING"
  reason?: string | null
  occurredAt: string
}

type PaymentEventGlobal = typeof globalThis & {
  __boeingbusPaymentBus?: EventEmitter
}

function bus() {
  const globalState = globalThis as PaymentEventGlobal
  if (!globalState.__boeingbusPaymentBus) {
    const emitter = new EventEmitter()
    emitter.setMaxListeners(100)
    globalState.__boeingbusPaymentBus = emitter
  }
  return globalState.__boeingbusPaymentBus
}

export function publishPaymentEvent(payload: PaymentEventPayload) {
  bus().emit(`payment:${payload.orderId.toUpperCase()}`, payload)
}

export function subscribePaymentEvent(
  orderId: string,
  listener: (payload: PaymentEventPayload) => void
) {
  const event = `payment:${orderId.toUpperCase()}`
  bus().on(event, listener)
  return () => bus().off(event, listener)
}
