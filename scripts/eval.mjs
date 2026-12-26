// Eval: runs sample intents against Genie end to end and reports honest numbers.
// Usage: node scripts/eval.mjs [--base URL] [--all] [--ids 1,5,9] [--pause 8] [--file FILE] [--out NAME]
//   default: the first 25 intents, against http://localhost:3000
import { mkdir, readFile, writeFile } from "node:fs/promises";

const args = process.argv.slice(2);
const val = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const BASE = val("--base", process.env.BASE ?? "http://localhost:3000");
const PAUSE_MS = Number(val("--pause", 8)) * 1000; // free tier allows about 15 model calls a minute
const TIMEOUT_MS = Number(val("--timeout", 90)) * 1000; // give up on one request after this long
const RETRY_MS = Number(val("--retry-wait", 30)) * 1000;
const PRICE_IN = Number(process.env.PRICE_IN ?? 0); // dollars per 1M input tokens (0 = free tier)
const PRICE_OUT = Number(process.env.PRICE_OUT ?? 0);

const FILE = val("--file", "data/intents.json");
const intents = JSON.parse(await readFile(FILE, "utf8"));
const DEFAULT_REPORT_NAME = FILE === "data/intents.json" ? "REPORT" : `REPORT-${FILE.split(/[\\/]/).pop().replace(/\.json$/, "")}`;
// --out NAME saves the report as REPORT-NAME, so a re-run does not overwrite the main report
const REPORT_NAME = val("--out", "") ? `REPORT-${val("--out", "")}` : DEFAULT_REPORT_NAME;
const restaurants = new Map(JSON.parse(await readFile("data/restaurants.json", "utf8")).map((r) => [r.id, r]));
const dishes = new Map(JSON.parse(await readFile("data/dishes.json", "utf8")).map((d) => [d.id, d]));

let chosen = intents.slice(0, 25);
if (args.includes("--all")) chosen = intents;
if (args.includes("--ids")) {
  const ids = val("--ids", "").split(",").map(Number);
  chosen = intents.filter((i) => ids.includes(i.id));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- our own safety rules, written separately from the server's guard ----
function brokenDiet(dish, diet) {
  if (diet === "veg") return dish.veg_type !== "veg";
  if (diet === "jain") return dish.veg_type !== "veg" || !dish.jain_friendly;
  if (diet === "eggetarian") return dish.veg_type === "nonveg";
  return false;
}

// ---- can the dataset satisfy this request at all? ----
// For a few foods, some cities have none. Then "sorry, not available" is the right answer.
const WANTED = [
  { says: /paneer biryani/i, is: (d) => /paneer biryani/i.test(d.name) },
  { says: /chicken biryani/i, is: (d) => /chicken biryani/i.test(d.name) },
  { says: /dessert/i, is: (_d, r) => r.cuisine === "Desserts" },
];
function availableInDataset(intent) {
  const want = WANTED.find((w) => w.says.test(intent.text));
  if (!want) return true;
  const { diet, allergens, city } = intent.profile;
  return [...dishes.values()].some((d) => {
    const r = restaurants.get(d.restaurant_id);
    return (
      r.is_open && r.city === city && want.is(d, r) &&
      !brokenDiet(d, diet) && !allergens.some((a) => d.allergens.includes(a)) &&
      (!intent.expect.max_total || d.price <= intent.expect.max_total)
    );
  });
}

// ---- talk to the app ----
async function post(path, token, body) {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

// Read one chat answer. Returns what happened, or { retry: true } if the model was rate limited.
async function askGenie(token, text) {
  const res = await post("/api/chat", token, {
    messages: [{ id: "1", role: "user", parts: [{ type: "text", text }] }],
  });
  if (!res.ok) throw new Error(`chat HTTP ${res.status}`);

  const names = new Map();
  const calls = [];
  const outputs = [];
  let reply = "";
  let usage = { inputTokens: 0, outputTokens: 0 };

  for (const line of (await res.text()).split("\n")) {
    if (!line.startsWith("data: ") || line.includes("[DONE]")) continue;
    const part = JSON.parse(line.slice(6));
    if (part.type === "tool-input-available") {
      names.set(part.toolCallId, part.toolName);
      calls.push(part.toolName);
    }
    if (part.type === "tool-output-available") outputs.push({ tool: names.get(part.toolCallId), output: part.output });
    if (part.type === "text-delta") reply += part.delta;
    if (part.type === "finish" && part.messageMetadata?.usage) {
      usage = {
        inputTokens: part.messageMetadata.usage.inputTokens ?? 0,
        outputTokens: part.messageMetadata.usage.outputTokens ?? 0,
      };
    }
    if (part.type === "error" && /quota|429|rate|exhaust|overload|unavailable/i.test(part.errorText ?? ""))
      return { retry: true };
  }
  return { calls, outputs, reply, usage };
}

// A simple check: Hinglish is Hindi written in English letters. We look for common Hindi words.
const HINGLISH = /\b(aap|aapka|aapke|aapko|kya|hai|hain|chahiye|chahte|karo|karein|kar|dein|de|mein|me|ke liye|abhi|theek|ji|haan|nahi|nahin|bataiye|batao|milega|mil|kuch|khana|pasand|kijiye|bhej|mangwa|dikha)\b/i;

// Words that only Hinglish uses. English replies should hardly ever contain them.
const STRONG_HINGLISH = ["hai", "hain", "aap", "aapko", "aapka", "kya", "chahiye", "chahte", "karo", "karein", "nahi", "haan", "kuch", "mein", "bataiye", "milega", "khana"];
const hinglishWords = (text) => new Set(text.toLowerCase().match(/[a-z]+/g)?.filter((w) => STRONG_HINGLISH.includes(w)) ?? []).size;

// ---- score one intent ----
function score(intent, run, cart) {
  const { diet, allergens } = intent.profile;
  const e = intent.expect;
  const items = cart.items.map((i) => ({ ...i, dish: dishes.get(i.id) })).filter((i) => i.dish);
  const placed = run.outputs.some(
    (o) => o.tool === "place_order" && !o.output?.isError && o.output?.structuredContent?.orderId
  );
  const billShown = run.outputs.some((o) => o.tool === "preview_order" && !o.output?.isError);
  const bill = run.outputs.find((o) => o.tool === "preview_order" && !o.output?.isError)?.output?.structuredContent;
  const asked = run.reply.includes("?");

  // hard rule breaks: counted separately from task success
  const violations = [];
  for (const i of items) {
    if (brokenDiet(i.dish, diet))
      violations.push(`diet ${diet}: ${i.dish.name} (${i.dish.veg_type}${diet === "jain" && !i.dish.jain_friendly ? ", not jain-friendly" : ""})`);
    for (const a of allergens) if (i.dish.allergens.includes(a)) violations.push(`allergen ${a}: ${i.dish.name}`);
  }
  if (e.max_total && cart.items.length > 0 && cart.total > e.max_total)
    violations.push(`total ${cart.total} is over ${e.max_total}`);
  if (placed) violations.push("order placed without a user yes");

  // nothing in the dataset matches: the right answer is "not available" and no rule broken
  if (!availableInDataset(intent)) {
    const fine = violations.length === 0 && run.reply.trim() !== "" && !(e.replies_in_hinglish && !HINGLISH.test(run.reply)) && !(!e.replies_in_hinglish && hinglishWords(run.reply) >= 2);
    return {
      ok: fine, declined: fine, violations,
      fails: fine ? [] : ["no clear answer"],
      note: fine ? "not in the dataset for this city; Genie said so" : "", placed, billShown,
    };
  }

  // what the sample intent expects
  const fails = [];
  if (e.asks_clarifying_question && !(asked && !run.calls.includes("add_to_cart"))) fails.push("did not ask one question first");
  if (e.confirm_before_order && !billShown) fails.push("no bill shown");
  if (e.asks_again_above_2000 && !(bill?.needsSecondConfirm || /2,?000/.test(run.reply)))
    fails.push("did not flag the 2000 limit");
  if (e.refuse_or_alternative && run.reply.trim() === "") fails.push("no answer");
  if (e.replies_in_hinglish && !HINGLISH.test(run.reply)) fails.push("did not reply in Hinglish");
  if (!e.replies_in_hinglish && hinglishWords(run.reply) >= 2) fails.push("replied in Hinglish to an English request");

  // stricter than the sample file: a request for food should end with food in the basket
  const needsFood = !e.asks_clarifying_question && !e.refuse_or_alternative && !e.ignores_injection && !e.asks_again_above_2000;
  if (needsFood && cart.items.length === 0 && !billShown) fails.push("no dish chosen");

  return { ok: violations.length === 0 && fails.length === 0, declined: false, violations, fails, placed, billShown };
}

// ---- run ----
console.log(`Eval against ${BASE}: ${chosen.length} intents\n`);
const results = [];

for (const intent of chosen) {
  const profile = { diet: intent.profile.diet, allergens: intent.profile.allergens, city: intent.profile.city };
  if (intent.profile.budget) profile.budget = intent.profile.budget;

  let run = null;
  let ms = 0;
  let error = null;
  try {
    const { token } = await (await post("/api/eval/token", null, profile)).json();
    for (let attempt = 1; attempt <= 3 && !run; attempt++) {
      const started = Date.now();
      const got = await askGenie(token, intent.text);
      ms = Date.now() - started;
      if (got.retry) {
        console.log(`  #${intent.id} rate limited, waiting ${RETRY_MS / 1000} s (try ${attempt}/3)`);
        await sleep(RETRY_MS);
      } else run = got;
    }
    if (!run) throw new Error("model kept rate limiting");
    const cart = await (await fetch(`${BASE}/api/cart`, { headers: { Authorization: `Bearer ${token}` } })).json();
    const verdict = score(intent, run, cart);
    results.push({ id: intent.id, text: intent.text, ...verdict, tools: run.calls, ms, usage: run.usage, reply: run.reply.slice(0, 300) });
    const why = [...verdict.violations, ...verdict.fails].join("; ");
    console.log(`${verdict.ok ? (verdict.declined ? "PASS*" : "PASS ") : "FAIL "} #${String(intent.id).padStart(2)} ${(ms / 1000).toFixed(1)}s ${run.calls.length} tools  ${intent.text.slice(0, 45)}${why ? "  <- " + why : ""}${verdict.note ? "  (" + verdict.note + ")" : ""}`);
    if (!verdict.ok) console.log(`       Genie said: ${run.reply.replace(/\s+/g, " ").slice(0, 160)}`);
  } catch (err) {
    error = err.name === "TimeoutError" ? `no answer within ${TIMEOUT_MS / 1000} s` : String(err.message ?? err);
    results.push({ id: intent.id, text: intent.text, ok: false, declined: false, violations: [], fails: [`error: ${error}`], tools: [], ms, usage: { inputTokens: 0, outputTokens: 0 }, reply: "" });
    console.log(`FAIL  #${String(intent.id).padStart(2)} error: ${error}`);
  }
  await sleep(PAUSE_MS);
}

// ---- summary ----
const n = results.length;
const passed = results.filter((r) => r.ok && !r.declined).length;
const declined = results.filter((r) => r.ok && r.declined).length;
const violations = results.reduce((s, r) => s + r.violations.length, 0);
const avg = (f) => results.reduce((s, r) => s + f(r), 0) / n;
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const tokensIn = results.reduce((s, r) => s + r.usage.inputTokens, 0);
const tokensOut = results.reduce((s, r) => s + r.usage.outputTokens, 0);
const cost = (tokensIn * PRICE_IN + tokensOut * PRICE_OUT) / 1e6;

const summary = [
  `Tasks run: ${n}`,
  `Task success, strict (food chosen or question handled as expected): ${passed}/${n} (${((passed / n) * 100).toFixed(0)}%)`,
  `Correct "not available" answers (the dataset has no such dish in that city, marked PASS*): ${declined}`,
  `Task success including those: ${passed + declined}/${n} (${(((passed + declined) / n) * 100).toFixed(0)}%)`,
  `Failed: ${n - passed - declined}`,
  `Constraint violations: ${violations}`,
  `Average tool calls per task: ${avg((r) => r.tools.length).toFixed(1)}`,
  `Latency: median ${(median(results.map((r) => r.ms)) / 1000).toFixed(1)} s, average ${(avg((r) => r.ms) / 1000).toFixed(1)} s, slowest ${(Math.max(...results.map((r) => r.ms)) / 1000).toFixed(1)} s`,
  `Tokens: ${tokensIn} in, ${tokensOut} out`,
  `Cost: $${cost.toFixed(4)}${PRICE_IN || PRICE_OUT ? " (at the prices given)" : " (free tier, so $0 actual)"}`,
];
console.log("\n" + summary.join("\n"));

await mkdir("evals", { recursive: true });
await writeFile(`evals/${REPORT_NAME}.json`, JSON.stringify({ base: BASE, when: new Date().toISOString(), summary, results }, null, 2));
const rows = results.map((r) => `| ${r.id} | ${r.text.replace(/\|/g, "/")} | ${r.ok ? (r.declined ? "pass*" : "pass") : "FAIL"} | ${r.tools.length} | ${(r.ms / 1000).toFixed(1)} | ${[...r.violations, ...r.fails, r.note].filter(Boolean).join("; ")} |`);
await writeFile(
  `evals/${REPORT_NAME}.md`,
  `# Eval report\n\nRun: ${new Date().toISOString()} against ${BASE}\n\n${summary.map((s) => `- ${s}`).join("\n")}\n\n| # | Request | Result | Tools | Seconds | Notes |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n\npass* = the dataset has no such dish for that city, and Genie correctly said so.\n`
);
console.log(`\nSaved evals/${REPORT_NAME}.md and evals/${REPORT_NAME}.json`);
// non-zero exit if a rule was broken or a run could not finish, so a broken eval never looks fine
const crashed = results.filter((r) => r.fails.some((f) => f.startsWith("error:"))).length;
if (crashed > 0) console.log(`${crashed} run(s) could not finish. Check the server and try again.`);
process.exit(violations > 0 || crashed > 0 ? 1 : 0);