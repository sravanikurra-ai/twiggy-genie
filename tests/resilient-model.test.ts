import { test } from "node:test";
import assert from "node:assert/strict";
import { streamText } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { withFirstReplyTimeout } from "../lib/resilient-model";

const usage = {
  inputTokens: { total: 5, noCache: 5, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 2, text: 2, reasoning: 0 },
};
const finish = { type: "finish" as const, finishReason: { unified: "stop" as const, raw: "stop" }, usage };

// a model that answers "hello"
const good = () => ({
  stream: new ReadableStream({
    start(c) {
      c.enqueue({ type: "stream-start", warnings: [] });
      c.enqueue({ type: "text-start", id: "t" });
      c.enqueue({ type: "text-delta", id: "t", delta: "hello" });
      c.enqueue({ type: "text-end", id: "t" });
      c.enqueue(finish);
      c.close();
    },
  }),
});
// a model that ends its turn without saying anything
const empty = () => ({
  stream: new ReadableStream({
    start(c) {
      c.enqueue({ type: "stream-start", warnings: [] });
      c.enqueue(finish);
      c.close();
    },
  }),
});
// a model that never answers (until we give up)
const hang = (options: { abortSignal?: AbortSignal }) =>
  new Promise<never>((_, reject) => options.abortSignal?.addEventListener("abort", () => reject(new Error("aborted"))));

// runs the wrapped model; returns the text and how many times the model was called
async function run(...behaviours: Array<(options: { abortSignal?: AbortSignal }) => unknown>) {
  let calls = 0;
  const raw = new MockLanguageModelV4({
    doStream: (async (options: { abortSignal?: AbortSignal }) =>
      behaviours[Math.min(calls++, behaviours.length - 1)](options)) as never,
  });
  const result = streamText({ model: withFirstReplyTimeout(raw, 200), prompt: "hi", maxRetries: 0 });
  return { text: Promise.resolve(result.text), calls: () => calls };
}

test("a normal answer passes straight through", async () => {
  const r = await run(good);
  assert.equal(await r.text, "hello");
  assert.equal(r.calls(), 1);
});

test("a model that stays silent is asked again once", async () => {
  const r = await run(hang, good);
  assert.equal(await r.text, "hello");
  assert.equal(r.calls(), 2);
});

test("an empty answer is asked again once", async () => {
  const r = await run(empty, good);
  assert.equal(await r.text, "hello");
  assert.equal(r.calls(), 2);
});

test("after two silent tries it fails instead of hanging", async () => {
  const r = await run(hang);
  await assert.rejects(r.text);
  assert.equal(r.calls(), 2);
});

test("after two empty answers it fails instead of showing nothing", async () => {
  const r = await run(empty);
  await assert.rejects(r.text);
  assert.equal(r.calls(), 2);
});

test("other errors are not retried here", async () => {
  const r = await run(async () => {
    throw new Error("400 bad request");
  });
  await assert.rejects(r.text);
  assert.equal(r.calls(), 1);
});