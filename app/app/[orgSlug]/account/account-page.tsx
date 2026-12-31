"use client";

import { Account } from "@/components/account";
import { useWorkspace } from "@/lib/workspace";

export function AccountPage() {
  return <Account me={useWorkspace().me} isStaff />;
}
