import { test } from "node:test";
import assert from "node:assert/strict";
import { checkProfile } from "../lib/profile";

const good = { diet: "veg", city: "Pune", allergens: ["peanut"], budget: 500, address: "12 MG Road" };

test("a correct profile has no problem", () => {
  assert.equal(checkProfile(good), null);
});

test("optional fields may be missing", () => {
  assert.equal(checkProfile({ diet: "jain", city: "Delhi", allergens: [] }), null);
});

test("bad values are rejected", () => {
  assert.ok(checkProfile(null));
  assert.ok(checkProfile({ ...good, diet: "vegan" }));
  assert.ok(checkProfile({ ...good, city: "London" }));
  assert.ok(checkProfile({ ...good, allergens: ["gold"] }));
  assert.ok(checkProfile({ ...good, allergens: "peanut" }));
  assert.ok(checkProfile({ ...good, budget: -5 }));
  assert.ok(checkProfile({ ...good, budget: 10.5 }));
  assert.ok(checkProfile({ ...good, address: "x".repeat(201) }));
});