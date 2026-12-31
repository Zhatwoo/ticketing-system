"use client";

import type { ComponentProps } from "react";
import type { BusinessDay } from "@/lib/api";
import { Check } from "./ui";

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const defaultBusinessHours: BusinessDay[] = dayNames.map((_, day) => ({
  day,
  isOpen: day > 0 && day < 6,
  opensAt: "09:00",
  closesAt: "18:00",
}));

/** Put it inside a form: wrong hours stop the submit with a message on the field. */
export function BusinessHoursInput({ value, onChange }: { value: BusinessDay[]; onChange: (value: BusinessDay[]) => void }) {
  const change = (day: number, changes: Partial<BusinessDay>) =>
    onChange(value.map((d) => (d.day === day ? { ...d, ...changes } : d)));
  const allClosed = value.every((d) => !d.isOpen);
  // The week starts on Monday here, while day 0 is Sunday.
  const week = value.toSorted((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7));

  return (
    <fieldset>
      <legend className="font-medium">Business hours</legend>
      <ul className="mt-1.5 divide-y divide-line border-y border-line">
        {week.map((d) => {
          const name = dayNames[d.day];
          return (
            <li key={d.day} className="flex flex-wrap items-center justify-between gap-x-4 py-1.5">
              <div className="w-36">
                <Check
                  label={name}
                  checked={d.isOpen}
                  onChange={(e) => change(d.day, { isOpen: e.target.checked })}
                  ref={(el) => el?.setCustomValidity(allClosed ? "Open at least one day." : "")}
                />
              </div>
              {d.isOpen ? (
                <div className="flex min-w-0 items-center gap-2 pb-1.5 sm:pb-0">
                  <input
                    type="time"
                    aria-label={`${name}, opens at`}
                    className="input w-36 min-w-0 px-2.5"
                    value={d.opensAt}
                    onChange={(e) => change(d.day, { opensAt: e.target.value })}
                    required
                  />
                  <span>to</span>
                  {/* shortcut: a shift cannot pass midnight, until BusinessDay can say so */}
                  <input
                    type="time"
                    aria-label={`${name}, closes at`}
                    className="input w-36 min-w-0 px-2.5"
                    value={d.closesAt}
                    onChange={(e) => change(d.day, { closesAt: e.target.value })}
                    ref={(el) => el?.setCustomValidity(d.closesAt <= d.opensAt ? "Closing time must be later than opening time." : "")}
                    required
                  />
                </div>
              ) : (
                <p className="text-muted">Closed</p>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function TimezoneSelect(props: ComponentProps<"select">) {
  // Browsers leave out UTC and spell some zones differently, so the current value is always added.
  const current = String(props.value ?? props.defaultValue ?? "UTC");
  const zones = [...new Set([current, "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();
  return (
    <select className="input" {...props}>
      {zones.map((zone) => (
        <option key={zone} value={zone}>
          {zone.replaceAll("_", " ")}
        </option>
      ))}
    </select>
  );
}
