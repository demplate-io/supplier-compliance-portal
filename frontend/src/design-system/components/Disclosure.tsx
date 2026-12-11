import { useId, useState, type ReactNode } from "react";

import { cn } from "../lib/cn";
import { Icon } from "../primitives/Icon";

/** A button that shows or hides a section. Hidden content stays in the page, so its state survives. */
export function Disclosure({
  label,
  children,
  defaultOpen = false,
  className,
}: {
  /** The button's text, e.g. "Supplier details". aria-expanded says whether it is open. */
  label: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-sm text-small font-semibold text-foreground-secondary transition-colors hover:text-foreground"
      >
        <span aria-hidden="true" className={cn("flex transition-transform", !open && "-rotate-90")}>
          <Icon name="chevron-down" size={15} />
        </span>
        {label}
      </button>
      <div id={id} hidden={!open} className="mt-3">
        {children}
      </div>
    </div>
  );
}
