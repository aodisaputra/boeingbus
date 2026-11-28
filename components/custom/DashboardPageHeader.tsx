import { ReactNode } from "react"

export default function DashboardPageHeader({
  title,
  description,
  filters,
  actions,
  primaryActions,
}: {
  title: string
  description?: string
  filters?: ReactNode
  actions?: ReactNode
  primaryActions?: ReactNode
}) {
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-gray-900 sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
        </div>
        {primaryActions && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0 [&_a]:whitespace-nowrap [&_button]:whitespace-nowrap">
            {primaryActions}
          </div>
        )}
      </div>

      {(filters || actions) && (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2">{filters}</div>
          {actions && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-gray-100 pt-3 xl:border-l xl:border-t-0 xl:pl-4 xl:pt-0 [&_a]:whitespace-nowrap [&_button]:whitespace-nowrap">
              {actions}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
