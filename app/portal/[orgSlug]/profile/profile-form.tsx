"use client";

import { useState } from "react";
import { toast } from "@/components/toast";
import { Check, Field, FormError, Loaded, PageHeader, Section, SubmitButton } from "@/components/ui";
import { YourData } from "@/components/your-data";
import { api, type Contact, type NotificationPreferences } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { requesterEvents } from "@/lib/rules";
import { usePortal } from "@/lib/workspace";

export function Profile() {
  const { slug } = usePortal();
  const profile = useQuery(`portal-profile:${slug}`, () => api.portal.profile(slug));
  return (
    <div className="mx-auto max-w-2xl text-lg">
      <PageHeader title="Profile" />
      <div className="grid gap-6">
        <Loaded query={profile}>{(contact) => <ContactForm contact={contact} />}</Loaded>
        <EmailChoices />
        <YourData />
      </div>
    </div>
  );
}

function ContactForm({ contact }: { contact: Contact }) {
  const { slug, org } = usePortal();
  const [name, setName] = useState(contact.name);
  const [phone, setPhone] = useState(contact.phone);
  const save = useAction(async () => {
    await api.portal.saveProfile(slug, { name: name.trim(), phone: phone.trim() });
    toast("Details saved");
  });

  return (
    <Section title="Contact details" description={`${org.name} sees these on your tickets.`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run();
        }}
        className="grid gap-5"
      >
        <Field label="Name">
          {(p) => <input {...p} className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" pattern=".*\S.*" title="Enter your name" required />}
        </Field>
        <Field label="Email" hint="You log in with this email, so it cannot be changed here.">
          {(p) => <input {...p} type="email" className="input bg-mist" value={contact.email} readOnly />}
        </Field>
        <Field label="Phone (optional)">
          {(p) => <input {...p} type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />}
        </Field>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary sm:justify-self-start">
          Save details
        </SubmitButton>
      </form>
    </Section>
  );
}

function EmailChoices() {
  const me = usePortal().me!;
  const [email, setEmail] = useState(() => Object.fromEntries(requesterEvents.map((e) => [e.id, me.notificationPreferences[e.id].email])));
  const save = useAction(async () => {
    const preferences: NotificationPreferences = { ...me.notificationPreferences };
    for (const { id } of requesterEvents) preferences[id] = { ...preferences[id], email: email[id] };
    await api.me.saveNotificationPreferences(preferences);
    toast("Email choices saved");
  });

  return (
    <Section title="Email me when" description="You can always read replies here, even with these turned off.">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.run();
        }}
        className="grid gap-4"
      >
        <div>
          {requesterEvents.map((e) => (
            <Check key={e.id} label={e.label} checked={email[e.id]} onChange={(event) => setEmail({ ...email, [e.id]: event.target.checked })} />
          ))}
        </div>
        <FormError error={save.error} />
        <SubmitButton pending={save.pending} className="btn btn-primary sm:justify-self-start">
          Save email choices
        </SubmitButton>
      </form>
    </Section>
  );
}
