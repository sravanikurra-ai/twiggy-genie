import { wrapLanguageModel } from "ai";

type Model = Parameters<typeof wrapLanguageModel>[0]["model"];

// The model ended its turn without saying anything.
class EmptyReply extends Error {}

// Waits until the model sends its first real output. "stream-start" and
// "response-metadata" are only greetings, so they do not count.
async function waitForFirstContent<P extends { type: string }>(stream: ReadableStream<P>) {
  const reader = stream.getReader();
  const early: P[] = [];
  let gotContent = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    early.push(value);
    if (value.type === "finish") break; // finished with nothing before it
    if (value.type !== "stream-start" && value.type !== "response-metadata") {
      gotContent = true;
      break;
    }
  }
  if (!gotContent) {
    await reader.cancel().catch(() => {});
    throw new EmptyReply();
  }
  // give back an identical stream: what we already read, then the rest
  return new ReadableStream<P>({
    start(controller) {
      for (const part of early) controller.enqueue(part);
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
}

// Free AI servers sometimes go silent, or end a turn with an empty answer.
// In both cases we ask once more. Other errors are passed on unchanged.
export function withFirstReplyTimeout(model: Model, ms: number, log?: (message: string) => void) {
  return wrapLanguageModel({
    model,
    middleware: {
      specificationVersion: "v4",
      wrapStream: async ({ model: inner, params }) => {
        for (let attempt = 1; ; attempt++) {
          const stop = new AbortController();
          const timer = setTimeout(() => stop.abort(), ms);
          const signal = params.abortSignal ? AbortSignal.any([params.abortSignal, stop.signal]) : stop.signal;
          try {
            const result = await inner.doStream({ ...params, abortSignal: signal });
            const stream = await waitForFirstContent(result.stream);
            clearTimeout(timer);
            return { ...result, stream };
          } catch (error) {
            clearTimeout(timer);
            const silent = stop.signal.aborted && !params.abortSignal?.aborted;
            const empty = error instanceof EmptyReply;
            if (!silent && !empty) throw error;
            log?.(silent ? `model silent for ${ms / 1000} s (try ${attempt}/2)` : `model gave an empty answer (try ${attempt}/2)`);
            if (attempt >= 2)
              throw new Error(silent ? `The model did not answer within ${ms / 1000} s` : "The model gave an empty answer");
          }
        }
      },
    },
  });
}