import type { FactoryRef } from "./types";

/** Compact revenue: $247.8M, $2.08B. */
export function money(v: number): string {
  if (Math.abs(v) >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (Math.abs(v) >= 1e3) return `$${(v / 1e3).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

/** Prices and unit costs with cents: $64.77. */
export function price(v: number): string {
  return `$${v.toFixed(2)}`;
}

/** Thousands separators: 3,825,108. */
export function num(v: number): string {
  return v.toLocaleString("en-US");
}

/** "9 Dec 2026". */
export function date(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** "Zenith Industrial — Shenzhen Plant" → "Shenzhen Plant". */
export function plantName(f: FactoryRef): string {
  const parts = f.name.split(" — ");
  return parts[parts.length - 1];
}

/** "Shenzhen, China", or "address unknown, China" when the city is missing. */
export function location(f: FactoryRef): string {
  return `${f.city ?? "address unknown"}, ${f.country}`;
}
