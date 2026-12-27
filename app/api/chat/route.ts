import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { google } from "@ai-sdk/google";
import { getUser } from "../../../lib/auth";
import { openTools, systemPrompt, userTexts } from "../../../lib/genie";
import { replyLanguage } from "../../../lib/language";
import { recentOrders } from "../../../lib/orders";
import { describePastOrders } from "../../../lib/past-orders";
import { withFirstReplyTimeout } from "../../../lib/resilient-model";

export const maxDuration = 60;

export async function POST(request: Request) {
  // set GENIE_DEBUG=1 to print how long each part takes
  const started = Date.now();
  const log = (message: string, extra?: unknown) => {
    if (process.env.GENIE_DEBUG) console.log(`[genie +${Date.now() - started}ms] ${message}`, extra ?? "");
  };

  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const messages: UIMessage[] = Array.isArray(body?.messages) ? body.messages : [];
  if (messages.length === 0) return Response.json({ error: "No messages" }, { status: 400 });

  const token = (request.headers.get("authorization") ?? "").slice(7);
  log("start: " + JSON.stringify(messages.at(-1)?.parts.map((p) => (p.type === "text" ? p.text : p.type))));
  const { client, tools } = await openTools(new URL(request.url).origin, token, messages);
  log("MCP tools ready");

  // remember the user's last orders, so "my usual" works. If this fails, Genie still works.
  const pastOrders = describePastOrders(await recentOrders(user).catch(() => []));

  const result = streamText({
    // if the free AI server goes silent for 12 s, ask once more
    model: withFirstReplyTimeout(google(process.env.GENIE_MODEL ?? "gemini-3.1-flash-lite"), 12_000, log),
    system: systemPrompt(user, replyLanguage(userTexts(messages)), pastOrders),
    messages: await convertToModelMessages(messages),
    tools,
    stopWhen: stepCountIs(8),
    onStepFinish: (step) =>
      log("step finished: " + (step.toolCalls.map((c) => c.toolName).join(", ") || "text answer")),
    onFinish: () => {
      log("finished");
      return client.close();
    },
    onError: ({ error }) => {
      log("ERROR", error);
      return client.close();
    },
    onAbort: () => client.close(),
  });
  // send the token counts with the answer, so the eval script can report usage
  return result.toUIMessageStreamResponse({
    messageMetadata: ({ part }) => (part.type === "finish" ? { usage: part.totalUsage } : undefined),
  });
}