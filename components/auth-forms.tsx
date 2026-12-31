"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { api, isMock } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { safeNext } from "@/lib/rules";
import { SampleEmailLink } from "./sample-mode";
import { Check, Field, FormError, SubmitButton } from "./ui";

// Both forms leave the page's h1 to whoever renders them.

function useNext(defaultNext: string) {
  const params = useSearchParams();
  const given = params.get("next");
  const url = new URL(safeNext(given, defaultNext), "http://internal");
  // An expired link returns to `next` with ?error, and that page then sends the person here with the error inside `next`.
  const linkFailed = params.has("error") || url.searchParams.has("error");
  url.searchParams.delete("error");
  const next = url.pathname + url.search + url.hash;
  return {
    next,
    /** Added to the link between login and register, so a chosen destination survives. */
    keep: given === null ? "" : `?next=${encodeURIComponent(next)}`,
    linkFailed,
  };
}

function SampleAccounts({ onChoose }: { onChoose: (email: string) => void }) {
  const accounts = useQuery(isMock ? "sample-accounts" : null, async () => (await import("@/lib/api/mock")).sampleAccounts);
  if (!isMock) return null;
  return (
    <section aria-labelledby="sample-accounts" className="border-t border-line pt-6">
      <h2 id="sample-accounts" className="text-lg tracking-normal">
        Sample accounts
      </h2>
      <p className="mt-1.5 text-muted">Choose one to log in. In the form above, any password works.</p>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {accounts.data?.map((account) => (
          <li key={account.email}>
            <button type="button" onClick={() => onChoose(account.email)} className="block min-h-11 w-full px-2 py-2.5 text-left hover:bg-mist">
              <span className="font-medium">{account.label}</span>
              <span className="block text-sm text-muted">{account.role}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LoginForm({ defaultNext, registerHref }: { defaultNext: string; registerHref: string }) {
  const router = useRouter();
  const { next, keep, linkFailed } = useNext(defaultNext);
  const emailInput = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"password" | "code" | "inbox">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [withBackup, setWithBackup] = useState(false);

  const signIn = useAction(async (as: string, secret: string) => {
    const result = await api.auth.signIn({ email: as, password: secret });
    if (result.twoFactorRedirect) setStep("code");
    else router.replace(next);
  });
  const sendLink = useAction(async () => {
    await api.auth.sendMagicLink(email, next);
    setStep("inbox");
  });
  const verify = useAction(async () => {
    await (withBackup ? api.auth.verifyBackupCode(code.trim()) : api.auth.verifyTwoFactor(code));
    router.replace(next);
  });

  const startOver = (
    <button
      type="button"
      onClick={() => {
        setCode("");
        setWithBackup(false);
        verify.clearError();
        setStep("password");
      }}
      className="text-link min-h-11 justify-self-start"
    >
      Back to log in
    </button>
  );

  if (step === "inbox")
    return (
      <div className="grid gap-5">
        <div role="status">
          <h2 className="text-xl tracking-normal">Check your inbox</h2>
          <p className="mt-2 break-words text-muted">
            If an account uses {email}, a login link is on its way. Open it on this device to log in.
          </p>
        </div>
        <SampleEmailLink email={email} onOpened={() => router.replace(next)} />
        {startOver}
      </div>
    );

  if (step === "code")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify.run();
        }}
        className="grid gap-5"
      >
        <Field
          key={String(withBackup)}
          label={withBackup ? "Backup code" : "6-digit code"}
          hint={withBackup ? "One of the codes you saved when you turned on two-factor login. Each works once." : isMock ? "Open your authenticator app to find it. With sample data, any 6 digits work." : "Open your authenticator app to find it."}
        >
          {(p) => (
            <input
              {...p}
              className="input tabular-nums"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              {...(withBackup
                ? { autoComplete: "off", autoCapitalize: "none", spellCheck: false }
                : { inputMode: "numeric" as const, autoComplete: "one-time-code", pattern: "[0-9]{6}", title: "6 digits", maxLength: 6 })}
              required
              autoFocus
            />
          )}
        </Field>
        <FormError error={verify.error} />
        <SubmitButton pending={verify.pending}>Confirm code</SubmitButton>
        <button
          type="button"
          onClick={() => {
            setCode("");
            verify.clearError();
            setWithBackup(!withBackup);
          }}
          className="text-link min-h-11 justify-self-start"
        >
          {withBackup ? "Use my authenticator app" : "Use a backup code"}
        </button>
        {startOver}
      </form>
    );

  return (
    <div className="grid gap-6">
      {linkFailed && <FormError error="This link has expired or was already used. Log in with your password, or ask for a new link." />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendLink.clearError();
          signIn.run(email, password);
        }}
        className="grid gap-5"
      >
        <Field label="Email">
          {(p) => (
            <input {...p} ref={emailInput} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          )}
        </Field>
        <div>
          <Field label="Password">
            {(p) => (
              <input {...p} type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            )}
          </Field>
          <Link href="/reset-password" className="text-link inline-flex min-h-11 items-center">
            Forgot password?
          </Link>
        </div>
        <FormError error={signIn.error ?? sendLink.error} />
        {signIn.error?.code.toLowerCase() === "email_not_verified" && (
          <Link href={`/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`} className="text-link justify-self-start py-2.5">
            Get a new confirmation email
          </Link>
        )}
        <div className="grid gap-3">
          <SubmitButton pending={signIn.pending}>Log in</SubmitButton>
          <SubmitButton
            type="button"
            className="btn btn-quiet"
            pending={sendLink.pending}
            onClick={() => {
              signIn.clearError();
              if (emailInput.current?.reportValidity()) sendLink.run();
            }}
          >
            Email me a login link
          </SubmitButton>
        </div>
      </form>
      <p>
        New here?{" "}
        <Link href={registerHref + keep} className="text-link inline-block py-2.5">
          Create an account
        </Link>
      </p>
      <SampleAccounts
        onChoose={(account) => {
          setEmail(account);
          signIn.run(account, "sample");
        }}
      />
    </div>
  );
}

export function RegisterForm({ defaultNext, loginHref }: { defaultNext: string; loginHref: string }) {
  const router = useRouter();
  const { next, keep } = useNext(defaultNext);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const register = useAction(async () => {
    await api.auth.signUp({ name: name.trim(), email, password }, next);
    router.push(`/verify-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
  });

  return (
    <div className="grid gap-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          register.run();
        }}
        className="grid gap-5"
      >
        <Field label="Your name">
          {(p) => (
            <input {...p} className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" pattern=".*\S.*" title="Enter your name" required />
          )}
        </Field>
        <Field label="Email">
          {(p) => <input {...p} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />}
        </Field>
        <div>
          <Field label="Password" hint="At least 8 characters.">
            {(p) => (
              <input {...p} type={visible ? "text" : "password"} className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
            )}
          </Field>
          <Check label="Show password" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        </div>
        <Check
          label={
            <>
              I agree to the{" "}
              <Link href="/terms" target="_blank" className="text-link">
                terms of service
              </Link>{" "}
              and the{" "}
              <Link href="/privacy" target="_blank" className="text-link">
                privacy notice
              </Link>
            </>
          }
          name="terms"
          required
        />
        <FormError error={register.error} />
        <SubmitButton pending={register.pending}>Create account</SubmitButton>
      </form>
      <p>
        Already have an account?{" "}
        <Link href={loginHref + keep} className="text-link inline-block py-2.5">
          Log in
        </Link>
      </p>
    </div>
  );
}
