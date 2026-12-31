import assert from "node:assert/strict";
import { test } from "node:test";
import { pageHelp } from "./help.ts";

test("page help follows the page and the role", () => {
  assert.notEqual(pageHelp("/app/acme/dashboard", "agent"), pageHelp("/app/acme/dashboard", "admin"));
  assert.match(pageHelp("/app/acme/tickets/1042", "agent")!, /internal note/);
  assert.match(pageHelp("/portal/acme/tickets/1042", "customer")!, /rate the help/);
  assert.ok(pageHelp("/portal/acme/kb/reset-password", "visitor"));
  assert.ok(pageHelp("/portal/acme", "visitor"));
  assert.equal(pageHelp("/app/acme/settings/billing", "admin"), undefined);
  assert.equal(pageHelp("/portal/acme/login", "visitor"), undefined);
});
