import type { Metadata } from "next";
import { TicketPage } from "./ticket-page";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }): Promise<Metadata> {
  return { title: `Ticket ${(await params).number}` };
}

export default function Page() {
  return <TicketPage />;
}
