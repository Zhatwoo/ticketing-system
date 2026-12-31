"use client";

import { useState, type ReactNode } from "react";
import { toast } from "@/components/toast";
import { ConfirmDialog, Dialog, EmptyState, FormError, Icon, Loaded, Section, SubmitButton } from "@/components/ui";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";

/** `required` alone accepts spaces. */
export const notBlank = { required: true, pattern: ".*\\S.*", title: "Enter at least one letter or number." };

type Draft<Item> = Omit<Item, "id">;
type Change<D> = (changes: Partial<D>) => void;

type Props<Item extends { id: string }> = {
  title: string;
  description?: ReactNode;
  /** One item in lower case, for the buttons and messages: "tag". */
  noun: string;
  empty: string;
  /** What deleting one changes for people. */
  removeNote: string;
  source: {
    list: (slug: string) => Promise<Item[]>;
    create: (slug: string, input: Draft<Item>) => Promise<Item>;
    update: (slug: string, id: string, input: Partial<Draft<Item>>) => Promise<Item>;
    remove: (slug: string, id: string) => Promise<void>;
  };
  blank: Draft<Item>;
  label: (item: Item) => string;
  detail?: (item: Item) => ReactNode;
  controls?: (item: Item) => ReactNode;
  fields: (draft: Draft<Item>, change: Change<Draft<Item>>) => ReactNode;
  sort?: (a: Item, b: Item) => number;
};

/** A settings section that lists, adds, edits and deletes the items of one `api` collection. */
export function ListEditor<Item extends { id: string }>({ title, description, noun, empty, removeNote, source, blank, label, detail, controls, fields, sort }: Props<Item>) {
  const { slug } = useWorkspace();
  const items = useQuery(`${noun}:${slug}`, () => source.list(slug));
  const [editing, setEditing] = useState<{ id: string | null; start: Draft<Item> } | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);
  const sentenceNoun = noun[0].toUpperCase() + noun.slice(1);

  return (
    <Section
      title={title}
      description={description}
      actions={
        <button type="button" className="btn btn-quiet" onClick={() => setEditing({ id: null, start: blank })}>
          Add {noun}
        </button>
      }
    >
      <Loaded query={items}>
        {(list) =>
          list.length === 0 ? (
            <EmptyState title={`No ${title.toLowerCase()} yet`}>{empty}</EmptyState>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {(sort ? list.toSorted(sort) : list).map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <div className="min-w-0 flex-[1_1_14rem]">
                    <p className="font-medium [overflow-wrap:anywhere]">{label(item)}</p>
                    {detail && <div className="text-muted [overflow-wrap:anywhere]">{detail(item)}</div>}
                  </div>
                  <div className="flex items-center gap-1">
                    {controls?.(item)}
                    <button
                      type="button"
                      aria-label={`Edit ${label(item)}`}
                      className="btn px-3 text-teal hover:bg-teal-soft"
                      onClick={() => {
                        const { id, ...start } = item;
                        setEditing({ id, start });
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" aria-label={`Delete ${label(item)}`} className="icon-btn text-danger" onClick={() => setRemoving(item)}>
                      <Icon name="trash" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={`${editing?.id ? "Edit" : "Add"} ${noun}`}>
        {editing && (
          <ItemForm
            start={editing.start}
            submitLabel={`${editing.id ? "Save" : "Add"} ${noun}`}
            fields={fields}
            save={async (draft) => {
              if (editing.id) await source.update(slug, editing.id, draft);
              else await source.create(slug, draft);
              toast(`${sentenceNoun} ${editing.id ? "saved" : "added"}`);
              setEditing(null);
            }}
          />
        )}
      </Dialog>
      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Delete this ${noun}?`}
        confirm={`Delete ${noun}`}
        danger
        action={async () => {
          await source.remove(slug, removing!.id);
          toast(`${sentenceNoun} deleted`);
        }}
      >
        <p className="font-medium text-ink [overflow-wrap:anywhere]">{removing && label(removing)}</p>
        <p className="mt-1">{removeNote} This cannot be undone.</p>
      </ConfirmDialog>
    </Section>
  );
}

function ItemForm<D>({ start, submitLabel, fields, save }: { start: D; submitLabel: string; fields: (draft: D, change: Change<D>) => ReactNode; save: (draft: D) => Promise<void> }) {
  const [draft, setDraft] = useState(start);
  const submit = useAction(save);
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit.run(draft);
      }}
    >
      {fields(draft, (changes) => setDraft((current) => ({ ...current, ...changes })))}
      <FormError error={submit.error} />
      <SubmitButton pending={submit.pending} className="btn btn-primary justify-self-end">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}

/** Turns one item of a list on or off right away. */
export function ActiveSwitch({ name, isActive, save }: { name: string; isActive: boolean; save: (isActive: boolean) => Promise<unknown> }) {
  const change = useAction(save);
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 px-2">
        <input
          type="checkbox"
          role="switch"
          aria-label={`Use ${name}`}
          aria-busy={change.pending || undefined}
          className="size-5"
          checked={isActive}
          onChange={(e) => change.run(e.target.checked)}
        />
        <span className="w-7">{isActive ? "On" : "Off"}</span>
      </label>
      <FormError error={change.error} />
    </div>
  );
}
