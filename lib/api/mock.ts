// Sample backend. It answers the same paths as the real API until NEXT_PUBLIC_API_URL is set,
// keeps its data in this browser, and sends no email, runs no automations and charges nothing.
import { canMoveTo, defaultNotifications, isAdmin, isOverdue, isStaff, resolutionTimer, statusLabel, timerState } from "../rules.ts";
import { ApiError, type Method, refreshQueries } from "./client.ts";
import type * as T from "./types";

const STORAGE_KEY = "sisteam-sample-v1";
const MIN = 60;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const PAGE_SIZE = 25;

type User = Omit<T.Me, "notificationPreferences"> & { notificationPreferences: T.NotificationPreferences };
type StoredTicket = T.TicketDetail & { pausedAt: number | null };
type Lists = {
  views: T.SavedView[];
  contacts: T.Contact[];
  "client-companies": T.ClientCompany[];
  teams: T.Team[];
  categories: T.Category[];
  tags: T.Tag[];
  "custom-fields": T.CustomField[];
  "canned-replies": T.CannedReply[];
  holidays: T.Holiday[];
  "automation-rules": T.AutomationRule[];
  webhooks: T.Webhook[];
  articles: T.Article[];
  "article-categories": T.ArticleCategory[];
};
type Org = {
  info: Omit<T.Organization, "role" | "features">;
  createdAt: number;
  members: T.Member[];
  invitations: T.Invitation[];
  tickets: StoredTicket[];
  lists: Lists;
  sla: T.SlaPolicy;
  automation: T.AutomationSettings;
  email: T.EmailSettings;
  apiKeys: T.ApiKey[];
  audit: T.AuditLog[];
  notifications: (T.Notification & { userId: string })[];
  invoices: T.Invoice[];
  paymentMethod: T.Billing["paymentMethod"];
  customDomain?: string | null;
};
type Db = {
  sessionUserId: string | null;
  twoFactorUserId: string | null;
  users: User[];
  orgs: Org[];
  plans: T.Plan[];
  attachments: T.Attachment[];
  platformAudit: T.AuditLog[];
};

/** Accounts offered on the login page while sample data is on. */
export const sampleAccounts = [
  { email: "maria@acme.example", label: "Maria Santos", role: "Owner of Acme" },
  { email: "joel@acme.example", label: "Joel Ramos", role: "Admin of Acme" },
  { email: "carla@acme.example", label: "Carla Lim", role: "Agent at Acme, customer of Luntian Foods" },
  { email: "ana@acme.example", label: "Ana Reyes", role: "Employee of Acme" },
  { email: "liza@customer.example", label: "Liza Tan", role: "Customer of Acme" },
  { email: "tess@luntian.example", label: "Tess Luna", role: "Owner of Luntian Foods, on Starter with a missed payment" },
  { email: "admin@sisteam.example", label: "Noel Garcia", role: "SISTEAM platform admin" },
];

const now = () => Math.floor(Date.now() / 1000);
const id = () => crypto.randomUUID();
const fail = (statusCode: number, code: string, message: string): never => {
  throw new ApiError(statusCode, code, message);
};
const notFound = (what: string) => fail(404, "not_found", `We could not find this ${what}.`);
const forbidden = () => fail(403, "forbidden", "Your role does not allow this.");
const isoDate = (at: number) => {
  const d = new Date(at * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// ---------------------------------------------------------------- sample data

const user = (userId: string, name: string, email: string, isPlatformAdmin = false): User => ({
  id: userId,
  name,
  email,
  emailVerified: true,
  twoFactorEnabled: false,
  isPlatformAdmin,
  notificationPreferences: defaultNotifications(),
});

const weekdays = (): T.BusinessDay[] =>
  [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, isOpen: day > 0 && day < 6, opensAt: "09:00", closesAt: "18:00" }));

const defaultSla = (): T.SlaPolicy => ({
  // One business day is 9 hours with the default schedule.
  targets: {
    urgent: { firstResponse: 60, resolution: 240 },
    high: { firstResponse: 240, resolution: 540 },
    normal: { firstResponse: 480, resolution: 1620 },
    low: { firstResponse: 540, resolution: 2700 },
  },
  warnAtPercent: 75,
  escalateToAdmins: true,
});

function newOrg(
  input: Pick<T.Organization, "name" | "slug" | "supportEmail"> & Partial<T.Organization>,
  owner: User,
): Org {
  return {
    info: {
      id: id(),
      name: input.name,
      slug: input.slug,
      logoUrl: null,
      color: input.color ?? "#0b3f42",
      timezone: input.timezone ?? "Asia/Manila",
      supportEmail: input.supportEmail,
      businessHours: input.businessHours ?? weekdays(),
      subscription: input.subscription ?? { status: "trialing", plan: "trial", endsAt: now() + 14 * DAY },
    },
    createdAt: now(),
    members: [{ id: owner.id, name: owner.name, email: owner.email, role: "owner", isActive: true, teamIds: [] }],
    invitations: [],
    tickets: [],
    lists: {
      views: [],
      contacts: [],
      "client-companies": [],
      teams: [],
      categories: [],
      tags: [],
      "custom-fields": [],
      "canned-replies": [],
      holidays: [],
      "automation-rules": [],
      webhooks: [],
      articles: [],
      "article-categories": [],
    },
    sla: defaultSla(),
    automation: { assignment: "off", autoCloseDays: 3 },
    email: {
      inboundAddress: `${input.slug}@inbound.sisteam.example`,
      forwardingVerified: false,
      signature: `The ${input.name} support team`,
      templates: [
        {
          id: "received",
          name: "Ticket received",
          subject: "We received your request: {{ticket.subject}}",
          body: "Hi {{requester.name}},\n\nWe received your request. Your ticket number is {{ticket.number}}.",
        },
        {
          id: "reply",
          name: "New reply",
          subject: "Re: {{ticket.subject}}",
          body: "Hi {{requester.name}},\n\n{{message.body}}\n\nReply to this email or open your ticket: {{ticket.url}}",
        },
        {
          id: "resolved",
          name: "Ticket resolved",
          subject: "Resolved: {{ticket.subject}}",
          body: "Hi {{requester.name}},\n\nYour request is resolved. How did we do? {{ticket.ratingUrl}}",
        },
      ],
    },
    apiKeys: [],
    audit: [],
    notifications: [],
    invoices: [],
    paymentMethod: null,
  };
}

type Seed = {
  subject: string;
  text: string;
  from: User;
  category: string;
  priority: T.Priority;
  status: T.TicketStatus;
  hoursAgo: number;
  assignee?: User;
  reply?: string;
  note?: string;
  tags?: string[];
  score?: number;
  comment?: string;
};

function dueDates(org: Org, priority: T.Priority, createdAt: number) {
  // shortcut: counts every hour, not only business hours; the backend owns the real calculation.
  const target = org.sla.targets[priority];
  return {
    firstResponseDueAt: createdAt + target.firstResponse * MIN,
    resolutionDueAt: createdAt + target.resolution * MIN,
  };
}

const person = (u: { id: string; name: string; email: string }): T.Person => ({ id: u.id, name: u.name, email: u.email });

function seedTicket(org: Org, number: number, s: Seed): StoredTicket {
  const createdAt = Math.round(now() - s.hoursAgo * HOUR);
  const category = org.lists.categories.find((c) => c.name === s.category);
  const done = s.status === "resolved" || s.status === "closed";
  const replied = s.reply ? createdAt + Math.min(s.hoursAgo * HOUR * 0.3, 20 * MIN + (number % 7) * 25 * MIN) : null;
  const resolvedAt = done ? createdAt + Math.round(Math.min(s.hoursAgo * HOUR * 0.6, (3 + (number % 9) * 4) * HOUR)) : null;
  const messages: T.TicketMessage[] = [
    { id: id(), author: person(s.from), fromRequester: true, body: s.text, isInternal: false, attachments: [], createdAt },
  ];
  if (s.note && s.assignee)
    messages.push({ id: id(), author: person(s.assignee), fromRequester: false, body: s.note, isInternal: true, attachments: [], createdAt: createdAt + 8 * MIN });
  if (s.reply && s.assignee && replied)
    messages.push({ id: id(), author: person(s.assignee), fromRequester: false, body: s.reply, isInternal: false, attachments: [], createdAt: Math.round(replied) });
  const events: T.TicketEvent[] = [{ id: id(), actor: s.from.name, text: "created the ticket", createdAt }];
  if (s.assignee) events.push({ id: id(), actor: s.assignee.name, text: `assigned this to ${s.assignee.name}`, createdAt: createdAt + 5 * MIN });
  if (s.status !== "new")
    events.push({ id: id(), actor: s.assignee?.name ?? "SISTEAM", text: `changed the status to ${statusLabel[s.status]}`, createdAt: resolvedAt ?? Math.round(replied ?? createdAt + 10 * MIN) });
  return {
    id: id(),
    number,
    subject: s.subject,
    status: s.status,
    priority: s.priority,
    channel: number % 3 === 0 ? "email" : "portal",
    requester: person(s.from),
    assignee: s.assignee ? person(s.assignee) : null,
    teamId: category?.teamId ?? null,
    categoryId: category?.id ?? null,
    tags: s.tags ?? [],
    customFields: {},
    ...dueDates(org, s.priority, createdAt),
    firstRespondedAt: replied ? Math.round(replied) : null,
    resolvedAt,
    createdAt,
    updatedAt: resolvedAt ?? messages[messages.length - 1].createdAt,
    messages,
    events,
    linked: [],
    mergedInto: null,
    rating: s.score ? { score: s.score, comment: s.comment ?? "" } : null,
    viewers: [],
    pausedAt: s.status === "pending" && replied ? Math.round(replied) : null,
  };
}

function seed(): Db {
  const maria = user("u-maria", "Maria Santos", "maria@acme.example");
  const joel = user("u-joel", "Joel Ramos", "joel@acme.example");
  const carla = user("u-carla", "Carla Lim", "carla@acme.example");
  const ben = user("u-ben", "Ben Torres", "ben@acme.example");
  const ana = user("u-ana", "Ana Reyes", "ana@acme.example");
  const paolo = user("u-paolo", "Paolo Cruz", "paolo@acme.example");
  const marco = user("u-marco", "Marco Diaz", "marco@acme.example");
  const liza = user("u-liza", "Liza Tan", "liza@customer.example");
  const rico = user("u-rico", "Rico Velasco", "rico@northwind.example");
  const tess = user("u-tess", "Tess Luna", "tess@luntian.example");
  const noel = { ...user("u-noel", "Noel Garcia", "admin@sisteam.example", true), twoFactorEnabled: true };
  const t = now();

  const acme = newOrg(
    {
      name: "Acme",
      slug: "acme",
      supportEmail: "support@acme.example",
      subscription: { status: "trialing", plan: "trial", endsAt: t + 9 * DAY },
    },
    maria,
  );
  acme.createdAt = t - 60 * DAY;
  const member = (u: User, role: T.Role, teamIds: string[] = []): T.Member => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role,
    isActive: true,
    teamIds,
  });
  acme.members.push(
    member(joel, "admin", ["team-it"]),
    member(carla, "agent", ["team-it"]),
    member(ben, "agent", ["team-hr", "team-cs"]),
    member(ana, "employee"),
    member(paolo, "employee"),
    member(marco, "employee"),
    member(liza, "customer"),
    member(rico, "customer"),
  );
  acme.invitations = [{ id: "inv-1", email: "dana@acme.example", role: "agent", expiresAt: t + 5 * DAY }];
  acme.lists.teams = [
    { id: "team-it", name: "IT Support", description: "Accounts, devices and network", memberIds: [joel.id, carla.id] },
    { id: "team-hr", name: "HR", description: "Leave, payroll and documents", memberIds: [ben.id] },
    { id: "team-cs", name: "Customer Support", description: "Orders, deliveries and refunds", memberIds: [ben.id] },
  ];
  acme.lists.categories = [
    { id: "cat-access", name: "Accounts and access", teamId: "team-it" },
    { id: "cat-device", name: "Devices", teamId: "team-it" },
    { id: "cat-leave", name: "Leave and payroll", teamId: "team-hr" },
    { id: "cat-order", name: "Orders and delivery", teamId: "team-cs" },
  ];
  acme.lists.tags = ["vpn", "printer", "new hire", "refund", "payslip"].map((name, i) => ({ id: `tag-${i}`, name }));
  acme.lists["custom-fields"] = [
    { id: "cf-order", label: "Order number", type: "text", options: [], required: false },
    { id: "cf-site", label: "Office", type: "select", options: ["Makati", "Cebu", "Remote"], required: false },
  ];
  acme.lists["canned-replies"] = [
    { id: "cr-1", name: "Ask for a screenshot", body: "Hi, could you send a screenshot of the error you see? It helps us find the cause.", setStatus: "pending", setPriority: null },
    { id: "cr-2", name: "Password reset done", body: "Hi, your password has been reset. Please sign in with the link we sent and choose a new one.", setStatus: "resolved", setPriority: null },
    { id: "cr-3", name: "We are checking", body: "Hi, thanks for writing. We are checking this now and will reply here.", setStatus: null, setPriority: null },
  ];
  acme.lists.holidays = [
    { id: "hol-1", name: "New Year's Day", date: `${new Date().getFullYear() + 1}-01-01` },
    { id: "hol-2", name: "Christmas Day", date: `${new Date().getFullYear()}-12-25` },
  ];
  acme.lists["client-companies"] = [{ id: "cc-1", name: "Northwind Trading", domain: "northwind.example" }];
  acme.lists.contacts = [
    { id: liza.id, name: liza.name, email: liza.email, phone: "", companyId: null, createdAt: t - 50 * DAY },
    { id: rico.id, name: rico.name, email: rico.email, phone: "", companyId: "cc-1", createdAt: t - 41 * DAY },
  ];
  acme.lists.views = [
    { id: "view-1", name: "Urgent and unresolved", filters: { status: "unresolved", priority: "urgent" } },
    { id: "view-2", name: "HR requests", filters: { status: "unresolved", teamId: "team-hr" } },
  ];
  acme.lists["automation-rules"] = [
    {
      id: "rule-1",
      name: "Send VPN tickets to IT",
      isActive: true,
      conditions: [{ field: "subject", operator: "contains", value: "VPN" }],
      actions: [
        { type: "set_team", value: "team-it" },
        { type: "add_tag", value: "vpn" },
      ],
    },
  ];
  acme.lists["article-categories"] = [
    { id: "ac-account", name: "Your account" },
    { id: "ac-orders", name: "Orders" },
    { id: "ac-work", name: "Working at Acme" },
  ];
  const article = (slug: string, title: string, categoryId: string, visibility: "public" | "internal", body: string, helpful: number, status: "published" | "draft" = "published"): T.Article => ({
    id: `art-${slug}`, slug, title, body, categoryId, status, visibility, helpful, notHelpful: Math.round(helpful / 6), updatedAt: t - helpful * HOUR,
  });
  acme.lists.articles = [
    article("reset-your-password", "How to reset your password", "ac-account", "public", "Open the login page and choose Forgot password.\n\nEnter the email you use with us. We send a link that works for one hour.\n\nOpen the link and choose a new password with at least 8 characters.", 42),
    article("change-delivery-address", "Change your delivery address", "ac-orders", "public", "You can change the address until your order leaves our warehouse.\n\nSubmit a ticket with your order number and the new address. We confirm the change in the same ticket.", 27),
    article("return-an-item", "Return an item", "ac-orders", "public", "Tell us your order number and what is wrong with the item.\n\nAdd a photo if the item arrived damaged. We reply with the return steps.", 18),
    article("connect-to-the-vpn", "Connect to the VPN from home", "ac-work", "internal", "Open the VPN app and sign in with your work account.\n\nIf it keeps asking you to sign in, your password may have expired. Reset it first, then try again.", 31),
    article("file-a-leave-request", "File a leave request", "ac-work", "internal", "Send the dates and type of leave to HR by submitting a ticket.\n\nHR replies with your remaining balance and the decision.", 12),
    article("new-laptop-setup", "Set up a new laptop", "ac-work", "internal", "This article is still being written.", 0, "draft"),
  ];

  const seeds: Seed[] = [
    { subject: "Can't connect to the VPN from home", text: "The VPN keeps asking me to sign in again. I have a client call at 10 and need the shared drive.", from: paolo, category: "Accounts and access", priority: "urgent", status: "new", hoursAgo: 0.6, tags: ["vpn"] },
    { subject: "How many leave days do I have left?", text: "I'm planning a trip in March and want to check my balance before I file.", from: marco, category: "Leave and payroll", priority: "low", status: "new", hoursAgo: 2 },
    { subject: "Wrong items in my order", text: "I ordered two boxes of green tea but received coffee. Can you replace them?", from: liza, category: "Orders and delivery", priority: "normal", status: "open", hoursAgo: 5, assignee: ben, note: "The warehouse confirmed a packing mistake. A replacement is approved.", reply: "Hi Liza, sorry about the mix-up. We're sending the two boxes of green tea, and you can keep the coffee." },
    { subject: "3rd floor printer won't print", text: "The printer beside the pantry shows a red light and nothing comes out.", from: ana, category: "Devices", priority: "high", status: "open", hoursAgo: 3.2, assignee: carla, tags: ["printer"], note: "Out of toner. There's a spare cartridge on the 2nd floor." },
    { subject: "Laptop for a new hire", text: "Our new accountant starts on Monday and needs a laptop with the finance tools.", from: ana, category: "Devices", priority: "normal", status: "pending", hoursAgo: 26, assignee: carla, tags: ["new hire"], reply: "Hi Ana, which office will they work from? I'll prepare the laptop there." },
    { subject: "Payslip shows the wrong tax status", text: "My payslip still says single, but I updated my status last month.", from: paolo, category: "Leave and payroll", priority: "high", status: "on_hold", hoursAgo: 30, assignee: ben, tags: ["payslip"], reply: "Hi Paolo, I asked payroll to correct this. I'll update you once they confirm." },
    { subject: "Shared drive says access denied", text: "I can't open the Finance folder since this morning.", from: marco, category: "Accounts and access", priority: "high", status: "open", hoursAgo: 14, assignee: carla },
    { subject: "Refund for a cancelled order", text: "I cancelled my order before it shipped. When will I get the refund?", from: rico, category: "Orders and delivery", priority: "normal", status: "pending", hoursAgo: 40, assignee: ben, tags: ["refund"], reply: "Hi Rico, please send the last four digits of the order number so I can check it with billing." },
  ];
  const history: [string, string, User, string, T.Priority, User, string, string?][] = [
    ["Forgot my email password", "I'm locked out after too many tries.", ana, "Accounts and access", "high", carla, "Hi Ana, I unlocked your account and sent a reset link."],
    ["Change of delivery address", "Please send my order to my office instead.", liza, "Orders and delivery", "normal", ben, "Hi Liza, the address is updated. Your order leaves tomorrow.", "Quick and clear."],
    ["Certificate of employment", "I need a certificate for my visa application.", marco, "Leave and payroll", "low", ben, "Hi Marco, the certificate is ready. You can pick it up at HR."],
    ["Monitor keeps flickering", "The second monitor goes black every few minutes.", paolo, "Devices", "normal", joel, "Hi Paolo, I replaced the cable. Please tell us if it happens again."],
    ["Item arrived damaged", "The box was crushed and one jar is broken.", rico, "Orders and delivery", "high", ben, "Hi Rico, a replacement is on its way at no cost.", "Got my replacement in two days."],
    ["Access to the reporting tool", "I need to see the monthly sales reports.", ana, "Accounts and access", "normal", carla, "Hi Ana, you now have view access."],
  ];
  const oldest = 29;
  for (let i = 0; i < 40; i++) {
    const [subject, text, from, category, priority, assignee, reply, comment] = history[i % history.length];
    const daysAgo = 2 + ((i * 11) % (oldest - 1));
    const rated = i % 5 === 1 || i % 5 === 4;
    seeds.push({ subject, text, from, category, priority, assignee, reply, status: daysAgo < 5 ? "resolved" : "closed", hoursAgo: daysAgo * 24 - (i % 6), score: rated ? (i % 4 === 0 ? 3 : i % 3 === 0 ? 4 : 5) : undefined, comment: rated ? comment : undefined });
  }
  seeds.sort((a, b) => b.hoursAgo - a.hoursAgo);
  acme.tickets = seeds.map((s, i) => seedTicket(acme, 998 + i, s));
  const find = (subject: string) => acme.tickets.findLast((x) => x.subject === subject)!;
  find("3rd floor printer won't print").viewers = ["Joel Ramos"];
  acme.notifications = [
    { userId: "*", text: "Paolo Cruz sent a new ticket: Can't connect to the VPN from home", ticketNumber: find("Can't connect to the VPN from home").number, minutesAgo: 36 },
    { userId: "*", text: "Shared drive says access denied is past its deadline", ticketNumber: find("Shared drive says access denied").number, minutesAgo: 290 },
    { userId: carla.id, text: "Joel Ramos assigned a ticket to you: 3rd floor printer won't print", ticketNumber: find("3rd floor printer won't print").number, minutesAgo: 180 },
  ].flatMap(({ userId, minutesAgo, ...n }) =>
    (userId === "*" ? [maria, joel, carla, ben].map((u) => u.id) : [userId]).map((uid) => ({
      ...n, id: id(), userId: uid, isRead: false, createdAt: t - minutesAgo * MIN,
    })),
  );
  const log = (actor: User, action: string, target: string, daysAgo: number): T.AuditLog => ({ id: id(), actor: actor.name, action, target, createdAt: Math.round(t - daysAgo * DAY) });
  acme.audit = [
    log(maria, "Invited a member", "dana@acme.example", 2),
    log(joel, "Changed SLA targets", "SLA policy", 6),
    log(maria, "Changed a member's role", "Joel Ramos to Admin", 12),
    log(maria, "Created the company", "Acme", 60),
  ];

  const luntian = newOrg(
    {
      name: "Luntian Foods",
      slug: "luntian-foods",
      supportEmail: "help@luntian.example",
      color: "#2f6b3a",
      subscription: { status: "past_due", plan: "starter", endsAt: t + 4 * DAY },
    },
    tess,
  );
  luntian.createdAt = t - 120 * DAY;
  luntian.members.push(member(carla, "customer"));
  luntian.lists.categories = [{ id: "lcat-1", name: "Orders", teamId: null }];
  luntian.lists.contacts = [{ id: carla.id, name: carla.name, email: carla.email, phone: "", companyId: null, createdAt: t - 20 * DAY }];
  luntian.lists["article-categories"] = [{ id: "lac-1", name: "Orders" }];
  luntian.lists.articles = [
    { ...article("missing-item", "What to do when an item is missing", "lac-1", "public", "Submit a ticket with your order number and the missing item. We check it with the warehouse and reply in the ticket.", 9), id: "lart-1" },
  ];
  luntian.tickets = [
    seedTicket(luntian, 300, { subject: "Please change my delivery address", text: "I moved last week. Please use my new address for the next order.", from: carla, category: "Orders", priority: "normal", status: "resolved", hoursAgo: 50, assignee: tess, reply: "Hi Carla, your new address is saved." }),
    seedTicket(luntian, 301, { subject: "My order arrived incomplete", text: "Two packs of brown rice are missing from my delivery.", from: carla, category: "Orders", priority: "normal", status: "open", hoursAgo: 4, assignee: tess, reply: "Hi Carla, I'm checking this with the warehouse." }),
  ];
  luntian.paymentMethod = { type: "card", label: "Card ending in 4242" };
  luntian.invoices = [35, 5].map((daysAgo, i) => ({
    id: `INV-${1001 + i}`, organizationName: "Luntian Foods", plan: "starter", amount: 99_900, method: "card", status: i ? "failed" : "paid", createdAt: t - daysAgo * DAY, receiptUrl: null,
  }));

  const pro: T.Feature[] = ["sla", "automation", "reports", "custom_fields"];
  const business: T.Feature[] = [...pro, "api", "webhooks", "custom_domain", "audit_log"];
  return {
    sessionUserId: null,
    twoFactorUserId: null,
    users: [maria, joel, carla, ben, ana, paolo, marco, liza, rico, tess, noel],
    orgs: [acme, luntian],
    // Sample prices only. The real ones are set on /platform/plans.
    plans: [
      { id: "trial", name: "Trial", monthlyPrice: 0, agentLimit: 5, description: "Every Pro feature for 14 days", features: pro },
      { id: "starter", name: "Starter", monthlyPrice: 99_900, agentLimit: 3, description: "Tickets, email, customer portal and knowledge base", features: [] },
      { id: "pro", name: "Pro", monthlyPrice: 299_900, agentLimit: 15, description: "Adds deadlines, automation, reports and custom fields", features: pro },
      { id: "business", name: "Business", monthlyPrice: 799_900, agentLimit: null, description: "Adds API access, webhooks, a custom domain and the audit log", features: business },
    ],
    attachments: [],
    platformAudit: [log(noel, "Changed a plan", "Pro", 9), log(noel, "Added a company", "Luntian Foods", 120)],
  };
}

// ---------------------------------------------------------------- storage

let db: Db | null = null;
function load(): Db {
  if (db) return db;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return (db = JSON.parse(saved) as Db);
  } catch {
    // Storage can be blocked or damaged; fresh sample data still works.
  }
  return (db = seed());
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Without storage the sample data simply lasts until the page is reloaded.
  }
}

/** Puts the original sample data back and signs out. */
export function resetSampleData() {
  db = seed();
  save();
  refreshQueries();
}

/** Stands in for the links that the real backend sends by email: confirms the address and signs in. */
export function openEmailedLink(email: string) {
  const data = load();
  const found = data.users.find((u) => u.email === email.trim().toLowerCase());
  if (!found) return fail(404, "not_found", "No sample account uses this email.");
  found.emailVerified = true;
  data.sessionUserId = found.id;
  save();
  refreshQueries();
}

// ---------------------------------------------------------------- requests

type Ctx = {
  db: Db;
  me: User | null;
  /** Only on /orgs/:org routes. */
  org: Org;
  /** Null when the visitor is not a member of `org`. */
  role: T.Role | null;
  params: Record<string, string>;
  query: URLSearchParams;
  // Bodies come from lib/api/index.ts, which types them; the real API validates them again.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
};
type Handler = (ctx: Ctx) => unknown;

const signedIn = (c: Ctx) => c.me ?? fail(401, "unauthorized", "Log in to continue.");
const anyMember = (c: Ctx) => {
  signedIn(c);
  // Same answer as a company that does not exist, so outsiders learn nothing.
  return c.role ?? notFound("company");
};
const staffOnly = (c: Ctx) => void (isStaff(anyMember(c)) || forbidden());
const adminOnly = (c: Ctx) => void (isAdmin(anyMember(c)) || forbidden());
const ownerOnly = (c: Ctx) => void (anyMember(c) === "owner" || forbidden());
const platformOnly = (c: Ctx) => {
  if (!signedIn(c).isPlatformAdmin) forbidden();
  if (!c.me!.twoFactorEnabled) fail(403, "two_factor_required", "Turn on two-factor login on your account page to open the platform area.");
};
const audit = (c: Ctx, action: string, target: string) =>
  c.org.audit.unshift({ id: id(), actor: signedIn(c).name, action, target, createdAt: now() });
const event = (t: StoredTicket, actor: string, text: string) => {
  t.events.push({ id: id(), actor, text, createdAt: now() });
  t.updatedAt = now();
};
const notify = (c: Ctx, userIds: string[], text: string, ticketNumber: number) => {
  for (const userId of new Set(userIds))
    if (userId !== c.me?.id)
      c.org.notifications.unshift({ id: id(), userId, text, ticketNumber, isRead: false, createdAt: now() });
};
const featuresOf = (c: Ctx) => c.db.plans.find((p) => p.id === c.org.info.subscription.plan)?.features ?? [];
const needs = (c: Ctx, feature: T.Feature) =>
  void (featuresOf(c).includes(feature) || fail(403, "plan_required", "Your plan does not include this."));

function paged<Item>(items: Item[], query: URLSearchParams): T.Page<Item> {
  const start = Number(query.get("cursor") ?? 0);
  const end = start + PAGE_SIZE;
  return { items: items.slice(start, end), nextCursor: end < items.length ? String(end) : null };
}

const isMine = (c: Ctx, t: StoredTicket) => t.requester.email === c.me?.email;
function ticketOf(c: Ctx, number = c.params.number): StoredTicket {
  const role = anyMember(c);
  const found = c.org.tickets.find((t) => t.number === Number(number));
  if (!found || (!isStaff(role) && !isMine(c, found))) return notFound("ticket");
  return found;
}

function setStatus(c: Ctx, t: StoredTicket, status: T.TicketStatus) {
  if (t.status === status) return;
  if (t.status === "pending" && t.pausedAt) {
    // The clock stood still, so both deadlines move by the time spent waiting.
    const waited = now() - t.pausedAt;
    if (t.firstResponseDueAt && !t.firstRespondedAt) t.firstResponseDueAt += waited;
    if (t.resolutionDueAt) t.resolutionDueAt += waited;
  }
  t.pausedAt = status === "pending" ? now() : null;
  if (status === "resolved") t.resolvedAt = now();
  if (status === "open") t.resolvedAt = null;
  t.status = status;
  event(t, signedIn(c).name, `changed the status to ${statusLabel[status]}`);
  if (status === "resolved") notify(c, [t.requester.id], `Resolved: ${t.subject}`, t.number);
}

function change(c: Ctx, t: StoredTicket, changes: T.TicketChanges) {
  const by = signedIn(c).name;
  if (changes.status && !canMoveTo(t.status, changes.status))
    fail(409, "invalid_transition", `A ticket cannot go from ${statusLabel[t.status]} to ${statusLabel[changes.status]}.`);
  if (changes.priority && changes.priority !== t.priority) {
    t.priority = changes.priority;
    Object.assign(t, dueDates(c.org, t.priority, t.createdAt));
    event(t, by, `changed the priority to ${changes.priority}`);
  }
  if (changes.assigneeId !== undefined && changes.assigneeId !== (t.assignee?.id ?? null)) {
    const member = c.org.members.find((m) => m.id === changes.assigneeId && isStaff(m.role));
    if (changes.assigneeId && !member) notFound("member");
    t.assignee = member ? person(member) : null;
    event(t, by, member ? `assigned this to ${member.name}` : "removed the assignee");
    if (member) notify(c, [member.id], `${by} assigned a ticket to you: ${t.subject}`, t.number);
  }
  if (changes.teamId !== undefined) t.teamId = changes.teamId;
  if (changes.categoryId !== undefined) t.categoryId = changes.categoryId;
  if (changes.tags) t.tags = changes.tags;
  if (changes.customFields) t.customFields = { ...t.customFields, ...changes.customFields };
  t.updatedAt = now();
  if (changes.status) setStatus(c, t, changes.status);
}

const attached = (c: Ctx, ids: string[] = []) => c.db.attachments.filter((a) => ids.includes(a.id));
const listItem = (t: StoredTicket) =>
  ({ ...t, messages: undefined, events: undefined, linked: undefined, rating: undefined, viewers: undefined }) as unknown as T.Ticket;

function filterTickets(c: Ctx) {
  const role = anyMember(c);
  const q = c.query.get("q")?.toLowerCase();
  const is = (key: string, value: string | null) => !c.query.get(key) || c.query.get(key) === value;
  return c.org.tickets
    .filter((t) => isStaff(role) || isMine(c, t))
    .filter((t) => !t.mergedInto)
    .filter((t) => {
      const status = c.query.get("status");
      const assignee = c.query.get("assignee");
      return (
        (!q || `#${t.number} ${t.subject} ${t.requester.name} ${t.requester.email}`.toLowerCase().includes(q)) &&
        (!status || (status === "unresolved" ? t.status !== "resolved" && t.status !== "closed" : t.status === status)) &&
        (!assignee || (assignee === "none" ? !t.assignee : t.assignee?.id === (assignee === "me" ? c.me?.id : assignee))) &&
        is("priority", t.priority) &&
        is("teamId", t.teamId) &&
        is("categoryId", t.categoryId) &&
        is("requesterId", t.requester.id) &&
        (!c.query.get("tag") || t.tags.includes(c.query.get("tag")!)) &&
        (!c.query.get("overdue") || isOverdue(t, now()))
      );
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = sorted.length >> 1;
  return Math.round(sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2);
};
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

function daysBetween(from: string, to: string) {
  const days: string[] = [];
  const d = new Date(`${from}T12:00:00`);
  for (let day = isoDate(d.getTime() / 1000); day <= to && days.length < 400; d.setDate(d.getDate() + 1), day = isoDate(d.getTime() / 1000))
    days.push(day);
  return days;
}

function report(c: Ctx): T.Report {
  const from = c.query.get("from") ?? isoDate(now() - 29 * DAY);
  const to = c.query.get("to") ?? isoDate(now());
  const within = (at: number | null) => at !== null && isoDate(at) >= from && isoDate(at) <= to;
  const live = c.org.tickets.filter((t) => !t.mergedInto);
  const created = live.filter((t) => within(t.createdAt));
  const resolved = live.filter((t) => within(t.resolvedAt));
  const responseOf = (list: StoredTicket[]) =>
    median(list.filter((t) => t.firstRespondedAt).map((t) => (t.firstRespondedAt! - t.createdAt) / MIN));
  const scores = (list: StoredTicket[]) => list.flatMap((t) => (t.rating ? [t.rating.score] : []));
  const measured = resolved.map((t) => timerState(resolutionTimer(t), now()));
  return {
    created: created.length,
    resolved: resolved.length,
    firstResponseMinutes: responseOf(created),
    resolutionMinutes: median(resolved.map((t) => (t.resolvedAt! - t.createdAt) / MIN)),
    slaCompliance: measured.length ? Math.round((100 * measured.filter((s) => s === "met").length) / measured.length) : null,
    csat: { average: average(scores(resolved)), responses: scores(resolved).length },
    perDay: daysBetween(from, to).map((date) => ({
      date,
      created: created.filter((t) => isoDate(t.createdAt) === date).length,
      resolved: resolved.filter((t) => isoDate(t.resolvedAt!) === date).length,
    })),
    byCategory: [...c.org.lists.categories, { id: null, name: "No category" }]
      .map((cat) => ({ name: cat.name, count: created.filter((t) => t.categoryId === cat.id).length }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count),
    agents: c.org.members
      .filter((m) => isStaff(m.role))
      .map((m) => {
        const own = resolved.filter((t) => t.assignee?.id === m.id);
        return { id: m.id, name: m.name, resolved: own.length, firstResponseMinutes: responseOf(own), csat: average(scores(own)) };
      }),
  };
}

const newSlug = (org: Org, slug: string, except?: string) => {
  let candidate = slug || "article";
  for (let n = 2; org.lists.articles.some((a) => a.slug === candidate && a.id !== except); n++) candidate = `${slug}-${n}`;
  return candidate;
};

// Which lists requesters may read (the portal's ticket form needs them), and who may change each one.
const requesterLists = new Set(["categories", "custom-fields"]);
const staffLists = new Set(["contacts", "client-companies", "articles", "article-categories", "views", "tags"]);
const listFeature: Partial<Record<keyof Lists, T.Feature>> = {
  "custom-fields": "custom_fields",
  "automation-rules": "automation",
  webhooks: "webhooks",
};
const listNames = Object.keys(newOrgLists()) as (keyof Lists)[];
function newOrgLists(): Lists {
  return newOrg({ name: "", slug: "", supportEmail: "" }, user("", "", "")).lists;
}

const listRoutes = Object.fromEntries(
  listNames.flatMap((name): [string, Handler][] => {
    const list = (c: Ctx) => c.org.lists[name] as { id: string; name?: string; url?: string }[];
    const guard = (c: Ctx) => {
      if (staffLists.has(name)) staffOnly(c);
      else adminOnly(c);
      if (listFeature[name]) needs(c, listFeature[name]);
    };
    const log = (c: Ctx, verb: string, item: { name?: string; url?: string }) => {
      if (!staffLists.has(name)) audit(c, `${verb} in ${name.replaceAll("-", " ")}`, item.name ?? item.url ?? "");
    };
    const prepare = (c: Ctx, itemId?: string) =>
      name === "articles"
        ? { ...c.body, ...(c.body.slug !== undefined && { slug: newSlug(c.org, c.body.slug, itemId) }), updatedAt: now() }
        : c.body;
    return [
      [`GET /orgs/:org/${name}`, (c) => {
        if (requesterLists.has(name)) anyMember(c);
        else staffOnly(c);
        return list(c);
      }],
      [`POST /orgs/:org/${name}`, (c) => {
        guard(c);
        const extra = name === "contacts" ? { createdAt: now() } : {};
        const item = { ...prepare(c), ...extra, id: id() };
        list(c).push(item);
        log(c, "Added", item);
        return item;
      }],
      [`PATCH /orgs/:org/${name}/:id`, (c) => {
        guard(c);
        const item = list(c).find((x) => x.id === c.params.id) ?? notFound("item");
        Object.assign(item, prepare(c, item.id), { id: item.id });
        log(c, "Changed", item);
        return item;
      }],
      [`DELETE /orgs/:org/${name}/:id`, (c) => {
        guard(c);
        const index = list(c).findIndex((x) => x.id === c.params.id);
        if (index < 0) notFound("item");
        log(c, "Removed", list(c)[index]);
        list(c).splice(index, 1);
      }],
    ];
  }),
);

const readableArticles = (c: Ctx) =>
  c.org.lists.articles.filter(
    (a) => a.status === "published" && (a.visibility === "public" || (c.role !== null && c.role !== "customer")),
  );
const publicArticle = (c: Ctx) => readableArticles(c).find((a) => a.slug === c.params.slug) ?? notFound("article");
const agentCount = (org: Org) => org.members.filter((m) => m.isActive && isStaff(m.role)).length;
const checkSeats = (c: Ctx, role: T.Role) => {
  const limit = c.db.plans.find((p) => p.id === c.org.info.subscription.plan)?.agentLimit ?? null;
  const pending = c.org.invitations.filter((i) => isStaff(i.role)).length;
  if (isStaff(role) && limit !== null && agentCount(c.org) + pending >= limit)
    fail(409, "agent_limit", `Your plan includes ${limit} agents. Change the plan to add more.`);
};

// shortcut: sample codes work more than once, the real backend must use each one up
const backupCodes = ["4f7k-29dm", "8qhz-51wc", "m3x9-77rt", "b6vn-04pe"];

const routes: Record<string, Handler> = {
  // Better Auth
  "POST /auth/sign-in/email": (c) => {
    const found = c.db.users.find((u) => u.email === c.body.email.trim().toLowerCase());
    if (!found) return fail(401, "invalid_credentials", "The email or password is not correct.");
    if (!found.emailVerified) return fail(403, "email_not_verified", "Confirm your email first. Open the link we sent you.");
    if (found.twoFactorEnabled) {
      c.db.twoFactorUserId = found.id;
      return { twoFactorRedirect: true };
    }
    c.db.sessionUserId = found.id;
    return {};
  },
  "POST /auth/two-factor/verify-totp": (c) => {
    if (!/^\d{6}$/.test(c.body.code)) fail(401, "invalid_code", "This code is not correct. Enter the newest one from your app.");
    if (c.me) c.me.twoFactorEnabled = true;
    else c.db.sessionUserId = c.db.twoFactorUserId ?? fail(401, "unauthorized", "Log in again to continue.");
    c.db.twoFactorUserId = null;
  },
  "POST /auth/two-factor/verify-backup-code": (c) => {
    if (!backupCodes.includes(c.body.code)) fail(401, "invalid_code", "This backup code is not correct or was already used.");
    c.db.sessionUserId = c.db.twoFactorUserId ?? fail(401, "unauthorized", "Log in again to continue.");
    c.db.twoFactorUserId = null;
  },
  "POST /auth/sign-in/magic-link": () => {},
  "POST /auth/sign-up/email": (c) => {
    const email = c.body.email.trim().toLowerCase();
    if (c.db.users.some((u) => u.email === email)) fail(422, "user_exists", "An account already uses this email. Log in instead.");
    c.db.users.push({ ...user(id(), c.body.name.trim(), email), emailVerified: false });
  },
  "POST /auth/sign-out": (c) => void (c.db.sessionUserId = null),
  "POST /auth/send-verification-email": () => {},
  "POST /auth/request-password-reset": () => {},
  "POST /auth/reset-password": (c) =>
    void (c.body.token || fail(400, "invalid_token", "This link has expired or was already used. Ask for a new one.")),
  "POST /auth/update-user": (c) => void (signedIn(c).name = c.body.name),
  "POST /auth/change-password": (c) => void signedIn(c),
  "POST /auth/two-factor/enable": (c) => ({
    totpURI: `otpauth://totp/SISTEAM:${signedIn(c).email}?secret=JBSWY3DPEHPK3PXP&issuer=SISTEAM`,
    backupCodes,
  }),
  "POST /auth/two-factor/disable": (c) => void (signedIn(c).twoFactorEnabled = false),
  "POST /auth/delete-user": (c) => {
    const me = signedIn(c);
    const owned = c.db.orgs.find((o) => o.members.some((m) => m.id === me.id && m.role === "owner"));
    if (owned) fail(409, "OWNS_COMPANY", `You own ${owned.info.name}. Give it to someone else or delete it first.`);
    for (const org of c.db.orgs) org.members = org.members.filter((m) => m.id !== me.id);
    c.db.users = c.db.users.filter((u) => u.id !== me.id);
    c.db.sessionUserId = null;
  },

  // Signed-in user
  "GET /me": (c) => signedIn(c),
  "GET /me/organizations": (c) => {
    const me = signedIn(c);
    return c.db.orgs.flatMap((org): T.MyOrganization[] => {
      const member = org.members.find((m) => m.id === me.id && m.isActive);
      if (!member) return [];
      const open = org.tickets.filter((t) => t.status !== "resolved" && t.status !== "closed" && !t.mergedInto);
      const visible = isStaff(member.role) ? open : open.filter((t) => t.requester.email === me.email);
      return [{ slug: org.info.slug, name: org.info.name, role: member.role, openTickets: visible.length }];
    });
  },
  "GET /me/export": (c) => {
    const me = signedIn(c);
    return { account: me, tickets: c.db.orgs.flatMap((o) => o.tickets.filter((t) => t.requester.email === me.email)) };
  },
  "PUT /me/notification-preferences": (c) => void (signedIn(c).notificationPreferences = c.body),
  "GET /plans": (c) => c.db.plans,

  // Invitations
  "GET /invitations/:token": (c): T.InvitationPreview => {
    const org = c.db.orgs.find((o) => o.invitations.some((i) => i.id === c.params.token));
    const invite = org?.invitations.find((i) => i.id === c.params.token);
    if (!org || !invite) return fail(404, "not_found", "This invitation has expired or was already used.");
    return { organizationName: org.info.name, invitedBy: org.members[0].name, email: invite.email, role: invite.role, expiresAt: invite.expiresAt };
  },
  "POST /invitations/:token/accept": (c) => {
    const me = signedIn(c);
    const org = c.db.orgs.find((o) => o.invitations.some((i) => i.id === c.params.token));
    const invite = org?.invitations.find((i) => i.id === c.params.token);
    if (!org || !invite) return fail(404, "not_found", "This invitation has expired or was already used.");
    if (invite.email !== me.email) return fail(403, "wrong_account", `This invitation is for ${invite.email}. Log in with that email.`);
    org.members.push({ id: me.id, name: me.name, email: me.email, role: invite.role, isActive: true, teamIds: [] });
    org.invitations = org.invitations.filter((i) => i !== invite);
    return { slug: org.info.slug };
  },
  "GET /orgs/:org/invitations": (c) => (adminOnly(c), c.org.invitations),
  "POST /orgs/:org/invitations": (c) => {
    adminOnly(c);
    const email = c.body.email.trim().toLowerCase();
    if (c.org.members.some((m) => m.email === email) || c.org.invitations.some((i) => i.email === email))
      fail(409, "already_member", "This person is already a member or has an open invitation.");
    checkSeats(c, c.body.role);
    const invite: T.Invitation = { id: id(), email, role: c.body.role, expiresAt: now() + 7 * DAY };
    c.org.invitations.push(invite);
    audit(c, "Invited a member", email);
    return invite;
  },
  "DELETE /orgs/:org/invitations/:id": (c) => {
    adminOnly(c);
    c.org.invitations = c.org.invitations.filter((i) => i.id !== c.params.id);
  },

  // Company
  "POST /organizations": (c) => {
    const me = signedIn(c);
    if (c.db.orgs.some((o) => o.info.slug === c.body.slug)) fail(409, "slug_taken", "Another company already uses this address. Choose a different one.");
    const org = newOrg(c.body, me);
    org.invitations = c.body.invites.map((i: { email: string; role: T.Role }) => ({ ...i, id: id(), expiresAt: now() + 7 * DAY }));
    org.lists.categories = ["IT", "HR", "Customer support"].map((name) => ({ id: id(), name, teamId: null }));
    c.db.orgs.push(org);
    return { slug: org.info.slug };
  },
  "GET /orgs/:org": (c): T.Organization => ({ ...c.org.info, role: anyMember(c), features: featuresOf(c) }),
  "PATCH /orgs/:org": (c) => {
    adminOnly(c);
    Object.assign(c.org.info, c.body);
    audit(c, "Changed company settings", Object.keys(c.body).join(", "));
  },
  "POST /orgs/:org/transfer-ownership": (c) => {
    ownerOnly(c);
    const next = c.org.members.find((m) => m.id === c.body.memberId && m.isActive && isStaff(m.role)) ?? notFound("member");
    c.org.members.find((m) => m.id === c.me!.id)!.role = "admin";
    next.role = "owner";
    audit(c, "Transferred ownership", next.name);
  },
  "GET /orgs/:org/export": (c) => (ownerOnly(c), audit(c, "Exported all company data", c.org.info.name), c.org),
  "DELETE /orgs/:org": (c) => {
    ownerOnly(c);
    if (c.body.slug !== c.org.info.slug) fail(400, "invalid_input", `Type ${c.org.info.slug} to delete this company.`);
    c.db.orgs = c.db.orgs.filter((o) => o !== c.org);
  },
  "GET /orgs/:org/custom-domain": (c): T.CustomDomain => (
    adminOnly(c), { isAvailable: true, domain: c.org.customDomain ?? null, target: "sisteam.example", isActive: false }
  ),
  "PUT /orgs/:org/custom-domain": (c) => {
    adminOnly(c);
    needs(c, "custom_domain");
    if (c.db.orgs.some((o) => o.customDomain === c.body.domain)) fail(409, "domain_taken", "Another company already uses this domain.");
    c.org.customDomain = c.body.domain;
    audit(c, "Added a custom domain", c.body.domain);
  },
  "DELETE /orgs/:org/custom-domain": (c) => {
    adminOnly(c);
    c.org.customDomain = null;
    audit(c, "Removed the custom domain", c.org.info.name);
  },
  "GET /orgs/:org/members": (c) => (staffOnly(c), c.org.members),
  "PATCH /orgs/:org/members/:id": (c) => {
    adminOnly(c);
    const member = c.org.members.find((m) => m.id === c.params.id) ?? notFound("member");
    if (member.role === "owner" || c.body.role === "owner") forbidden();
    if ((c.body.role && isStaff(c.body.role) && !isStaff(member.role)) || (c.body.isActive && !member.isActive))
      checkSeats(c, c.body.role ?? member.role);
    Object.assign(member, c.body);
    audit(c, "Changed a member", member.name);
  },

  // Tickets
  "GET /orgs/:org/tickets": (c) => {
    const page = paged(filterTickets(c), c.query);
    return { ...page, items: page.items.map(listItem) };
  },
  "POST /orgs/:org/tickets": (c) => {
    const me = signedIn(c);
    const staff = isStaff(anyMember(c));
    const input = c.body as T.NewTicket;
    let requester = person(me);
    if (staff && input.requesterEmail) {
      const email = input.requesterEmail.trim().toLowerCase();
      let known: T.Person | undefined = [...c.org.members, ...c.org.lists.contacts].find((p) => p.email === email);
      if (!known) {
        const contact: T.Contact = { id: id(), name: email.split("@")[0], email, phone: "", companyId: null, createdAt: now() };
        c.org.lists.contacts.push(contact);
        known = contact;
      }
      requester = person(known);
    }
    const priority = (staff && input.priority) || "normal";
    const createdAt = now();
    const category = c.org.lists.categories.find((x) => x.id === input.categoryId);
    const ticket: StoredTicket = {
      id: id(),
      number: Math.max(1000, ...c.org.tickets.map((t) => t.number)) + 1,
      subject: input.subject,
      status: "new",
      priority,
      channel: staff ? "agent" : "portal",
      requester,
      assignee: null,
      teamId: category?.teamId ?? null,
      categoryId: category?.id ?? null,
      tags: (staff && input.tags) || [],
      customFields: input.customFields ?? {},
      ...dueDates(c.org, priority, createdAt),
      firstRespondedAt: null,
      resolvedAt: null,
      createdAt,
      updatedAt: createdAt,
      messages: [{ id: id(), author: requester, fromRequester: true, body: input.description, isInternal: false, attachments: attached(c, input.attachmentIds), createdAt }],
      events: [{ id: id(), actor: me.name, text: "created the ticket", createdAt }],
      linked: [],
      mergedInto: null,
      rating: null,
      viewers: [],
      pausedAt: null,
    };
    if (input.followUpTo) {
      const old = ticketOf(c, String(input.followUpTo));
      old.linked.push({ number: ticket.number, subject: ticket.subject, status: ticket.status });
      ticket.linked.push({ number: old.number, subject: old.subject, status: old.status });
    }
    c.org.tickets.push(ticket);
    notify(c, c.org.members.filter((m) => isStaff(m.role)).map((m) => m.id), `${requester.name} sent a new ticket: ${ticket.subject}`, ticket.number);
    if (staff && input.assigneeId) change(c, ticket, { assigneeId: input.assigneeId });
    return listItem(ticket);
  },
  "POST /orgs/:org/tickets/bulk": (c) => {
    staffOnly(c);
    const { numbers, changes } = c.body as { numbers: number[]; changes: T.TicketChanges };
    const chosen = numbers.map((n) => ticketOf(c, String(n)));
    const allowed = chosen.filter((t) => !changes.status || canMoveTo(t.status, changes.status));
    allowed.forEach((t) => change(c, t, changes));
    return { updated: allowed.length, skipped: chosen.length - allowed.length };
  },
  "GET /orgs/:org/tickets/:number": (c): T.TicketDetail => {
    const t = ticketOf(c);
    const linked = t.linked.map((l) => c.org.tickets.find((x) => x.number === l.number) ?? l);
    const links = (list: typeof linked) => list.map(({ number, subject, status }) => ({ number, subject, status }));
    if (isStaff(anyMember(c))) return { ...t, linked: links(linked) };
    const own = linked.filter((l) => "requester" in l && isMine(c, l as StoredTicket));
    return { ...t, messages: t.messages.filter((m) => !m.isInternal), events: [], viewers: [], tags: [], linked: links(own) };
  },
  "PATCH /orgs/:org/tickets/:number": (c) => (staffOnly(c), change(c, ticketOf(c), c.body)),
  "POST /orgs/:org/tickets/:number/messages": (c) => {
    const t = ticketOf(c);
    const me = signedIn(c);
    const staff = isStaff(anyMember(c));
    const input = c.body as T.NewMessage;
    if (input.isInternal && !staff) forbidden();
    if (t.status === "closed" && !input.isInternal) fail(409, "ticket_closed", "This ticket is closed. Create a follow-up ticket instead.");
    const message: T.TicketMessage = {
      id: id(), author: person(me), fromRequester: !staff, body: input.body, isInternal: input.isInternal, attachments: attached(c, input.attachmentIds), createdAt: now(),
    };
    t.messages.push(message);
    t.updatedAt = message.createdAt;
    if (input.isInternal) {
      const mentioned = c.org.members.filter((m) => isStaff(m.role) && input.body.includes(`@${m.name}`));
      notify(c, mentioned.map((m) => m.id), `${me.name} mentioned you: ${t.subject}`, t.number);
    } else if (staff) {
      t.firstRespondedAt ??= message.createdAt;
      if (t.status === "new") setStatus(c, t, "open");
      notify(c, [t.requester.id], `${me.name} replied: ${t.subject}`, t.number);
    } else {
      if (t.status === "pending" || t.status === "resolved") setStatus(c, t, "open");
      if (t.assignee) notify(c, [t.assignee.id], `${me.name} replied: ${t.subject}`, t.number);
    }
    return message;
  },
  "POST /orgs/:org/tickets/:number/links": (c) => {
    staffOnly(c);
    const t = ticketOf(c);
    const other = ticketOf(c, c.body.number);
    if (t === other) fail(422, "same_ticket", "Choose a different ticket to link.");
    for (const [a, b] of [[t, other], [other, t]])
      if (!a.linked.some((l) => l.number === b.number)) a.linked.push({ number: b.number, subject: b.subject, status: b.status });
    event(t, signedIn(c).name, `linked ticket #${other.number}`);
  },
  "DELETE /orgs/:org/tickets/:number/links/:other": (c) => {
    staffOnly(c);
    const t = ticketOf(c);
    const other = ticketOf(c, c.params.other);
    t.linked = t.linked.filter((l) => l.number !== other.number);
    other.linked = other.linked.filter((l) => l.number !== t.number);
  },
  "POST /orgs/:org/tickets/:number/merge": (c) => {
    staffOnly(c);
    const t = ticketOf(c);
    const into = ticketOf(c, c.body.into);
    if (t === into || into.mergedInto) fail(422, "invalid_merge", "Choose a different ticket to merge into.");
    if (t.requester.email !== into.requester.email) fail(422, "different_requester", "Only tickets from the same requester can be merged.");
    into.messages = [...into.messages, ...t.messages].sort((a, b) => a.createdAt - b.createdAt);
    t.mergedInto = into.number;
    t.status = "closed";
    event(t, signedIn(c).name, `merged this into ticket #${into.number}`);
    event(into, signedIn(c).name, `merged ticket #${t.number} into this`);
  },
  "POST /orgs/:org/tickets/:number/close": (c) => {
    const t = ticketOf(c);
    if (t.status === "closed") return;
    // The requester may stop their own request at any point, so the staff-side steps do not apply.
    if (t.status !== "resolved") t.resolvedAt = now();
    setStatus(c, t, "closed");
  },
  "POST /orgs/:org/tickets/:number/reopen": (c) => {
    const t = ticketOf(c);
    if (t.status !== "resolved") fail(409, "invalid_transition", "Only a resolved ticket can be reopened.");
    setStatus(c, t, "open");
  },
  "POST /orgs/:org/tickets/:number/rating": (c) => {
    const t = ticketOf(c);
    if (t.requester.email !== signedIn(c).email) forbidden();
    if (t.status !== "resolved" && t.status !== "closed") fail(409, "not_resolved", "You can rate a ticket once it is resolved.");
    t.rating = { score: c.body.score, comment: c.body.comment };
  },
  "POST /orgs/:org/attachments": (c): T.Attachment => {
    anyMember(c);
    const file = (c.body as FormData).get("file") as File;
    // The file itself stays in memory: its link works until the page is reloaded.
    const attachment = { id: id(), fileName: file.name, size: file.size, contentType: file.type, url: URL.createObjectURL(file) };
    c.db.attachments.push(attachment);
    return attachment;
  },

  ...listRoutes,

  // Settings
  "GET /orgs/:org/sla-policy": (c) => (staffOnly(c), c.org.sla),
  "PUT /orgs/:org/sla-policy": (c) => {
    adminOnly(c);
    needs(c, "sla");
    c.org.sla = c.body;
    audit(c, "Changed SLA targets", "SLA policy");
  },
  "GET /orgs/:org/automation-settings": (c) => (adminOnly(c), c.org.automation),
  "PUT /orgs/:org/automation-settings": (c) => {
    adminOnly(c);
    needs(c, "automation");
    c.org.automation = c.body;
    audit(c, "Changed automation settings", "Automatic assignment");
  },
  "GET /orgs/:org/email-settings": (c) => (adminOnly(c), c.org.email),
  "PUT /orgs/:org/email-settings": (c) => {
    adminOnly(c);
    Object.assign(c.org.email, c.body);
    audit(c, "Changed email settings", "Signature and templates");
  },
  "GET /orgs/:org/api-keys": (c) => (adminOnly(c), c.org.apiKeys),
  "POST /orgs/:org/api-keys": (c) => {
    adminOnly(c);
    needs(c, "api");
    const secret = `sk_sample_${id().replaceAll("-", "")}`;
    const key: T.ApiKey = { id: id(), name: c.body.name, prefix: secret.slice(0, 14), createdAt: now(), lastUsedAt: null };
    c.org.apiKeys.push(key);
    audit(c, "Created an API key", key.name);
    return { ...key, secret };
  },
  "DELETE /orgs/:org/api-keys/:id": (c) => {
    adminOnly(c);
    const key = c.org.apiKeys.find((k) => k.id === c.params.id) ?? notFound("API key");
    c.org.apiKeys = c.org.apiKeys.filter((k) => k !== key);
    audit(c, "Revoked an API key", key.name);
  },
  "GET /orgs/:org/audit-logs": (c) => (adminOnly(c), needs(c, "audit_log"), paged(c.org.audit, c.query)),

  // Notifications and reports
  "GET /orgs/:org/notifications": (c) => {
    anyMember(c);
    const mine = c.org.notifications.filter((n) => n.userId === c.me!.id).sort((a, b) => b.createdAt - a.createdAt);
    return { ...paged(mine, c.query), unread: mine.filter((n) => !n.isRead).length };
  },
  "POST /orgs/:org/notifications/read": (c) => {
    anyMember(c);
    for (const n of c.org.notifications)
      if (n.userId === c.me!.id && (!c.body.ids || c.body.ids.includes(n.id))) n.isRead = true;
  },
  "GET /orgs/:org/reports/dashboard": (c): T.Dashboard => {
    staffOnly(c);
    const live = c.org.tickets.filter((t) => t.status !== "resolved" && t.status !== "closed" && !t.mergedInto);
    const states = live.map((t) => (isOverdue(t, now()) ? "breached" : timerState(resolutionTimer(t), now(), c.org.sla.warnAtPercent)));
    return {
      open: live.length,
      overdue: live.filter((t) => isOverdue(t, now())).length,
      unassigned: live.filter((t) => !t.assignee).length,
      perDay: daysBetween(isoDate(now() - 13 * DAY), isoDate(now())).map((date) => ({
        date,
        count: c.org.tickets.filter((t) => isoDate(t.createdAt) === date).length,
      })),
      sla: {
        onTrack: states.filter((s) => s === "on_track" || s === "paused").length,
        atRisk: states.filter((s) => s === "at_risk").length,
        breached: states.filter((s) => s === "breached").length,
      },
      mine: live.filter((t) => t.assignee?.id === c.me!.id).sort((a, b) => (a.resolutionDueAt ?? 0) - (b.resolutionDueAt ?? 0)).slice(0, 8).map(listItem),
    };
  },
  "GET /orgs/:org/reports/summary": (c) => (staffOnly(c), needs(c, "reports"), report(c)),

  // Billing
  "GET /orgs/:org/billing": (c): T.Billing => {
    ownerOnly(c);
    const { plan, status, endsAt } = c.org.info.subscription;
    const monthStart = isoDate(now()).slice(0, 7);
    return {
      plan,
      status,
      endsAt,
      usage: {
        agents: agentCount(c.org),
        agentLimit: c.db.plans.find((p) => p.id === plan)?.agentLimit ?? null,
        ticketsThisMonth: c.org.tickets.filter((t) => isoDate(t.createdAt).startsWith(monthStart)).length,
      },
      paymentMethod: c.org.paymentMethod,
      invoices: c.org.invoices.toSorted((a, b) => b.createdAt - a.createdAt),
    };
  },
  // No checkout page to open: the real one comes from PayMongo, and only its webhook changes the subscription.
  "POST /orgs/:org/billing/subscribe": (c) => (ownerOnly(c), { checkoutUrl: null }),
  "POST /orgs/:org/billing/cancel": (c) => {
    ownerOnly(c);
    c.org.info.subscription.status = "cancelled";
    c.org.info.subscription.endsAt = now() + 30 * DAY;
    audit(c, "Cancelled the subscription", c.org.info.name);
  },

  // Customer portal
  "GET /orgs/:org/public": (c): T.PublicOrganization => {
    const { name, slug, logoUrl, color } = c.org.info;
    return { name, slug, logoUrl, color };
  },
  "GET /orgs/:org/public/article-categories": (c) => c.org.lists["article-categories"],
  "GET /orgs/:org/public/articles": (c) => {
    const words = (c.query.get("q") ?? "").toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const score = (a: T.Article) => words.filter((w) => `${a.title} ${a.body}`.toLowerCase().includes(w)).length;
    const list = readableArticles(c);
    if (!c.query.get("q")) return list;
    return list.filter((a) => score(a) > 0).sort((a, b) => score(b) - score(a));
  },
  "GET /orgs/:org/public/articles/:slug": publicArticle,
  "POST /orgs/:org/public/articles/:slug/feedback": (c) => {
    const found = publicArticle(c);
    if (c.body.helpful) found.helpful += 1;
    else found.notHelpful += 1;
  },
  "POST /orgs/:org/public/join": (c) => {
    const me = signedIn(c);
    if (c.role) return;
    c.org.members.push({ id: me.id, name: me.name, email: me.email, role: "customer", isActive: true, teamIds: [] });
    if (!c.org.lists.contacts.some((x) => x.email === me.email))
      c.org.lists.contacts.push({ id: me.id, name: me.name, email: me.email, phone: "", companyId: null, createdAt: now() });
  },
  "GET /orgs/:org/profile": (c): T.Contact => {
    anyMember(c);
    const me = signedIn(c);
    return c.org.lists.contacts.find((x) => x.email === me.email) ?? { ...person(me), phone: "", companyId: null, createdAt: c.org.createdAt };
  },
  "PATCH /orgs/:org/profile": (c) => {
    anyMember(c);
    const me = signedIn(c);
    me.name = c.body.name;
    const contact = c.org.lists.contacts.find((x) => x.email === me.email);
    if (contact) Object.assign(contact, { name: c.body.name, phone: c.body.phone });
  },

  // Platform admin
  "GET /platform/summary": (c): T.PlatformSummary => {
    platformOnly(c);
    const active = c.db.orgs.filter((o) => o.info.subscription.status === "active" || o.info.subscription.status === "past_due");
    const price = (o: Org) => c.db.plans.find((p) => p.id === o.info.subscription.plan)?.monthlyPrice ?? 0;
    return {
      organizations: c.db.orgs.length,
      activeSubscriptions: active.length,
      monthlyRevenue: active.reduce((sum, o) => sum + price(o), 0),
    };
  },
  "GET /platform/organizations": (c): T.PlatformOrganization[] => {
    platformOnly(c);
    return c.db.orgs.map((o) => ({
      id: o.info.id,
      name: o.info.name,
      slug: o.info.slug,
      plan: o.info.subscription.plan,
      status: o.info.subscription.status,
      agents: agentCount(o),
      ticketsThisMonth: o.tickets.filter((t) => isoDate(t.createdAt).slice(0, 7) === isoDate(now()).slice(0, 7)).length,
      createdAt: o.createdAt,
    }));
  },
  "PATCH /platform/organizations/:id": (c) => {
    platformOnly(c);
    const org = c.db.orgs.find((o) => o.info.id === c.params.id) ?? notFound("company");
    const { subscription } = org.info;
    subscription.status = c.body.suspended ? "suspended" : subscription.plan === "trial" ? "trialing" : "active";
    c.db.platformAudit.unshift({ id: id(), actor: c.me!.name, action: c.body.suspended ? "Suspended a company" : "Reactivated a company", target: org.info.name, createdAt: now() });
  },
  "PATCH /platform/plans/:id": (c) => {
    platformOnly(c);
    const plan = c.db.plans.find((p) => p.id === c.params.id) ?? notFound("plan");
    Object.assign(plan, c.body);
    c.db.platformAudit.unshift({ id: id(), actor: c.me!.name, action: "Changed a plan", target: plan.name, createdAt: now() });
  },
  "GET /platform/invoices": (c) => (platformOnly(c), c.db.orgs.flatMap((o) => o.invoices).sort((a, b) => b.createdAt - a.createdAt)),
  "GET /platform/audit-logs": (c) => (platformOnly(c), paged(c.db.platformAudit, c.query)),
};

const table = Object.entries(routes).map(([key, handler]) => {
  const [method, path] = key.split(" ");
  return { method, parts: path.split("/"), handler };
});

export async function handle(method: Method, url: string, body: unknown): Promise<unknown> {
  await new Promise((done) => setTimeout(done, 120));
  const { pathname, searchParams } = new URL(url, "http://sample");
  const parts = pathname.replace(/^\/api(\/v1)?/, "").split("/").map(decodeURIComponent);
  const route = table.find(
    (r) => r.method === method && r.parts.length === parts.length && r.parts.every((p, i) => p.startsWith(":") || p === parts[i]),
  );
  if (!route) return notFound("page");

  const params = Object.fromEntries(route.parts.flatMap((p, i) => (p.startsWith(":") ? [[p.slice(1), parts[i]]] : [])));
  const data = load();
  const me = data.users.find((u) => u.id === data.sessionUserId) ?? null;
  const org = params.org ? data.orgs.find((o) => o.info.slug === params.org) : undefined;
  if (params.org && !org) return notFound("company");
  const role = org?.members.find((m) => m.id === me?.id && m.isActive)?.role ?? null;

  // A suspended company is read-only for its staff, but requesters can still send tickets.
  const stillAllowed = parts[3] === "billing" || parts[3] === "notifications" || (method === "DELETE" && parts.length === 3);
  if (org?.info.subscription.status === "suspended" && method !== "GET" && role && isStaff(role) && !stillAllowed)
    return fail(403, "subscription_suspended", "This company is suspended, so nothing can be changed. The owner can pay on the Billing page.");

  const plain = body instanceof FormData ? body : structuredClone(body);
  const result = route.handler({ db: data, me, org: org as Org, role, params, query: searchParams, body: plain });
  if (method !== "GET") save();
  return structuredClone(result);
}
