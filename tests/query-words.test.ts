import { test } from "node:test";
import assert from "node:assert/strict";
import { dishWords } from "../lib/query-words";

test("dish names are kept, in lower case", () => {
  assert.deepEqual(dishWords("Chicken Biryani"), ["chicken", "biryani"]);
});

test("a plural s is dropped so biryanis matches biryani", () => {
  assert.deepEqual(dishWords("paneer biryanis"), ["paneer", "biryani"]);
});

test("diet and filler words are ignored, in English and Hinglish", () => {
  assert.deepEqual(dishWords("jain khana"), []);
  assert.deepEqual(dishWords("veg food, gluten free please"), []);
  assert.deepEqual(dishWords("kuch spicy veg biryani"), ["biryani"]);
});

test("short words and punctuation are handled", () => {
  assert.deepEqual(dishWords("  egg-fried   rice!! "), ["egg", "fried", "rice"]);
  assert.deepEqual(dishWords(""), []);
});