import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy notice" };

const list = "grid list-disc gap-2 pl-5";

export default function Page() {
  return (
    <Legal
      title="Privacy notice"
      sections={[
        [
          "Who is responsible",
          <p key="a">
            Each company that uses SISTEAM decides what goes into its tickets and why. SISTEAM stores and processes it for that company. For your SISTEAM account itself, SISTEAM is responsible.
          </p>,
        ],
        [
          "What we keep",
          <ul key="a" className={list}>
            <li>Your name, email, password (stored only as a one-way hash) and two-factor settings.</li>
            <li>The IP address and browser of each login, to keep accounts safe.</li>
            <li>Tickets, messages, attached files, ratings, and the phone number if you give one.</li>
            <li>Email you send to a company&apos;s support address.</li>
            <li>A record of changes staff make, and of payments and invoices.</li>
          </ul>,
        ],
        [
          "Why, and who sees it",
          <>
            <p>
              We use it to run the help desk: to sign you in, deliver and answer requests, send the emails you expect, and stop abuse. We do not sell it and we show no ads.
            </p>
            <p>
              The staff of a company see what you send to that company. SISTEAM platform staff manage companies, plans and invoices. Cloudflare hosts the service and carries its email, and checks that logins are not made by robots. PayMongo handles payments. Their servers may be outside the Philippines.
            </p>
          </>,
        ],
        [
          "How long",
          <ul key="a" className={list}>
            <li>A company&apos;s data stays while the company uses SISTEAM.</li>
            <li>After a company cancels, its data is deleted 30 days later, on the date shown on its Billing page. The owner can also delete the company at once.</li>
            <li>Invoices are kept longer where the law requires it.</li>
            <li>Deleting your account removes your login. Tickets you sent stay with the company you sent them to.</li>
          </ul>,
        ],
        [
          "Your rights",
          <>
            <p>
              Under the Data Privacy Act of 2012 (Republic Act 10173) you may ask to see, correct, get a copy of or erase your data, and object to how it is used. You may also complain to the National Privacy Commission.
            </p>
            <p>
              You can download your data and delete your account on your account or profile page. To have a company erase you from its contacts and tickets, ask that company.
            </p>
          </>,
        ],
        [
          "Cookies",
          <p key="a">We use a cookie to keep you logged in. We do not use tracking or advertising cookies.</p>,
        ],
      ]}
    />
  );
}
