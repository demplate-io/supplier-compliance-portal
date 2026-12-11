import type { InputHTMLAttributes, LabelHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

import { cn } from "../lib/cn";

const control =
  "h-9 rounded-sm border border-input bg-card px-2.5 text-body text-foreground placeholder:text-muted-foreground";

export function Label({ className, ...rest }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("font-semibold", className)} {...rest} />;
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, "box-border", className)} {...rest} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, "px-2", className)} {...rest} />;
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <div className="text-caption text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function Choice({
  type = "radio",
  label,
  className,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  type?: "radio" | "checkbox";
  label: ReactNode;
}) {
  return (
    <label className={cn("flex cursor-pointer items-center gap-2", className)}>
      <input type={type} className="m-0 size-4 flex-none accent-primary" {...rest} />
      <span>{label}</span>
    </label>
  );
}
