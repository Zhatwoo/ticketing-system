"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ToLogin } from "@/components/app-frame";
import { EmptyState, FormError, Loaded, Skeleton, SubmitButton } from "@/components/ui";
import { api, type Me, type MyOrganization } from "@/lib/api";
import { useAction, useQuery } from "@/lib/hooks";
import { homeFor, isStaff, roleLabel } from "@/lib/rules";

/** Where to go straight after login, or null when the person has to choose. */
function onlyPlaceFor({ me, organizations }: { me: Me; organizations: MyOrganization[] }) {
  if (organizations.length === 0) return me.isPlatformAdmin ? "/platform" : "/onboarding";
  return organizations.length === 1 ? homeFor(organizations[0].slug, organizations[0].role) : null;
}

const ticketCount = ({ role, openTickets }: MyOrganization) =>
  `${openTickets} open ${openTickets === 1 ? "ticket" : "tickets"}${isStaff(role) ? "" : " of yours"}`;

export function SelectOrganization() {
  const router = useRouter();
  const enter = useSearchParams().get("enter") === "1";
  const session = useQuery("session", async () => {
    const [me, organizations] = await Promise.all([api.me.get(), api.me.organizations()]);
    return { me, organizations };
  });
  const signOut = useAction(async () => {
    await api.auth.signOut();
    router.replace("/login");
  });

  const target = enter && session.data ? onlyPlaceFor(session.data) : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);

  if (session.error?.statusCode === 401) return <ToLogin />;
  if (target) return <Skeleton />;

  return (
    <>
      <h1 className="text-3xl">Your companies</h1>
      <div className="mt-6">
        <Loaded query={session}>
          {({ me, organizations }) => (
            <div className="grid gap-6">
              <p className="break-words text-muted">You are logged in as {me.email}.</p>
              {organizations.length === 0 ? (
                <EmptyState title="No companies yet">
                  Create one below. To join a company that already uses SISTEAM, ask its admin for an invitation.
                </EmptyState>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {organizations.map((o) => (
                    <li key={o.slug}>
                      <Link href={homeFor(o.slug, o.role)} className="block px-2 py-3 hover:bg-mist">
                        <span className="text-lg font-semibold break-words text-teal">{o.name}</span>
                        <span className="flex flex-wrap justify-between gap-x-4 text-muted">
                          <span>{roleLabel[o.role]}</span>
                          <span className="tabular-nums">{ticketCount(o)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid gap-3">
                <Link href="/onboarding" className={`btn ${organizations.length ? "btn-quiet" : "btn-primary"}`}>
                  Create a company
                </Link>
                <Link href="/account" className="btn btn-quiet">
                  My account
                </Link>
                {me.isPlatformAdmin && (
                  <Link href="/platform" className="btn btn-quiet">
                    Open platform admin
                  </Link>
                )}
              </div>
              <FormError error={signOut.error} />
              <SubmitButton type="button" className="text-link min-h-11 justify-self-start" pending={signOut.pending} onClick={() => signOut.run()}>
                Log out
              </SubmitButton>
            </div>
          )}
        </Loaded>
      </div>
    </>
  );
}
