
"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker, getDefaultClassNames } from "react-day-picker"
import { id } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/shadcn/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  const defaultClassNames = getDefaultClassNames()

  return (
    <DayPicker
      locale={id}
      showOutsideDays={showOutsideDays}
      className={cn("w-fit rounded-xl bg-white p-2", className)}
      classNames={{
        ...defaultClassNames,

        root: cn(defaultClassNames.root, "w-fit"),

        months: cn(
          defaultClassNames.months,
          "relative flex flex-col gap-4 sm:flex-row"
        ),

        month: cn(defaultClassNames.month, "space-y-3"),

        month_caption: cn(
          defaultClassNames.month_caption,
          "flex h-8 items-center justify-center px-9"
        ),

        caption_label: cn(
          defaultClassNames.caption_label,
          "text-[13px] font-semibold tracking-tight text-gray-800"
        ),

        nav: cn(
          defaultClassNames.nav,
          "absolute inset-x-0 top-0 flex items-center justify-between"
        ),

        button_previous: cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "h-7 w-7 rounded-lg border border-gray-200 bg-white p-0",
          "text-gray-600 transition-all duration-200",
          "hover:border-green-500 hover:bg-green-50 hover:text-green-700",
          "active:scale-90",
          "focus-visible:ring-2 focus-visible:ring-green-500/30",
          defaultClassNames.button_previous
        ),

        button_next: cn(
          buttonVariants({ variant: "outline", size: "icon" }),
          "h-7 w-7 rounded-lg border border-gray-200 bg-white p-0",
          "text-gray-600 transition-all duration-200",
          "hover:border-green-500 hover:bg-green-50 hover:text-green-700",
          "active:scale-90",
          "focus-visible:ring-2 focus-visible:ring-green-500/30",
          defaultClassNames.button_next
        ),

        month_grid: cn(
          defaultClassNames.month_grid,
          "w-full border-collapse"
        ),

        weekdays: cn(
          defaultClassNames.weekdays,
          "grid grid-cols-7 w-full"
        ),

        weekday: cn(
          defaultClassNames.weekday,
          "w-8 text-center text-[10px] font-semibold uppercase tracking-wide text-gray-400"
        ),

        week: cn(
          defaultClassNames.week,
          "flex w-full gap-1 mt-2"
        ),

        day: cn(
          defaultClassNames.day,
          "relative h-8 w-8 p-0 text-center text-xs"
        ),

        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 w-8 rounded-lg p-0 text-[11px] font-medium text-gray-700",
          "transition-all duration-200 ease-out",
          "hover:bg-green-50 hover:text-green-700 hover:scale-105",
          "active:scale-90",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-500/40 focus-visible:ring-offset-1",
          defaultClassNames.day_button
        ),

        range_start: cn(
  defaultClassNames.range_start,
  "rounded-l-lg shadow-md"
),

range_middle: cn(
  defaultClassNames.range_middle,
  "!bg-gray-50 !text-black",
  "[&>button]:!bg-gray-50",
  "[&>button]:!text-black",
  "[&>button]:!rounded-md",
  "[&>button]:shadow-sm"
),

range_end: cn(
  defaultClassNames.range_end,
  "rounded-r-lg shadow-md"
),

        selected: cn(
          defaultClassNames.selected,
          "rounded-lg bg-green-700 text-white shadow-sm",
          "hover:bg-green-800 hover:text-white",
          "focus:bg-green-700 focus:text-white",
          "[&_button]:text-white"
        ),

        today: cn(
          defaultClassNames.today,
          "[&>button]:!bg-green-100",
          "[&>button]:!text-green-800",
          "[&>button]:!font-bold",
          "[&>button]:!rounded-lg",
          "[&>button]:hover:!bg-green-150",
          "[&>button]:!shadow-sm",
          "[&>button]:!transition-all",
          "[&>button]:!duration-200"
        ),

        outside: cn(
          defaultClassNames.outside,
          "text-gray-300 opacity-50"
        ),

        disabled: cn(
          defaultClassNames.disabled,
          "cursor-not-allowed text-gray-300 opacity-40"
        ),

        hidden: cn(
          defaultClassNames.hidden,
          "invisible"
        ),

        ...classNames,
      }}
      components={{
        Chevron: ({ orientation, ...iconProps }) =>
          orientation === "left" ? (
            <ChevronLeft
              {...iconProps}
              className="h-3 w-3"
              strokeWidth={2.2}
            />
          ) : (
            <ChevronRight
              {...iconProps}
              className="h-3 w-3"
              strokeWidth={2.2}
            />
          ),
      }}
      {...props}
    />
  )
}

export { Calendar }
