import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { google } from "@ai-sdk/google";
import { getUser } from "../../../lib/auth";
import { openTools, systemPrompt } from "../../../lib/genie";

export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getUser(request);
  if (!user) return Response.json({ error: "Bad token" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const messages: UIMessage[] = Array.isArray(body?.messages) ? body.messages : [];
  if (messages.length === 0) return Response.json({ error: "No messages" }, { status: 400 });

  const token = (request.headers.get("authorization") ?? "").slice(7);
  const { client, tools } = await openTools(new URL(request.url).origin, token, messages);

  const result = streamText({
    model: google(process.env.GENIE_MODEL ?? "gemini-3.1-flash-lite"),
    system: systemPrompt(user),
    messages: await convertToModelMessages(messages),
    tools,
    stopWhen: stepCountIs(8),
    onFinish: () => client.close(),
    onError: () => client.close(),
    onAbort: () => client.close(),
  });
  return result.toUIMessageStreamResponse();
}