import { test } from "node:test";
import assert from "node:assert/strict";
import { status, violations, withinHours } from "../lib/guard";

const dish = { veg_type: "veg", jain_friendly: false, allergens: ["peanut"] };
test("allergen and diet are blocked", () => {
  assert.equal(violations({ diet: "veg", allergens: ["peanut"] }, dish).length, 1);
  assert.equal(violations({ diet: "jain", allergens: [] }, dish).length, 1);
  assert.equal(violations({ diet: "veg", allergens: [] }, { ...dish, veg_type: "egg" }).length, 1);
});
test("hours cross midnight in IST", () => {
  assert.equal(withinHours("18:00-02:00", new Date("2026-12-21T19:00:00Z")), true); // 00:30 IST
  assert.equal(withinHours("10:00-23:00", new Date("2026-12-21T19:00:00Z")), false);
});
test("lifecycle", () => {
  const t = new Date(0);
  assert.equal(status(t, null, new Date(3 * 60000)), "PREPARING");
  assert.equal(status(t, null, new Date(9 * 60000)), "DELIVERED");
});
