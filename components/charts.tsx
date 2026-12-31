"use client";

import { useState } from "react";

const dayFormat = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const shortFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** The next round number, for the top of the axis. */
function niceMax(n: number) {
  const power = 10 ** Math.floor(Math.log10(n || 1));
  return [1, 2, 5, 10].map((m) => m * power).find((m) => m >= n)!;
}

/**
 * Bars per day, one plot per series, all on the same scale. More than 92 days become weeks, so bars stay readable.
 * `dates` are YYYY-MM-DD; every `values` has one number per date.
 */
export function DayCharts({ label, dates, series }: { label: string; dates: string[]; series: { name: string; values: number[] }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const size = dates.length > 92 ? 7 : 1;
  const starts = dates.filter((_, i) => i % size === 0);
  const plots = series.map((s) => ({ name: s.name, values: starts.map((_, i) => sum(s.values.slice(i * size, (i + 1) * size))) }));
  const max = niceMax(Math.max(0, ...plots.flatMap((p) => p.values)));
  const last = starts.length - 1;
  if (last < 0) return <p className="text-muted">No data</p>;

  const nameOf = (i: number) => (size === 7 ? `Week of ${shortFormat.format(new Date(starts[i]))}` : dayFormat.format(new Date(starts[i])));
  // One series needs no name: `label` and the heading already say what is counted.
  const read = (values: number[]) => plots.map((p, i) => (plots.length > 1 ? `${values[i]} ${p.name.toLowerCase()}` : values[i])).join(", ");
  const at = active === null ? null : Math.min(active, last);
  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(last, Math.floor(((e.clientX - box.left) / box.width) * starts.length))));
  };

  return (
    <div>
      <p className="mb-3 min-h-6">
        {at === null ? "Total" : nameOf(at)}: <strong className="font-semibold">{read(plots.map((p) => (at === null ? sum(p.values) : p.values[at])))}</strong>
      </p>
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${label}. Use the arrow keys to read each ${size === 7 ? "week" : "day"}.`}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={at ?? last}
        aria-valuetext={`${nameOf(at ?? last)}: ${read(plots.map((p) => p.values[at ?? last]))}`}
        className="grid touch-pan-y gap-5"
        onPointerDown={point}
        onPointerMove={point}
        onPointerLeave={(e) => {
          // After a tap the value stays on screen; there is no pointer left to hover with.
          if (e.pointerType === "mouse") setActive(null);
        }}
        onFocus={() => setActive((i) => i ?? last)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const from = at ?? last;
          const next = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: last }[e.key];
          if (next === undefined) return;
          e.preventDefault();
          setActive(Math.max(0, Math.min(last, next)));
        }}
      >
        {plots.map((p) => (
          <div key={p.name} aria-hidden="true">
            <div className="flex justify-between text-sm text-muted">
              <span>{plots.length > 1 && p.name}</span>
              <span className="tabular-nums">{max.toLocaleString("en")}</span>
            </div>
            <div className="flex h-28 border-y border-line forced-color-adjust-none">
              {p.values.map((value, i) => (
                <div key={starts[i]} className={`flex min-w-0 flex-1 items-end justify-center ${starts.length > 31 ? "px-[0.5px]" : "px-px"} ${i === at ? "bg-teal-soft" : ""}`}>
                  <div className="w-full max-w-6 rounded-t bg-teal" style={{ height: `${(value / max) * 100}%` }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex justify-between text-sm text-muted">
        <span>{shortFormat.format(new Date(starts[0]))}</span>
        {last > 0 && <span>{shortFormat.format(new Date(starts[last]))}</span>}
      </div>
      <details className="mt-2">
        <summary className="text-link inline-flex min-h-11 items-center">Show as table</summary>
        <div className="overflow-x-auto">
          <table className="table">
            <caption className="sr-only">{label}</caption>
            <thead>
              <tr>
                <th scope="col">{size === 7 ? "Week" : "Day"}</th>
                {plots.map((p) => (
                  <th key={p.name} scope="col">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {starts.map((start, i) => (
                <tr key={start}>
                  <th scope="row">{nameOf(i)}</th>
                  {plots.map((p) => (
                    <td key={p.name} className="tabular-nums">
                      {p.values[i]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** One whole split into named parts. The list carries every value, so the bar itself is only a picture. */
export function PartsBar({ parts }: { parts: { name: string; value: number; className: string }[] }) {
  const total = sum(parts.map((p) => p.value));
  return (
    <div>
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-mist forced-color-adjust-none">
        {parts.map((p) => p.value > 0 && <div key={p.name} title={`${p.name}: ${p.value}`} className={p.className} style={{ width: `${(p.value / total) * 100}%` }} />)}
      </div>
      <dl className="mt-3 divide-y divide-line">
        {parts.map((p) => (
          <div key={p.name} className="flex items-center gap-3 py-2.5">
            <span aria-hidden="true" className={`size-3 shrink-0 rounded-sm forced-color-adjust-none ${p.className}`} />
            <dt>{p.name}</dt>
            <dd className="ml-auto font-semibold tabular-nums">{p.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Rows with their value written out and a bar to compare them. */
export function RankedBars({ rows }: { rows: { name: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="grid gap-4">
      {rows.map((r, i) => (
        <li key={i}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 break-words">{r.name}</span>
            <span className="font-semibold tabular-nums">{r.count}</span>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-2 forced-color-adjust-none">
            <div className="h-full rounded-r bg-teal" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
