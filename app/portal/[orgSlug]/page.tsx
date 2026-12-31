import type { Metadata } from "next";
import { PortalHome } from "./portal-home";

export const metadata: Metadata = { title: "Get help" };

export default function Page() {
  return <PortalHome />;
}
