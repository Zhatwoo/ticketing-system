import type { Plan } from "./api/types";

const dateTime = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 2, minimumFractionDigits: 0 });

export const formatDateTime = (at: number) => dateTime.format(at * 1000);
export const formatDate = (at: number) => dateOnly.format(at * 1000);
/** Amounts travel as centavos. */
export const formatPeso = (centavos: number) => peso.format(centavos / 100);
export const formatPrice = (plan: Plan) =>
  plan.monthlyPrice === null ? "Price not set yet" : plan.monthlyPrice === 0 ? "Free" : `${formatPeso(plan.monthlyPrice)} a month`;

/** "5 minutes ago" or "in 2 hours". */
export function formatRelative(at: number, now: number) {
  const diff = at - now;
  const size = Math.abs(diff);
  if (size < 60) return diff > 0 ? "in less than a minute" : "just now";
  if (size < 3600) return relative.format(Math.trunc(diff / 60), "minute");
  if (size < 86_400) return relative.format(Math.trunc(diff / 3600), "hour");
  return relative.format(Math.trunc(diff / 86_400), "day");
}

/** "45 min", "3 hr 20 min" or "2 days 4 hr". */
export function formatMinutes(minutes: number) {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ""}`;
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  return `${days} ${days === 1 ? "day" : "days"}${hours ? ` ${hours} hr` : ""}`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
