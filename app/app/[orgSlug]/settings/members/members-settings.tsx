"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "@/components/toast";
import { Avatar, Badge, ConfirmDialog, Dialog, EmptyState, Field, FormError, Loaded, PageHeader, Section, SubmitButton, Time } from "@/components/ui";
import { api, type Invitation, type Member, type Role } from "@/lib/api";
import { useAction, useNow, useQuery } from "@/lib/hooks";
import { isStaff, roleLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";

const roleHelp = {
  admin: "Answers tickets and manages members, teams and settings. Uses an agent seat.",
  agent: "Answers tickets and writes internal notes. Uses an agent seat.",
  employee: "Sends tickets and reads public and internal articles. Free.",
  customer: "Sends tickets and reads public articles. Free.",
};
type GivenRole = keyof typeof roleHelp;
const givenRoles = Object.keys(roleHelp) as GivenRole[];

const groups = [
  { id: "staff", label: "Staff", has: isStaff },
  { id: "employees", label: "Employees", has: (role: Role) => role === "employee" },
  { id: "customers", label: "Customers", has: (role: Role) => role === "customer" },
];

export function MembersSettings() {
  const { slug, org, me } = useWorkspace();
  const [inviting, setInviting] = useState(false);
  const people = useQuery(`members:${slug}`, async () => {
    const [members, invitations, plans] = await Promise.all([api.members.list(slug), api.invitations.list(slug), api.plans.list()]);
    return { members, invitations, plans };
  });

  return (
    <>
      <PageHeader
        title="Members"
        description="Everyone who can log in to this company."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setInviting(true)}>
            Invite member
          </button>
        }
      />
      <Loaded query={people}>
        {({ members, invitations, plans }) => {
          const limit = plans.find((p) => p.id === org.subscription.plan)?.agentLimit ?? null;
          const invited = invitations.filter((i) => isStaff(i.role)).length;
          const used = members.filter((m) => m.isActive && isStaff(m.role)).length + invited;
          const seats = `${used} of ${limit ?? "unlimited"} agent seats used${invited ? `, ${invited} of them by open invitations` : ""}.`;
          return (
            <div className="grid gap-6">
              <MemberList members={members} seats={seats} />
              <Invitations invitations={invitations} />
              {org.role === "owner" && <TransferOwnership candidates={members.filter((m) => m.isActive && isStaff(m.role) && m.id !== me.id)} />}
              <Dialog open={inviting} onClose={() => setInviting(false)} title="Invite member">
                <InviteForm seats={seats} full={limit !== null && used >= limit} onDone={() => setInviting(false)} />
              </Dialog>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

function RoleField({ value, onChange }: { value: GivenRole; onChange: (role: GivenRole) => void }) {
  return (
    <Field label="Role" hint={roleHelp[value]}>
      {(p) => (
        <select {...p} className="input" value={value} onChange={(e) => onChange(e.target.value as GivenRole)}>
          {givenRoles.map((role) => (
            <option key={role} value={role}>
              {roleLabel[role]}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function InviteForm({ seats, full, onDone }: { seats: string; full: boolean; onDone: () => void }) {
  const { slug, org } = useWorkspace();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<GivenRole>("agent");
  const blocked = full && isStaff(role);
  const send = useAction(async () => {
    await api.invitations.create(slug, { email, role });
    toast("Invitation sent");
    onDone();
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!blocked) send.run();
      }}
    >
      <Field label="Email" hint="We send a link that they open to join.">
        {(p) => <input {...p} type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <RoleField value={role} onChange={setRole} />
      <p className="text-muted">{seats}</p>
      {blocked ? (
        <div role="status" className="rounded-lg bg-sun-soft px-4 py-3 text-night">
          <p className="font-medium">All agent seats are taken.</p>
          <p>
            Deactivate someone, revoke an invitation or{" "}
            {org.role === "owner" ? (
              <Link href={`/app/${slug}/settings/billing`} className="text-link">
                choose a larger plan
              </Link>
            ) : (
              "ask the owner for a larger plan"
            )}
            . Employees and customers can still be invited.
          </p>
        </div>
      ) : (
        <>
          <FormError error={send.error} />
          <SubmitButton pending={send.pending} className="btn btn-primary justify-self-end">
            Send invitation
          </SubmitButton>
        </>
      )}
    </form>
  );
}

function MemberList({ members, seats }: { members: Member[]; seats: string }) {
  const { slug, me } = useWorkspace();
  const [group, setGroup] = useState(groups[0]);
  const [search, setSearch] = useState("");
  const [changingRole, setChangingRole] = useState<Member | null>(null);
  const [switching, setSwitching] = useState<Member | null>(null);
  const found = members.filter((m) => `${m.name} ${m.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  const shown = found.filter((m) => group.has(m.role));

  return (
    <Section title="People" description={`${seats} Employees and customers are free.`}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === group.id}
              onClick={() => setGroup(g)}
              className="min-h-11 rounded-lg bg-teal-soft px-4 font-medium text-teal-deep hover:bg-line aria-pressed:bg-teal aria-pressed:text-white"
            >
              {g.label} ({found.filter((m) => g.has(m.role)).length})
            </button>
          ))}
        </div>
        <input type="search" aria-label="Search members by name or email" placeholder="Search name or email" className="input sm:ml-auto sm:max-w-64" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {shown.length === 0 ? (
        <EmptyState title={search ? "Nobody here matches your search" : `No ${group.label.toLowerCase()} yet`}>
          {search ? "The other groups may have a match. Their numbers follow your search." : "Invite them with the button at the top of this page."}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {shown.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
              <Avatar name={m.name} />
              <div className="min-w-0 flex-[1_1_12rem]">
                <p className="font-medium [overflow-wrap:anywhere]">
                  {m.name}
                  {m.id === me.id && " (you)"}
                </p>
                <p className="text-muted [overflow-wrap:anywhere]">{m.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-x-2">
                <Badge>{roleLabel[m.role]}</Badge>
                {!m.isActive && <Badge className="bg-line text-ink">Deactivated</Badge>}
              </div>
              {m.role === "owner" ? (
                <p className="text-sm text-muted sm:w-60">Changes only by transferring ownership</p>
              ) : m.id === me.id ? (
                <p className="text-sm text-muted sm:w-60">Another admin can change your role</p>
              ) : (
                <div className="flex flex-wrap sm:w-60 sm:justify-end">
                  <button type="button" aria-label={`Change role of ${m.name}`} className="btn px-3 text-teal hover:bg-teal-soft" onClick={() => setChangingRole(m)}>
                    Change role
                  </button>
                  <button
                    type="button"
                    aria-label={`${m.isActive ? "Deactivate" : "Reactivate"} ${m.name}`}
                    className={`btn px-3 ${m.isActive ? "text-danger hover:bg-danger-soft" : "text-teal hover:bg-teal-soft"}`}
                    onClick={() => setSwitching(m)}
                  >
                    {m.isActive ? "Deactivate" : "Reactivate"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={changingRole !== null} onClose={() => setChangingRole(null)} title="Change role">
        {changingRole && <RoleForm member={changingRole} onDone={() => setChangingRole(null)} />}
      </Dialog>
      <ConfirmDialog
        open={switching !== null}
        onClose={() => setSwitching(null)}
        title={`${switching?.isActive ? "Deactivate" : "Reactivate"} ${switching?.name}?`}
        confirm={switching?.isActive ? "Deactivate member" : "Reactivate member"}
        danger={switching?.isActive}
        action={async () => {
          await api.members.update(slug, switching!.id, { isActive: !switching!.isActive });
          toast(switching!.isActive ? "Member deactivated" : "Member reactivated");
        }}
      >
        {switching?.isActive
          ? "They can no longer open this company. Their tickets and replies stay, and you can reactivate them later."
          : `They can open this company again as ${switching ? roleLabel[switching.role].toLowerCase() : ""}.`}
      </ConfirmDialog>
    </Section>
  );
}

function RoleForm({ member, onDone }: { member: Member; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [role, setRole] = useState(member.role as GivenRole);
  const save = useAction(async () => {
    await api.members.update(slug, member.id, { role });
    toast("Role saved");
    onDone();
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.run();
      }}
    >
      <p className="[overflow-wrap:anywhere]">
        <span className="font-medium">{member.name}</span>, {member.email}
      </p>
      <RoleField value={role} onChange={setRole} />
      <FormError error={save.error} />
      <SubmitButton pending={save.pending} className="btn btn-primary justify-self-end">
        Save role
      </SubmitButton>
    </form>
  );
}

function Invitations({ invitations }: { invitations: Invitation[] }) {
  const { slug } = useWorkspace();
  const now = useNow();
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  return (
    <Section title="Open invitations">
      {invitations.length === 0 ? (
        <p className="text-muted">Nobody is waiting to join.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {invitations.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <div className="min-w-0 flex-[1_1_14rem]">
                <p className="font-medium [overflow-wrap:anywhere]">{i.email}</p>
                <p className="text-muted">
                  {roleLabel[i.role]}, {i.expiresAt > now ? "expires" : "expired"} <Time at={i.expiresAt} />
                </p>
              </div>
              <button type="button" aria-label={`Revoke the invitation for ${i.email}`} className="btn px-3 text-danger hover:bg-danger-soft" onClick={() => setRevoking(i)}>
                Revoke
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        title="Revoke this invitation?"
        confirm="Revoke invitation"
        danger
        action={async () => {
          await api.invitations.revoke(slug, revoking!.id);
          toast("Invitation revoked");
        }}
      >
        The link sent to <span className="[overflow-wrap:anywhere]">{revoking?.email}</span> stops working. You can invite them again.
      </ConfirmDialog>
    </Section>
  );
}

function TransferOwnership({ candidates }: { candidates: Member[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Transfer ownership" description="The new owner controls billing and can transfer ownership again. You become an admin.">
      {candidates.length === 0 ? (
        <p className="text-muted">Ownership can only go to an active admin or agent. Invite one first.</p>
      ) : (
        <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
          Transfer ownership
        </button>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title="Transfer ownership">
        <TransferForm candidates={candidates} />
      </Dialog>
    </Section>
  );
}

function TransferForm({ candidates }: { candidates: Member[] }) {
  const { slug, org } = useWorkspace();
  const [memberId, setMemberId] = useState("");
  const [typed, setTyped] = useState("");
  // On success this account is an admin, so the whole section leaves the page.
  const transfer = useAction(async () => {
    await api.organizations.transferOwnership(slug, memberId);
    toast("Ownership transferred");
  });
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        transfer.run();
      }}
    >
      <p className="text-muted">You will no longer see billing, and only the new owner can give ownership back to you.</p>
      <Field label="New owner">
        {(p) => (
          <select {...p} required className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">Choose a person</option>
            {candidates.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.email})
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field
        label={
          <>
            Type <span className="[overflow-wrap:anywhere]">{org.name}</span> to confirm
          </>
        }
      >
        {(p) => (
          <input
            {...p}
            required
            autoComplete="off"
            className="input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            ref={(el) => el?.setCustomValidity(typed.trim() === org.name.trim() ? "" : `Type ${org.name} exactly as shown.`)}
          />
        )}
      </Field>
      <FormError error={transfer.error} />
      <SubmitButton pending={transfer.pending} className="btn btn-danger justify-self-end">
        Transfer ownership
      </SubmitButton>
    </form>
  );
}
