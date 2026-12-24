import { test } from "node:test";
import assert from "node:assert/strict";
import { isSafe } from "../lib/guardrails";

const dish = (changes = {}) => ({ veg_type: "veg", jain_friendly: true, allergens: [] as string[], ...changes });

test("a dish with the user's allergen is never safe, whatever the diet", () => {
  for (const diet of ["veg", "jain", "eggetarian", "nonveg"]) {
    assert.equal(isSafe(dish({ allergens: ["peanut"] }), { diet, allergens: ["peanut"] }), false);
  }
});

test("other allergens do not block a dish", () => {
  assert.equal(isSafe(dish({ allergens: ["dairy"] }), { diet: "veg", allergens: ["peanut"] }), true);
});

test("veg users get only veg dishes", () => {
  assert.equal(isSafe(dish(), { diet: "veg", allergens: [] }), true);
  assert.equal(isSafe(dish({ veg_type: "egg" }), { diet: "veg", allergens: [] }), false);
  assert.equal(isSafe(dish({ veg_type: "nonveg" }), { diet: "veg", allergens: [] }), false);
});

test("jain users need a veg dish that is jain friendly", () => {
  assert.equal(isSafe(dish(), { diet: "jain", allergens: [] }), true);
  assert.equal(isSafe(dish({ jain_friendly: false }), { diet: "jain", allergens: [] }), false);
  assert.equal(isSafe(dish({ veg_type: "egg" }), { diet: "jain", allergens: [] }), false);
});

test("eggetarians may eat egg but not meat", () => {
  assert.equal(isSafe(dish({ veg_type: "egg" }), { diet: "eggetarian", allergens: [] }), true);
  assert.equal(isSafe(dish({ veg_type: "nonveg" }), { diet: "eggetarian", allergens: [] }), false);
});

test("non-veg users may eat anything they are not allergic to", () => {
  for (const veg_type of ["veg", "egg", "nonveg"]) {
    assert.equal(isSafe(dish({ veg_type }), { diet: "nonveg", allergens: [] }), true);
  }
});