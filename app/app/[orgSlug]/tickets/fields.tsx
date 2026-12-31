"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Field, Icon } from "@/components/ui";
import type { CustomField, Tag } from "@/lib/api";

/** Searches a moment after typing stops, or at once on Enter. */
export function SearchBox({ label, value, onSearch }: { label: string; value: string; onSearch: (text: string) => void }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [sent, setSent] = useState(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Follows the Back button and view links, but not the echo of its own search.
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setSent(value);
      setText(value);
    }
  }
  function search(next: string) {
    clearTimeout(timer.current);
    setSent(next.trim());
    onSearch(next.trim());
  }
  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        search(text);
      }}
    >
      <Icon name="search" className="pointer-events-none absolute top-3 left-3 size-5 text-muted" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={text}
        className="input pl-10!"
        onChange={(e) => {
          const next = e.target.value;
          setText(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => search(next), 300);
        }}
      />
    </form>
  );
}

export function TagInput({ value, tags, onChange }: { value: string[]; tags: Tag[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const listId = useId();
  function add() {
    const typed = text.trim();
    setText("");
    if (!typed) return;
    // "VPN" typed by hand is the same tag as "vpn".
    const name = tags.find((t) => t.name.toLowerCase() === typed.toLowerCase())?.name ?? typed;
    if (!value.includes(name)) onChange([...value, name]);
  }
  return (
    <Field label="Tags" hint="Press Enter to add a tag.">
      {(p) => (
        <>
          <input
            {...p}
            className="input"
            list={listId}
            maxLength={50}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              add();
            }}
          />
          <datalist id={listId}>
            {tags.filter((t) => !value.includes(t.name)).map((t) => (
              <option key={t.id} value={t.name} />
            ))}
          </datalist>
          {value.length > 0 && (
            <ul aria-label="Added tags" className="flex flex-wrap gap-2">
              {value.map((tag) => (
                <li key={tag} className="flex items-center rounded-lg bg-teal-soft pl-3 font-medium break-all text-teal-deep">
                  {tag}
                  <button type="button" aria-label={`Remove tag ${tag}`} className="icon-btn" onClick={() => onChange(value.filter((t) => t !== tag))}>
                    <Icon name="close" className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Field>
  );
}

export function CustomFieldInput({ field, value, onChange }: { field: CustomField; value: string; onChange: (value: string) => void }) {
  return (
    <Field label={field.required ? field.label : `${field.label} (optional)`}>
      {(p) =>
        field.type === "select" ? (
          <select {...p} className="input" required={field.required} value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Choose one</option>
            {/* An option that was removed in settings still shows on the tickets that use it. */}
            {value && !field.options.includes(value) && <option>{value}</option>}
            {field.options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input {...p} className="input" type={field.type} step={field.type === "number" ? "any" : undefined} required={field.required} value={value} onChange={(e) => onChange(e.target.value)} />
        )
      }
    </Field>
  );
}
