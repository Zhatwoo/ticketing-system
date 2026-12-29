import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { PlanPicker } from "@/components/plan-picker";
import { SupportInbox } from "@/components/support-inbox";
import { Tabs } from "@/components/tabs";
import customerPhoto from "@/public/photos/customer-support.jpg";
import heroPhoto from "@/public/photos/hero-office.jpg";
import hrPhoto from "@/public/photos/hr.jpg";
import itPhoto from "@/public/photos/it.jpg";
import nightPhoto from "@/public/photos/night-desk.jpg";

const wrap = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
const h2 = "text-4xl sm:text-5xl";
const onDark = "bg-night text-white [&_:focus-visible]:outline-sun";

const links = [
  { href: "#teams", label: "Teams" },
  { href: "#features", label: "Features" },
  { href: "#roles", label: "Roles" },
  { href: "#plans", label: "Plans" },
  { href: "#faq", label: "Questions" },
];

const teams: { label: string; photo: StaticImageData; alt: string; text: string; requests: string[] }[] = [
  {
    label: "IT",
    photo: itPhoto,
    alt: "Two IT staff looking at code on a pair of dark monitors",
    text: "Track every broken laptop, locked account and access request until it is fixed.",
    requests: ["Can't connect to the VPN", "Laptop for a new hire", "Printer won't print"],
  },
  {
    label: "HR",
    photo: hrPhoto,
    alt: "Two women in blazers working through something on a laptop",
    text: "Answer employees in one thread, and keep your team's own remarks in internal notes they never see.",
    requests: ["Leave balance", "Certificate of employment", "Payslip question"],
  },
  {
    label: "Customer support",
    photo: customerPhoto,
    alt: "A smiling woman in a green turtleneck typing on a laptop",
    text: "Customers write to your support address or portal, and each message becomes a ticket.",
    requests: ["Wrong items in an order", "Change of delivery address", "Refund status"],
  },
];

const slaTargets = [
  ["Urgent", "1 hour", "4 hours"],
  ["High", "4 hours", "1 day"],
  ["Normal", "8 hours", "3 days"],
  ["Low", "1 day", "5 days"],
];

const articles = [
  ["How to reset your password", "Public"],
  ["Change your delivery address", "Public"],
  ["File a leave request", "Internal"],
];

const ticketsByTeam: [string, number][] = [
  ["Customer support", 36],
  ["IT", 24],
  ["HR", 9],
];

const roles = [
  ["Owner", "Does everything, including the subscription."],
  ["Admin", "Manages members and settings, and answers tickets."],
  ["Agent", "Sees all company tickets, assigns them, sets priority and writes internal notes."],
  ["Employee", "Creates tickets and follows their own."],
  ["Customer", "Creates tickets and follows their own, from outside the company."],
];

const companies = [
  {
    label: "Acme",
    role: "You are an agent here",
    tickets: ["3rd floor printer won't print", "Laptop for a new hire", "Can't connect to the VPN"],
  },
  {
    label: "Luntian Foods",
    role: "You are a customer here",
    tickets: ["My order arrived incomplete", "Please change my delivery address"],
  },
];

const faq = [
  {
    q: "Do customers and employees need a paid seat?",
    a: "No. Anyone who only sends requests is free, with no limit. Plans count agents only.",
  },
  {
    q: "What is in the free trial?",
    a: "14 days, up to 5 agents, and every Pro feature.",
  },
  {
    q: "Can I belong to more than one company?",
    a: "Yes. You use one account, and your role can be different in each company.",
  },
  {
    q: "How do I pay?",
    a: "Cards and Maya renew automatically. With GCash, you pay each month through a checkout link.",
  },
  {
    q: "What happens if someone replies to a resolved ticket?",
    a: "The ticket opens again. If nobody replies for 3 days, it closes by itself.",
  },
];

const mark = "rounded bg-sun px-2 text-night box-decoration-clone";

export default function LandingPage() {
  return (
    <>
      <header className={`sticky top-0 z-10 border-b border-night-line ${onDark}`}>
        <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
          <Link href="/" className="py-2 text-xl font-bold tracking-tight [font-stretch:112%]">
            SISTEAM
          </Link>
          <nav aria-label="Main" className="hidden gap-1 lg:flex">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="rounded-md px-3 py-2.5 text-fog hover:text-white">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <Link href="/login" className="rounded-md px-3 py-2.5 font-medium hover:bg-night-raised">
              Log in
            </Link>
            <Link href="/register" className="btn btn-sun">
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className={`relative ${onDark}`}>
          {/* The photo sits above the headline on phones and beside it on large screens. */}
          <div className="absolute inset-x-0 top-0 h-80 sm:h-[28rem] lg:inset-y-0 lg:left-[28%] lg:h-auto">
            <Image
              src={heroPhoto}
              alt="A woman works on her laptop in a modern office with dark teal walls as a colleague walks past"
              fill
              preload
              sizes="(min-width: 1024px) 72vw, 100vw"
              className="object-cover object-[50%_45%]"
            />
            <div className="absolute inset-0 -left-px bg-linear-to-t from-night to-transparent to-65% lg:bg-linear-to-r lg:via-night/75 lg:via-32% lg:to-55%" />
          </div>
          <div className={`${wrap} relative pt-60 pb-44 sm:pt-80 sm:pb-52 lg:pt-32`}>
            <h1 className="max-w-[13ch] text-[clamp(2.75rem,6.4vw,5.5rem)] leading-[0.98]">
              Every support request, in&nbsp;one&nbsp;place
            </h1>
            <p className="mt-6 max-w-[40ch] text-lg sm:text-xl">
              SISTEAM is a shared helpdesk for IT, HR and customer support. Each request gets an owner and a deadline.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/register" className="btn btn-sun">
                Start free trial
              </Link>
              <a href="#inbox" className="btn btn-night">
                Try the inbox
              </a>
            </div>
          </div>
        </section>

        <section id="inbox" className={`${wrap} relative -mt-28 scroll-mt-24 sm:-mt-32`}>
          <div className="inbox-rise">
            <SupportInbox />
          </div>
          <p className="mt-4 text-sm text-muted">
            Sample tickets. Pick one, send the reply and mark it as resolved to see how the status changes.
          </p>
        </section>

        <section id="teams" className={`${wrap} py-20 sm:py-32`}>
          <h2 className={`${h2} max-w-[18ch]`}>Three teams, one way to ask for help</h2>
          <div className="mt-10 sm:mt-14">
            <Tabs
              label="Teams"
              layout="side"
              items={teams.map((t) => ({
                label: t.label,
                panel: (
                  <div>
                    <Image
                      src={t.photo}
                      alt={t.alt}
                      sizes="(min-width: 1280px) 950px, (min-width: 1024px) 72vw, 100vw"
                      className="aspect-3/2 w-full rounded-lg object-cover lg:aspect-2/1"
                    />
                    <div className="mt-6 grid gap-5 md:grid-cols-2 md:gap-12">
                      <p className="text-xl">{t.text}</p>
                      <ul className="divide-y divide-line border-y border-line">
                        {t.requests.map((r) => (
                          <li key={r} className="py-2.5">
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ),
              }))}
            />
          </div>
        </section>

        <section id="features" className={onDark}>
          <div className={`${wrap} grid gap-12 py-20 sm:py-32 lg:grid-cols-[1fr_1.5fr] lg:gap-20`}>
            <div>
              <h2 className={h2}>Your team knows what to answer first</h2>
              <p className="mt-6 max-w-prose text-lg text-fog">
                Each priority has a target time. Only business hours count, and you get a warning when 75% of the time is
                used.
              </p>
            </div>
            <table className="w-full text-left">
              <caption className="pb-4 text-left text-fog">Default targets in business time. You can change them.</caption>
              <thead className="text-sm text-fog sm:text-base">
                <tr>
                  <th scope="col" className="pr-3 pb-3 font-normal">Priority</th>
                  <th scope="col" className="pr-3 pb-3 font-normal">First reply</th>
                  <th scope="col" className="pb-3 font-normal">Resolved</th>
                </tr>
              </thead>
              <tbody className="text-lg sm:text-3xl">
                {slaTargets.map(([priority, first, resolved]) => (
                  <tr key={priority} className="border-t border-night-line">
                    <th scope="row" className="py-4 pr-3 font-semibold sm:py-5">{priority}</th>
                    <td className="py-4 pr-3 sm:py-5">{first}</td>
                    <td className="py-4 sm:py-5">{resolved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-surface">
          <div className={`${wrap} py-20 sm:py-32`}>
            <h2 className={`${h2} max-w-[20ch]`}>Write a rule once, and tickets sort themselves</h2>
            <p className="mt-10 max-w-[30ch] text-2xl leading-[1.55] font-medium sm:text-4xl sm:leading-[1.5]">
              When the category is <span className={mark}>Printer</span>, send it to{" "}
              <span className={mark}>IT Support</span>, set the priority to <span className={mark}>High</span> and give
              it to the <span className={mark}>next agent</span>.
            </p>
            <p className="mt-6 text-muted">An example rule. You choose the conditions and the actions.</p>

            <div className="mt-20 grid gap-14 border-t border-line pt-14 lg:grid-cols-[1.4fr_1fr] lg:gap-20">
              <div>
                <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">Answer common questions once</h3>
                <p className="mt-3 max-w-prose text-lg text-muted">
                  Publish help articles for customers, or keep them internal for employees.
                </p>
                <ul className="mt-6 divide-y divide-line border-y border-line text-lg">
                  {articles.map(([title, access]) => (
                    <li key={title} className="flex items-baseline justify-between gap-4 py-4">
                      <span className="font-medium">{title}</span>
                      <span className="text-base text-muted">{access}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">See where work piles up</h3>
                <p className="mt-3 text-lg text-muted">
                  Follow ticket volume, reply times and customer ratings, then export to CSV.
                </p>
                <figure className="mt-6">
                  <ul className="grid gap-4">
                    {ticketsByTeam.map(([team, count]) => (
                      <li key={team}>
                        <div className="flex justify-between gap-4">
                          <span>{team}</span>
                          <span className="font-semibold tabular-nums">{count}</span>
                        </div>
                        <div className="mt-1 h-3 bg-teal" style={{ width: `${(count / 36) * 100}%` }} />
                      </li>
                    ))}
                  </ul>
                  <figcaption className="mt-4 text-sm text-muted">Tickets this week, sample data</figcaption>
                </figure>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-teal-soft">
          <div className={`${wrap} grid gap-10 py-20 sm:py-28 lg:grid-cols-2 lg:gap-20`}>
            <div>
              <h2 className={h2}>Each company&apos;s data stays separate</h2>
              <p className="mt-6 max-w-prose text-lg">
                Use one account for every company you work with. When you switch, you only see that company&apos;s
                tickets. The app checks this, and the database checks it again.
              </p>
            </div>
            <Tabs
              label="Sample companies"
              items={companies.map(({ label, role, tickets }) => ({
                label,
                panel: (
                  <div className="h-full rounded-lg bg-surface p-5 sm:p-6">
                    <p className="text-lg font-semibold">{role}</p>
                    <ul className="mt-3 divide-y divide-line">
                      {tickets.map((t) => (
                        <li key={t} className="py-3">{t}</li>
                      ))}
                    </ul>
                  </div>
                ),
              }))}
            />
          </div>
        </section>

        <section id="roles" className={`${wrap} py-20 sm:py-32`}>
          <h2 className={h2}>Everyone sees only what they need</h2>
          <dl className="mt-10 border-b border-line sm:mt-14">
            {roles.map(([role, can]) => (
              <div key={role} className="grid gap-1 border-t border-line py-5 md:grid-cols-[1fr_2fr] md:items-baseline md:gap-8">
                <dt className="text-2xl font-semibold tracking-tight">{role}</dt>
                <dd className="max-w-prose text-lg text-muted">{can}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="plans" className="bg-surface">
          <div className={`${wrap} py-20 sm:py-32`}>
            <h2 className={h2}>Pay for agents, not for people who ask</h2>
            <p className="mt-6 mb-10 max-w-prose text-lg text-muted">
              Customers and employees who send requests are always free.
            </p>
            <PlanPicker />
          </div>
        </section>

        <section id="faq" className={`${wrap} grid gap-10 py-20 sm:py-32 lg:grid-cols-[1fr_1.6fr] lg:gap-20`}>
          <h2 className={h2}>Common questions</h2>
          <div className="border-b border-line">
            {faq.map((item) => (
              <details key={item.q} name="faq" className="group border-t border-line">
                <summary className="flex list-none items-center justify-between gap-4 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <svg
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    className="size-5 shrink-0 fill-none stroke-teal stroke-2 transition-transform duration-200 ease-out group-open:rotate-180"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 7.5 5 5 5-5" />
                  </svg>
                </summary>
                <p className="max-w-prose pb-6 text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={`relative ${onDark}`}>
          <Image src={nightPhoto} alt="" fill sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-night/80 lg:bg-transparent lg:bg-linear-to-r lg:from-night/90 lg:from-30% lg:to-night/40" />
          <div className={`${wrap} relative py-28 sm:py-44`}>
            <h2 className="max-w-[16ch] text-5xl sm:text-6xl">Try it with your own team</h2>
            <p className="mt-6 text-lg sm:text-xl">14 days free, with up to 5 agents.</p>
            <Link href="/register" className="btn btn-sun mt-8">
              Start free trial
            </Link>
          </div>
        </section>
      </main>

      <footer className={`border-t border-night-line ${onDark}`}>
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-10`}>
          <p className="text-xl font-bold tracking-tight [font-stretch:112%]">SISTEAM</p>
          <nav aria-label="Footer" className="-mx-3 flex flex-wrap">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="rounded-md px-3 py-2.5 text-fog hover:text-white">
                {l.label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}
