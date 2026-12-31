"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ToLogin } from "@/components/app-frame";
import { BusinessHoursInput, defaultBusinessHours, TimezoneSelect } from "@/components/business-hours";
import { toast } from "@/components/toast";
import { Field, FormError, Icon, Loaded, SubmitButton } from "@/components/ui";
import { ApiError, api, type Role } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { roleLabel, slugify } from "@/lib/rules";

export function Onboarding() {
  const me = useQuery("me", api.me.get);
  if (me.error?.statusCode === 401) return <ToLogin />;
  return <Loaded query={me}>{({ email }) => <CompanyForm ownEmail={email} />}</Loaded>;
}

const steps = [
  { title: "Set up your company", text: "Your 14-day trial starts when you finish. You do not need a card." },
  { title: "When does your team work?", text: "Ticket deadlines only count these hours. You can change them later." },
  { title: "Invite your team", text: "Each person gets an email with a link to join. You can also do this later." },
];
const invitedRoles: Role[] = ["agent", "admin", "employee"];

function CompanyForm({ ownEmail }: { ownEmail: string }) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  // Follows the name until the person edits it.
  const [ownSlug, setOwnSlug] = useState<string | null>(null);
  const [supportEmail, setSupportEmail] = useState(ownEmail);
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [businessHours, setBusinessHours] = useState(defaultBusinessHours);
  const [invites, setInvites] = useState<{ id: number; email: string; role: Role }[]>([{ id: 0, email: "", role: "agent" }]);
  const slug = ownSlug ?? slugify(name);

  function goTo(next: number) {
    flushSync(() => setStep(next));
    heading.current?.focus();
  }

  const create = useAction(async () => {
    const people = invites.map(({ email, role }) => ({ email: email.trim().toLowerCase(), role })).filter((i) => i.email);
    try {
      const created = await api.organizations.create({
        name: name.trim(),
        slug,
        timezone,
        supportEmail,
        businessHours,
        // The same address twice counts once.
        invites: [...new Map(people.map((i) => [i.email, i])).values()],
      });
      toast("Company created");
      router.replace(`/app/${created.slug}/dashboard`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "slug_taken") goTo(0);
      throw e;
    }
  });
  const slugTaken = create.error?.code === "slug_taken" ? create.error.message : null;

  const changeInvite = (id: number, changes: { email?: string; role?: Role }) =>
    setInvites((rows) => rows.map((row) => (row.id === id ? { ...row, ...changes } : row)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (step < steps.length - 1) goTo(step + 1);
        else create.run();
      }}
      className="grid gap-6"
    >
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-3xl outline-none">
          {steps[step].title}
        </h1>
        <p className="mt-3 text-muted">{steps[step].text}</p>
        <p className="mt-3 text-sm font-medium">
          Step {step + 1} of {steps.length}
        </p>
      </div>

      {step === 0 && (
        <>
          <Field label="Company name">
            {(p) => (
              <input
                {...p}
                className="input"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  create.clearError();
                }}
                autoComplete="organization"
                pattern=".*\S.*"
                title="Enter the company name"
                maxLength={80}
                required
              />
            )}
          </Field>
          <Field
            label="Web address"
            error={slugTaken}
            hint={
              <>
                Employees and customers ask for help at{" "}
                <span className="font-medium break-all text-ink">
                  {window.location.host}/portal/{slug || "your-company"}
                </span>
                . This cannot be changed later.
              </>
            }
          >
            {(p) => (
              <input
                {...p}
                className="input"
                value={slug}
                onChange={(e) => {
                  setOwnSlug(e.target.value.toLowerCase());
                  create.clearError();
                }}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Small letters, numbers and single dashes, for example acme-foods"
                maxLength={80}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                required
              />
            )}
          </Field>
          <Field label="Support email" hint="The address people already write to for help. You connect it later in the email settings.">
            {(p) => <input {...p} type="email" className="input" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} required />}
          </Field>
        </>
      )}

      {step === 1 && (
        <>
          <Field label="Time zone">{(p) => <TimezoneSelect {...p} value={timezone} onChange={(e) => setTimezone(e.target.value)} />}</Field>
          <BusinessHoursInput value={businessHours} onChange={setBusinessHours} />
        </>
      )}

      {step === 2 && (
        <div className="grid gap-4">
          <p className="text-muted">
            Agents and admins answer tickets, and the trial includes 5 of them, counting you. Employees only send requests and are always free.
          </p>
          {invites.length > 0 && (
            <ul className="grid gap-4">
              {invites.map((row, i) => (
                <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t border-line pt-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:border-0 sm:pt-0">
                  <div className="col-span-2 sm:col-span-1">
                    <Field label={`Email of person ${i + 1}`}>
                      {(p) => <input {...p} type="email" className="input" value={row.email} onChange={(e) => changeInvite(row.id, { email: e.target.value })} />}
                    </Field>
                  </div>
                  <Field label="Role">
                    {(p) => (
                      <select {...p} className="input" value={row.role} onChange={(e) => changeInvite(row.id, { role: e.target.value as Role })}>
                        {invitedRoles.map((role) => (
                          <option key={role} value={role}>
                            {roleLabel[role]}
                          </option>
                        ))}
                      </select>
                    )}
                  </Field>
                  <button type="button" onClick={() => setInvites((rows) => rows.filter((r) => r.id !== row.id))} aria-label={`Remove person ${i + 1}`} className="icon-btn">
                    <Icon name="trash" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => setInvites((rows) => [...rows, { id: (rows.at(-1)?.id ?? -1) + 1, email: "", role: "agent" }])}
            className="btn btn-quiet justify-self-start"
          >
            Add a person
          </button>
        </div>
      )}

      {!slugTaken && <FormError error={create.error} />}
      <div className="flex flex-wrap justify-between gap-3">
        {step > 0 ? (
          <button type="button" onClick={() => goTo(step - 1)} className="btn btn-quiet">
            Back
          </button>
        ) : (
          <span />
        )}
        <SubmitButton pending={create.pending}>{step < steps.length - 1 ? "Continue" : "Create company"}</SubmitButton>
      </div>
    </form>
  );
}
