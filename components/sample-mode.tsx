"use client";

import { isMock } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { toast } from "./toast";

/** Everything here disappears once NEXT_PUBLIC_API_URL is set. */

export function SampleBar() {
  const reset = useAction(async () => {
    (await import("@/lib/api/mock")).resetSampleData();
    toast("Sample data reset. You are logged out.");
  });
  if (!isMock) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 bg-sun-soft px-4 text-sm text-night">
      <p className="py-2">Sample data, kept only in this browser. No emails or payments are sent.</p>
      <button type="button" onClick={() => reset.run()} className="min-h-11 font-semibold underline underline-offset-3">
        Reset sample data
      </button>
    </div>
  );
}

/** Stands in for opening the link in an email. */
export function SampleEmailLink({ email, onOpened }: { email: string; onOpened: () => void }) {
  const open = useAction(async () => {
    (await import("@/lib/api/mock")).openEmailedLink(email);
    onOpened();
  });
  if (!isMock) return null;
  return (
    <div className="rounded-lg bg-sun-soft p-4 text-night">
      <p>Sample data is on, so no email was sent. Use this button in place of the link in the email.</p>
      <button type="button" onClick={() => open.run()} className="btn btn-primary mt-3">
        Open the emailed link
      </button>
      {open.error && <p role="alert" className="mt-3 font-medium text-danger">{open.error.message}</p>}
    </div>
  );
}
