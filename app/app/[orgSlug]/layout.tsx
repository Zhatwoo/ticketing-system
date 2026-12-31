import { Suspense } from "react";
import { WorkspaceShell } from "@/components/workspace-shell";
import { Skeleton } from "@/components/ui";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-5xl p-4 py-16">
          <Skeleton />
        </main>
      }
    >
      <WorkspaceShell>{children}</WorkspaceShell>
    </Suspense>
  );
}
