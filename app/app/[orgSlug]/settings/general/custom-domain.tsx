"use client";

import { useState } from "react";
import { toast } from "@/components/toast";
import { Badge, ConfirmDialog, Field, FormError, Loaded, Section, SubmitButton } from "@/components/ui";
import { PlanGate } from "@/components/workspace-shell";
import { api, refreshQueries, type CustomDomain as Domain } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";

export function CustomDomain() {
  const { slug } = useWorkspace();
  const query = useQuery(`custom-domain:${slug}`, () => api.organizations.customDomain(slug));
  return (
    <Loaded query={query}>
      {(data) =>
        // Still shown after a downgrade, so the domain can be removed.
        data.domain ? (
          <Connected {...data} domain={data.domain} />
        ) : (
          <PlanGate feature="custom_domain" name="A custom domain">
            <Connect isAvailable={data.isAvailable} />
          </PlanGate>
        )
      }
    </Loaded>
  );
}

const description = "Give people your own address, such as support.yourcompany.com. It opens your portal.";

function Connect({ isAvailable }: { isAvailable: boolean }) {
  const { slug } = useWorkspace();
  const add = useAction(async (domain: string) => {
    await api.organizations.addCustomDomain(slug, domain);
    toast("Domain added");
  });
  return (
    <Section title="Custom domain" description={description}>
      {isAvailable ? (
        <form
          className="grid max-w-xl gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            add.run(String(new FormData(e.currentTarget).get("domain")).trim().toLowerCase());
          }}
        >
          <Field label="Domain" hint="Only the domain, without https://.">
            {(p) => <input {...p} name="domain" className="input" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={64} required />}
          </Field>
          <FormError error={add.error} />
          <SubmitButton pending={add.pending} className="btn btn-primary justify-self-start">
            Add domain
          </SubmitButton>
        </form>
      ) : (
        <p>Custom domains are not available yet. Please check again later.</p>
      )}
    </Section>
  );
}

function Connected({ domain, target, isActive }: Domain & { domain: string }) {
  const { slug } = useWorkspace();
  const [open, setOpen] = useState(false);
  return (
    <Section title="Custom domain" description={description} actions={<Badge className={isActive ? "bg-teal-soft text-teal-deep" : "bg-sun-soft text-night"}>{isActive ? "Working" : "Waiting for your DNS record"}</Badge>}>
      <p className="font-medium break-all">{domain}</p>
      {!isActive && (
        <div className="mt-4 max-w-xl">
          <p>Where you manage your domain, add this DNS record. It can take a few hours before it works.</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 rounded-lg bg-mist px-4 py-3">
            {[
              ["Type", "CNAME"],
              ["Name", domain],
              ["Target", target],
            ].map(([term, value]) => (
              <div key={term} className="col-span-2 grid grid-cols-subgrid">
                <dt className="text-muted">{term}</dt>
                <dd className="font-mono break-all">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {!isActive && (
          <button type="button" className="btn btn-quiet" onClick={refreshQueries}>
            Check again
          </button>
        )}
        <button type="button" className="btn text-danger hover:bg-danger-soft" onClick={() => setOpen(true)}>
          Remove domain
        </button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Remove ${domain}?`}
        confirm="Remove domain"
        danger
        action={async () => {
          await api.organizations.removeCustomDomain(slug);
          toast("Domain removed");
        }}
      >
        Links that use this address stop working. Your portal address on SISTEAM keeps working.
      </ConfirmDialog>
    </Section>
  );
}
