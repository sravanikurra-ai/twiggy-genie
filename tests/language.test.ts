import { test } from "node:test";
import assert from "node:assert/strict";
import { replyLanguage } from "../lib/language";

test("plain English gets English, even with words like me and do", () => {
  for (const text of ["show me veg food under 300", "do you have chicken biryani for me", "I want a dessert", "egg fried rice please"]) {
    assert.equal(replyLanguage([text]), "english", text);
  }
});

test("Hinglish gets Hinglish", () => {
  for (const text of ["mujhe kuch spicy veg khana chahiye", "haan", "kuch accha mangwa do", "jain khana chahiye, gluten free"]) {
    assert.equal(replyLanguage([text]), "hinglish", text);
  }
});

test("Hinglish with everyday verbs and small words is recognised", () => {
  for (const text of ["do chicken biryani order kar do", "biryani ka menu dikhao", "ek paneer biryani bhej do", "kitna time lagega"]) {
    assert.equal(replyLanguage([text]), "hinglish", text);
  }
});

test("English sentences that look a little like Hinglish stay English", () => {
  for (const text of ["do you have chicken biryani", "I want the main course for two", "show me teen friendly food", "can you make it two"]) {
    assert.equal(replyLanguage([text]), "english", text);
  }
});

test("a short reply keeps the language of the message before it", () => {
  assert.equal(replyLanguage(["mujhe biryani chahiye", "yes"]), "hinglish");
  assert.equal(replyLanguage(["show me biryani", "yes"]), "english");
});

test("switching back to a full English message switches the reply language back", () => {
  assert.equal(replyLanguage(["mujhe biryani chahiye", "show me some veg food under 300"]), "english");
});

test("no messages means English", () => {
  assert.equal(replyLanguage([]), "english");
});