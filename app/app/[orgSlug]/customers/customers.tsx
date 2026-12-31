"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "@/components/toast";
import { ConfirmDialog, Dialog, EmptyState, Field, FormError, Loaded, PageHeader, Skeleton, StatusBadge, SubmitButton, Time } from "@/components/ui";
import { api, type ClientCompany, type Contact } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";
import { setQuery } from "../tickets/browser";
import { SearchBox } from "../tickets/fields";

type Data = { contacts: Contact[]; companies: ClientCompany[] };
type Param = "view" | "q" | "contact" | "company";

/** Changes some parts of the address and keeps the others; an empty value removes the part. */
function go(change: Partial<Record<Param, string>>, how: "push" | "replace" = "push") {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(change)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  setQuery(params.toString(), how);
}
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const has = (q: string, ...parts: string[]) => parts.join(" ").toLowerCase().includes(q.toLowerCase());
const count = (n: number) => `${n} ${n === 1 ? "contact" : "contacts"}`;

export function Customers() {
  const { slug } = useWorkspace();
  const params = useSearchParams();
  const showCompanies = params.get("view") === "companies";
  const q = params.get("q") ?? "";
  const contactId = params.get("contact");
  const companyId = params.get("company");
  const [adding, setAdding] = useState(false);

  const customers = useQuery(`customers:${slug}`, async (): Promise<Data> => {
    const [contacts, companies] = await Promise.all([api.contacts.list(slug), api.clientCompanies.list(slug)]);
    return { contacts: contacts.toSorted(byName), companies: companies.toSorted(byName) };
  });
  const addLabel = showCompanies ? "Add company" : "Add contact";
  const addButton = (
    <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
      {addLabel}
    </button>
  );

  return (
    <>
      <PageHeader title="Customers" description="People who send tickets, and the companies they work for." actions={customers.data && addButton} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Customer lists">
          <ul className="flex gap-2">
            {[
              { label: "Contacts", href: `/app/${slug}/customers`, active: !showCompanies },
              { label: "Companies", href: `/app/${slug}/customers?view=companies`, active: showCompanies },
            ].map((v) => (
              <li key={v.label}>
                <Link href={v.href} aria-current={v.active ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-lg px-4 font-medium ${v.active ? "bg-teal text-white" : "bg-teal-soft text-teal-deep hover:bg-line"}`}>
                  {v.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-60 flex-1 sm:max-w-md">
          <SearchBox key={String(showCompanies)} label={showCompanies ? "Search companies" : "Search contacts"} value={q} onSearch={(text) => go({ q: text }, "replace")} />
        </div>
      </div>
      <Loaded query={customers}>
        {(data) => {
          const contact = data.contacts.find((c) => c.id === contactId);
          const company = data.companies.find((c) => c.id === companyId);
          return (
            <>
              {showCompanies ? <CompanyList data={data} q={q} addButton={addButton} /> : <ContactList data={data} q={q} addButton={addButton} />}
              <Dialog open={adding} onClose={() => setAdding(false)} title={addLabel}>
                {showCompanies ? <CompanyForm data={data} onDone={() => setAdding(false)} /> : <ContactForm data={data} onDone={() => setAdding(false)} />}
              </Dialog>
              <Dialog open={!!contactId} onClose={() => go({ contact: "" })} title={contact?.name ?? "Contact not found"} wide>
                {contact ? <ContactPanel key={contact.id} contact={contact} data={data} /> : <p className="text-muted">This contact was removed, or the link is not complete.</p>}
              </Dialog>
              <Dialog open={!!companyId && !contactId} onClose={() => go({ company: "" })} title={company?.name ?? "Company not found"} wide>
                {company ? <CompanyPanel key={company.id} company={company} data={data} /> : <p className="text-muted">This company was removed, or the link is not complete.</p>}
              </Dialog>
            </>
          );
        }}
      </Loaded>
    </>
  );
}

// ---------------------------------------------------------------- lists

const NoMatch = () => (
  <EmptyState
    title="Nothing matches this search"
    action={
      <button type="button" className="btn btn-quiet" onClick={() => go({ q: "" })}>
        Clear search
      </button>
    }
  />
);

const OpenButton = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="min-h-11 text-left font-semibold break-words text-teal hover:underline">
    {children}
  </button>
);

function ContactList({ data, q, addButton }: { data: Data; q: string; addButton: ReactNode }) {
  const companyName = (c: Contact) => data.companies.find((x) => x.id === c.companyId)?.name ?? "";
  const found = data.contacts.filter((c) => has(q, c.name, c.email, c.phone, companyName(c)));
  if (!data.contacts.length)
    return (
      <EmptyState title="No contacts yet" action={addButton}>
        People appear here when they send their first ticket. You can also add them yourself.
      </EmptyState>
    );
  if (!found.length) return <NoMatch />;
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="table">
        <caption className="sr-only">Contacts by name</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="hidden md:table-cell">Email</th>
            <th scope="col" className="hidden md:table-cell">Phone</th>
            <th scope="col" className="hidden md:table-cell">Company</th>
          </tr>
        </thead>
        <tbody>
          {found.map((c) => (
            <tr key={c.id} className="hover:bg-mist">
              <td className="py-1.5!">
                <OpenButton onClick={() => go({ contact: c.id })}>{c.name || c.email}</OpenButton>
                <div className="pb-1.5 text-muted md:hidden">
                  <p className="break-all">{c.email}</p>
                  {companyName(c) && <p className="break-words">{companyName(c)}</p>}
                </div>
              </td>
              <td className="hidden break-all md:table-cell">{c.email}</td>
              <td className="hidden md:table-cell">{c.phone || <span className="text-muted">None</span>}</td>
              <td className="hidden break-words md:table-cell">{companyName(c) || <span className="text-muted">None</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CompanyList({ data, q, addButton }: { data: Data; q: string; addButton: ReactNode }) {
  const found = data.companies.filter((c) => has(q, c.name, c.domain));
  if (!data.companies.length)
    return (
      <EmptyState title="No companies yet" action={addButton}>
        Add a client company, then choose it on each of its contacts to see their tickets together.
      </EmptyState>
    );
  if (!found.length) return <NoMatch />;
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="table">
        <caption className="sr-only">Client companies by name</caption>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col" className="hidden sm:table-cell">Domain</th>
            <th scope="col">Contacts</th>
          </tr>
        </thead>
        <tbody>
          {found.map((c) => (
            <tr key={c.id} className="hover:bg-mist">
              <td className="py-1.5!">
                <OpenButton onClick={() => go({ company: c.id })}>{c.name}</OpenButton>
                {c.domain && <p className="pb-1.5 break-all text-muted sm:hidden">{c.domain}</p>}
              </td>
              <td className="hidden break-all sm:table-cell">{c.domain || <span className="text-muted">None</span>}</td>
              <td className="tabular-nums">{data.contacts.filter((x) => x.companyId === c.id).length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- one contact or company

function ContactPanel({ contact, data }: { contact: Contact; data: Data }) {
  const { slug } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const company = data.companies.find((c) => c.id === contact.companyId);
  if (editing) return <ContactForm contact={contact} data={data} onDone={() => setEditing(false)} />;
  return (
    <div className="grid gap-6">
      <dl className="grid gap-4 sm:grid-cols-3">
        <Detail label="Email">
          <a href={`mailto:${contact.email}`} className="break-all text-link">
            {contact.email}
          </a>
        </Detail>
        <Detail label="Phone">{contact.phone ? <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="text-link">{contact.phone}</a> : "None"}</Detail>
        <Detail label="Company">
          {company ? (
            <button type="button" className="text-left break-words text-link" onClick={() => go({ contact: "", company: company.id })}>
              {company.name}
            </button>
          ) : (
            "None"
          )}
        </Detail>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Link href={`/app/${slug}/tickets/new?requester=${encodeURIComponent(contact.email)}`} className="btn btn-primary">
          New ticket
        </Link>
        <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}>
          Edit contact
        </button>
        <button type="button" className="btn text-danger hover:bg-danger-soft" onClick={() => setDeleting(true)}>
          Delete contact
        </button>
      </div>
      <TicketHistory contacts={[contact]} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${contact.name || contact.email}?`}
        confirm="Delete contact"
        danger
        action={async () => {
          await api.contacts.remove(slug, contact.id);
          toast("Contact deleted");
          go({ contact: "" }, "replace");
        }}
      >
        Their name, email and phone are removed from Customers. This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}

function CompanyPanel({ company, data }: { company: ClientCompany; data: Data }) {
  const { slug } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const contacts = data.contacts.filter((c) => c.companyId === company.id);
  if (editing) return <CompanyForm company={company} data={data} onDone={() => setEditing(false)} />;
  return (
    <div className="grid gap-6">
      <dl className="grid gap-4 sm:grid-cols-3">
        <Detail label="Domain">{company.domain || "None"}</Detail>
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-sm text-muted">Contacts</dt>
          <dd className="flex flex-wrap gap-x-4">
            {contacts.length === 0 && "None. Choose this company when you edit a contact."}
            {contacts.map((c) => (
              <OpenButton key={c.id} onClick={() => go({ contact: c.id, company: "" })}>
                {c.name || c.email}
              </OpenButton>
            ))}
          </dd>
        </div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => setEditing(true)}>
          Edit company
        </button>
        <button type="button" className="btn text-danger hover:bg-danger-soft" onClick={() => setDeleting(true)}>
          Delete company
        </button>
      </div>
      {contacts.length > 0 && <TicketHistory contacts={contacts} />}
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={`Delete ${company.name}?`}
        confirm="Delete company"
        danger
        action={async () => {
          await api.clientCompanies.remove(slug, company.id);
          toast("Company deleted");
          go({ company: "" }, "replace");
        }}
      >
        {contacts.length ? `Its ${count(contacts.length)} will no longer belong to a company.` : "No contact belongs to it."} This cannot be undone.
      </ConfirmDialog>
    </div>
  );
}

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="mt-0.5 break-words">{children}</dd>
  </div>
);

function TicketHistory({ contacts }: { contacts: Contact[] }) {
  const { slug } = useWorkspace();
  const ids = contacts.map((c) => c.id);
  // shortcut: one request per contact, because the API filters by one requester; ask for a company filter when companies have dozens of contacts.
  const history = useQuery(`history:${slug}:${ids.join()}`, async () => {
    const pages = await Promise.all(ids.map((requesterId) => api.tickets.list(slug, { requesterId })));
    return { tickets: pages.flatMap((p) => p.items).sort((a, b) => b.updatedAt - a.updatedAt), more: pages.some((p) => p.nextCursor) };
  });
  const one = contacts.length === 1 ? contacts[0] : null;
  return (
    <section aria-labelledby="ticket-history">
      <h3 id="ticket-history" className="mb-2 text-lg font-semibold">
        Tickets
      </h3>
      <Loaded query={history} fallback={<Skeleton rows={3} />}>
        {({ tickets, more }) =>
          tickets.length === 0 ? (
            <p className="text-muted">No tickets yet.</p>
          ) : (
            <>
              <ul className="divide-y divide-line border-y border-line">
                {tickets.map((t) => (
                  <li key={t.number} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                    <div className="min-w-0 flex-1 basis-60">
                      <Link href={`/app/${slug}/tickets/${t.number}`} className="flex min-h-11 items-center break-words text-link">
                        #{t.number} {t.subject}
                      </Link>
                      {!one && <p className="text-sm break-words text-muted">{t.requester.name}</p>}
                    </div>
                    <StatusBadge status={t.status} />
                    <span className="w-28 text-right text-sm text-muted">
                      <Time at={t.updatedAt} />
                    </span>
                  </li>
                ))}
              </ul>
              {more && !one && <p className="mt-3 text-sm text-muted">Only the newest tickets of each contact are shown. Open a contact to see all of theirs.</p>}
              {more && one && (
                <Link href={`/app/${slug}/tickets?status=all&requesterId=${encodeURIComponent(one.id)}`} className="mt-2 inline-flex min-h-11 items-center text-link">
                  See every ticket
                </Link>
              )}
            </>
          )
        }
      </Loaded>
    </section>
  );
}

// ---------------------------------------------------------------- forms

const hasText = ".*\\S.*";

function FormButtons({ pending, onCancel, children }: { pending: boolean; onCancel: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className="btn btn-quiet" onClick={onCancel}>
        Cancel
      </button>
      <SubmitButton pending={pending}>{children}</SubmitButton>
    </div>
  );
}

function ContactForm({ contact, data, onDone }: { contact?: Contact; data: Data; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [values, setValues] = useState({ name: contact?.name ?? "", email: contact?.email ?? "", phone: contact?.phone ?? "", companyId: contact?.companyId ?? "" });
  const [taken, setTaken] = useState(false);
  const set = (change: Partial<typeof values>) => setValues((v) => ({ ...v, ...change }));
  const email = values.email.trim().toLowerCase();
  const save = useAction(async () => {
    const input = { name: values.name.trim(), email, phone: values.phone.trim(), companyId: values.companyId || null };
    if (contact) await api.contacts.update(slug, contact.id, input);
    // The API type asks for createdAt; the server sets its own.
    else await api.contacts.create(slug, { ...input, createdAt: Math.floor(Date.now() / 1000) });
    toast(contact ? "Contact saved" : "Contact added");
    onDone();
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (data.contacts.some((c) => c.id !== contact?.id && c.email.toLowerCase() === email)) setTaken(true);
        else save.run();
      }}
    >
      <Field label="Name">{(p) => <input {...p} required pattern={hasText} title="Enter a name" maxLength={100} autoComplete="off" className="input" value={values.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
      <Field label="Email" error={taken ? "Another contact already uses this email." : null}>
        {(p) => (
          <input
            {...p}
            type="email"
            required
            autoComplete="off"
            className="input"
            value={values.email}
            onChange={(e) => {
              setTaken(false);
              set({ email: e.target.value });
            }}
          />
        )}
      </Field>
      <Field label="Phone (optional)">{(p) => <input {...p} type="tel" maxLength={40} autoComplete="off" className="input" value={values.phone} onChange={(e) => set({ phone: e.target.value })} />}</Field>
      <Field label="Company (optional)">
        {(p) => (
          <select {...p} className="input" value={values.companyId} onChange={(e) => set({ companyId: e.target.value })}>
            <option value="">None</option>
            {data.companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      <FormError error={save.error} />
      <FormButtons pending={save.pending} onCancel={onDone}>
        {contact ? "Save contact" : "Add contact"}
      </FormButtons>
    </form>
  );
}

function CompanyForm({ company, data, onDone }: { company?: ClientCompany; data: Data; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState(company?.name ?? "");
  const [domain, setDomain] = useState(company?.domain ?? "");
  const [taken, setTaken] = useState(false);
  const save = useAction(async () => {
    const input = { name: name.trim(), domain: domain.trim().toLowerCase() };
    if (company) await api.clientCompanies.update(slug, company.id, input);
    else await api.clientCompanies.create(slug, input);
    toast(company ? "Company saved" : "Company added");
    onDone();
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (data.companies.some((c) => c.id !== company?.id && c.name.toLowerCase() === name.trim().toLowerCase())) setTaken(true);
        else save.run();
      }}
    >
      <Field label="Name" error={taken ? "Another company already has this name." : null}>
        {(p) => (
          <input
            {...p}
            required
            pattern={hasText}
            title="Enter a name"
            maxLength={100}
            autoComplete="off"
            className="input"
            value={name}
            onChange={(e) => {
              setTaken(false);
              setName(e.target.value);
            }}
          />
        )}
      </Field>
      <Field label="Domain (optional)" hint="The part after @ in its email addresses, for example northwind.example.">
        {(p) => (
          <input {...p} pattern="\s*[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)+\s*" title="A domain such as northwind.example" autoComplete="off" autoCapitalize="none" spellCheck={false} className="input" value={domain} onChange={(e) => setDomain(e.target.value)} />
        )}
      </Field>
      <FormError error={save.error} />
      <FormButtons pending={save.pending} onCancel={onDone}>
        {company ? "Save company" : "Add company"}
      </FormButtons>
    </form>
  );
}
