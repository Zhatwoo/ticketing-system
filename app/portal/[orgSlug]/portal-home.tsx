"use client";

import Form from "next/form";
import Link from "next/link";
import { Field, Loaded, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { usePortal } from "@/lib/workspace";
import { ArticleList } from "./kb/article-list";
import { ownOnly, TicketRows } from "./tickets/shared";

export function PortalHome() {
  const { slug, org, me, role } = usePortal();
  const base = `/portal/${slug}`;
  const own = me && role ? ownOnly(role, me) : null;
  const tickets = useQuery(own && `portal-open:${slug}`, () => api.tickets.list(slug, { ...own, status: "unresolved" }));
  const articles = useQuery(`portal-articles:${slug}`, () => api.portal.articles(slug));

  return (
    <div className="mx-auto grid max-w-3xl gap-10 text-lg">
      <div>
        <PageHeader title={`Get help from ${org.name}`} description="Look for an answer first, or send us your question." />
        <div className="grid gap-5 rounded-xl border border-line bg-surface p-4 sm:p-6">
          <Form action={`${base}/kb`} role="search" className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-[1_1_16rem]">
              <Field label="What do you need help with?">
                {(p) => <input {...p} type="search" name="q" className="input" placeholder="For example, reset my password" />}
              </Field>
            </div>
            <button type="submit" className="btn btn-quiet">
              Search articles
            </button>
          </Form>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-5">
            <Link href={`${base}/tickets/new`} className="btn btn-primary">
              Submit a request
            </Link>
            {!me && <p className="text-base text-muted">We ask you to log in first, so you can read our reply.</p>}
          </div>
        </div>
      </div>

      {own && (
        <section aria-labelledby="open-tickets">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
            <h2 id="open-tickets" className="text-xl">
              Your open tickets
            </h2>
            <Link href={`${base}/tickets`} className="text-link py-2">
              See all my tickets
            </Link>
          </div>
          <Loaded query={tickets}>
            {({ items }) => (items.length ? <TicketRows slug={slug} tickets={items.slice(0, 5)} /> : <p className="text-muted">You have no open tickets.</p>)}
          </Loaded>
        </section>
      )}

      <section aria-labelledby="articles">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="articles" className="text-xl">
            Help articles
          </h2>
          <Link href={`${base}/kb`} className="text-link py-2">
            See all articles
          </Link>
        </div>
        <Loaded query={articles}>
          {(list) =>
            list.length ? (
              <ArticleList slug={slug} articles={list.toSorted((a, b) => b.helpful - a.helpful).slice(0, 4)} />
            ) : (
              <p className="text-muted">There are no articles yet. Submit a request and we will help you.</p>
            )
          }
        </Loaded>
      </section>
    </div>
  );
}
