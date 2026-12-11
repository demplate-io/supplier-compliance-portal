import { Link, useLocation } from "react-router-dom";

import { cn } from "../lib/cn";

export type NavItem = {
  to: string;
  label: string;
  /** A count pill. Leave out when there is nothing to count. */
  count?: number;
  /** What the count counts, read after it: "3 open". */
  countLabel?: string;
  /** Also active on these paths. */
  matches?: string[];
};

/** Links on an inset track; the active one is a raised white pill with aria-current. */
export function SegmentedNav({
  items,
  label,
  size = "md",
  fullWidth = false,
  className,
}: {
  items: NavItem[];
  label: string;
  size?: "md" | "sm";
  /** Fill the container, the items sharing it evenly. */
  fullWidth?: boolean;
  className?: string;
}) {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label={label}
      className={cn(
        "flex max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1",
        fullWidth ? "w-full" : "w-fit",
        className,
      )}
    >
      {items.map((item) => {
        const active = pathname === item.to || (item.matches ?? []).some((m) => pathname.startsWith(m));
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded-md font-semibold whitespace-nowrap no-underline transition-colors",
              fullWidth && "flex-1 justify-center",
              size === "md" ? "px-4 py-2 text-body" : "px-3 py-1.5 text-small",
              active ? "bg-card text-foreground shadow-xs" : "text-foreground-secondary hover:text-foreground",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-[7px] py-px text-[11px] leading-4 font-bold tabular-nums",
                  item.count > 0 ? "bg-count text-count-foreground" : "bg-card text-muted-foreground",
                )}
              >
                {item.count}
                {item.countLabel && <span className="sr-only"> {item.countLabel}</span>}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
