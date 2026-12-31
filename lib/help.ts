// The "how to use this page" strip at the top of each signed-in page, by role.
import type { Role } from "./api/types.ts";

export type Viewer = Role | "visitor" | "platform";
type Help = Partial<Record<Viewer, string>>;

const staff = (text: string): Help => ({ owner: text, admin: text, agent: text });
const admins = (text: string): Help => ({ owner: text, admin: text });
const requesters = (text: string): Help => ({ visitor: text, customer: text, employee: text, owner: text, admin: text, agent: text });
const signedIn = (text: string): Help => ({ customer: text, employee: text, owner: text, admin: text, agent: text });

// Keys are paths without the company slug. ":n" is a ticket number, ":slug" an article.
const pages: Record<string, Help> = {
  "/app/dashboard": {
    ...admins("Check the numbers to see what needs attention, such as overdue or unassigned tickets. Select a number to open that list, or create a new ticket."),
    agent: "Start here each day. See the tickets assigned to you, open the most urgent one first, and check for overdue or unassigned tickets.",
  },
  "/app/tickets": staff("Use the views, search and filters to find a ticket, then select its subject to open it. Tick several tickets to change them together."),
  "/app/tickets/new": staff("Use this when someone calls, writes or asks in person. Enter their email, a subject and what they need, then create the ticket."),
  "/app/tickets/:n": staff("Reply to the requester, or add an internal note that only staff can see. Change the status, priority and assignee as you work, and mark it Resolved when done."),
  "/app/customers": staff("Search for a person or company. Add a contact so their tickets and details stay together."),
  "/app/knowledge-base": staff("Write articles that answer common questions. Save a draft while you work, then publish it when it is ready for people to read."),
  "/app/reports": staff("Choose the dates to see how many tickets came in and how fast they were answered and resolved. You can download the numbers as CSV."),
  "/app/notifications": staff("Select a notification to go to its ticket. Mark them as read when you are done."),
  "/app/account": staff("Change your name and password, turn on two-factor login, and choose which notifications you get. You can also download your data."),
  "/app/settings/general": admins("Set your company details, portal color, business hours and holidays. Save each section after you change it."),
  "/app/settings/members": {
    owner: "Invite people and choose their role. Change a role or deactivate someone who has left. Only you can transfer ownership.",
    admin: "Invite people and choose their role. Change a role or deactivate someone who has left.",
  },
  "/app/settings/teams": admins("Create a team for each kind of work, such as IT or HR, then add its agents."),
  "/app/settings/ticketing": admins("Set up the categories, tags, extra fields and saved replies that people use when they send and answer tickets."),
  "/app/settings/sla": admins("Set how long a first response and a resolution may take for each priority, then save. Time counts only during business hours."),
  "/app/settings/automations": admins("Choose how new tickets are assigned and when resolved tickets close. Add rules to sort new tickets for you."),
  "/app/settings/email": admins("Forward your support email so messages become tickets. You can also edit your signature and the emails that are sent out."),
  "/app/settings/integrations": admins("Create API keys and webhooks to connect other tools. Copy a new key right away, because it is shown only once."),
  "/app/settings/audit-log": admins("See who changed what and when, newest first. Nothing here can be edited."),
  "/app/settings/billing": { owner: "See your plan and invoices, change the plan or payment method, or cancel the subscription." },

  "/portal": requesters("Search the help articles first. If you do not find an answer, send a request and we will reply in your ticket."),
  "/portal/kb": requesters("Type a few words about your problem, then open the article that matches. If none helps, send a request."),
  "/portal/kb/:slug": requesters("Read the article and tell us if it helped. If it did not, send a request."),
  "/portal/tickets": signedIn("These are the requests you sent. Open one to read the replies or to answer."),
  "/portal/tickets/new": signedIn("Say what is wrong in a short subject, then add the details and any files that help. You will see our replies in My tickets."),
  "/portal/tickets/:n": signedIn("Read the replies and answer below. When your problem is solved, close the ticket and rate the help you got."),
  "/portal/profile": signedIn("Keep your name and phone number up to date so we can reach you. You can also download your data here."),

  "/platform": { platform: "See how SISTEAM is doing across all companies, such as how many are active, on trial or behind on payment." },
  "/platform/organizations": { platform: "Find a company, check its plan and usage, and suspend or reactivate it." },
  "/platform/plans": { platform: "Change the price, agent limit and features of a plan. Changes apply to every company on it as soon as you save." },
  "/platform/invoices": { platform: "Check which companies have paid and which payments failed." },
  "/platform/audit-log": { platform: "See everything SISTEAM staff changed on the platform, newest first." },
};

export function pageHelp(pathname: string, viewer: Viewer): string | undefined {
  const key = pathname
    .replace(/^\/(app|portal)\/[^/]+/, "/$1")
    .replace(/\/tickets\/\d+$/, "/tickets/:n")
    .replace(/^\/portal\/kb\/[^/]+$/, "/portal/kb/:slug");
  return pages[key]?.[viewer];
}
