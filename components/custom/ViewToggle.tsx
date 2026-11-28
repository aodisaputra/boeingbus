"use client";

import { LayoutGrid, List } from "lucide-react";

export default function ViewToggle({
  view,
  onChange,
}: {
  view: "table" | "card";
  onChange: (view: "table" | "card") => void;
}) {
  return (
    <div className="flex h-10 items-center gap-1 rounded-xl border border-gray-200 bg-gray-100 p-1">
      <button
        type="button"
        onClick={() => onChange("table")}
        aria-label="Tampilan tabel"
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
          view === "table"
            ? "bg-white text-green-700 shadow-sm"
            : "text-gray-500 hover:text-gray-700"
        }`}
      >
        <List className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => onChange("card")}
        aria-label="Tampilan kartu"
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
          view === "card"
            ? "bg-white text-green-700 shadow-sm"
            : "text-gray-500 hover:text-gray-700"
        }`}
      >
        <LayoutGrid className="h-4 w-4" />
      </button>
    </div>
  );
}
