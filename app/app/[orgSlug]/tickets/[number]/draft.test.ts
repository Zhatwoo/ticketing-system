import assert from "node:assert/strict";
import { test } from "node:test";
import { addText, matchPeople, mentionAt, movesAfterReply, parseDraft } from "./draft.ts";

test("a missing or damaged draft gives an empty one", () => {
  const empty = { mode: "reply", reply: "", note: "" };
  for (const saved of [null, "", "{", "null", "5", '"text"', '{"mode":"x","reply":3}']) assert.deepEqual(parseDraft(saved), empty);
});

test("a saved draft comes back as it was", () => {
  const draft = { mode: "note", reply: "Hi Ana,\n", note: "ask @Ben Torres" } as const;
  assert.deepEqual(parseDraft(JSON.stringify(draft)), draft);
});

test("a canned reply never replaces what was written", () => {
  assert.equal(addText("  ", "Hello"), "Hello");
  assert.equal(addText("Hi Ana,\n", "Hello"), "Hi Ana,\n\nHello");
});

test("moves offered after a reply", () => {
  const ids = (status: Parameters<typeof movesAfterReply>[0]) => movesAfterReply(status).map((s) => s.id);
  assert.deepEqual(ids("new"), ["pending", "on_hold", "resolved"]);
  assert.deepEqual(ids("open"), ["pending", "on_hold", "resolved"]);
  assert.deepEqual(ids("pending"), ["open"]);
  assert.deepEqual(ids("resolved"), ["open"]);
  assert.deepEqual(ids("closed"), []);
});

test("finds the mention being typed", () => {
  assert.deepEqual(mentionAt("ask @Be", 7), { start: 4, query: "Be" });
  assert.deepEqual(mentionAt("@", 1), { start: 0, query: "" });
  assert.deepEqual(mentionAt("@Ben To and more", 7), { start: 0, query: "Ben To" });
  assert.equal(mentionAt("mail ana@acme.example", 21), null);
  assert.equal(mentionAt("@Ben\nnext", 9), null);
});

test("matches people by any part of the name, and stops once the name is complete", () => {
  const people = [{ name: "Ben Torres" }, { name: "Carla Lim" }];
  assert.deepEqual(matchPeople(people, "to"), [people[0]]);
  assert.deepEqual(matchPeople(people, "carla l"), [people[1]]);
  assert.deepEqual(matchPeople(people, "Carla Lim"), []);
  assert.deepEqual(matchPeople(people, "Carla Lim "), []);
  assert.equal(matchPeople(people, "").length, 2);
});
