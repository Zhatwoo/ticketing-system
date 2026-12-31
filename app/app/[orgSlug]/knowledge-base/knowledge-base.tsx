"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/toast";
import { Badge, ConfirmDialog, Dialog, EmptyState, Field, FormError, Loaded, PageHeader, SubmitButton, Time } from "@/components/ui";
import { api, type Article, type ArticleCategory } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";
import { ArticleEditor } from "./article-editor";
import { Categories } from "./categories";

export function KnowledgeBase() {
  const { slug } = useWorkspace();
  const base = `/app/${slug}/knowledge-base`;
  const open = useSearchParams().get("article");
  const articles = useQuery(`articles:${slug}`, () => api.articles.list(slug));
  const categories = useQuery(`article-categories:${slug}`, () => api.articleCategories.list(slug));

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [visibility, setVisibility] = useState("");
  const [managing, setManaging] = useState(false);

  if (open)
    return (
      <Loaded query={articles}>
        {(list) => (
          <Loaded query={categories}>
            {(cats) => {
              const article = list.find((a) => a.id === open);
              if (open !== "new" && !article)
                return (
                  <EmptyState
                    title="This article does not exist"
                    action={
                      <Link href={base} className="btn btn-primary">
                        See all articles
                      </Link>
                    }
                  >
                    Someone may have deleted it.
                  </EmptyState>
                );
              return <ArticleEditor key={open} article={article} categories={cats} />;
            }}
          </Loaded>
        )}
      </Loaded>
    );

  const newArticle = (
    <Link href={`${base}?article=new`} className="btn btn-primary">
      Write article
    </Link>
  );
  return (
    <>
      <PageHeader
        title="Knowledge base"
        description="Answers that people can find on their own in your portal."
        actions={
          <>
            <button type="button" onClick={() => setManaging(true)} className="btn btn-quiet">
              Manage categories
            </button>
            {newArticle}
          </>
        }
      />
      <Loaded query={articles}>
        {(list) => (
          <Loaded query={categories}>
            {(cats) => {
              // An article whose category was deleted counts as having none.
              const categoryOf = (a: Article) => cats.find((c) => c.id === a.categoryId);
              const words = q.toLowerCase().split(/\s+/);
              const shown = list
                .filter((a) => {
                  const text = `${a.title} ${a.body}`.toLowerCase();
                  return (
                    words.every((w) => text.includes(w)) &&
                    (!category || (categoryOf(a)?.id ?? "none") === category) &&
                    (!status || a.status === status) &&
                    (!visibility || a.visibility === visibility)
                  );
                })
                .sort((a, b) => b.updatedAt - a.updatedAt);
              return (
                <>
                  {list.length === 0 ? (
                    <EmptyState title="No articles yet" action={newArticle}>
                      Start with the question you answer most often.
                    </EmptyState>
                  ) : (
                    <>
                      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                        <Field label="Search">{(p) => <input {...p} type="search" value={q} onChange={(e) => setQ(e.target.value)} className="input" />}</Field>
                        <Field label="Category">
                          {(p) => (
                            <select {...p} value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                              <option value="">All categories</option>
                              {cats.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                              <option value="none">No category</option>
                            </select>
                          )}
                        </Field>
                        <Field label="Status">
                          {(p) => (
                            <select {...p} value={status} onChange={(e) => setStatus(e.target.value)} className="input">
                              <option value="">Any status</option>
                              <option value="published">Published</option>
                              <option value="draft">Draft</option>
                            </select>
                          )}
                        </Field>
                        <Field label="Visibility">
                          {(p) => (
                            <select {...p} value={visibility} onChange={(e) => setVisibility(e.target.value)} className="input">
                              <option value="">Any visibility</option>
                              <option value="public">Public</option>
                              <option value="internal">Internal</option>
                            </select>
                          )}
                        </Field>
                      </div>
                      <p role="status" className="mb-3 text-muted">
                        {shown.length} of {list.length} {list.length === 1 ? "article" : "articles"}
                      </p>
                      {shown.length === 0 ? (
                        <EmptyState
                          title="No articles match"
                          action={
                            <button
                              type="button"
                              className="btn btn-quiet"
                              onClick={() => {
                                setQ("");
                                setCategory("");
                                setStatus("");
                                setVisibility("");
                              }}
                            >
                              Clear filters
                            </button>
                          }
                        >
                          Try fewer words or another filter.
                        </EmptyState>
                      ) : (
                        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                          {shown.map((a) => (
                            <ArticleRow key={a.id} article={a} category={categoryOf(a)} />
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                  <Dialog open={managing} onClose={() => setManaging(false)} title="Article categories">
                    <Categories categories={cats} articles={list} />
                  </Dialog>
                </>
              );
            }}
          </Loaded>
        )}
      </Loaded>
    </>
  );
}

function ArticleRow({ article: a, category }: { article: Article; category: ArticleCategory | undefined }) {
  const { slug } = useWorkspace();
  const [deleting, setDeleting] = useState(false);
  const published = a.status === "published";
  const publish = useAction(() => api.articles.update(slug, a.id, { status: published ? "draft" : "published" }));

  return (
    <li className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 sm:px-6">
      <div className="min-w-0 basis-full lg:flex-1 lg:basis-0">
        <Link href={`/app/${slug}/knowledge-base?article=${encodeURIComponent(a.id)}`} className="inline-flex min-h-11 items-center text-lg font-semibold hover:underline">
          <span className="min-w-0 break-words">{a.title}</span>
        </Link>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
          <Badge className={published ? undefined : "bg-sun-soft text-night"}>{published ? "Published" : "Draft"}</Badge>
          <span>{a.visibility === "public" ? "Public" : "Internal"}</span>
          <span className="min-w-0 break-words">{category?.name ?? "No category"}</span>
          <span>
            Updated <Time at={a.updatedAt} />
          </span>
          <span>{a.helpful + a.notHelpful === 0 ? "No feedback yet" : `Helpful to ${a.helpful} of ${a.helpful + a.notHelpful}`}</span>
        </p>
      </div>
      <div className="flex flex-wrap gap-x-5">
        {published && (
          <Link href={`/portal/${slug}/kb/${encodeURIComponent(a.slug)}`} aria-label={`View ${a.title} in the portal`} className="text-link inline-flex min-h-11 items-center">
            View in portal
          </Link>
        )}
        <SubmitButton
          type="button"
          pending={publish.pending}
          className="text-link min-h-11"
          aria-label={`${published ? "Unpublish" : "Publish"} ${a.title}`}
          onClick={async () => {
            if (await publish.run()) toast(published ? "Article unpublished" : "Article published");
          }}
        >
          {published ? "Unpublish" : "Publish"}
        </SubmitButton>
        <button type="button" onClick={() => setDeleting(true)} aria-label={`Delete ${a.title}`} className="min-h-11 font-medium text-danger underline underline-offset-3">
          Delete
        </button>
      </div>
      <div className="basis-full empty:hidden">{publish.error && <FormError error={publish.error} />}</div>
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this article?"
        confirm="Delete article"
        danger
        action={async () => {
          await api.articles.remove(slug, a.id);
          toast("Article deleted");
        }}
      >
        <p className="break-words">“{a.title}” and its feedback are removed for good. To only hide it from the portal, unpublish it instead.</p>
      </ConfirmDialog>
    </li>
  );
}
