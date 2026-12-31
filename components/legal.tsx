import type { ReactNode } from "react";
import { PublicShell } from "./public-shell";

const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

// shortcut: plain wording written from what the app does, have a lawyer review it and add the operator's legal name before going live
export function Legal({ title, sections }: { title: string; sections: [string, ReactNode][] }) {
  return (
    <PublicShell>
      <article className="mx-auto max-w-prose">
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        <p className="mt-3 text-muted">Last updated December 31, 2026</p>
        {sections.map(([heading, body]) => (
          <section key={heading} className="mt-10 grid gap-3">
            <h2 className="text-2xl">{heading}</h2>
            {body}
          </section>
        ))}
        <section className="mt-10 grid gap-3">
          <h2 className="text-2xl">Contact</h2>
          <p>
            {contact ? (
              <>
                Write to{" "}
                <a href={`mailto:${contact}`} className="text-link break-all">
                  {contact}
                </a>
                .
              </>
            ) : (
              "Write to the company whose help center you use, or to the SISTEAM team that gave you your account."
            )}
          </p>
        </section>
      </article>
    </PublicShell>
  );
}
