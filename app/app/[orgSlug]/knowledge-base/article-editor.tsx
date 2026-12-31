"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "@/components/toast";
import { ConfirmDialog, Dialog, Field, FormError, PageHeader, Section, SubmitButton } from "@/components/ui";
import { api, type Article, type ArticleCategory } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { slugify } from "@/lib/rules";
import { useWorkspace } from "@/lib/workspace";

export function ArticleEditor({ article, categories }: { article: Article | undefined; categories: ArticleCategory[] }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const base = `/app/${slug}/knowledge-base`;
  const [start] = useState(() => ({
    title: article?.title ?? "",
    slug: article?.slug ?? "",
    body: article?.body ?? "",
    categoryId: categories.find((c) => c.id === article?.categoryId)?.id ?? null,
    visibility: article?.visibility ?? ("public" as Article["visibility"]),
  }));
  const [form, setForm] = useState(start);
  // The address follows the title until someone edits it or the article exists.
  const [ownSlug, setOwnSlug] = useState(!!article);
  const [previewing, setPreviewing] = useState(false);
  const [leavingTo, setLeavingTo] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(start);
  const published = article?.status === "published";

  const save = useAction(async (status: Article["status"]) => {
    const input = { ...form, title: form.title.trim(), status };
    if (article) await api.articles.update(slug, article.id, input);
    else await api.articles.create(slug, { ...input, helpful: 0, notHelpful: 0, updatedAt: Math.floor(Date.now() / 1000) });
  });

  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    // Catches every link on the page, also the ones in the side navigation.
    const onClick = (e: MouseEvent) => {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (!link || link.target === "_blank" || link.getAttribute("href")?.startsWith("#") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      setLeavingTo(link.href);
    };
    window.addEventListener("beforeunload", onUnload);
    window.addEventListener("click", onClick, { capture: true });
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("click", onClick, { capture: true });
    };
  }, [dirty]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const { submitter } = e.nativeEvent as SubmitEvent;
    const status = submitter instanceof HTMLButtonElement && submitter.value === "published" ? "published" : "draft";
    if (!(await save.run(status))) return;
    toast(status === "draft" ? (published ? "Article unpublished" : "Draft saved") : published ? "Changes saved" : "Article published");
    router.push(base);
  }

  return (
    <>
      <PageHeader
        title={article ? "Edit article" : "New article"}
        description={
          published && (
            <Link href={`/portal/${slug}/kb/${encodeURIComponent(article.slug)}`} className="text-link inline-flex min-h-11 items-center">
              View in portal
            </Link>
          )
        }
        actions={
          <Link href={base} className="btn btn-quiet">
            Close editor
          </Link>
        }
      />
      <form onSubmit={submit} className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[1.8fr_1fr]">
        <Section
          title="Article"
          actions={
            <button type="button" onClick={() => setPreviewing(true)} className="btn btn-quiet">
              Preview article
            </button>
          }
        >
          <div className="grid gap-5">
            <Field label="Title" hint="Use the words people search for.">
              {(p) => (
                <input
                  {...p}
                  required
                  pattern=".*\S.*"
                  title="Type a title"
                  maxLength={150}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value, slug: ownSlug ? form.slug : slugify(e.target.value) })}
                  className="input"
                />
              )}
            </Field>
            <Field label="Text" hint="Plain text. Leave an empty line between paragraphs.">
              {(p) => <textarea {...p} required rows={16} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="input" />}
            </Field>
          </div>
        </Section>
        <Section title="Where it appears">
          <div className="grid gap-5">
            <fieldset>
              <legend className="font-medium">Who can read it</legend>
              {(
                [
                  ["public", "Public", "Anyone who opens your portal, also without an account."],
                  ["internal", "Internal", "Only your staff and employees, after they log in."],
                ] as const
              ).map(([value, name, hint]) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-start gap-3 py-2.5">
                  <input type="radio" name="visibility" checked={form.visibility === value} onChange={() => setForm({ ...form, visibility: value })} className="mt-0.5 size-5 shrink-0" />
                  <span>
                    {name}
                    <span className="block text-sm text-muted">{hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <Field label="Category">
              {(p) => (
                <select {...p} value={form.categoryId ?? ""} onChange={(e) => setForm({ ...form, categoryId: e.target.value || null })} className="input">
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              label="Web address"
              hint={
                <>
                  <span className="break-all">{`/portal/${slug}/kb/${form.slug}`}</span>
                  {published && form.slug !== start.slug && <span className="block font-medium text-danger">Links to the old address stop working.</span>}
                </>
              }
            >
              {(p) => (
                <input
                  {...p}
                  required
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  title="Use small letters, numbers and single hyphens"
                  maxLength={150}
                  value={form.slug}
                  onChange={(e) => {
                    setOwnSlug(true);
                    setForm({ ...form, slug: e.target.value });
                  }}
                  className="input"
                />
              )}
            </Field>
            {article && article.helpful + article.notHelpful > 0 && (
              <p className="text-muted">
                {article.helpful} found it helpful, {article.notHelpful} did not.
              </p>
            )}
          </div>
        </Section>
        <div className="grid gap-3 lg:col-span-2">
          <FormError error={save.error} />
          {/* The first button is the one the Enter key uses, so it is the one that changes the least. */}
          <div className="flex flex-wrap gap-2">
            {published ? (
              <>
                <SubmitButton value="published" pending={save.pending}>
                  Save changes
                </SubmitButton>
                <SubmitButton value="draft" pending={save.pending} className="btn btn-quiet">
                  Save and unpublish
                </SubmitButton>
              </>
            ) : (
              <>
                <SubmitButton value="draft" pending={save.pending} className="btn btn-quiet">
                  Save draft
                </SubmitButton>
                <SubmitButton value="published" pending={save.pending}>
                  Publish article
                </SubmitButton>
              </>
            )}
          </div>
        </div>
      </form>

      <Dialog open={previewing} onClose={() => setPreviewing(false)} title={form.title.trim() || "Untitled article"} wide>
        <div className="grid max-w-prose gap-4 break-words">
          {form.body.trim() ? (
            form.body
              .trim()
              .split(/\n\s*\n/)
              .map((paragraph, i) => (
                <p key={i} className="whitespace-pre-wrap">
                  {paragraph}
                </p>
              ))
          ) : (
            <p className="text-muted">There is no text yet.</p>
          )}
        </div>
      </Dialog>
      <ConfirmDialog open={leavingTo !== null} onClose={() => setLeavingTo(null)} title="Leave without saving?" confirm="Discard changes" danger action={async () => router.push(leavingTo!)}>
        Your changes to this article are not saved. Cancel to go back and save them.
      </ConfirmDialog>
    </>
  );
}
