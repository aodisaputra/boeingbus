import type { ActivityAction } from "@/lib/generated/prisma/client"

export const ACTIVITY_ACTIONS: ActivityAction[] = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "LOGIN",
  "LOGOUT",
  "VIEW",
  "SEARCH",
  "PAYMENT",
  "REFUND",
  "VERIFY",
  "STATUS_CHANGE",
  "SECURITY",
  "ACCOUNT",
]

export const ACTIVITY_ACTION_LABELS: Record<ActivityAction, string> = {
  CREATE: "Membuat",
  UPDATE: "Memperbarui",
  DELETE: "Menghapus",
  LOGIN: "Login",
  LOGOUT: "Logout",
  VIEW: "Melihat",
  SEARCH: "Mencari",
  PAYMENT: "Pembayaran",
  REFUND: "Refund",
  VERIFY: "Verifikasi",
  STATUS_CHANGE: "Ubah Status",
  SECURITY: "Keamanan",
  ACCOUNT: "Akun",
}

export function getActivityActionLabel(action: string): string {
  return ACTIVITY_ACTION_LABELS[action as ActivityAction] || action
}
