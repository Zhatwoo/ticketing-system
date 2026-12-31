"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SampleEmailLink } from "@/components/sample-mode";
import { toast } from "@/components/toast";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { safeNext } from "@/lib/rules";

export function VerifyEmail() {
  const router = useRouter();
  const params = useSearchParams();
  const expired = params.has("error");
  const next = safeNext(params.get("next"), "/onboarding");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [sent, setSent] = useState(email !== "" && !expired);
  const send = useAction(async () => {
    await api.auth.sendVerificationEmail(email, next);
    setSent(true);
    toast("Email sent");
  });

  if (sent)
    return (
      <div className="grid gap-5">
        <div>
          <h1 className="text-3xl">Check your inbox</h1>
          <p className="mt-3 break-words text-muted">
            We sent a link to <strong className="font-semibold text-ink">{email}</strong>. Open it to confirm your email and continue.
          </p>
        </div>
        <SampleEmailLink email={email} onOpened={() => router.replace(next)} />
        <p className="text-muted">Nothing after a few minutes? Check your spam folder, or send the email again.</p>
        <FormError error={send.error} />
        <SubmitButton type="button" className="btn btn-quiet" pending={send.pending} onClick={() => send.run()}>
          Send again
        </SubmitButton>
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
        <h1 className="text-3xl">{expired ? "This link has expired" : "Confirm your email"}</h1>
        <p className="mt-3 text-muted">
          {expired
            ? "A link works once and for a limited time. Enter your email to get a new one."
            : "Enter the email you signed up with, and we will send you a link."}
        </p>
      </div>
      <Field label="Email">
        {(p) => <input {...p} type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />}
      </Field>
      <FormError error={send.error} />
      <SubmitButton pending={send.pending}>Send link</SubmitButton>
      <p>
        No account yet?{" "}
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-link inline-block py-2.5">
          Create an account
        </Link>
      </p>
    </form>
  );
}
