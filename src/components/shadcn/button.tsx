"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Sorted · Button
 *
 * shadcn/ui Button on the Sorted tokens. Two rules live here:
 *
 * 1. FOCUS RINGS ARE DRAWN OUTWARD. `--focus` on `--ink` measures 1.37:1, so an
 *    inset ring on the ink-filled primary would be invisible. The global
 *    `:focus-visible` outline sits outside the pill, on cream.
 *
 * 2. THE BUSY STATE NEVER DIMS. A busy button keeps its full contrast (cream on
 *    ink is 16.08:1) and is `aria-busy` and `disabled`, so the double-submit
 *    guard is enforced by the DOM and not only by React state.
 */
const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-8 whitespace-nowrap",
    "font-sans font-semibold rounded-pill border-hair",
    "cursor-pointer select-none",
    "transition-colors duration-hover ease-out",
    "disabled:cursor-default",
  ].join(" "),
  {
    variants: {
      variant: {
        /** Ink fill, cream text. One per view. */
        primary: "border-ink bg-ink text-bg hover:bg-[#333]",
        /** Surface fill, ink text, a darker rule. The default look for every other action. */
        ghost: "border-rule-2 bg-surface text-ink hover:bg-ink-wash",
        /** No border, no fill. For anything that must not look pressable. */
        bare: "border-transparent bg-transparent text-dim-2 hover:text-ink",
      },
      size: {
        default: "text-body-s px-22 py-10",
        sm: "text-caption px-18 py-8",
        block: "w-full text-body px-32 py-14",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** In flight: held at full contrast, not dimmed, and not clickable again. */
  busy?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, busy = false, disabled, children, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : (type ?? "button")}
        aria-busy={busy || undefined}
        // `||`, never `??`: an explicit `disabled={false}` must not hide the busy state from the DOM.
        disabled={Boolean(disabled) || busy}
        data-busy={busy ? "" : undefined}
        className={cn(
          buttonVariants({ variant, size }),
          !busy && "disabled:opacity-[.55]",
          className,
        )}
        {...props}
      >
        {children}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
