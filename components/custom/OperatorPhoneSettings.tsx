"use client";

import { useState } from "react";
import api from "@/lib/axios";
import { toast } from "sonner";
import { Phone } from "lucide-react";

export default function OperatorPhoneSettings({
  userId,
  initialPhone,
}: {
  userId: string;
  initialPhone: string | null;
}) {
  const [phoneNumber, setPhoneNumber] = useState(initialPhone || "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.patch(`/api/users/${userId}`, {
        phoneNumber: phoneNumber.trim(),
      });
      toast.success("Nomor WhatsApp operator berhasil disimpan.");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Gagal menyimpan nomor WhatsApp operator."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-700">
          <Phone size={18} />
        </div>
        <div>
          <h2 className="text-base font-semibold text-gray-900">
            Nomor WhatsApp Operator
          </h2>
          <p className="mt-1 text-xs text-gray-500">
            Nomor ini ditampilkan kepada pemesan untuk konfirmasi booking dan
            pembayaran QRIS statis.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="tel"
          value={phoneNumber}
          onChange={(event) => setPhoneNumber(event.target.value)}
          placeholder="08xxxxxxxxxx"
          className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-4 focus:ring-green-600/10"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="shrink-0 rounded-xl bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan"}
        </button>
      </div>
    </div>
  );
}
