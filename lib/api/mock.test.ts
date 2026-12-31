// The access rules the real backend must also keep.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { ApiError, Method } from "./client.ts";
import { handle, resetSampleData } from "./mock.ts";
import type { Page, Ticket, TicketDetail } from "./types.ts";

const v1 = "/api/v1/orgs";
const call = <T = unknown>(method: Method, url: string, body?: unknown) => handle(method, url, body) as Promise<T>;
const signIn = (email: string) => call("POST", "/api/auth/sign-in/email", { email, password: "any" });
const fails = (promise: Promise<unknown>, statusCode: number) =>
  assert.rejects(promise, (e: ApiError) => (assert.equal(e.statusCode, statusCode, e.message), true));

beforeEach(resetSampleData);

test("visitors and other companies cannot read tickets", async () => {
  await fails(call("GET", `${v1}/acme/tickets`), 401);
  await signIn("tess@luntian.example");
  await fails(call("GET", `${v1}/acme/tickets`), 404);
  await fails(call("GET", `${v1}/acme/tickets/1`), 404);
  await fails(call("GET", "/api/v1/platform/organizations"), 403);
});

test("a customer sees only their own tickets and no internal notes", async () => {
  await signIn("maria@acme.example");
  const all = await call<Page<Ticket>>("GET", `${v1}/acme/tickets`);
  const other = all.items.find((t) => t.requester.email !== "liza@customer.example")!;
  const own = all.items.find((t) => t.requester.email === "liza@customer.example")!;
  await call("POST", `${v1}/acme/tickets/${own.number}/messages`, { body: "Only for staff", isInternal: true });

  await call("POST", "/api/auth/sign-out", {});
  await signIn("liza@customer.example");
  const mine = await call<Page<Ticket>>("GET", `${v1}/acme/tickets`);
  assert.ok(mine.items.length > 0);
  assert.ok(mine.items.every((t) => t.requester.email === "liza@customer.example"));
  await fails(call("GET", `${v1}/acme/tickets/${other.number}`), 404);
  const detail = await call<TicketDetail>("GET", `${v1}/acme/tickets/${own.number}`);
  assert.ok(detail.messages.every((m) => !m.isInternal));
  await fails(call("PATCH", `${v1}/acme/tickets/${own.number}`, { priority: "urgent" }), 403);
  await fails(call("POST", `${v1}/acme/tickets/${own.number}/messages`, { body: "x", isInternal: true }), 403);
});

test("settings are for admins and billing changes for the owner", async () => {
  await signIn("carla@acme.example");
  await fails(call("PATCH", `${v1}/acme`, { name: "Mine" }), 403);
  await call("POST", "/api/auth/sign-out", {});
  await signIn("joel@acme.example");
  await fails(call("POST", `${v1}/acme/billing/subscribe`, { plan: "pro", method: "card" }), 403);
});
