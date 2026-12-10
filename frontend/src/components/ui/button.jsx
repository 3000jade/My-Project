import * as React from "react";
import { Slot, Slottable } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/utils/cn";
import { Spinner } from "./spinner";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold transition-all duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:border-primary disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer rounded-lg",
  {
    variants: {
      variant: {
        default: "bg-primary text-on-primary hover:bg-primary-hover shadow-xs active:bg-primary-container [&_svg]:text-on-primary [&_.material-symbols-outlined]:text-on-primary [&_[data-icon]]:text-on-primary",
        terracotta: "bg-accent text-on-accent hover:bg-accent-hover shadow-xs font-semibold",
        coral: "bg-accent text-on-accent hover:bg-accent-hover shadow-xs font-semibold",
        secondary: "bg-surface-variant text-on-surface border border-outline hover:bg-outline/40 shadow-2xs",
        outline: "border border-outline bg-surface text-on-surface hover:bg-background hover:border-outline-variant shadow-2xs",
        ghost: "text-on-surface hover:bg-surface-variant",
        destructive: "bg-destructive text-white hover:bg-red-700 shadow-xs",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-6 text-sm",
        icon: "size-10 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export const Button = React.forwardRef(
  ({ className, variant, size, loading = false, disabled, children, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading ? "true" : undefined}
        {...props}
      >
        {loading && (
          <Spinner size="sm" className="text-current shrink-0 motion-safe:animate-spin mr-1.5" />
        )}
        <Slottable>{children}</Slottable>
      </Comp>
    );
  }
);
Button.displayName = "Button";

export default Button;
