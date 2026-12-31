"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { downloadJson } from "@/lib/download";
import { useAction } from "@/lib/hooks";
import { toast } from "./toast";
import { Dialog, Field, FormError, Section, SubmitButton } from "./ui";

/** A person's own copy of their data, and the end of their account. */
export function YourData() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const save = useAction(async () => {
    downloadJson("sisteam-my-data.json", await api.me.export());
    toast("Your data was downloaded");
  });
  const remove = useAction(async () => {
    await api.auth.deleteAccount(password);
    // A full page load, so nothing of the account stays in memory.
    window.location.replace("/");
  });
  const close = () => {
    setOpen(false);
    setPassword("");
    remove.clearError();
  };

  return (
    <Section
      title="Your data"
      description={
        <>
          The file has your account details, your tickets and the messages in them. The{" "}
          <Link href="/privacy" className="text-link">
            privacy notice
          </Link>{" "}
          says what we keep and why.
        </>
      }
    >
      <FormError error={save.error} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton type="button" className="btn btn-quiet" pending={save.pending} onClick={() => save.run()}>
          Download my data
        </SubmitButton>
        <button type="button" className="btn text-danger hover:bg-danger-soft" onClick={() => setOpen(true)}>
          Delete my account
        </button>
      </div>
      <Dialog open={open} onClose={close} title="Delete your account?">
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            remove.run();
          }}
        >
          <p className="text-muted">
            You lose access to every company at once, and this cannot be undone. Tickets you sent stay with the company you sent them to. Ask that company if you want them deleted too.
          </p>
          <Field label="Your password">
            {(p) => <input {...p} type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />}
          </Field>
          <FormError error={remove.error} />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={close}>
              Keep my account
            </button>
            <SubmitButton pending={remove.pending} className="btn btn-danger">
              Delete my account
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </Section>
  );
}
