"use client";

import { toast } from "@/components/toast";
import { FormError } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAction } from "@/lib/hooks";

/** A value to copy exactly, with its button. */
export function CopyText({ value, action }: { value: string; action: string }) {
  const copy = useAction(async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      throw new ApiError(0, "copy_failed", "Your browser did not allow copying. Select the text and copy it yourself.");
    }
    toast("Copied");
  });
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-[1_1_14rem] rounded-lg bg-mist px-3 py-2.5 break-all select-all">{value}</code>
        <button type="button" className="btn btn-quiet" onClick={() => copy.run()}>
          {action}
        </button>
      </div>
      <FormError error={copy.error} />
    </div>
  );
}
