"use client";

import { useState } from "react";
import { toast } from "@/components/toast";
import { Check, Field, FormError, PageHeader, Section, SubmitButton } from "@/components/ui";
import { api, isMock, type Me } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { staffEvents } from "@/lib/rules";
import { YourData } from "./your-data";

/** `isStaff` adds the choices that only people who answer tickets need. */
export function Account({ me, isStaff }: { me: Me; isStaff?: boolean }) {
  return (
    <>
      <PageHeader title="My account" description="These settings are yours alone and apply in every company you belong to." />
      <div className="grid max-w-3xl gap-6">
        <Profile me={me} />
        <Password />
        <TwoFactor me={me} />
        {isStaff && <Notifications me={me} />}
        <YourData />
      </div>
    </>
  );
}

function Profile({ me }: { me: Me }) {
  const [name, setName] = useState(me.name);
  const save = useAction(async () => {
    await api.auth.updateProfile({ name: name.trim() });
    toast("Profile saved");
  });
  return (
    <Section title="Profile">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run();
        }}
        className="grid max-w-md gap-5"
      >
        <Field label="Name" hint="Shown on your replies and in ticket history.">
          {(p) => (
            <input {...p} className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" pattern=".*\S.*" title="Enter your name" required />
          )}
        </Field>
        <Field label="Email" hint="You log in with this address. It cannot be changed here.">
          {(p) => <input {...p} type="email" className="input bg-mist" value={me.email} readOnly />}
        </Field>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save profile
        </SubmitButton>
      </form>
    </Section>
  );
}

function Password() {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const type = visible ? "text" : "password";
  const save = useAction(async () => {
    await api.auth.changePassword(current, password);
    setCurrent("");
    setPassword("");
    setVisible(false);
    toast("Password changed");
  });
  return (
    <Section title="Password" description="Changing it logs you out on your other devices.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run();
        }}
        className="grid max-w-md gap-5"
      >
        <Field label="Current password">
          {(p) => <input {...p} type={type} className="input" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />}
        </Field>
        <div>
          <Field label="New password" hint="At least 8 characters.">
            {(p) => (
              <input {...p} type={type} className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
            )}
          </Field>
          <Check label="Show passwords" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        </div>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Change password
        </SubmitButton>
      </form>
    </Section>
  );
}

function TwoFactor({ me }: { me: Me }) {
  const [password, setPassword] = useState("");
  const [setup, setSetup] = useState<{ key: string; backupCodes: string[] } | null>(null);
  const [code, setCode] = useState("");

  const start = useAction(async () => {
    const { totpURI, backupCodes } = await api.auth.enableTwoFactor(password);
    setSetup({ key: new URL(totpURI).searchParams.get("secret") ?? "", backupCodes });
    setPassword("");
  });
  const confirm = useAction(async () => {
    await api.auth.verifyTwoFactor(code);
    setCode("");
    toast("Two-factor login is on");
  });
  const turnOff = useAction(async () => {
    await api.auth.disableTwoFactor(password);
    setSetup(null);
    setPassword("");
    toast("Two-factor login is off");
  });
  const copy = useAction(async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  });

  const description = "Log in with your password and a code from an authenticator app on your phone. Recommended for owners and admins.";

  if (setup && !me.twoFactorEnabled)
    return (
      <Section title="Two-factor login" description={description}>
        <ol className="grid list-decimal gap-6 pl-5">
          <li className="pl-1">
            <p className="font-medium">Add this setup key to your authenticator app</p>
            <p className="mt-2 rounded-lg bg-mist px-4 py-3 font-mono break-words">{setup.key.match(/.{1,4}/g)?.join(" ")}</p>
            <button type="button" onClick={() => copy.run(setup.key)} className="btn btn-quiet mt-3">
              Copy setup key
            </button>
          </li>
          <li className="pl-1">
            <p className="font-medium">Save your backup codes</p>
            <p className="mt-1 text-muted">Each one works once if you lose your phone. They are shown only now.</p>
            <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-6 gap-y-1 rounded-lg bg-mist px-4 py-3 font-mono">
              {setup.backupCodes.map((backup) => (
                <li key={backup}>{backup}</li>
              ))}
            </ul>
            <button type="button" onClick={() => copy.run(setup.backupCodes.join("\n"))} className="btn btn-quiet mt-3">
              Copy backup codes
            </button>
            {copy.error && <p role="alert" className="mt-2 text-danger">Your browser blocked copying. Select the text and copy it yourself.</p>}
          </li>
          <li className="pl-1">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                confirm.run();
              }}
              className="grid max-w-md gap-5"
            >
              <Field
                label="Enter the 6-digit code from the app"
                hint={isMock ? "With sample data, any 6 digits work." : undefined}
              >
                {(p) => (
                  <input
                    {...p}
                    className="input tabular-nums"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    title="6 digits"
                    maxLength={6}
                    required
                  />
                )}
              </Field>
              <FormError error={confirm.error} />
              <div className="flex flex-wrap gap-2">
                <SubmitButton pending={confirm.pending}>Turn on</SubmitButton>
                <button type="button" onClick={() => setSetup(null)} className="btn btn-quiet">
                  Cancel
                </button>
              </div>
            </form>
          </li>
        </ol>
      </Section>
    );

  const change = me.twoFactorEnabled ? turnOff : start;
  return (
    <Section title="Two-factor login" description={description}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change.run();
        }}
        className="grid max-w-md gap-5"
      >
        <p className="font-medium">{me.twoFactorEnabled ? "It is on." : "It is off."}</p>
        <Field label="Your password" hint={`Needed to turn it ${me.twoFactorEnabled ? "off" : "on"}.`}>
          {(p) => (
            <input {...p} type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          )}
        </Field>
        <FormError error={change.error} />
        <SubmitButton pending={change.pending} className={`btn justify-self-start ${me.twoFactorEnabled ? "btn-danger" : "btn-primary"}`}>
          {me.twoFactorEnabled ? "Turn off" : "Set up two-factor"}
        </SubmitButton>
      </form>
    </Section>
  );
}

function Notifications({ me }: { me: Me }) {
  const [preferences, setPreferences] = useState(me.notificationPreferences);
  const save = useAction(async () => {
    await api.me.saveNotificationPreferences(preferences);
    toast("Notifications saved");
  });
  return (
    <Section title="Notifications" description="Choose how you hear about each event.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run();
        }}
        className="grid gap-5"
      >
        <table className="w-full text-left">
          <thead>
            <tr className="text-sm text-muted">
              <th scope="col" className="py-2 font-semibold">Event</th>
              <th scope="col" className="w-16 py-2 text-center font-semibold sm:w-24">In app</th>
              <th scope="col" className="w-16 py-2 text-center font-semibold sm:w-24">Email</th>
            </tr>
          </thead>
          <tbody>
            {staffEvents.map((event) => (
              <tr key={event.id} className="border-t border-line">
                <th scope="row" className="py-2 pr-2 font-normal">{event.label}</th>
                {(["inApp", "email"] as const).map((way) => (
                  <td key={way} className="text-center">
                    <label className="inline-flex size-11 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        className="size-5"
                        aria-label={`${event.label}, ${way === "inApp" ? "in app" : "by email"}`}
                        checked={preferences[event.id][way]}
                        onChange={(e) =>
                          setPreferences({ ...preferences, [event.id]: { ...preferences[event.id], [way]: e.target.checked } })
                        }
                      />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save notifications
        </SubmitButton>
      </form>
    </Section>
  );
}
