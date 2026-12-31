"use client";

import { useState } from "react";
import { toast } from "@/components/toast";
import { Dialog, Field, FormError, Section, SubmitButton } from "@/components/ui";
import { api } from "@/lib/api";
import { downloadJson } from "@/lib/download";
import { useAction } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";

/** Only for the owner. */
export function CompanyData() {
  const { slug, org } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const save = useAction(async () => {
    downloadJson(`${slug}-data.json`, await api.organizations.export(slug));
    toast("Company data downloaded");
  });
  const remove = useAction(async () => {
    await api.organizations.remove(slug, typed.trim());
    // A full page load, so no page of the deleted company tries to load again.
    window.location.replace("/select-organization");
  });
  const close = () => {
    setOpen(false);
    setTyped("");
    remove.clearError();
  };

  return (
    <Section
      title="Company data"
      description="The file has your tickets, messages, contacts, articles and settings. Attached files are listed with links that work while you are logged in."
    >
      <FormError error={save.error} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton type="button" className="btn btn-quiet" pending={save.pending} onClick={() => save.run()}>
          Download company data
        </SubmitButton>
        <button type="button" className="btn text-danger hover:bg-danger-soft" onClick={() => setOpen(true)}>
          Delete this company
        </button>
      </div>
      <Dialog open={open} onClose={close} title={`Delete ${org.name}?`}>
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            remove.run();
          }}
        >
          <p className="text-muted">
            Every ticket, contact, article and file is deleted now, for everyone. This cannot be undone. Download the company data first if you may need it.
          </p>
          <Field label={`Type ${slug} to confirm`}>
            {(p) => <input {...p} className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} required />}
          </Field>
          <FormError error={remove.error} />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={close}>
              Keep company
            </button>
            <SubmitButton pending={remove.pending} className="btn btn-danger">
              Delete company
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </Section>
  );
}
