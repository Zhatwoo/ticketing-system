import type { Metadata } from "next";
import { TicketList } from "./ticket-list";

export const metadata: Metadata = { title: "My tickets" };

export default function Page() {
  return <TicketList />;
}
