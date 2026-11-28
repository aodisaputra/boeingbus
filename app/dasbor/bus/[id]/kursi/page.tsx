"use client"

import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Armchair } from "lucide-react"
import { useFetch } from "@/hooks/useFetch"
import { Loading } from "@/components"
import SeatLayoutEditor from "@/components/dashboard/SeatLayoutEditor"
import { Button } from "@/components/shadcn/button"

type BusSeatResponse = {
  data: {
    bus: { id: string; name: string; seat_capacity: number }
    seats: {
      id: string
      name: string
      row: number
      column: number
      kind: "PASSENGER" | "DRIVER"
    }[]
  }
}

export default function BusSeatConfigPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data, loading, refetch } = useFetch<BusSeatResponse>(
    `/api/buses/${id}/seats`
  )
  const bus = data?.data?.bus

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3">
          {/* Tombol Kembali paling atas */}
          <div>
            <Button asChild variant="outline" size="sm" className="mb-3">
              <Link href="/dasbor/pemesanan">
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali
              </Link>
            </Button>
          </div>

          {/* Judul konfigurasi kursi */}
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              <Armchair className="h-3.5 w-3.5" />
              Konfigurasi Kursi
            </p>

            <h1 className="text-xl font-semibold text-gray-900 sm:text-2xl">
              {bus?.name || "Atur Kursi Bus"}
            </h1>

            <p className="text-sm text-gray-500">
              Drag kursi, atur baris/kolom, lalu simpan layout.
            </p>
          </div>
        </div>

      {loading || !bus ? (
        <Loading />
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-sm sm:p-5">
          <SeatLayoutEditor
            embedded
            open
            bus={bus}
            onClose={() => router.push("/dasbor/bus")}
            onSaved={() => refetch()}
          />
        </div>
      )}
    </section>
  )
}
