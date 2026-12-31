"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/toast";
import { Check, Field, FormError, SubmitButton } from "@/components/ui";
import { api, isMock } from "@/lib/api";
import { useAction } from "@/lib/hooks";

export function ResetPassword() {
  const params = useSearchParams();
  const token = params.get("token");
  return token ? <NewPassword token={token} /> : <AskForLink expired={params.has("error")} />;
}

function AskForLink({ expired }: { expired: boolean }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const send = useAction(async () => {
    await api.auth.requestPasswordReset(email);
    setSent(true);
  });

  if (sent)
    return (
      <div className="grid gap-5">
        <div role="status">
          <h1 className="text-3xl">Check your inbox</h1>
          <p className="mt-3 break-words text-muted">
            If an account uses {email}, a link to choose a new password is on its way. Check your spam folder too.
          </p>
        </div>
        {isMock && (
          <div className="rounded-lg bg-sun-soft p-4 text-night">
            <p>Sample data is on, so no email was sent. Use this button in place of the link in the email.</p>
            <Link href="/reset-password?token=sample" className="btn btn-primary mt-3">
              Open the emailed link
            </Link>
          </div>
        )}
        <button type="button" onClick={() => setSent(false)} className="text-link min-h-11 justify-self-start">
          Use a different email
        </button>
      </div>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send.run();
      }}
      className="grid gap-5"
    >
      <div>
        <h1 className="text-3xl">{expired ? "This link has expired" : "Reset your password"}</h1>
        <p className="mt-3 text-muted">
          {expired
            ? "A link works once and for a limited time. Enter your email to get a new one."
            : "Enter your email, and we will send you a link to choose a new password."}
        </p>
      </div>
      <Field label="Email">
        {(p) => <input {...p} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />}
      </Field>
      <FormError error={send.error} />
      <SubmitButton pending={send.pending}>Send link</SubmitButton>
      <Link href="/login" className="text-link justify-self-start py-2.5">
        Back to log in
      </Link>
    </form>
  );
}

function NewPassword({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const save = useAction(async () => {
    await api.auth.resetPassword(token, password);
    toast("Password saved. Log in with the new one.");
    router.replace("/login");
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
      className="grid gap-5"
    >
      <h1 className="text-3xl">Choose a new password</h1>
      <div>
        <Field label="New password" hint="At least 8 characters.">
          {(p) => (
            <input {...p} type={visible ? "text" : "password"} className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required />
          )}
        </Field>
        <Check label="Show password" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
      </div>
      <FormError error={save.error} />
      <SubmitButton pending={save.pending}>Save password</SubmitButton>
      {save.error && (
        <Link href="/reset-password" className="text-link justify-self-start py-2.5">
          Get a new link
        </Link>
      )}
    </form>
  );
}
