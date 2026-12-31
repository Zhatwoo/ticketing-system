import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShell } from "@/components/public-shell";
import { Skeleton } from "@/components/ui";
import { SelectOrganization } from "./select-organization";

export const metadata: Metadata = { title: "Your companies" };

export default function Page() {
  return (
    <PublicShell narrow signedIn>
      <Suspense fallback={<Skeleton />}>
        <SelectOrganization />
      </Suspense>
    </PublicShell>
  );
}
