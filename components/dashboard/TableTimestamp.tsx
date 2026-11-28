import { formatWitaDateTime } from "@/utils/converter"

export default function TableTimestamp({
  createdAt,
  updatedAt,
}: {
  createdAt?: string | Date | null
  updatedAt?: string | Date | null
}) {
  return (
    <div className="space-y-1 whitespace-nowrap text-[11px] leading-tight">
      <p>
        <span className="text-gray-400">Dibuat </span>
        <span className="font-mono text-gray-600">
          {formatWitaDateTime(createdAt)}
        </span>
      </p>
      <p>
        <span className="text-gray-400">Diubah </span>
        <span className="font-mono text-gray-500">
          {formatWitaDateTime(updatedAt)}
        </span>
      </p>
    </div>
  )
}
