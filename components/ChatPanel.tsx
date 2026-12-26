"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolOrDynamicToolName, isToolUIPart, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import FormattedText from "./FormattedText";

// true when Genie has just shown a bill and is waiting for yes or no
function waitingForYes(messages: UIMessage[]) {
  const last = messages[messages.length - 1];
  if (!last || last.role !== "assistant") return false;
  return last.parts.some(
    (part) =>
      isToolUIPart(part) &&
      getToolOrDynamicToolName(part) === "preview_order" &&
      part.state === "output-available" &&
      !(part.output as { isError?: boolean } | undefined)?.isError
  );
}

// friendly names for the tool chips; the exact tool name is shown next to them
const TOOL_LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Reading the menu",
  add_to_cart: "Updating the basket",
  view_cart: "Checking the basket",
  preview_order: "Preparing the bill",
  place_order: "Placing the order",
  track_order: "Checking the order",
  cancel_order: "Cancelling the order",
};

export default function ChatPanel({ token, onDone }: { token: string; onDone: () => void }) {
  // the chat sends our ticket with every message
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat", headers: { Authorization: `Bearer ${token}` } }),
    [token]
  );
  const { messages, sendMessage, status, error } = useChat({ transport });
  const [text, setText] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  // when Genie finishes, tell the page so the basket reloads
  useEffect(() => {
    if (status === "ready") onDone();
  }, [status, onDone]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  function send(message: string) {
    if (!message.trim() || busy) return;
    sendMessage({ text: message });
    setText("");
  }

  return (
    <section className="card chat">
      <div className="messages">
        {messages.length === 0 && (
          <p className="muted">Try: “order something spicy under ₹300, no peanuts”.</p>
        )}
        {messages.map((message) => (
          <div key={message.id} className={`bubble ${message.role}`}>
            {message.parts.map((part, i) => {
              if (part.type === "text") return <p key={i}><FormattedText text={part.text} /></p>;
              if (isToolUIPart(part)) {
                // a tool can finish and still say "no" (for example a blocked allergen)
                const refused =
                  part.state === "output-available" && (part.output as { isError?: boolean } | undefined)?.isError === true;
                const label = refused
                  ? "blocked"
                  : part.state === "output-available"
                    ? "done"
                    : part.state === "output-error"
                      ? "error"
                      : "working";
                const name = getToolOrDynamicToolName(part);
                return (
                  <span key={i} className={`tool ${label}`} title={name}>
                    🔧 {TOOL_LABELS[name] ?? name} · {label}
                    <span className="toolname">{name}</span>
                  </span>
                );
              }
              return null;
            })}
          </div>
        ))}
        {busy && <p className="muted">Genie is thinking…</p>}
        {error && <p className="error">Genie had a problem. Please try again.</p>}
        <div ref={bottom} />
      </div>

      {waitingForYes(messages) && !busy && (
        <div className="quick">
          <button onClick={() => send("yes")}>Yes, place it</button>
          <button className="secondary" onClick={() => send("no")}>No</button>
        </div>
      )}

      <form className="inputRow" onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Genie…" />
        <button type="submit" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}