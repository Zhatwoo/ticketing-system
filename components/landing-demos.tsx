"use client";

// The small demos on the landing page. All of them run on sample data in the browser.
import { useId, useState } from "react";
import { formatMinutes } from "@/lib/format";
import { priorities, timerState } from "@/lib/rules";
import { Disclosure } from "./disclosure";
import { Icon } from "./ui";

function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="sr-only">{label}</legend>
      {options.map(([id, text]) => (
        <label
          key={id}
          className="relative flex min-h-11 cursor-pointer items-center rounded-lg bg-teal-soft px-4 font-medium text-teal-deep transition-colors duration-150 hover:bg-line has-checked:bg-teal has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-teal"
        >
          <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
          {text}
        </label>
      ))}
    </fieldset>
  );
}

// ---------------------------------------------------------------- deadlines

const businessDay = 9 * 60;
/** Default targets in business minutes: first reply, then resolved. */
const slaTargets = { urgent: [60, 240], high: [240, 540], normal: [480, 1620], low: [540, 2700] };
// Uneven steps, because the first hours matter most. Every target and every 75% warning has a stop.
const stops = [0, 15, 30, 45, 60, 120, 180, 240, 300, 360, 420, 480, 540, 720, 1080, 1260, 1620, 2160, 2700];

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
function businessTime(minutes: number) {
  if (minutes < 60) return plural(minutes, "minute");
  const days = Math.floor(minutes / businessDay);
  const hours = (minutes % businessDay) / 60;
  return [days && plural(days, "day"), hours && plural(hours, "hour")].filter(Boolean).join(" ");
}

const timerLooks = {
  on_track: { text: "On track", bar: "bg-fog", color: "text-fog" },
  at_risk: { text: "Due soon", bar: "bg-sun", color: "text-sun" },
  breached: { text: "Overdue", bar: "bg-danger-bright", color: "text-danger-bright" },
};

export function SlaDemo() {
  const id = useId();
  const [stop, setStop] = useState(stops.indexOf(180));
  const elapsed = stops[stop];
  // No reply and no pause in this demo, so a timer is only ever in one of these three states.
  const lookOf = (target: number) =>
    timerLooks[timerState({ startedAt: 0, dueAt: target, doneAt: null, status: "open" }, elapsed) as keyof typeof timerLooks];
  const looks = Object.values(slaTargets).flat().map(lookOf);
  const count = (look: (typeof looks)[number]) => looks.filter((l) => l === look).length;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <label htmlFor={id} className="text-lg">
          Time since the tickets came in
        </label>
        <output htmlFor={id} className="text-2xl font-semibold text-sun tabular-nums sm:text-3xl">
          {businessTime(elapsed)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={stops.length - 1}
        value={stop}
        onChange={(e) => setStop(Number(e.target.value))}
        aria-valuetext={`${businessTime(elapsed)}: ${count(timerLooks.breached)} overdue, ${count(timerLooks.at_risk)} due soon`}
        className="mt-2 block h-11 w-full cursor-pointer accent-sun"
      />
      <table className="mt-6 w-full table-fixed text-left">
        <caption className="caption-bottom pt-5 text-left text-fog">
          Default targets in business time, with 9 hours in a day. You can change them.
        </caption>
        <thead className="text-sm text-fog sm:text-base">
          <tr>
            <th scope="col" className="w-[28%] pr-3 pb-3 font-normal">Priority</th>
            <th scope="col" className="pr-4 pb-3 font-normal sm:pr-8">First reply</th>
            <th scope="col" className="pb-3 font-normal">Resolved</th>
          </tr>
        </thead>
        <tbody>
          {priorities.map(({ id: priority, label }) => (
            <tr key={priority} className="border-t border-night-line align-top">
              <th scope="row" className="py-4 pr-3 text-lg font-semibold sm:text-3xl">{label}</th>
              {slaTargets[priority].map((target, i) => {
                const look = lookOf(target);
                return (
                  <td key={i} className="py-4 pr-4 last:pr-0 sm:pr-8">
                    <span className="text-lg sm:text-3xl">{businessTime(target)}</span>
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-night-line">
                      <span
                        className={`block h-full origin-left transition-[scale,background-color] duration-200 ease-out motion-reduce:transition-none ${look.bar}`}
                        style={{ scale: `${Math.min(1, elapsed / target)} 1` }}
                      />
                    </span>
                    <span className={`mt-1.5 block text-sm font-medium ${look.color}`}>{look.text}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- automation

const incoming = [
  { subject: "3rd floor printer won't print", category: "Printer" },
  { subject: "Payslip shows the wrong tax status", category: "Payroll" },
  { subject: "Wrong items in my order", category: "Orders" },
  { subject: "Printer is out of toner", category: "Printer" },
  { subject: "Refund for a cancelled order", category: "Orders" },
  { subject: "Missing overtime pay", category: "Payroll" },
];
const agentsOf: Record<string, { name: string; open: number }[]> = {
  "IT Support": [{ name: "Carla", open: 5 }, { name: "Joel", open: 2 }],
  HR: [{ name: "Ben", open: 6 }, { name: "Maria", open: 3 }],
  "Customer Support": [{ name: "Tess", open: 7 }, { name: "Rico", open: 4 }],
};

/** A word of the rule that can be changed. `end` is the punctuation that must stay on its line. */
function Choice({ label, value, options, onChange, end }: { label: string; value: string; options: string[]; onChange: (value: string) => void; end?: string }) {
  return (
    <span className="whitespace-nowrap">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="mark-select">
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      {end}
    </span>
  );
}

export function RuleDemo() {
  const [category, setCategory] = useState("Printer");
  const [team, setTeam] = useState("IT Support");
  const [priority, setPriority] = useState("High");
  const [assign, setAssign] = useState("next agent");

  const agents = agentsOf[team];
  const load = agents.map((a) => a.open);
  let turn = 0;
  const tickets = incoming.map((t) => {
    if (t.category !== category) return { ...t, agent: null };
    const pick = assign === "next agent" ? turn++ % agents.length : load.indexOf(Math.min(...load));
    load[pick]++;
    return { ...t, agent: agents[pick].name };
  });

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
      <div>
        <p className="text-2xl leading-[1.9] font-medium sm:text-4xl sm:leading-[1.75]">
          When the category is <Choice label="Category" value={category} options={["Printer", "Payroll", "Orders"]} onChange={setCategory} end="," />{" "}
          send it to <Choice label="Team" value={team} options={Object.keys(agentsOf)} onChange={setTeam} end="," /> set the priority to{" "}
          <Choice label="Priority" value={priority} options={priorities.map((p) => p.label)} onChange={setPriority} /> and give it to the{" "}
          <Choice label="Agent" value={assign} options={["next agent", "least busy agent"]} onChange={setAssign} end="." />
        </p>
        <p className="mt-6 max-w-prose text-muted">Change the yellow words to see which tickets the rule sorts.</p>
      </div>
      <div>
        <ul className="overflow-hidden rounded-xl border border-line">
          {tickets.map((t) => (
            <li
              key={t.subject}
              className={`border-t border-line px-4 py-3 transition-colors duration-200 first:border-t-0 sm:px-5 ${t.agent ? "bg-sun-soft" : ""}`}
            >
              <p className="flex items-baseline justify-between gap-4">
                <span className="font-medium">{t.subject}</span>
                <span className="shrink-0 text-sm text-muted">{t.category}</span>
              </p>
              {/* The key restarts the fade whenever the result changes. */}
              <p
                key={t.agent && `${team}${priority}${t.agent}`}
                className={`mt-0.5 text-sm transition-opacity duration-200 starting:opacity-0 ${t.agent ? "font-semibold" : "text-muted"}`}
              >
                {t.agent ? `${team}, ${priority}, given to ${t.agent}` : "Waiting to be sorted"}
              </p>
            </li>
          ))}
        </ul>
        <p aria-live="polite" className="mt-4 text-sm text-muted">
          {tickets.filter((t) => t.agent).length} of {tickets.length} sample tickets sorted.{" "}
          {assign === "next agent"
            ? `${agents.map((a) => a.name).join(" and ")} take turns.`
            : `Before this, ${agents.map((a) => `${a.name} had ${a.open}`).join(" and ")} open tickets.`}
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- help articles

const articles = [
  { title: "How to reset your password", internal: false, body: "Open the login page and choose Forgot password. We email you a link that works for one hour." },
  { title: "Change your delivery address", internal: false, body: "You can change the address until your order leaves our warehouse. Send a ticket with your order number and the new address." },
  { title: "Return an item", internal: false, body: "Tell us your order number and what is wrong with the item. Add a photo if it arrived damaged." },
  { title: "Connect to the VPN from home", internal: true, body: "Open the VPN app and sign in with your work account. If it keeps asking, your password may have expired." },
  { title: "File a leave request", internal: true, body: "Send the dates and type of leave to HR in a ticket. HR replies with your balance and the decision." },
];

export function ArticleDemo() {
  const [reader, setReader] = useState<"customer" | "employee">("customer");
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/);
  const found = articles.filter(
    (a) => (reader === "employee" || !a.internal) && words.every((w) => `${a.title} ${a.body}`.toLowerCase().includes(w)),
  );

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-52 flex-1">
          <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-muted" />
          <input
            type="search"
            aria-label="Search the sample articles"
            placeholder="Try password or order"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-10"
          />
        </div>
        <Segmented label="Read as" options={[["customer", "Customer"], ["employee", "Employee"]]} value={reader} onChange={setReader} />
      </div>
      <p aria-live="polite" className="mt-4 text-sm text-muted">
        {found.length === 0
          ? `No article matches, so the ${reader} can send a ticket instead.`
          : `${reader === "customer" ? "A customer" : "An employee"} finds ${plural(found.length, "article")}.`}
      </p>
      {/* Room for all five, so searching does not move the page. */}
      <div className="mt-3 sm:min-h-[21.5rem]">
        {found.map((a) => (
          <Disclosure key={a.title} name="articles" title={a.title} aside={a.internal ? "Internal" : "Public"}>
            {a.body}
          </Disclosure>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- reports

const workload = [
  { team: "Customer support", tickets: 36, reply: 95, rating: 4.6 },
  { team: "IT", tickets: 24, reply: 40, rating: 4.8 },
  { team: "HR", tickets: 9, reply: 180, rating: 4.4 },
];
const metrics = {
  tickets: { label: "Tickets", caption: "Tickets this week", max: 36, format: String },
  reply: { label: "First reply", caption: "Typical time to the first reply, shorter is better", max: 180, format: formatMinutes },
  rating: { label: "Rating", caption: "Average customer rating out of 5", max: 5, format: (n: number) => n.toFixed(1) },
};
type Metric = keyof typeof metrics;
const metricOptions = (Object.keys(metrics) as Metric[]).map((id) => [id, metrics[id].label] as const);
const csv = ["Team,Tickets,First reply (minutes),Rating", ...workload.map((w) => [w.team, w.tickets, w.reply, w.rating].join())].join("\n");

export function WorkloadDemo() {
  const [metric, setMetric] = useState<Metric>("tickets");
  const { caption, max, format } = metrics[metric];

  return (
    <div className="mt-6">
      <Segmented label="Show" options={metricOptions} value={metric} onChange={setMetric} />
      <figure className="mt-6">
        <ul className="grid gap-5">
          {workload.map((w) => (
            <li key={w.team}>
              <div className="flex justify-between gap-4">
                <span>{w.team}</span>
                <span className="font-semibold tabular-nums">{format(w[metric])}</span>
              </div>
              <div className="mt-1.5 h-3 bg-teal-soft">
                <div
                  className="h-full origin-left bg-teal transition-[scale] duration-300 ease-out motion-reduce:transition-none"
                  style={{ scale: `${w[metric] / max} 1` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <figcaption aria-live="polite" className="mt-4 text-sm text-muted">
          {caption}, sample data
        </figcaption>
      </figure>
      <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download="sisteam-sample-report.csv" className="btn btn-quiet mt-5">
        Download this sample as CSV
      </a>
    </div>
  );
}
