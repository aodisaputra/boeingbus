import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { LoaderCircle } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 ease-out hover:-translate-y-px focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-600/15 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:translate-y-0 disabled:scale-100 disabled:opacity-50 motion-reduce:transform-none motion-reduce:transition-none",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-tr from-green-600 via-green-700 to-green-900 text-white shadow-md shadow-green-700/20 hover:opacity-95",
        primary:
          "bg-gradient-to-tr from-green-600 via-green-700 to-green-900 text-white shadow-md shadow-green-700/20 hover:opacity-95",
        outline:
          "border border-gray-200 bg-white text-gray-800 hover:border-green-300 hover:bg-green-50",
        ghost: "text-gray-700 hover:bg-green-50 hover:text-green-800",
        danger:
          "bg-gradient-to-tr from-red-500 to-red-700 text-white shadow-md shadow-red-600/20 hover:opacity-95",
        partner: "bg-red-600 text-white hover:bg-red-700",
      },
      size: {
        default: "h-11 px-5 py-2.5",
        sm: "h-9 px-3.5 text-xs",
        lg: "h-12 px-6",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    loading?: boolean
  }) {
  const isDisabled = Boolean(disabled || loading)

  if (asChild) {
    return (
      <Slot
        className={cn(buttonVariants({ variant, size, className }))}
        aria-disabled={isDisabled || undefined}
        {...props}
      >
        {children}
      </Slot>
    )
  }

  return (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={isDisabled}
      aria-disabled={isDisabled || undefined}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

export { Button, buttonVariants }
