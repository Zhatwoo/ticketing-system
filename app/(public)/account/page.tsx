import type { Metadata } from "next";
import { PublicShell } from "@/components/public-shell";
import { MyAccount } from "./my-account";

export const metadata: Metadata = { title: "My account" };

export default function Page() {
  return (
    <PublicShell signedIn>
      <MyAccount />
    </PublicShell>
  );
}
