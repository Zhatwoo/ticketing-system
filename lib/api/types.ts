// Shapes the API sends and accepts. Every time is in unix seconds, like the D1 schema.

export type Role = "owner" | "admin" | "agent" | "employee" | "customer";
export type TicketStatus = "new" | "open" | "pending" | "on_hold" | "resolved" | "closed";
export type Priority = "low" | "normal" | "high" | "urgent";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "suspended" | "cancelled";
export type PlanId = "trial" | "starter" | "pro" | "business";
export type Feature =
  | "sla"
  | "automation"
  | "reports"
  | "custom_fields"
  | "api"
  | "webhooks"
  | "custom_domain"
  | "audit_log";

export type Page<T> = { items: T[]; nextCursor: string | null };

export type NotificationEvent =
  | "new_ticket"
  | "assigned"
  | "requester_reply"
  | "mention"
  | "sla_warning"
  | "agent_reply"
  | "resolved";
export type NotificationPreferences = Record<NotificationEvent, { inApp: boolean; email: boolean }>;

export type Me = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  isPlatformAdmin: boolean;
  notificationPreferences: NotificationPreferences;
};

export type MyOrganization = { slug: string; name: string; role: Role; openTickets: number };

export type BusinessDay = {
  /** 0 is Sunday. */
  day: number;
  isOpen: boolean;
  opensAt: string;
  closesAt: string;
};

export type Organization = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  color: string;
  timezone: string;
  supportEmail: string;
  businessHours: BusinessDay[];
  subscription: {
    status: SubscriptionStatus;
    plan: PlanId;
    /** End of the trial, grace period or paid period. */
    endsAt: number | null;
  };
  features: Feature[];
  /** The signed-in user's own role here. */
  role: Role;
};

/** A company's own web address. It sends visitors to their portal. */
export type CustomDomain = {
  /** False until the server is connected to Cloudflare. */
  isAvailable: boolean;
  domain: string | null;
  /** Where the domain's CNAME record has to point. */
  target: string;
  isActive: boolean;
};

/** What a visitor who is not signed in may see of a company. */
export type PublicOrganization = Pick<Organization, "name" | "slug" | "logoUrl" | "color">;

export type NewOrganization = {
  name: string;
  slug: string;
  timezone: string;
  supportEmail: string;
  businessHours: BusinessDay[];
  invites: { email: string; role: Role }[];
};

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  teamIds: string[];
};

export type Invitation = { id: string; email: string; role: Role; expiresAt: number };
export type InvitationPreview = {
  organizationName: string;
  invitedBy: string;
  email: string;
  role: Role;
  expiresAt: number;
};

export type Attachment = {
  id: string;
  fileName: string;
  size: number;
  contentType: string;
  url: string;
};

export type Person = { id: string; name: string; email: string };

export type Ticket = {
  id: string;
  number: number;
  subject: string;
  status: TicketStatus;
  priority: Priority;
  channel: "portal" | "email" | "agent";
  requester: Person;
  assignee: Person | null;
  teamId: string | null;
  categoryId: string | null;
  tags: string[];
  /** Answers by custom field id. */
  customFields: Record<string, string>;
  firstResponseDueAt: number | null;
  resolutionDueAt: number | null;
  firstRespondedAt: number | null;
  resolvedAt: number | null;
  createdAt: number;
  updatedAt: number;
};

export type TicketMessage = {
  id: string;
  author: Person;
  fromRequester: boolean;
  body: string;
  isInternal: boolean;
  attachments: Attachment[];
  createdAt: number;
};

export type TicketEvent = { id: string; actor: string; text: string; createdAt: number };

export type LinkedTicket = Pick<Ticket, "number" | "subject" | "status">;

export type TicketDetail = Ticket & {
  messages: TicketMessage[];
  /** Empty for requesters. */
  events: TicketEvent[];
  linked: LinkedTicket[];
  /** Set when this ticket was merged into another one. */
  mergedInto: number | null;
  rating: { score: number; comment: string } | null;
  /** Names of other agents who have this ticket open now. */
  viewers: string[];
};

export type TicketFilters = {
  q?: string;
  status?: TicketStatus | "unresolved";
  priority?: Priority;
  /** A member id, "me" or "none". */
  assignee?: string;
  teamId?: string;
  categoryId?: string;
  tag?: string;
  requesterId?: string;
  overdue?: "1";
  cursor?: string;
};

export type NewTicket = {
  subject: string;
  description: string;
  /** Staff only: creates the ticket for this contact. */
  requesterEmail?: string;
  categoryId?: string | null;
  priority?: Priority;
  assigneeId?: string | null;
  tags?: string[];
  customFields?: Record<string, string>;
  attachmentIds: string[];
  /** Links the new ticket to a closed one. */
  followUpTo?: number;
};

export type TicketChanges = Partial<{
  status: TicketStatus;
  priority: Priority;
  assigneeId: string | null;
  teamId: string | null;
  categoryId: string | null;
  tags: string[];
  customFields: Record<string, string>;
}>;

export type NewMessage = { body: string; isInternal: boolean; attachmentIds: string[] };

export type SavedView = { id: string; name: string; filters: TicketFilters };

export type Contact = {
  id: string;
  name: string;
  email: string;
  phone: string;
  companyId: string | null;
  createdAt: number;
};
export type ClientCompany = { id: string; name: string; domain: string };

export type Team = { id: string; name: string; description: string; memberIds: string[] };
export type Category = { id: string; name: string; teamId: string | null };
export type Tag = { id: string; name: string };
export type CustomField = {
  id: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  options: string[];
  required: boolean;
};
/** A canned reply that also changes the ticket is a macro. */
export type CannedReply = {
  id: string;
  name: string;
  body: string;
  setStatus: TicketStatus | null;
  setPriority: Priority | null;
};
export type Holiday = { id: string; name: string; date: string };

export type SlaPolicy = {
  /** Targets in business minutes. */
  targets: Record<Priority, { firstResponse: number; resolution: number }>;
  warnAtPercent: number;
  escalateToAdmins: boolean;
};

export type RuleField = "category" | "priority" | "channel" | "subject" | "requester_email";
export type RuleActionType = "set_category" | "set_priority" | "set_team" | "set_assignee" | "add_tag";
export type AutomationRule = {
  id: string;
  name: string;
  isActive: boolean;
  conditions: { field: RuleField; operator: "is" | "contains"; value: string }[];
  actions: { type: RuleActionType; value: string }[];
};
export type AutomationSettings = {
  assignment: "off" | "round_robin" | "load_based";
  autoCloseDays: number;
};

export type EmailSettings = {
  inboundAddress: string;
  forwardingVerified: boolean;
  signature: string;
  templates: { id: string; name: string; subject: string; body: string }[];
};

export type ApiKey = { id: string; name: string; prefix: string; createdAt: number; lastUsedAt: number | null };
export type Webhook = { id: string; url: string; events: string[]; isActive: boolean };

export type ArticleCategory = { id: string; name: string };
export type Article = {
  id: string;
  slug: string;
  title: string;
  body: string;
  categoryId: string | null;
  status: "draft" | "published";
  visibility: "public" | "internal";
  helpful: number;
  notHelpful: number;
  updatedAt: number;
};

export type Notification = {
  id: string;
  text: string;
  ticketNumber: number | null;
  isRead: boolean;
  createdAt: number;
};

export type Dashboard = {
  open: number;
  overdue: number;
  unassigned: number;
  perDay: { date: string; count: number }[];
  sla: { onTrack: number; atRisk: number; breached: number };
  mine: Ticket[];
};

export type Report = {
  created: number;
  resolved: number;
  /** Medians in business minutes, null when there is nothing to measure. */
  firstResponseMinutes: number | null;
  resolutionMinutes: number | null;
  /** 0 to 100, null when there is nothing to measure. */
  slaCompliance: number | null;
  csat: { average: number | null; responses: number };
  perDay: { date: string; created: number; resolved: number }[];
  byCategory: { name: string; count: number }[];
  agents: { id: string; name: string; resolved: number; firstResponseMinutes: number | null; csat: number | null }[];
};

export type AuditLog = {
  id: string;
  actor: string;
  action: string;
  target: string;
  createdAt: number;
};

export type Plan = {
  id: PlanId;
  name: string;
  /** In centavos. Null until a price is set. */
  monthlyPrice: number | null;
  /** Null means no limit. */
  agentLimit: number | null;
  description: string;
  features: Feature[];
};

export type PaymentMethod = "card" | "maya" | "gcash";
export type Invoice = {
  id: string;
  organizationName: string;
  plan: PlanId;
  amount: number;
  method: PaymentMethod;
  status: "paid" | "failed" | "open";
  createdAt: number;
  receiptUrl: string | null;
};
export type Billing = {
  plan: PlanId;
  status: SubscriptionStatus;
  endsAt: number | null;
  usage: { agents: number; agentLimit: number | null; ticketsThisMonth: number };
  paymentMethod: { type: PaymentMethod; label: string } | null;
  invoices: Invoice[];
};

export type PlatformSummary = { organizations: number; activeSubscriptions: number; monthlyRevenue: number };
export type PlatformOrganization = {
  id: string;
  name: string;
  slug: string;
  plan: PlanId;
  status: SubscriptionStatus;
  agents: number;
  ticketsThisMonth: number;
  createdAt: number;
};
