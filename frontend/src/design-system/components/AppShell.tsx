import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import { cn } from "../lib/cn";

export type RailItem = {
  /** Leave out for a destination that isn't built: shown disabled and announced as such. */
  to?: string;
  label: string;
  icon: ReactNode;
  /** Also active on these paths. */
  matches?: string[];
};

const railButton =
  "relative flex size-11 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function RailButton({ item, active }: { item: RailItem; active: boolean }) {
  if (!item.to) {
    return (
      <button
        type="button"
        disabled
        aria-label={`${item.label}, not available yet`}
        className={cn(railButton, "cursor-not-allowed text-muted-foreground opacity-45")}
      >
        {item.icon}
      </button>
    );
  }
  return (
    <Link
      to={item.to}
      aria-label={item.label}
      title={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        railButton,
        active
          ? "bg-primary-subtle text-primary-subtle-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {item.icon}
    </Link>
  );
}

const NO_ITEMS: RailItem[] = [];

/** A 74 px icon rail, a 66 px header and a scrolling main. Only main scrolls. */
export function AppShell({
  brand,
  brandTo,
  brandLabel,
  railLabel,
  nav,
  footerNav = NO_ITEMS,
  avatar,
  header,
  children,
}: {
  brand: ReactNode;
  brandTo: string;
  brandLabel: string;
  railLabel: string;
  nav: RailItem[];
  footerNav?: RailItem[];
  avatar?: ReactNode;
  header: ReactNode;
  children: ReactNode;
}) {
  const { pathname } = useLocation();
  const isActive = (item: RailItem) =>
    !!item.to && (pathname === item.to || (item.matches ?? []).some((m) => pathname.startsWith(m)));
  const rail = (items: RailItem[]) =>
    items.map((item) => <RailButton key={item.label} item={item} active={isActive(item)} />);

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-background">
      <a
        href="#main"
        className="sr-only rounded-sm bg-card px-3 py-2 shadow-md focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50"
      >
        Skip to main content
      </a>
      <aside
        aria-label={railLabel}
        className="flex w-[74px] flex-none flex-col items-center gap-1.5 border-r border-border bg-card py-4"
      >
        <Link
          to={brandTo}
          aria-label={brandLabel}
          className="mb-3.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {brand}
        </Link>
        <nav aria-label="Primary" className="flex flex-col items-center gap-1.5">
          {rail(nav)}
        </nav>
        <div className="flex-1" />
        {footerNav.length > 0 && (
          <nav aria-label="Secondary" className="flex flex-col items-center gap-1.5">
            {rail(footerNav)}
          </nav>
        )}
        {avatar && <div className="mt-1">{avatar}</div>}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-[66px] flex-none flex-wrap items-center gap-4 border-b border-border bg-card px-[22px] py-2">
          {header}
        </header>
        <main id="main" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-auto focus:outline-none">
          {children}
        </main>
      </div>
    </div>
  );
}

/** Initials in a circle, with the full name for screen readers. */
export function Avatar({ name, label }: { name: string; label: string }) {
  const initials = name
    .split(/[\s-]+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      title={label}
      className="flex size-[34px] items-center justify-center rounded-full bg-primary-subtle text-[13px] font-bold text-primary-subtle-foreground"
    >
      <span aria-hidden="true">{initials}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
