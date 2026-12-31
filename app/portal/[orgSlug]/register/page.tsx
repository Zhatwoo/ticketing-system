import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth-forms";
import { PageHeader, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Create an account" };

export default async function Page({ params }: PageProps<"/portal/[orgSlug]/register">) {
  const base = `/portal/${(await params).orgSlug}`;
  return (
    <div className="mx-auto max-w-md text-lg">
      <PageHeader title="Create an account" description="You need an account to send a ticket and read the replies. If you already use SISTEAM with another company or at work, log in with that account." />
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <Suspense fallback={<Skeleton />}>
          <RegisterForm defaultNext={`${base}/tickets`} loginHref={`${base}/login`} />
        </Suspense>
      </div>
    </div>
  );
}
