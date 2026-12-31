"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { ErrorState, FormError, Skeleton, SubmitButton } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useAction, useQuery } from "@/lib/hooks";
import { homeFor, roleLabel } from "@/lib/rules";

export function Invite({ token }: { token: string }) {
  const router = useRouter();
  const preview = useQuery(`invitation:${token}`, () => api.invitations.preview(token));
  // People open this link before they have an account, so a 401 only means "nobody is logged in".
  const session = useQuery("invite-session", async () => {
    try {
      return { email: (await api.me.get()).email };
    } catch (e) {
      if (e instanceof ApiError && e.statusCode === 401) return { email: null };
      throw e;
    }
  });
  const accept = useAction(async () => {
    const { slug } = await api.invitations.accept(token);
    toast(`You joined ${preview.data!.organizationName}`);
    router.replace(homeFor(slug, preview.data!.role));
  });
  const signOut = useAction(() => api.auth.signOut());

  if (!preview.data && preview.error)
    return (
      <>
        <h1 className="mb-6 text-3xl">We could not open this invitation</h1>
        <ErrorState error={preview.error} />
        {preview.error.statusCode === 404 && <p className="mt-4 text-muted">Ask the person who invited you to send a new one.</p>}
      </>
    );
  if (!session.data && session.error) return <ErrorState error={session.error} />;
  if (!preview.data || !session.data) return <Skeleton />;

  const invite = preview.data;
  const { email } = session.data;
  const next = `?next=${encodeURIComponent(`/invite/${encodeURIComponent(token)}`)}`;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-3xl break-words">Join {invite.organizationName}</h1>
        <p className="mt-3 break-words text-muted">{invite.invitedBy} invited you to work together on SISTEAM.</p>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 border-y border-line py-4">
        <dt className="text-muted">Your role</dt>
        <dd className="font-medium">{roleLabel[invite.role]}</dd>
        <dt className="text-muted">For</dt>
        <dd className="font-medium break-words">{invite.email}</dd>
        <dt className="text-muted">Valid until</dt>
        <dd className="font-medium">{formatDate(invite.expiresAt)}</dd>
      </dl>
      {email === null ? (
        <div className="grid gap-3">
          <p>Use {invite.email} when you create an account or log in.</p>
          <Link href={`/register${next}`} className="btn btn-primary">
            Create an account
          </Link>
          <Link href={`/login${next}`} className="btn btn-quiet">
            Log in
          </Link>
        </div>
      ) : email.toLowerCase() === invite.email.toLowerCase() ? (
        <div className="grid gap-3">
          <FormError error={accept.error} />
          <SubmitButton type="button" pending={accept.pending} onClick={() => accept.run()}>
            Accept invitation
          </SubmitButton>
        </div>
      ) : (
        <div className="grid gap-3">
          <p className="rounded-lg bg-sun-soft px-4 py-3 break-words text-night">
            You are logged in as {email}, but this invitation is for {invite.email}. Log out, then continue with the invited email.
          </p>
          <FormError error={signOut.error} />
          <SubmitButton type="button" pending={signOut.pending} onClick={() => signOut.run()}>
            Log out
          </SubmitButton>
        </div>
      )}
    </div>
  );
}
