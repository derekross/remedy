import { cva } from "class-variance-authority"

/**
 * iOS-style buttons.
 * - default:     filled accent (primary action, one per screen)
 * - secondary:   tinted accent (secondary action)
 * - outline:     grey fill, label colour (neutral action; kept for API compatibility)
 * - ghost:       plain, accent label, no background (tertiary)
 * - link:        inline text link in accent
 * - destructive: filled red (irreversible actions only)
 * Heights are 44px (default), matching Apple's minimum touch target.
 */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-[12px] text-[17px] font-semibold tracking-[-0.003em] whitespace-nowrap select-none transition-[background-color,color,opacity] duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-70 disabled:pointer-events-none disabled:opacity-40 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-destructive/30",
        outline:
          "bg-fill text-foreground hover:bg-muted",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "text-tint hover:bg-tint-soft",
        link: "h-auto px-0 text-tint underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 has-[>svg]:px-3.5",
        xs: "h-7 gap-1 rounded-full px-2.5 text-[13px] has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-10 gap-1.5 rounded-full px-3.5 text-[15px] has-[>svg]:px-3 [&_svg:not([class*='size-'])]:size-4",
        lg: "h-[50px] rounded-[14px] px-6 has-[>svg]:px-5",
        icon: "size-11 rounded-full",
        "icon-xs": "size-7 rounded-full [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-10 rounded-full",
        "icon-lg": "size-12 rounded-full",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
