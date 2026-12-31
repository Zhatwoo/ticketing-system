"use client";

import { Check, Field, Loaded, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { isStaff, roleLabel } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";
import { ListEditor, notBlank } from "../_components/list-editor";

export function TeamsSettings() {
  const { slug } = useWorkspace();
  const members = useQuery(`members:${slug}`, () => api.members.list(slug));
  return (
    <>
      <PageHeader title="Teams" description="Group agents by the work they handle, such as IT or HR." />
      <Loaded query={members}>
        {(all) => {
          const staff = all.filter((m) => isStaff(m.role));
          return (
            <ListEditor
              title="Teams"
              description="Categories and automation rules can send tickets to a team."
              noun="team"
              empty="Add a team, then choose who belongs to it."
              removeNote="Its members keep their accounts. Categories and rules that use this team need a new one."
              source={api.teams}
              blank={{ name: "", description: "", memberIds: [] }}
              label={(t) => t.name}
              detail={(t) => (
                <>
                  {t.description && <p>{t.description}</p>}
                  <p>
                    {staff
                      .filter((m) => t.memberIds.includes(m.id))
                      .map((m) => m.name)
                      .join(", ") || "No members yet"}
                  </p>
                </>
              )}
              fields={(draft, change) => (
                <>
                  <Field label="Name">{(p) => <input {...p} {...notBlank} className="input" value={draft.name} onChange={(e) => change({ name: e.target.value })} />}</Field>
                  <Field label="Description (optional)">
                    {(p) => <input {...p} className="input" value={draft.description} onChange={(e) => change({ description: e.target.value })} />}
                  </Field>
                  <fieldset>
                    <legend className="font-medium">Members</legend>
                    <p className="text-sm text-muted">Only owners, admins and agents can join a team.</p>
                    {staff
                      .filter((m) => m.isActive || draft.memberIds.includes(m.id))
                      .map((m) => (
                        <Check
                          key={m.id}
                          label={m.name}
                          hint={m.isActive ? roleLabel[m.role] : `${roleLabel[m.role]}, deactivated`}
                          checked={draft.memberIds.includes(m.id)}
                          onChange={(e) => change({ memberIds: e.target.checked ? [...draft.memberIds, m.id] : draft.memberIds.filter((id) => id !== m.id) })}
                        />
                      ))}
                  </fieldset>
                </>
              )}
            />
          );
        }}
      </Loaded>
    </>
  );
}
