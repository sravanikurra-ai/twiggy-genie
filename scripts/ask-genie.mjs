// Usage: node scripts/ask-genie.mjs "your message"
// Makes a veg Bengaluru user (allergic to peanuts), asks Genie one thing, prints the answer.
const base = process.env.BASE ?? "http://localhost:3000";
const text = process.argv[2] ?? "show me some veg food under 300";

const profile = { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 };
const { token } = await (await fetch(`${base}/api/eval/token`, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile),
})).json();

const res = await fetch(`${base}/api/chat`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ messages: [{ id: "1", role: "user", parts: [{ type: "text", text }] }] }),
});
if (!res.ok) { console.log("Error", res.status, await res.text()); process.exit(1); }

// the answer arrives as small "data: {...}" lines
for (const line of (await res.text()).split("\n")) {
  if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
  const part = JSON.parse(line.slice(6));
  if (part.type === "text-delta") process.stdout.write(part.delta);
  if (part.type === "tool-input-start") process.stdout.write(`\n[tool: ${part.toolName}]\n`);
  if (part.type === "error") console.log("\nERROR:", part.errorText);
}
console.log();