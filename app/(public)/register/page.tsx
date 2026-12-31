import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth-forms";
import { PublicShell } from "@/components/public-shell";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Create an account" };

export default function Page() {
  return (
    <PublicShell narrow>
      <h1 className="text-3xl">Create your account</h1>
      <p className="mt-3 mb-6 text-muted">A new company starts with a free 14-day trial. One account works for every company you join.</p>
      <Suspense fallback={<Skeleton />}>
        <RegisterForm defaultNext="/onboarding" loginHref="/login" />
      </Suspense>
    </PublicShell>
  );
}
