import assert from "node:assert/strict";
import { test } from "node:test";
import { parseFilters, parseTicketNumber, toQuery } from "./filters.ts";

const parse = (query: string) => parseFilters(new URLSearchParams(query));

test("an empty address means unresolved, and stays empty", () => {
  assert.equal(parse("").status, "unresolved");
  assert.equal(toQuery(parse("")), "");
});

test("all statuses needs its own word in the address", () => {
  assert.equal(parse("status=all").status, undefined);
  assert.equal(toQuery({}), "status=all");
});

test("every filter survives the way to the address and back", () => {
  const filters = {
    q: "unresolved & open?",
    status: "on_hold",
    priority: "urgent",
    assignee: "me",
    teamId: "team-it",
    categoryId: "cat-1",
    tag: "new hire",
    requesterId: "u-1",
    overdue: "1",
  } as const;
  assert.deepEqual(parse(toQuery(filters)), filters);
  assert.equal(parse(toQuery({ status: "unresolved", q: "unresolved" })).q, "unresolved");
});

test("made-up values are dropped", () => {
  assert.equal(toQuery(parse("status=burning&priority=huge&overdue=yes&q=%20&cursor=25")), "");
});

test("the order of the address does not matter", () => {
  assert.equal(toQuery(parse("tag=vpn&priority=low")), toQuery(parse("priority=low&tag=vpn")));
});

test("ticket numbers", () => {
  assert.equal(parseTicketNumber(" #1002 "), 1002);
  assert.equal(parseTicketNumber("1002"), 1002);
  for (const bad of ["", "#", "0", "12a", "-5", "1.5"]) assert.equal(parseTicketNumber(bad), null);
});
