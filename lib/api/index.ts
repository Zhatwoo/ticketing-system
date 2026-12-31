// Every backend call the app makes, in one place. Pages never build a URL themselves.
import { defaultNotifications } from "../rules";
import { http } from "./client";
import type * as T from "./types";

export type * from "./types";
export { ApiError, isMock, refreshQueries } from "./client";

const org = (slug: string) => `/orgs/${encodeURIComponent(slug)}`;
const ticket = (slug: string, number: number) => `${org(slug)}/tickets/${number}`;

/** list, create, update and remove for a simple settings-style list. */
function collection<Item extends { id: string }>(name: string) {
  type Input = Omit<Item, "id">;
  return {
    list: (slug: string) => http.get<Item[]>(`${org(slug)}/${name}`),
    create: (slug: string, input: Input) => http.post<Item>(`${org(slug)}/${name}`, input),
    update: (slug: string, id: string, input: Partial<Input>) =>
      http.patch<Item>(`${org(slug)}/${name}/${encodeURIComponent(id)}`, input),
    remove: (slug: string, id: string) => http.del(`${org(slug)}/${name}/${encodeURIComponent(id)}`),
  };
}

export const api = {
  // Better Auth paths. `next` is where the emailed link returns to.
  auth: {
    signIn: (input: { email: string; password: string }) =>
      http.authChecked<{ twoFactorRedirect?: boolean }>("/sign-in/email", input),
    verifyTwoFactor: (code: string) => http.auth("/two-factor/verify-totp", { code }),
    /** Each backup code works once, for people who lost their phone. */
    verifyBackupCode: (code: string) => http.auth("/two-factor/verify-backup-code", { code }),
    sendMagicLink: (email: string, next: string) => http.authChecked("/sign-in/magic-link", { email, callbackURL: next }),
    signUp: (input: { name: string; email: string; password: string }, next: string) =>
      http.authChecked("/sign-up/email", { ...input, callbackURL: next }),
    signOut: () => http.auth("/sign-out"),
    sendVerificationEmail: (email: string, next: string) =>
      http.authChecked("/send-verification-email", { email, callbackURL: next }),
    requestPasswordReset: (email: string) =>
      http.authChecked("/request-password-reset", { email, redirectTo: "/reset-password" }),
    resetPassword: (token: string, newPassword: string) => http.auth("/reset-password", { token, newPassword }),
    updateProfile: (input: { name: string }) => http.auth("/update-user", input),
    changePassword: (currentPassword: string, newPassword: string) =>
      http.auth("/change-password", { currentPassword, newPassword, revokeOtherSessions: true }),
    enableTwoFactor: (password: string) =>
      http.auth<{ totpURI: string; backupCodes: string[] }>("/two-factor/enable", { password }),
    disableTwoFactor: (password: string) => http.auth("/two-factor/disable", { password }),
    /** Refused while the person owns a company. */
    deleteAccount: (password: string) => http.auth("/delete-user", { password }),
  },

  me: {
    /** The backend may leave out events the person never changed. */
    get: async (): Promise<T.Me> => {
      const me = await http.get<T.Me>("/me");
      return { ...me, notificationPreferences: { ...defaultNotifications(), ...me.notificationPreferences } };
    },
    organizations: () => http.get<T.MyOrganization[]>("/me/organizations"),
    export: () => http.get<object>("/me/export"),
    saveNotificationPreferences: (input: T.NotificationPreferences) =>
      http.put("/me/notification-preferences", input),
  },

  plans: { list: () => http.get<T.Plan[]>("/plans") },

  invitations: {
    // Public: opened from the emailed link.
    preview: (token: string) => http.get<T.InvitationPreview>(`/invitations/${encodeURIComponent(token)}`),
    accept: (token: string) => http.post<{ slug: string }>(`/invitations/${encodeURIComponent(token)}/accept`),
    // Admin side.
    list: (slug: string) => http.get<T.Invitation[]>(`${org(slug)}/invitations`),
    create: (slug: string, input: { email: string; role: T.Role }) =>
      http.post<T.Invitation>(`${org(slug)}/invitations`, input),
    revoke: (slug: string, id: string) => http.del(`${org(slug)}/invitations/${encodeURIComponent(id)}`),
  },

  organizations: {
    create: (input: T.NewOrganization) => http.post<{ slug: string }>("/organizations", input),
    get: (slug: string) => http.get<T.Organization>(org(slug)),
    update: (
      slug: string,
      input: Partial<Pick<T.Organization, "name" | "color" | "timezone" | "supportEmail" | "businessHours" | "logoUrl">>,
    ) => http.patch(org(slug), input),
    transferOwnership: (slug: string, memberId: string) => http.post(`${org(slug)}/transfer-ownership`, { memberId }),
    export: (slug: string) => http.get<object>(`${org(slug)}/export`),
    /** `typed` is what the owner wrote to confirm; the backend compares it with the slug. */
    remove: (slug: string, typed: string) => http.del(org(slug), { slug: typed }),
    customDomain: (slug: string) => http.get<T.CustomDomain>(`${org(slug)}/custom-domain`),
    addCustomDomain: (slug: string, domain: string) => http.put(`${org(slug)}/custom-domain`, { domain }),
    removeCustomDomain: (slug: string) => http.del(`${org(slug)}/custom-domain`),
  },

  members: {
    list: (slug: string) => http.get<T.Member[]>(`${org(slug)}/members`),
    update: (slug: string, id: string, input: { role?: T.Role; isActive?: boolean }) =>
      http.patch(`${org(slug)}/members/${encodeURIComponent(id)}`, input),
  },

  tickets: {
    /** Requesters only ever get their own tickets back. */
    list: (slug: string, filters: T.TicketFilters = {}) =>
      http.get<T.Page<T.Ticket>>(`${org(slug)}/tickets`, filters),
    get: (slug: string, number: number) => http.get<T.TicketDetail>(ticket(slug, number)),
    create: (slug: string, input: T.NewTicket) => http.post<T.Ticket>(`${org(slug)}/tickets`, input),
    update: (slug: string, number: number, changes: T.TicketChanges) => http.patch(ticket(slug, number), changes),
    /** Tickets that may not move to the chosen status are skipped, not failed. */
    updateMany: (slug: string, numbers: number[], changes: T.TicketChanges) =>
      http.post<{ updated: number; skipped: number }>(`${org(slug)}/tickets/bulk`, { numbers, changes }),
    reply: (slug: string, number: number, input: T.NewMessage) =>
      http.post<T.TicketMessage>(`${ticket(slug, number)}/messages`, input),
    link: (slug: string, number: number, other: number) => http.post(`${ticket(slug, number)}/links`, { number: other }),
    unlink: (slug: string, number: number, other: number) => http.del(`${ticket(slug, number)}/links/${other}`),
    merge: (slug: string, number: number, into: number) => http.post(`${ticket(slug, number)}/merge`, { into }),
    // Requester actions. PATCH is for staff only.
    close: (slug: string, number: number) => http.post(`${ticket(slug, number)}/close`),
    reopen: (slug: string, number: number) => http.post(`${ticket(slug, number)}/reopen`),
    rate: (slug: string, number: number, input: { score: number; comment: string }) =>
      http.post(`${ticket(slug, number)}/rating`, input),
  },

  attachments: {
    upload: (slug: string, file: File) => {
      const form = new FormData();
      form.append("file", file);
      return http.post<T.Attachment>(`${org(slug)}/attachments`, form);
    },
  },

  views: collection<T.SavedView>("views"),
  contacts: collection<T.Contact>("contacts"),
  clientCompanies: collection<T.ClientCompany>("client-companies"),
  teams: collection<T.Team>("teams"),
  categories: collection<T.Category>("categories"),
  tags: collection<T.Tag>("tags"),
  customFields: collection<T.CustomField>("custom-fields"),
  cannedReplies: collection<T.CannedReply>("canned-replies"),
  holidays: collection<T.Holiday>("holidays"),
  automationRules: collection<T.AutomationRule>("automation-rules"),
  webhooks: collection<T.Webhook>("webhooks"),
  articles: collection<T.Article>("articles"),
  articleCategories: collection<T.ArticleCategory>("article-categories"),

  apiKeys: {
    list: (slug: string) => http.get<T.ApiKey[]>(`${org(slug)}/api-keys`),
    /** `secret` is only ever returned here. */
    create: (slug: string, name: string) =>
      http.post<T.ApiKey & { secret: string }>(`${org(slug)}/api-keys`, { name }),
    revoke: (slug: string, id: string) => http.del(`${org(slug)}/api-keys/${encodeURIComponent(id)}`),
  },

  settings: {
    sla: (slug: string) => http.get<T.SlaPolicy>(`${org(slug)}/sla-policy`),
    saveSla: (slug: string, input: T.SlaPolicy) => http.put(`${org(slug)}/sla-policy`, input),
    automation: (slug: string) => http.get<T.AutomationSettings>(`${org(slug)}/automation-settings`),
    saveAutomation: (slug: string, input: T.AutomationSettings) =>
      http.put(`${org(slug)}/automation-settings`, input),
    email: (slug: string) => http.get<T.EmailSettings>(`${org(slug)}/email-settings`),
    saveEmail: (slug: string, input: Pick<T.EmailSettings, "signature" | "templates">) =>
      http.put(`${org(slug)}/email-settings`, input),
  },

  auditLogs: (slug: string, cursor?: string) =>
    http.get<T.Page<T.AuditLog>>(`${org(slug)}/audit-logs`, { cursor }),

  notifications: {
    list: (slug: string, cursor?: string) =>
      http.get<T.Page<T.Notification> & { unread: number }>(`${org(slug)}/notifications`, { cursor }),
    /** Without ids, marks everything as read. */
    markRead: (slug: string, ids?: string[]) => http.post(`${org(slug)}/notifications/read`, { ids }),
  },

  reports: {
    dashboard: (slug: string) => http.get<T.Dashboard>(`${org(slug)}/reports/dashboard`),
    /** Dates are YYYY-MM-DD and both ends count. */
    summary: (slug: string, from: string, to: string) =>
      http.get<T.Report>(`${org(slug)}/reports/summary`, { from, to }),
  },

  billing: {
    get: (slug: string) => http.get<T.Billing>(`${org(slug)}/billing`),
    /** Send the owner to `checkoutUrl`. Only the PayMongo webhook changes the subscription. */
    subscribe: (slug: string, input: { plan: T.PlanId; method: T.PaymentMethod }) =>
      http.post<{ checkoutUrl: string | null }>(`${org(slug)}/billing/subscribe`, input),
    cancel: (slug: string) => http.post(`${org(slug)}/billing/cancel`),
  },

  // Customer portal pages that work without signing in.
  portal: {
    organization: (slug: string) => http.get<T.PublicOrganization>(`${org(slug)}/public`),
    articleCategories: (slug: string) => http.get<T.ArticleCategory[]>(`${org(slug)}/public/article-categories`),
    /** Published articles: public ones, plus internal ones for signed-in employees and staff. */
    articles: (slug: string, q?: string) => http.get<T.Article[]>(`${org(slug)}/public/articles`, { q }),
    article: (slug: string, articleSlug: string) =>
      http.get<T.Article>(`${org(slug)}/public/articles/${encodeURIComponent(articleSlug)}`),
    articleFeedback: (slug: string, articleSlug: string, helpful: boolean) =>
      http.post(`${org(slug)}/public/articles/${encodeURIComponent(articleSlug)}/feedback`, { helpful }),
    /** Creates the customer's contact and membership for this company after sign-up. */
    join: (slug: string) => http.post(`${org(slug)}/public/join`),
    profile: (slug: string) => http.get<T.Contact>(`${org(slug)}/profile`),
    saveProfile: (slug: string, input: Pick<T.Contact, "name" | "phone">) =>
      http.patch(`${org(slug)}/profile`, input),
  },

  platform: {
    summary: () => http.get<T.PlatformSummary>("/platform/summary"),
    organizations: () => http.get<T.PlatformOrganization[]>("/platform/organizations"),
    setSuspended: (id: string, suspended: boolean) =>
      http.patch(`/platform/organizations/${encodeURIComponent(id)}`, { suspended }),
    updatePlan: (id: T.PlanId, input: Partial<Pick<T.Plan, "monthlyPrice" | "agentLimit" | "features">>) =>
      http.patch(`/platform/plans/${id}`, input),
    invoices: () => http.get<T.Invoice[]>("/platform/invoices"),
    auditLogs: (cursor?: string) => http.get<T.Page<T.AuditLog>>("/platform/audit-logs", { cursor }),
  },
};
