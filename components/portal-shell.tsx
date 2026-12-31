"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { useAction, useQuery, useRealtime } from "@/lib/hooks";
import { textOn } from "@/lib/rules";
import { PortalContext } from "@/lib/workspace";
import { ToLogin } from "./app-frame";
import { PageHelp } from "./page-help";
import { SampleBar } from "./sample-mode";
import { ErrorState, FormError, Skeleton, SubmitButton } from "./ui";

export function PortalShell({ children }: { children: ReactNode }) {
  const { orgSlug: slug } = useParams<{ orgSlug: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const base = `/portal/${slug}`;
  const org = useQuery(`portal:${slug}`, () => api.portal.organization(slug));
  // Visitors without a session are welcome here, so a 401 simply means "nobody is signed in".
  const session = useQuery(`session:${slug}`, async () => {
    try {
      const [me, organizations] = await Promise.all([api.me.get(), api.me.organizations()]);
      return { me, role: organizations.find((o) => o.slug === slug)?.role ?? null };
    } catch (e) {
      if (e instanceof Error && "statusCode" in e && e.statusCode === 401) return { me: null, role: null };
      throw e;
    }
  });
  const signOut = useAction(async () => {
    await api.auth.signOut();
    router.replace(base);
  });
  const join = useAction(() => api.portal.join(slug));
  useRealtime(slug);

  const failed = org.data ? (session.data ? undefined : session.error) : org.error;
  if (failed)
    return (
      <main className="mx-auto w-full max-w-xl p-4 py-16">
        <ErrorState error={failed} />
      </main>
    );
  if (!org.data || !session.data)
    return (
      <main className="mx-auto w-full max-w-4xl p-4 py-16">
        <Skeleton />
      </main>
    );

  const { me, role } = session.data;
  const isPrivate = pathname.startsWith(`${base}/tickets`) || pathname === `${base}/profile`;
  const links = [
    { href: `${base}/kb`, label: "Help articles" },
    ...(me ? [{ href: `${base}/tickets`, label: "My tickets" }, { href: `${base}/profile`, label: "Profile" }] : []),
  ];
  const linkClass = "inline-flex min-h-11 items-center rounded-md px-3 font-medium underline-offset-4 hover:underline aria-[current=page]:underline";

  let content = children;
  if (isPrivate && !me) content = <ToLogin path={`${base}/login`} />;
  else if (isPrivate && !role)
    content = (
      <div className="mx-auto max-w-lg rounded-xl border border-line bg-surface p-6 text-center">
        <h1 className="text-2xl">Get support from {org.data.name}</h1>
        <p className="mt-3 text-muted">You are logged in as {me!.email}. {org.data.name} will see your name and email on the tickets you send.</p>
        <div className="mt-5 grid gap-3">
          <FormError error={join.error} />
          <SubmitButton type="button" pending={join.pending} onClick={() => join.run()}>
            Continue as a customer
          </SubmitButton>
        </div>
      </div>
    );

  return (
    <PortalContext value={{ slug, org: org.data, me, role }}>
      <a href="#content" className="btn btn-sun sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <SampleBar />
      <header style={{ backgroundColor: org.data.color, color: textOn(org.data.color) }} className="[&_:focus-visible]:outline-current">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-6">
          <Link href={base} className="flex min-h-11 min-w-0 items-center gap-3 text-lg font-semibold">
            {/* The logo address comes from the company, so next/image cannot know its host in advance. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {org.data.logoUrl && <img src={org.data.logoUrl} alt="" className="h-8 w-auto" />}
            <span className="truncate">{org.data.name}</span>
          </Link>
          <nav aria-label="Main" className="-mx-3 flex flex-wrap items-center">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={pathname.startsWith(l.href) ? "page" : undefined} className={linkClass}>
                {l.label}
              </Link>
            ))}
            {me ? (
              <button type="button" onClick={() => signOut.run()} className={linkClass}>
                Log out
              </button>
            ) : (
              <Link href={`${base}/login`} className={linkClass}>
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <PageHelp className="mx-auto w-full max-w-5xl px-4 sm:px-6" />
      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {content}
      </main>
      <footer className="px-4 py-6 text-center text-sm text-muted">
        Help center by{" "}
        <Link href="/" className="text-link">
          SISTEAM
        </Link>
        <Link href="/privacy" className="text-link ml-4 inline-block py-2.5">
          Privacy notice
        </Link>
        <Link href="/terms" className="text-link ml-4 inline-block py-2.5">
          Terms of service
        </Link>
      </footer>
    </PortalContext>
  );
}
