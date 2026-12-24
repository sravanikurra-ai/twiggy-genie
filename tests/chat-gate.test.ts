import { test } from "node:test";
import assert from "node:assert/strict";
import type { UIMessage } from "ai";
import { readChat } from "../lib/genie";

const user = (text: string): UIMessage => ({ id: text, role: "user", parts: [{ type: "text", text }] });
const say = (text: string): UIMessage => ({ id: text, role: "assistant", parts: [{ type: "text", text }] });
const bill = (id: string, needsSecondConfirm = false): UIMessage => ({
  id: "bill-" + id,
  role: "assistant",
  parts: [
    {
      type: "dynamic-tool", toolName: "preview_order", toolCallId: id, state: "output-available", input: {},
      output: { structuredContent: { confirmationId: id, needsSecondConfirm } },
    },
  ],
});

test("no bill in the chat means there is nothing to confirm", () => {
  assert.deepEqual(readChat([user("order it")]), { bill: null, yes: 0 });
});

test("a plain yes after a bill counts", () => {
  for (const word of ["yes", "Yes please!", "ok", "go ahead", "haan"]) {
    assert.equal(readChat([bill("B1"), user(word)]).yes, 1, word);
  }
});

test("yes with a change, or a question, does not count", () => {
  for (const text of ["yes but make it two", "yes, and add a drink", "is it spicy?", "no"]) {
    assert.equal(readChat([bill("B1"), user(text)]).yes, 0, text);
  }
});

test("a new bill resets earlier yes answers", () => {
  const chat = readChat([bill("B1"), user("yes"), say("done"), bill("B2")]);
  assert.deepEqual(chat, { bill: { id: "B2", needed: 1 }, yes: 0 });
});

test("a yes before any bill does not count", () => {
  assert.equal(readChat([user("yes"), bill("B1")]).yes, 0);
});

test("a total above 2000 needs two yes answers", () => {
  const chat = readChat([bill("B2", true), user("yes"), say("Sure?"), user("yes")]);
  assert.deepEqual(chat, { bill: { id: "B2", needed: 2 }, yes: 2 });
});