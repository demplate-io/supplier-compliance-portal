import type { ButtonHTMLAttributes, MouseEvent } from "react";

import { cn } from "../lib/cn";

type Variant = "primary" | "secondary" | "destructive" | "ghost" | "link" | "link-muted";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  primary:
    "font-semibold border border-primary bg-primary text-primary-foreground hover:bg-primary-hover hover:border-primary-hover",
  secondary: "font-semibold border border-border-strong bg-card text-foreground hover:bg-muted",
  destructive: "font-semibold border border-destructive bg-destructive text-destructive-foreground",
  ghost:
    "font-semibold border border-transparent bg-transparent text-foreground-secondary hover:bg-muted hover:text-foreground",
  link: "font-medium border-0 bg-transparent p-0 text-primary underline underline-offset-3",
  "link-muted": "font-normal border-0 bg-transparent p-0 text-foreground-secondary underline underline-offset-3",
};

const sizes: Record<Size, string> = {
  md: "h-9 px-4",
  sm: "h-8 px-3",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  /** aria-disabled, not disabled: stays focusable and points to its reason. */
  blocked?: boolean;
  blockedReasonId?: string;
};

export function Button({
  variant = "secondary",
  size = "md",
  blocked = false,
  blockedReasonId,
  className,
  onClick,
  type = "button",
  ...rest
}: ButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (blocked) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  };
  return (
    <button
      type={type}
      aria-disabled={blocked || undefined}
      aria-describedby={blockedReasonId}
      onClick={handleClick}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-sm font-sans whitespace-nowrap transition-colors",
        variants[variant],
        !variant.startsWith("link") && sizes[size],
        variant.startsWith("link") ? "font-[inherit] text-[length:inherit]" : "text-body",
        blocked && "cursor-not-allowed opacity-50",
        className,
      )}
      {...rest}
    />
  );
}
