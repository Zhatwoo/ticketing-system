"use client";

import { useState } from "react";

const plans = [
  { name: "Starter", max: 3, seats: "Up to 3 agents", includes: "Ticketing, email, customer portal and knowledge base" },
  { name: "Pro", max: 15, seats: "Up to 15 agents", includes: "Everything in Starter, plus SLA targets, automation, reports and custom fields" },
  { name: "Business", max: Infinity, seats: "Unlimited agents", includes: "Everything in Pro, plus API, webhooks, custom domain and audit log" },
];

export function PlanPicker() {
  const [agents, setAgents] = useState(3);
  const count = `${agents === 20 ? "20 or more" : agents} ${agents === 1 ? "agent" : "agents"}`;
  const fit = plans.find((p) => agents <= p.max)!;

  return (
    <div>
      <div className="max-w-xl">
        <label htmlFor="agents" className="text-lg font-medium">
          How many people will answer tickets?
        </label>
        <input
          id="agents"
          type="range"
          min={1}
          max={20}
          value={agents}
          aria-valuetext={`${count}, ${fit.name}`}
          onChange={(e) => setAgents(Number(e.target.value))}
          className="mt-3 block h-11 w-full cursor-pointer"
        />
        <p className="text-lg tabular-nums">
          {count}: choose <strong>{fit.name}</strong>
        </p>
      </div>

      <ul className="mt-10">
        {plans.map((p) => (
          <li
            key={p.name}
            className={`grid gap-1 border-t p-5 transition-colors duration-200 md:grid-cols-[9rem_12rem_1fr] md:items-baseline md:gap-6 ${
              p === fit ? "border-night bg-night text-white" : "border-line"
            }`}
          >
            <h3 className="text-2xl font-semibold tracking-tight">{p.name}</h3>
            <p className="font-medium">{p.seats}</p>
            <p className={p === fit ? "text-fog" : "text-muted"}>{p.includes}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
