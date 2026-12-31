import assert from "node:assert/strict";
import { test } from "node:test";
import { toCsv } from "./csv.ts";

test("escapes quotes, commas and line breaks", () => {
  assert.equal(toCsv([['Say "hi"', "a,b", "one\ntwo", "plain"]]), '"Say ""hi""","a,b","one\ntwo",plain');
});

test("stops text from running as a formula, and leaves numbers alone", () => {
  assert.equal(toCsv([["=1+1", "+1", "-1", "@SUM(A1)", "\t=1", -5]]), "'=1+1,'+1,'-1,'@SUM(A1),'\t=1,-5");
  assert.equal(toCsv([['=HYPERLINK("x","y")']]), `"'=HYPERLINK(""x"",""y"")"`);
});

test("missing values are empty and rows end with CRLF", () => {
  assert.equal(toCsv([["a", null], [], ["b", 0]]), "a,\r\n\r\nb,0");
});
