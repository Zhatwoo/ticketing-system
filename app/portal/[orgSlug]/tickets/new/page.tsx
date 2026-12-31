import type { Metadata } from "next";
import { NewTicket } from "./new-ticket";

export const metadata: Metadata = { title: "Submit a request" };

export default function Page() {
  return <NewTicket />;
}
