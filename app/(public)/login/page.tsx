import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { PublicShell } from "@/components/public-shell";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <PublicShell narrow>
      <h1 className="mb-6 text-3xl">Log in</h1>
      <Suspense fallback={<Skeleton />}>
        <LoginForm defaultNext="/select-organization?enter=1" registerHref="/register" />
      </Suspense>
    </PublicShell>
  );
}
