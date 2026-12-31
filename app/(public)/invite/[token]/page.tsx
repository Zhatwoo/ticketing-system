import type { Metadata } from "next";
import { PublicShell } from "@/components/public-shell";
import { Invite } from "./invite";

// The address holds the invitation's secret, so it is not passed on to other sites.
export const metadata: Metadata = { title: "Join a company", referrer: "no-referrer" };

export default async function Page({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  return (
    <PublicShell narrow>
      <Invite token={token} />
    </PublicShell>
  );
}
