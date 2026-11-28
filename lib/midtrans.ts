import crypto from "crypto";
import QRCode from "qrcode";
// @ts-ignore
import midtransClient from "midtrans-client";
import { prisma, bookingStatus } from "@/prisma/prisma";
import { systemActor } from "./audit-actor";
import { ActorType, BookingStatus } from "@/lib/generated/prisma/client";
import {
  generateTicketsForBooking,
  cancelTicketsForBooking,
  markTicketsPaidForBooking,
} from "./ticket";
import { recordBookingHistory } from "./booking-history";
import { lockSeatsForBooking, PAYMENT_EXPIRY_MINUTES } from "./booking-state";
import { SYSTEM_REASON_CODES } from "@/data/booking-reasons";
import { logActivity } from "./activity-log";
import { markSeatsBookedForBooking } from "./schedule-seat";

export const MIDTRANS_SERVER_KEY = (process.env.MIDTRANS_SERVER_KEY || "").trim();
export const MIDTRANS_CLIENT_KEY = (process.env.MIDTRANS_CLIENT_KEY || "").trim();
export const MIDTRANS_SIGNATURE_SECRET_KEY =
  (process.env.MIDTRANS_SIGNATURE_SECRET_KEY || "").trim() || MIDTRANS_SERVER_KEY;
export const MIDTRANS_IS_PRODUCTION = process.env.MIDTRANS_IS_PRODUCTION === "true";

export const MIDTRANS_BASE_URL = MIDTRANS_IS_PRODUCTION
  ? "https://api.midtrans.com/v2"
  : "https://api.sandbox.midtrans.com/v2";

const MIDTRANS_CHARGE_TIMEOUT_MS = Math.max(
  1000,
  Number(process.env.MIDTRANS_CHARGE_TIMEOUT_MS) || 15000
);

export class MidtransChargeError extends Error {
  readonly status: number;
  readonly code: string;
  readonly midtransStatusCode?: string;
  readonly midtransStatusMessage?: string;

  constructor(
    message: string,
    {
      status = 502,
      code = "MIDTRANS_CHARGE_FAILED",
      midtransStatusCode,
      midtransStatusMessage,
    }: {
      status?: number;
      code?: string;
      midtransStatusCode?: string;
      midtransStatusMessage?: string;
    } = {}
  ) {
    super(message);
    this.name = "MidtransChargeError";
    this.status = status;
    this.code = code;
    this.midtransStatusCode = midtransStatusCode;
    this.midtransStatusMessage = midtransStatusMessage;
  }
}

// Instance resmi Midtrans CoreApi Client
export const midtransCoreApi = new midtransClient.CoreApi({
  isProduction: MIDTRANS_IS_PRODUCTION,
  serverKey: MIDTRANS_SERVER_KEY,
  clientKey: MIDTRANS_CLIENT_KEY,
});

export type QrisChargeResponse = {
  transactionId: string;
  orderId: string;
  grossAmount: number;
  qrString: string;
  qrCodeUrl: string;
  expiryTime?: string;
  actionUrl?: string;
};

/**
 * Helper untuk mengkonversi string QRIS menjadi Data URL gambar (PNG base64)
 * secara offline/lokal tanpa dependensi server eksternal.
 */
export async function generateQrDataUrl(qrString: string): Promise<string> {
  try {
    return await QRCode.toDataURL(qrString, {
      margin: 1,
      width: 320,
      color: {
        dark: "#0a0a0a",
        light: "#ffffff",
      },
    });
  } catch (err) {
    console.error("Gagal men-generate gambar QR dari string:", err);
    return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrString)}`;
  }
}

/**
 * Menghasilkan transaksi QRIS melalui Midtrans Core API (Mode Sandbox).
 * Jika Server Key belum disetel atau menggunakan nilai placeholder,
 * fungsi ini akan menyediakan mock respons QRIS development agar pengujian lokal tetap berjalan lancar.
 */
export async function createQrisTransaction({
  orderId,
  grossAmount,
  customerName,
  customerPhone,
  busName,
  expiryMinutes = PAYMENT_EXPIRY_MINUTES,
}: {
  orderId: string;
  grossAmount: number;
  customerName: string;
  customerPhone: string;
  busName?: string;
  expiryMinutes?: number;
}): Promise<QrisChargeResponse> {
  if (
    !MIDTRANS_SERVER_KEY ||
    MIDTRANS_SERVER_KEY.includes("YOUR_SERVER_KEY") ||
    (MIDTRANS_IS_PRODUCTION
      ? !MIDTRANS_SERVER_KEY.startsWith("Mid-server-")
      : !MIDTRANS_SERVER_KEY.startsWith("SB-Mid-server-"))
  ) {
    console.error("[Midtrans] Konfigurasi Server Key tidak cocok dengan environment.", {
      isProduction: MIDTRANS_IS_PRODUCTION,
      expectedPrefix: MIDTRANS_IS_PRODUCTION ? "Mid-server-" : "SB-Mid-server-",
    });
    throw new MidtransChargeError(
      "Pembayaran QRIS sedang tidak tersedia. Silakan coba lagi atau hubungi operator.",
      {
        status: 502,
        code: "MIDTRANS_CONFIG_INVALID",
        midtransStatusMessage: "Server Key tidak cocok dengan MIDTRANS_IS_PRODUCTION.",
      }
    );
  }

  const authHeader = Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString("base64");

  const payload = {
    payment_type: "qris",
    transaction_details: {
      order_id: orderId,
      gross_amount: Math.round(grossAmount),
    },
    item_details: [
      {
        id: orderId,
        price: Math.round(grossAmount),
        quantity: 1,
        name: `Tiket Bus ${busName || "BoeingBus"}`.slice(0, 50),
      },
    ],
    customer_details: {
      first_name: customerName,
      phone: customerPhone,
    },
    qris: {
      acquirer: "gopay",
    },
    custom_expiry: {
      expiry_duration: Math.max(1, Math.round(expiryMinutes)),
      unit: "minute",
    },
  };

  let response: Response;
  try {
    response = await fetch(`${MIDTRANS_BASE_URL}/charge`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(MIDTRANS_CHARGE_TIMEOUT_MS),
    });
  } catch (error: any) {
    const timedOut =
      error?.name === "TimeoutError" || error?.name === "AbortError";
    throw new MidtransChargeError(
      timedOut
        ? "Layanan pembayaran tidak merespons. Silakan coba lagi."
        : "Tidak dapat menghubungi layanan pembayaran. Silakan coba lagi.",
      {
        status: timedOut ? 504 : 503,
        code: timedOut ? "MIDTRANS_TIMEOUT" : "MIDTRANS_UNAVAILABLE",
        midtransStatusMessage: error?.message,
      }
    );
  }

  const responseText = await response.text().catch(() => "");
  let data: any = {};
  if (responseText) {
    try {
      const parsed = JSON.parse(responseText);
      data = parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      data = {};
    }
  }

  const midtransStatusCode = data?.status_code ? String(data.status_code) : undefined;
  const midtransStatusMessage =
    data?.status_message || data?.message
      ? String(data.status_message || data.message)
      : responseText.slice(0, 200) || `HTTP ${response.status}`;
  const success =
    response.ok &&
    (!midtransStatusCode || ["200", "201"].includes(midtransStatusCode));

  if (!MIDTRANS_IS_PRODUCTION) {
    const qrAction = data?.actions?.find(
      (action: any) => action.name === "generate-qr-code"
    );
    console.log("[Midtrans][Sandbox] QRIS charge response", {
      request: {
        orderId,
        grossAmount: Math.round(grossAmount),
        busName: busName || "BoeingBus",
      },
      response: {
        httpStatus: response.status,
        ok: response.ok,
        statusCode: midtransStatusCode,
        statusMessage: midtransStatusMessage,
        transactionId: data?.transaction_id,
        orderId: data?.order_id,
        transactionStatus: data?.transaction_status,
        grossAmount: data?.gross_amount,
        hasQrString: Boolean(data?.qr_string),
        expiryTime: data?.expiry_time,
        qrActionUrl: qrAction?.url,
      },
    });
  }

  if (!success) {
    const isServerKeyError =
      [401, 403].includes(response.status) ||
      ["401", "403"].includes(midtransStatusCode || "");
    const isPaymentNotActivated =
      response.status === 402 || midtransStatusCode === "402";

    throw new MidtransChargeError(
      isServerKeyError
        ? "Pembayaran QRIS gagal dikonfigurasi. Hubungi operator."
        : isPaymentNotActivated
          ? "Pembayaran QRIS belum aktif untuk merchant ini. Hubungi operator."
          : "Gagal membuat transaksi pembayaran. Silakan coba lagi.",
      {
        status:
          isServerKeyError || isPaymentNotActivated
            ? 502
            : response.status >= 500
              ? 503
              : 502,
        code: isServerKeyError
          ? "MIDTRANS_SERVER_KEY_INVALID"
          : isPaymentNotActivated
            ? "MIDTRANS_PAYMENT_NOT_ACTIVATED"
            : "MIDTRANS_CHARGE_REJECTED",
        midtransStatusCode,
        midtransStatusMessage,
      }
    );
  }

  const qrAction = data.actions?.find((a: any) => a.name === "generate-qr-code");
  const rawQrString = data.qr_string || "";

  // Prioritaskan generate data URL lokal via library 'qrcode' agar bebas latensi, atau gunakan URL Midtrans
  let qrCodeUrl = qrAction?.url;
  if (rawQrString) {
    try {
      qrCodeUrl = await generateQrDataUrl(rawQrString);
    } catch {
      qrCodeUrl = qrAction?.url;
    }
  }

  return {
    transactionId: data.transaction_id || `trx-${orderId}`,
    orderId: data.order_id || orderId,
    grossAmount: Number(data.gross_amount || grossAmount),
    qrString: rawQrString,
    qrCodeUrl: qrCodeUrl || "",
    expiryTime: data.expiry_time,
    actionUrl: qrAction?.url
  };
}

/**
 * Mengecek status transaksi langsung ke Midtrans API
 */
export async function getMidtransStatus(orderId: string) {
  if (!MIDTRANS_SERVER_KEY || MIDTRANS_SERVER_KEY.includes("YOUR_SERVER_KEY")) {
    return null;
  }

  const authHeader = Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString("base64");
  try {
    const res = await fetch(`${MIDTRANS_BASE_URL}/${orderId}/status`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      cache: "no-store",
    });

    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error("Gagal mengambil status transaksi Midtrans:", err);
    return null;
  }
}

/**
 * Verifikasi Signature Key SHA-512 dari Webhook Midtrans.
 * Memakai Signature Secret Key; fallback ke Server Key untuk key lama.
 */
export function verifyMidtransSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  signatureKey: string
): boolean {
  if (!MIDTRANS_SIGNATURE_SECRET_KEY) return false;

  const rawString = `${orderId}${statusCode}${grossAmount}${MIDTRANS_SIGNATURE_SECRET_KEY}`;
  const calculatedHash = crypto.createHash("sha512").update(rawString).digest("hex");

  return calculatedHash.toLowerCase() === signatureKey.toLowerCase();
}

export type SettleBookingResult =
  | { success: true; code: number; message: string; data: any }
  | { success: false; code: number; message: string; data?: undefined };

/**
 * Memproses penyelesaian pembayaran tiket secara atomik (ACID).
 *
 * Kursi sudah dikunci saat CONFIRMED. Idempotensi lock memakai data
 * ScheduleSeat milik booking.
 */
export async function settleBookingPayment({
  orderId,
  grossAmount,
  transactionId,
  paymentMethod = "QRIS",
}: {
  orderId: string;
  grossAmount: number;
  transactionId?: string;
  paymentMethod?: string;
}): Promise<SettleBookingResult> {
  const booking = await prisma.booking.findUnique({
    where: { bookingCode: orderId },
    include: { schedule: true },
  });

  if (!booking) {
    return { success: false, code: 404, message: "Pesanan tiket tidak ditemukan." };
  }

  if (booking.status === bookingStatus.PAID) {
    await generateTicketsForBooking({
      bookingId: booking.id,
      actor: systemActor(),
    });
    await markTicketsPaidForBooking({
      bookingId: booking.id,
      actor: systemActor(),
    });
    await prisma.$transaction((tx) =>
      markSeatsBookedForBooking(tx, booking.id, systemActor())
    );

    return {
      success: true,
      code: 200,
      message: "Pembayaran telah berhasil diproses sebelumnya (Idempotent).",
      data: booking,
    };
  }

  if (
    booking.status !== BookingStatus.PENDING &&
    booking.status !== BookingStatus.CONFIRMED
  ) {
    return {
      success: false,
      code: 409,
      message: `Pembayaran tidak dapat diproses karena booking berstatus ${booking.status}.`,
    };
  }

  if (Math.round(booking.totalPrice) !== Math.round(Number(grossAmount))) {
    return {
      success: false,
      code: 400,
      message: `Tarif yang dibayarkan (Rp ${grossAmount}) tidak sesuai dengan total tagihan tiket (Rp ${booking.totalPrice}).`,
    };
  }

  return await prisma.$transaction(async (tx) => {
    const current = await tx.booking.findUnique({
      where: { id: booking.id },
    });

    if (
      !current ||
      (current.status !== BookingStatus.PENDING &&
        current.status !== BookingStatus.CONFIRMED)
    ) {
      return {
        success: false,
        code: 409,
        message: "Status booking berubah sebelum pembayaran diproses.",
      };
    }

    const locked = await lockSeatsForBooking(tx, current);

    if (!locked.success) {
      const cancelReason =
        "Kapasitas kursi armada sudah habis saat pembayaran diterima. Silakan hubungi CS untuk proses pengembalian dana (refund).";

      await tx.booking.update({
        where: { id: current.id },
        data: {
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date(),
          expiredAt: null,
          cancelReason,
          cancelReasonCode: SYSTEM_REASON_CODES.SEAT_UNAVAILABLE,
          cancelReasonNote: cancelReason,
        },
      });

        await recordBookingHistory({
          bookingId: current.id,
          status: BookingStatus.CANCELLED,
          action: "CANCELLED",
          actor: systemActor(),
          notes: cancelReason,
          reasonCode: SYSTEM_REASON_CODES.SEAT_UNAVAILABLE,
          reasonNote: cancelReason,
          txClient: tx,
        });

        await cancelTicketsForBooking({
          bookingId: current.id,
          actor: systemActor(),
          reason: cancelReason,
          txClient: tx,
        });

      return {
        success: false,
        code: 409,
        message: "Kapasitas kursi pada jadwal bus ini sudah habis.",
      };
    }

    const updatedBooking = await tx.booking.update({
      where: { id: current.id },
      data: {
        status: BookingStatus.PAID,
        paidAt: new Date(),
        expiredAt: null,
        paymentMethod,
        paymentRef: transactionId || current.paymentRef || null,
        statusNote: null,
      },
    });

    await recordBookingHistory({
      bookingId: updatedBooking.id,
      status: BookingStatus.PAID,
      action: "PAID",
      actor: systemActor(),
      notes: `Pembayaran tiket diverifikasi (${paymentMethod || "QRIS"}).`,
      txClient: tx,
    });

    await generateTicketsForBooking({
      bookingId: updatedBooking.id,
      actor: systemActor(),
      txClient: tx,
    });

    await markTicketsPaidForBooking({
      bookingId: updatedBooking.id,
      actor: systemActor(),
      txClient: tx,
    });

    await markSeatsBookedForBooking(tx, updatedBooking.id, systemActor());

    await logActivity({
      actorType: ActorType.GATEWAY,
      action: "PAYMENT",
      description: `Pembayaran ${updatedBooking.bookingCode} diverifikasi (${paymentMethod}).`,
      txClient: tx,
    });

    return {
      success: true,
      code: 200,
      message: "Pembayaran berhasil diverifikasi dan tiket telah diterbitkan.",
      data: updatedBooking,
    };
  });
}

export type MidtransRefundResult = {
  success: boolean;
  statusCode?: string;
  message: string;
  transactionStatus?: string;
  refundAmount?: number;
  refundKey?: string;
  raw?: any;
};

/**
 * Meminta refund penuh ke Midtrans.
 * Untuk QRIS, gunakan transaction_id (paymentRef) sebagai target.
 */
export async function requestMidtransRefund({
  transactionId,
  orderId,
  amount,
  reason,
  refundKey,
}: {
  transactionId?: string | null;
  orderId: string;
  amount: number;
  reason: string;
  refundKey: string;
}): Promise<MidtransRefundResult> {
  if (!MIDTRANS_SERVER_KEY) {
    return {
      success: false,
      message: "MIDTRANS_SERVER_KEY belum dikonfigurasi.",
    };
  }

  const target = transactionId || orderId;
  const authHeader = Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString("base64");

  try {
    const response = await fetch(`${MIDTRANS_BASE_URL}/${target}/refund`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        refund_key: refundKey,
        amount: Math.round(amount),
        reason: reason.slice(0, 255),
      }),
      cache: "no-store",
    });

    const data = await response.json();
    const statusCode = String(data.status_code || "");
    const transactionStatus = String(data.transaction_status || "");
    const success =
      response.ok &&
      ["200", "201"].includes(statusCode) &&
      ["refund", "partial_refund"].includes(transactionStatus);

    return {
      success,
      statusCode,
      message:
        data.status_message ||
        data.message ||
        (success ? "Refund request diterima." : "Refund request ditolak."),
      transactionStatus,
      refundAmount: Number(data.refund_amount || amount),
      refundKey: data.refund_key || refundKey,
      raw: data,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || "Gagal menghubungi Midtrans untuk refund.",
    };
  }
}
