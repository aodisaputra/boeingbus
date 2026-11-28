"use client"

import Link from "next/link"
import { MoreHorizontal, type LucideIcon } from "lucide-react"
import { Button } from "@/components/shadcn/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu"

export type TableActionItem = {
  label: string
  icon?: LucideIcon
  onSelect?: () => void
  href?: string
  destructive?: boolean
  disabled?: boolean
  separatorBefore?: boolean
}

export default function TableActionMenu({
  items,
  label = "Aksi",
}: {
  items: TableActionItem[]
  label?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="h-9 w-9" aria-label={label}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {items.map((item) => {
          const Icon = item.icon
          const className = item.destructive
            ? "text-red-600 focus:bg-red-50 focus:text-red-700"
            : undefined

          return (
            <div key={item.label}>
              {item.separatorBefore && <DropdownMenuSeparator />}
              {item.href ? (
                <DropdownMenuItem asChild disabled={item.disabled} className={className}>
                  <Link href={item.href}>
                    {Icon && <Icon className="h-3.5 w-3.5" />}
                    {item.label}
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  disabled={item.disabled}
                  className={className}
                  onClick={item.onSelect}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  {item.label}
                </DropdownMenuItem>
              )}
            </div>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
