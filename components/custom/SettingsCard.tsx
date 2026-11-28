import { ReactNode } from "react"

export default function SettingsCard({
  icon,
  title,
  description,
  children,
  tone = "default",
}: {
  icon?: ReactNode
  title: string
  description?: string
  children: ReactNode
  tone?: "default" | "danger"
}) {
  return (
    <section
      className={`rounded-2xl border bg-white p-6 shadow-sm ${
        tone === "danger" ? "border-red-100" : "border-gray-200"
      }`}
    >
      <div className="flex items-start gap-3">
        {icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              tone === "danger"
                ? "bg-red-50 text-red-600"
                : "bg-green-50 text-green-700"
            }`}
          >
            {icon}
          </div>
        )}
        <div>
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          {description && (
            <p className="mt-1 text-xs text-gray-500">{description}</p>
          )}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  )
}
