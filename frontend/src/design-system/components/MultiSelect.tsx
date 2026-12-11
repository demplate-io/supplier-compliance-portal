import { useEffect, useId, useRef, useState } from "react";

import { cn } from "../lib/cn";
import { Icon } from "../primitives/Icon";

export type FilterOption<T extends string> = { value: T; label: string; count: number };

const row =
  "flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-small whitespace-nowrap hover:bg-muted has-[:focus-visible]:bg-muted";

/**
 * A filter of one or more options in a dropdown. An empty `value` means all.
 * Ticking every option, or unticking the last one, goes back to all.
 */
export function MultiSelect<T extends string>({
  label,
  allLabel,
  pluralLabel,
  allCount,
  count,
  options,
  value,
  onChange,
  fullWidth = false,
  className,
}: {
  /** What it filters, e.g. "Show the toys of". Screen readers hear "label: summary count". */
  label: string;
  /** e.g. "All suppliers". */
  allLabel: string;
  /** e.g. "suppliers", for "2 suppliers". */
  pluralLabel: string;
  allCount: number;
  /** How many match the current choice; options can overlap, so the caller counts. */
  count: number;
  options: FilterOption<T>[];
  value: T[];
  onChange: (value: T[]) => void;
  /** Fill the container. */
  fullWidth?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    // Escape, or focus leaving it, closes it too. Listeners, so the wrapper stays a plain element.
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    const left = (e: FocusEvent) => {
      if (!(e.relatedTarget instanceof Node && root.current?.contains(e.relatedTarget))) setOpen(false);
    };
    const el = root.current;
    document.addEventListener("pointerdown", outside);
    el?.addEventListener("keydown", escape);
    el?.addEventListener("focusout", left);
    return () => {
      document.removeEventListener("pointerdown", outside);
      el?.removeEventListener("keydown", escape);
      el?.removeEventListener("focusout", left);
    };
  }, [open]);

  const chosen = options.filter((o) => value.includes(o.value));
  const summary = chosen.length === 1 ? chosen[0].label : `${chosen.length} ${pluralLabel}`;
  const shown = chosen.length === 0 ? allLabel : summary;

  const toggle = (v: T) => {
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v];
    onChange(next.length === options.length ? [] : next);
  };

  return (
    <div ref={root} className={cn("relative max-w-full", fullWidth ? "w-full" : "w-fit", className)}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-full max-w-full items-center gap-2 rounded-md border border-border-strong bg-card px-3 text-small font-semibold transition-colors hover:border-border-hover"
      >
        <Icon name="filter" size={15} />
        <span className="sr-only">{label}:</span>
        <span className="flex-1 truncate text-left">{shown}</span>
        <span className="rounded-full bg-muted px-[7px] py-px text-[11px] leading-4 font-bold text-foreground-secondary tabular-nums">
          {count}
        </span>
        <span aria-hidden="true" className={cn("text-muted-foreground transition-transform", open && "rotate-180")}>
          <Icon name="chevron-down" size={15} />
        </span>
      </button>
      <div
        id={panelId}
        role="group"
        aria-label={label}
        hidden={!open}
        className="absolute top-full left-0 z-20 mt-1.5 flex min-w-full flex-col gap-0.5 rounded-lg border border-border bg-card p-1.5 shadow-md"
      >
        <label className={cn(row, "border-b border-border-hairline pb-2.5")}>
          <input
            type="checkbox"
            checked={value.length === 0}
            onChange={() => onChange([])}
            className="m-0 size-4 flex-none accent-primary"
          />
          <span className="flex-1 font-semibold">{allLabel}</span>
          <span className="text-muted-foreground tabular-nums">{allCount}</span>
        </label>
        {options.map((o) => (
          <label key={o.value} className={row}>
            <input
              type="checkbox"
              checked={value.includes(o.value)}
              onChange={() => toggle(o.value)}
              className="m-0 size-4 flex-none accent-primary"
            />
            <span className="flex-1">{o.label}</span>
            <span className="text-muted-foreground tabular-nums">{o.count}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
