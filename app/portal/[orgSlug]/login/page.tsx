import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";
import { PageHeader, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ params }: PageProps<"/portal/[orgSlug]/login">) {
  const base = `/portal/${(await params).orgSlug}`;
  return (
    <div className="mx-auto max-w-md text-lg">
      <PageHeader title="Log in" description="See your tickets and send new ones. If you work here, use the same account as in the staff workspace." />
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <Suspense fallback={<Skeleton />}>
          <LoginForm defaultNext={`${base}/tickets`} registerHref={`${base}/register`} />
        </Suspense>
      </div>
    </div>
  );
}
