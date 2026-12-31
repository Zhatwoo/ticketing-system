import type { Metadata } from "next";
import { PublicShell } from "@/components/public-shell";
import { Onboarding } from "./onboarding";

export const metadata: Metadata = { title: "Set up your company" };

export default function Page() {
  return (
    <PublicShell signedIn>
      <div className="mx-auto w-full max-w-2xl rounded-xl border border-line bg-surface p-5 sm:p-8">
        <Onboarding />
      </div>
    </PublicShell>
  );
}
