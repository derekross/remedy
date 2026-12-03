import { cva } from "class-variance-authority"

/** default = iOS segmented control (grey track, white raised segment). line = underline tabs. */
export const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit items-center justify-center text-foreground group-data-[orientation=horizontal]/tabs:h-9 group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col",
  {
    variants: {
      variant: {
        default: "rounded-[9px] bg-fill p-[2px]",
        line: "gap-1 rounded-none bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)
