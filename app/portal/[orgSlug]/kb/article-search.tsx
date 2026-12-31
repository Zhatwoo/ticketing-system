"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { EmptyState, Field, Loaded, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { usePortal } from "@/lib/workspace";
import { ArticleList } from "./article-list";

export function ArticleSearch() {
  const { slug } = usePortal();
  const q = (useSearchParams().get("q") ?? "").trim();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const found = useQuery(`portal-kb:${slug}:${q}`, () => Promise.all([api.portal.articles(slug, q), api.portal.articleCategories(slug)]));

  // The address holds the search. When it changes some other way than typing, the box follows.
  useEffect(() => {
    if (input.current && document.activeElement !== input.current) input.current.value = q;
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function search(text: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const value = text.trim();
      window.history.replaceState(null, "", value ? `?q=${encodeURIComponent(value)}` : window.location.pathname);
    }, 250);
  }

  const submitRequest = (
    <Link href={`/portal/${slug}/tickets/new`} className="btn btn-primary">
      Submit a request
    </Link>
  );

  return (
    <div className="mx-auto max-w-3xl text-lg">
      <PageHeader title="Help articles" />
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-8">
        <Field label="Search articles">
          {(p) => <input {...p} ref={input} type="search" className="input" defaultValue={q} onChange={(e) => search(e.target.value)} />}
        </Field>
      </form>
      <Loaded query={{ ...found, data: found.data ?? found.previous }}>
        {([articles, categories]) => {
          const groups = [...categories, { id: null, name: "Other articles" }]
            .map((c) => ({
              ...c,
              articles: articles.filter((a) => (c.id === null ? !categories.some((x) => x.id === a.categoryId) : a.categoryId === c.id)),
            }))
            .filter((g) => g.articles.length > 0);
          return (
            <>
              <p role="status" className={q && articles.length ? "mb-3 text-muted" : "sr-only"}>
                {q && `${articles.length} ${articles.length === 1 ? "article" : "articles"} found`}
              </p>
              {articles.length === 0 ? (
                <EmptyState title={q ? `No articles found for "${q}"` : "There are no articles yet"} action={submitRequest}>
                  {q ? "Try other words, or send us your question." : "Send us your question and we will help you."}
                </EmptyState>
              ) : (
                <div className="grid gap-8">
                  {q ? (
                    <ArticleList slug={slug} articles={articles} />
                  ) : (
                    groups.map((g) => (
                      <section key={g.id} aria-labelledby={`category-${g.id}`}>
                        <h2 id={`category-${g.id}`} className="mb-3 text-xl break-words">
                          {g.name}
                        </h2>
                        <ArticleList slug={slug} articles={g.articles} />
                      </section>
                    ))
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-6">
                    <p>Did not find your answer?</p>
                    {submitRequest}
                  </div>
                </div>
              )}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
