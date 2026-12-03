import { cva } from "class-variance-authority"

/** Small pills. For trust states use SealBadge (brand/SealBadge.tsx) instead. */
export const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "bg-tint-soft text-secondary-foreground [a&]:hover:bg-tint-soft/80",
        destructive:
          "bg-flag text-flag-foreground [a&]:hover:bg-flag/90",
        outline:
          "bg-fill text-muted-foreground [a&]:hover:bg-muted",
        ghost: "text-muted-foreground [a&]:hover:bg-fill",
        link: "text-tint underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)
