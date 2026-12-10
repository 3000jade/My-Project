import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider transition-colors motion-reduce:transition-none select-none font-sans",
  {
    variants: {
      variant: {
        default: "bg-teal-50 text-primary border border-teal-200 dark:bg-teal-950/60 dark:border-teal-800",
        primary: "bg-primary text-on-primary",
        terracotta: "bg-[#FDF2EE] text-accent border border-[#F68E61]/25 font-semibold dark:bg-[#7C2D12]/40 dark:border-[#F68E61]/40",
        coral: "bg-[#FDF2EE] text-accent border border-[#F68E61]/25 font-semibold dark:bg-[#7C2D12]/40 dark:border-[#F68E61]/40",
        secondary: "bg-surface-variant text-on-surface border border-outline",
        outline: "text-on-surface border border-outline bg-surface",
        success: "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        warning: "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        destructive: "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export default Badge;
