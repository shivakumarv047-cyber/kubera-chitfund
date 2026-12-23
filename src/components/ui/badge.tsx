import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-border bg-secondary text-secondary-foreground",
        gold: "border-[#D69D12]/40 bg-[#FDEAB8] text-[#6B4A00] dark:bg-[#3A2B05] dark:text-[#F8CC57]",
        emerald: "border-[#118A5B]/30 bg-[#E6F6EF] text-[#0B6642] dark:bg-[#0D3124] dark:text-[#5CD3A4]",
        coral: "border-[#E5533D]/30 bg-[#FDECE9] text-[#A62D1B] dark:bg-[#3B1712] dark:text-[#FF9585]",
        violet: "border-[#6C4CD3]/30 bg-[#EFEAFA] text-[#4A2DA6] dark:bg-[#241A47] dark:text-[#BBA7F5]",
        outline: "text-foreground border-border",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
