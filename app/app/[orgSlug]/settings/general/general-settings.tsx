"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { BusinessHoursInput, TimezoneSelect } from "@/components/business-hours";
import { toast } from "@/components/toast";
import { Field, FormError, PageHeader, Section, SubmitButton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";
import { useAction } from "@/lib/hooks";
import { maxFileSize, textOn } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { ListEditor, notBlank } from "../_components/list-editor";
import { CompanyData } from "./company-data";
import { CustomDomain } from "./custom-domain";

export function GeneralSettings() {
  const { org } = useWorkspace();
  return (
    <>
      <PageHeader title="General" description="Your company's details, how the portal looks, and when you are open." />
      <div className="grid gap-6">
        <Profile />
        <Branding />
        <CustomDomain />
        <Hours />
        <ListEditor
          title="Holidays"
          description="You are closed on these dates, so deadlines do not count them."
          noun="holiday"
          empty="Add the days your company is closed."
          removeNote="Deadlines will count this date as a normal day."
          source={api.holidays}
          blank={{ name: "", date: "" }}
          label={(h) => h.name}
          detail={(h) => formatDate(Date.parse(`${h.date}T12:00:00`) / 1000)}
          sort={(a, b) => a.date.localeCompare(b.date)}
          fields={(draft, change) => (
            <>
              <Field label="Name">{(p) => <input {...p} {...notBlank} className="input" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
              <Field label="Date">{(p) => <input {...p} type="date" required className="input" value={draft.date} onChange={(e) => change({ date: e.target.value })} />}</Field>
            </>
          )}
        />
        {org.role === "owner" && <CompanyData />}
      </div>
    </>
  );
}

function Profile() {
  const { slug, org } = useWorkspace();
  const save = useAction(async (form: FormData) => {
    await api.organizations.update(slug, { name: String(form.get("name")).trim(), supportEmail: String(form.get("supportEmail")) });
    toast("Company saved");
  });
  return (
    <Section title="Company">
      <form
        className="grid max-w-xl gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.run(new FormData(e.currentTarget));
        }}
      >
        <Field label="Company name">{(p) => <input {...p} {...notBlank} name="name" autoComplete="organization" className="input" defaultValue={org.name} />}</Field>
        <Field label="Support email" hint="The address your customers and employees write to.">
          {(p) => <input {...p} required type="email" name="supportEmail" className="input" defaultValue={org.supportEmail} />}
        </Field>
        <div>
          <p className="font-medium">Portal address</p>
          <Link href={`/portal/${slug}`} className="text-link inline-flex min-h-11 items-center break-all">
            /portal/{slug}
          </Link>
          <p className="text-sm text-muted">This address cannot be changed.</p>
        </div>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save company
        </SubmitButton>
      </form>
    </Section>
  );
}

const logoTypes = ["image/png", "image/jpeg", "image/webp"];

function Branding() {
  const { slug, org } = useWorkspace();
  const [color, setColor] = useState(org.color);
  const isHex = /^#[0-9a-f]{6}$/i.test(color);
  const shown = isHex ? color : org.color;

  const upload = useAction(async (file: File) => {
    if (!logoTypes.includes(file.type)) throw new ApiError(0, "file_type", "Choose a PNG, JPEG or WebP image.");
    if (file.size > maxFileSize) throw new ApiError(0, "file_size", `Choose an image smaller than ${formatBytes(maxFileSize)}.`);
    const { url } = await api.attachments.upload(slug, file);
    await api.organizations.update(slug, { logoUrl: url });
    toast("Logo saved");
  });
  const remove = useAction(async () => {
    await api.organizations.update(slug, { logoUrl: null });
    toast("Logo removed");
  });
  const save = useAction(async () => {
    await api.organizations.update(slug, { color });
    toast("Color saved");
  });

  return (
    <Section title="Branding" description="Customers and employees see this at the top of your portal.">
      <div className="grid gap-6">
        <div>
          <p className="mb-1.5 font-medium">Preview</p>
          <div className="flex min-h-16 items-center gap-3 rounded-lg px-4 py-2 text-lg font-semibold" style={{ backgroundColor: shown, color: textOn(shown) }}>
            {org.logoUrl && <Image src={org.logoUrl} alt="Your logo" width={160} height={32} unoptimized className="h-8 w-auto shrink-0" />}
            <span className="truncate">{org.name}</span>
          </div>
        </div>

        <div className="grid gap-2">
          <p className="font-medium">Logo</p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="logo"
              type="file"
              accept={logoTypes.join()}
              aria-describedby="logo-hint"
              className="peer sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.run(file);
                // Lets the same file be chosen again after it failed.
                e.target.value = "";
              }}
            />
            <label htmlFor="logo" className="btn btn-quiet cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-teal">
              {org.logoUrl ? "Replace logo" : "Upload logo"}
            </label>
            {org.logoUrl && (
              <SubmitButton type="button" pending={remove.pending} className="btn text-danger hover:bg-danger-soft" onClick={() => remove.run()}>
                Remove logo
              </SubmitButton>
            )}
          </div>
          <p id="logo-hint" role="status" className="text-sm text-muted">
            {upload.pending ? "Uploading the logo" : `PNG, JPEG or WebP, up to ${formatBytes(maxFileSize)}. It is saved as soon as you choose it.`}
          </p>
          <FormError error={upload.error ?? remove.error} />
        </div>

        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.run();
          }}
        >
          <Field label="Brand color" hint="Text on it turns black or white, whichever is easier to read.">
            {(p) => (
              <div className="flex gap-2">
                <input type="color" aria-label="Pick a brand color" className="input w-16 cursor-pointer p-1" value={shown} onChange={(e) => setColor(e.target.value)} />
                <input {...p} required pattern="#[0-9a-fA-F]{6}" title="Use # and six digits or letters from a to f, such as #0b3f42." className="input w-32" value={color} onChange={(e) => setColor(e.target.value)} />
              </div>
            )}
          </Field>
          <FormError error={save.error} />
          <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
            Save color
          </SubmitButton>
        </form>
      </div>
    </Section>
  );
}

function Hours() {
  const { slug, org } = useWorkspace();
  const [timezone, setTimezone] = useState(org.timezone);
  const [businessHours, setBusinessHours] = useState(org.businessHours);
  const save = useAction(async () => {
    await api.organizations.update(slug, { timezone, businessHours });
    toast("Hours saved");
  });
  return (
    <Section title="Time zone and business hours" description="Ticket deadlines count only the hours you are open.">
      <form
        className="grid max-w-xl gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.run();
        }}
      >
        <Field label="Time zone">{(p) => <TimezoneSelect {...p} value={timezone} onChange={(e) => setTimezone(e.target.value)} />}</Field>
        <BusinessHoursInput value={businessHours} onChange={setBusinessHours} />
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary justify-self-start">
          Save hours
        </SubmitButton>
      </form>
    </Section>
  );
}
