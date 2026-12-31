"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FormError, Loaded, PageHeader, SubmitButton } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAction, useQuery } from "@/lib/hooks";
import { usePortal } from "@/lib/workspace";
import { ArticleList } from "../article-list";

export function ArticleView() {
  const { slug } = usePortal();
  const { slug: articleSlug } = useParams<{ slug: string }>();
  const article = useQuery(`portal-article:${slug}:${articleSlug}`, () => api.portal.article(slug, articleSlug));
  const all = useQuery(`portal-articles:${slug}`, () => api.portal.articles(slug));

  return (
    <div className="mx-auto max-w-3xl text-lg">
      <Link href={`/portal/${slug}/kb`} className="text-link mb-3 inline-block py-2">
        Back to help articles
      </Link>
      <Loaded query={article}>
        {(a) => {
          const related = all.data?.filter((x) => a.categoryId !== null && x.categoryId === a.categoryId && x.id !== a.id).slice(0, 4) ?? [];
          return (
            <div className="grid gap-10">
              <article className="min-w-0">
                <PageHeader title={a.title} description={`Last updated ${formatDate(a.updatedAt)}`} />
                <div className="grid max-w-prose gap-4 leading-relaxed">
                  {a.body.split(/\n\s*\n/).map((paragraph, i) => (
                    <p key={i} className="min-w-0 break-words whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </article>
              <Feedback key={a.slug} articleSlug={a.slug} />
              {related.length > 0 && (
                <section aria-labelledby="related">
                  <h2 id="related" className="mb-3 text-xl">
                    Related articles
                  </h2>
                  <ArticleList slug={slug} articles={related} />
                </section>
              )}
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

function Feedback({ articleSlug }: { articleSlug: string }) {
  const { slug } = usePortal();
  const key = `article-feedback:${slug}:${articleSlug}`;
  const [answer, setAnswer] = useState(() => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const send = useAction(async (helpful: boolean) => {
    await api.portal.articleFeedback(slug, articleSlug, helpful);
    const given = helpful ? "yes" : "no";
    setAnswer(given);
    try {
      sessionStorage.setItem(key, given);
    } catch {
      // Without storage the question simply comes back on the next visit.
    }
  });

  return (
    <section aria-labelledby="feedback" className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <h2 id="feedback" className="text-xl">
        Did this article help?
      </h2>
      <p role="status" className={answer ? "" : "sr-only"}>
        {answer === "yes" && "Thank you. We are glad it helped."}
        {answer === "no" && "Thank you for telling us. Send us your question and we will help you."}
      </p>
      {!answer && (
        <div className="flex gap-2">
          <SubmitButton type="button" className="btn btn-quiet" pending={send.pending} onClick={() => send.run(true)}>
            Yes, it helped
          </SubmitButton>
          <SubmitButton type="button" className="btn btn-quiet" pending={send.pending} onClick={() => send.run(false)}>
            No
          </SubmitButton>
        </div>
      )}
      <FormError error={send.error} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-4">
        <p>Still need help?</p>
        <Link href={`/portal/${slug}/tickets/new`} className="btn btn-primary">
          Submit a request
        </Link>
      </div>
    </section>
  );
}
