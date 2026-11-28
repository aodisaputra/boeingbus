"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";

type ClockParts = {
  day: string;
  date: string;
  time: string;
};

function getClockParts(date: Date): ClockParts {
  const day = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    weekday: "long",
  }).format(date);

  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);

  const time = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);

  return { day, date: datePart, time };
}

export default function LiveClock({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const [parts, setParts] = useState<ClockParts | null>(null);

  useEffect(() => {
    const update = () => setParts(getClockParts(new Date()));
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  if (compact) {
    return (
      <span className={`inline-flex items-center gap-2 font-mono text-xs ${className}`}>
        <Clock3 className="h-3.5 w-3.5" />
        <span>{parts?.time ?? "--:--:--"}</span>
        <span className="text-[10px] font-sans text-gray-500">WITA</span>
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 rounded-2xl border border-gray-200 bg-white/90 px-4 py-3 shadow-sm backdrop-blur ${className}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-50 text-green-700">
        <Clock3 className="h-4 w-4" />
      </div>
      <div className="leading-tight">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          Waktu Indonesia Tengah
        </p>
        <p className="font-mono text-sm font-bold text-gray-900">
          {parts?.time ?? "--:--:--"}{" "}
          <span className="text-[10px] font-sans font-medium text-gray-500">WITA</span>
        </p>
        <p className="text-[11px] text-gray-500">
          {parts ? `${parts.day}, ${parts.date}` : "Memuat waktu..."}
        </p>
      </div>
    </div>
  );
}
