"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { SampleBar } from "./sample-mode";
import { Icon, type IconName } from "./ui";

export type NavItem = { href: string; label: string; icon: IconName; count?: number };

/** Sends a visitor without a session to log in, and back here afterwards. */
export function ToLogin({ path = "/login" }: { path?: string }) {
  const router = useRouter();
  useEffect(() => {
    const here = window.location.pathname + window.location.search;
    router.replace(`${path}?next=${encodeURIComponent(here)}`);
  }, [router, path]);
  return null;
}

function Nav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="grid grid-cols-1 gap-1">
      {items.map((item) => {
        // The platform home is a prefix of its own subpages, so it only matches exactly.
        const active = pathname === item.href || (item.href !== "/platform" && pathname.startsWith(`${item.href}/`));
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-11 items-center gap-3 overflow-hidden rounded-lg px-3 font-medium whitespace-nowrap transition-colors duration-150 ${active ? "bg-teal text-white" : "text-fog hover:bg-night-raised hover:text-white"}`}
            >
              <Icon name={item.icon} />
              <span className="rail-closed:opacity-0">{item.label}</span>
              {!!item.count && (
                <span className="ml-auto rounded bg-sun px-1.5 text-sm font-semibold text-night tabular-nums rail-closed:absolute rail-closed:top-0.5 rail-closed:right-0.5 rail-closed:px-1 rail-closed:text-xs">
                  {item.count > 99 ? "99+" : item.count}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Dark side navigation and page area, shared by the workspace and the platform admin. */
export function AppFrame({ title, titleHref, subtitle, items, lowerItems, banner, children }: { title: string; titleHref: string; subtitle?: string; items: NavItem[]; lowerItems: NavItem[]; banner?: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const drawer = useRef<HTMLDialogElement>(null);
  const signOut = useAction(async () => {
    // Leave first, so the page being closed does not ask to log in again.
    await api.auth.signOut();
    router.replace("/login");
  });
  const closeDrawer = () => drawer.current?.close();

  const side = (
    <div className="flex min-h-full flex-col gap-6 p-3">
      <Link href={titleHref} onClick={closeDrawer} className="flex items-center gap-3 overflow-hidden rounded-lg whitespace-nowrap text-white">
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-lg bg-night-raised text-lg font-semibold">
          {title.charAt(0)}
        </span>
        <span className="min-w-0 rail-closed:opacity-0">
          <span className="block truncate text-lg font-semibold">{title}</span>
          {subtitle && <span className="block truncate text-sm text-fog">{subtitle}</span>}
        </span>
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-3">
        <Nav items={items} onNavigate={closeDrawer} />
        <div className="mt-auto border-t border-night-line pt-3">
          <Nav items={lowerItems} onNavigate={closeDrawer} />
          <button type="button" onClick={() => signOut.run()} className="mt-1 flex min-h-11 w-full items-center gap-3 overflow-hidden rounded-lg px-3 font-medium whitespace-nowrap text-fog hover:bg-night-raised hover:text-white">
            <Icon name="back" />
            <span className="rail-closed:opacity-0">Log out</span>
          </button>
          {signOut.error && <p role="alert" className="px-3 py-2 text-sm text-sun">{signOut.error.message}</p>}
        </div>
      </nav>
    </div>
  );

  return (
    <>
      <a href="#content" className="btn btn-sun sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <SampleBar />
      <div className="rail-frame flex flex-1 flex-col">
        <div className="relative z-30 hidden bg-night lg:block [&_:focus-visible]:outline-sun">
          <div className="rail fixed top-0 left-0 h-dvh overflow-x-hidden overflow-y-auto bg-night">{side}</div>
        </div>
        <header className="sticky top-0 z-20 flex items-center gap-2 bg-night px-2 py-1.5 text-white lg:hidden [&_:focus-visible]:outline-sun">
          <button type="button" onClick={() => drawer.current?.showModal()} aria-label="Open menu" className="icon-btn">
            <Icon name="menu" />
          </button>
          <p className="truncate font-semibold">{title}</p>
        </header>
        <dialog ref={drawer} aria-label="Menu" onClick={(e) => e.target === e.currentTarget && closeDrawer()} className="dialog m-0 h-dvh max-h-none w-72 max-w-[85vw] overflow-y-auto bg-night text-white lg:hidden [&_:focus-visible]:outline-sun">
          <button type="button" onClick={closeDrawer} aria-label="Close menu" className="icon-btn absolute top-3 right-2 z-10">
            <Icon name="close" />
          </button>
          {side}
        </dialog>
        <main id="content" className="min-w-0">
          {banner}
          <div className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </>
  );
}
