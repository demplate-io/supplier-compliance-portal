import { useEffect, useId, useRef, type ReactNode } from "react";

import { cn } from "../lib/cn";

/** Native <dialog>: showModal() traps focus, which returns to the opener on close. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  width = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={cn(
        "m-auto max-h-[calc(100vh-48px)] max-w-[calc(100vw-48px)] overflow-auto rounded-2xl border border-border bg-card p-6 text-foreground shadow-lg backdrop:bg-overlay",
        width === "sm" ? "w-[520px]" : "w-[560px]",
      )}
    >
      {open && (
        <div className="flex flex-col gap-4.5">
          <h2 id={titleId} className="m-0 text-title">
            {title}
          </h2>
          {children}
          {footer && <div className="flex justify-end gap-2">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
