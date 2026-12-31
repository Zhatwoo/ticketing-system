import Link from "next/link";
import type { ReactNode } from "react";
import { SampleBar } from "./sample-mode";

const wrap = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

/** Header and footer of the public pages, matching the landing page. `narrow` centers one form, `signedIn` leaves out the login link. */
export function PublicShell({ children, narrow, signedIn }: { children: ReactNode; narrow?: boolean; signedIn?: boolean }) {
  return (
    <>
      <SampleBar />
      <header className="bg-night text-white [&_:focus-visible]:outline-sun">
        <div className={`${wrap} flex min-h-16 items-center justify-between gap-4`}>
          <Link href="/" className="py-2 text-xl font-bold tracking-tight [font-stretch:112%]">
            SISTEAM
          </Link>
          <nav aria-label="Main" className="flex items-center">
            <Link href="/pricing" className="rounded-md px-3 py-2.5 text-fog hover:text-white">
              Pricing
            </Link>
            {!signedIn && (
              <Link href="/login" className="rounded-md px-3 py-2.5 text-fog hover:text-white">
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className={`${wrap} flex-1 py-10 sm:py-16`}>
        {narrow ? <div className="mx-auto w-full max-w-md rounded-xl border border-line bg-surface p-5 sm:p-8">{children}</div> : children}
      </main>
      <footer className={`${wrap} flex flex-wrap gap-x-6 py-6 text-sm`}>
        <Link href="/privacy" className="text-link py-2.5">
          Privacy notice
        </Link>
        <Link href="/terms" className="text-link py-2.5">
          Terms of service
        </Link>
      </footer>
    </>
  );
}
