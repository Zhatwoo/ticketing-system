import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicShell } from "@/components/public-shell";
import { Skeleton } from "@/components/ui";
import { ResetPassword } from "./reset-password";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return (
    <PublicShell narrow>
      <Suspense fallback={<Skeleton />}>
        <ResetPassword />
      </Suspense>
    </PublicShell>
  );
}
