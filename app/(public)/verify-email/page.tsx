import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShell } from "@/components/public-shell";
import { Skeleton } from "@/components/ui";
import { VerifyEmail } from "./verify-email";

export const metadata: Metadata = { title: "Confirm your email" };

export default function Page() {
  return (
    <PublicShell narrow>
      <Suspense fallback={<Skeleton />}>
        <VerifyEmail />
      </Suspense>
    </PublicShell>
  );
}
