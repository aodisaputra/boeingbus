"use client";

import { useEffect, useMemo, useState } from "react";

type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
};

function calculate(target: Date): CountdownParts {
  const diff = Math.max(0, target.getTime() - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    expired: diff <= 0,
  };
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export default function CountdownTimer({
  targetDate,
  label,
  onExpire,
  variant = "amber",
  className = "",
}: {
  targetDate: string | Date | null | undefined;
  label?: string;
  onExpire?: () => void;
  variant?: "amber" | "green" | "red" | "slate";
  className?: string;
}) {
  const target = useMemo(() => {
    if (!targetDate) return null;
    const parsed = targetDate instanceof Date ? targetDate : new Date(targetDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }, [targetDate]);

  const [parts, setParts] = useState<CountdownParts | null>(null);

  useEffect(() => {
    if (!target) {
      setParts(null);
      return;
    }

    let fired = false;
    const update = () => {
      const next = calculate(target);
      setParts(next);
      if (next.expired && !fired) {
        fired = true;
        onExpire?.();
      }
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [target, onExpire]);

  const palette = {
    amber: {
      shell: "border-amber-200 bg-amber-50 text-amber-800",
      box: "bg-white border-amber-200 text-amber-900",
      muted: "text-amber-700",
    },
    green: {
      shell: "border-green-200 bg-green-50 text-green-800",
      box: "bg-white border-green-200 text-green-900",
      muted: "text-green-700",
    },
    red: {
      shell: "border-red-200 bg-red-50 text-red-800",
      box: "bg-white border-red-200 text-red-900",
      muted: "text-red-700",
    },
    slate: {
      shell: "border-gray-200 bg-gray-50 text-gray-700",
      box: "bg-white border-gray-200 text-gray-900",
      muted: "text-gray-500",
    },
  }[variant];

  const items = [
    { value: parts?.days ?? 0, label: "Hari" },
    { value: parts?.hours ?? 0, label: "Jam" },
    { value: parts?.minutes ?? 0, label: "Menit" },
    { value: parts?.seconds ?? 0, label: "Detik" },
  ];

  return (
    <div className={`rounded-xl border px-3 py-2.5 ${palette.shell} ${className}`}>
      {label && (
        <p className={`mb-1.5 text-[10px] font-semibold uppercase tracking-wider ${palette.muted}`}>
          {label}
        </p>
      )}
      <div className="grid grid-cols-4 gap-1.5">
        {items.map((item) => (
          <div
            key={item.label}
            className={`rounded-lg border px-1 py-1.5 text-center ${palette.box}`}
          >
            <p className="font-mono text-base font-bold leading-none">
              {parts ? pad(item.value) : "--"}
            </p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-wider opacity-70">
              {item.label}
            </p>
          </div>
        ))}
      </div>
      {parts?.expired && (
        <p className={`mt-1.5 text-[11px] font-medium ${palette.muted}`}>
          Waktu telah berakhir.
        </p>
      )}
    </div>
  );
}
