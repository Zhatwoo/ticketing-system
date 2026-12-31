import assert from "node:assert/strict";
import { test } from "node:test";
import { toCentavos, toPesos } from "./pesos.ts";

test("pesos become exact centavos", () => {
  assert.equal(toCentavos("999"), 99_900);
  assert.equal(toCentavos("1,234.5"), 123_450);
  // 1.15 * 100 and 1130.01 * 100 are off in floating point.
  assert.equal(toCentavos("1.15"), 115);
  assert.equal(toCentavos("1130.01"), 113_001);
  assert.equal(toCentavos("0"), 0);
});

test("empty means no price, not zero", () => {
  assert.equal(toCentavos(" "), null);
  assert.equal(toPesos(null), "");
});

test("every amount survives the way to the text box and back", () => {
  for (let c = 0; c < 300_000; c += 7) assert.equal(toCentavos(toPesos(c)), c);
});
