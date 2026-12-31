import type { Metadata } from "next";
import { NewTicketForm } from "./new-ticket-form";

export const metadata: Metadata = { title: "New ticket" };

export default function Page() {
  return <NewTicketForm />;
}
