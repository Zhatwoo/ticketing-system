import type { Metadata } from "next";
import Link from "next/link";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Terms of service" };

export default function Page() {
  return (
    <Legal
      title="Terms of service"
      sections={[
        ["The service", <p key="a">SISTEAM is a shared help desk. A company gets a workspace and a portal where its employees and customers send requests.</p>],
        [
          "Your account",
          <p key="a">Give true details, keep your password to yourself, and tell the company if you think someone else used your account. You are responsible for what is done with it.</p>,
        ],
        [
          "Acceptable use",
          <p key="a">Do not use SISTEAM to break the law, send spam or harmful files, reach data that is not yours, or disrupt the service. We may suspend an account or company that does.</p>,
        ],
        [
          "Your content",
          <p key="a">
            A company owns what it and its people put into its workspace. We process it only to provide the service, as the{" "}
            <Link href="/privacy" className="text-link">
              privacy notice
            </Link>{" "}
            describes. The owner can download it at any time.
          </p>,
        ],
        [
          "Plans and payment",
          <p key="a">
            A new company gets a 14-day trial. Paid plans are billed each month at the price shown on the pricing page. If payment stops, the company becomes read-only. If you cancel, the data is deleted 30 days later.
          </p>,
        ],
        [
          "Availability and liability",
          <p key="a">We work to keep SISTEAM running and safe, but we cannot promise it never stops or loses data. To the extent the law allows, our liability is limited to what you paid in the last 12 months.</p>,
        ],
        ["Changes and law", <p key="a">We will say here when these terms change. Philippine law applies.</p>],
      ]}
    />
  );
}
