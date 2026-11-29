// app/lib/format.ts

// Takes money in minor units (cents/paisa): 1050 -> "$10.50"
export function formatMoney(minor: bigint | string | number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    Number(minor) / 100
  );
}

// 2026-11-29 -> "29 Nov 2026"
export function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}