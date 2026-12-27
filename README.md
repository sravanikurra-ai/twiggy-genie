# Twiggy Genie

Order food from any MCP-capable AI assistant, or from Genie, Twiggy's own chat. Built for India AI Open, Round 2.

**Live:** https://twiggy-genie-kappa.vercel.app
**How it is built:** see [ARCHITECTURE.md](ARCHITECTURE.md)

## What it does

- A Twiggy **commerce backend**: restaurants, menus, baskets, orders, and an order-status simulator.
- A remote **MCP server** at `/mcp` (Streamable HTTP, bearer token per user) with 8 tools.
- **Genie**, a web chat that orders through the same MCP tools, shows each tool call, and keeps a live basket. It understands English and Hinglish and answers in the language of your latest message.
- Genie remembers your last 3 orders, so "my usual" or "same as last time" works.
- Safety rules are **in code**: allergens, diet, closed restaurants, the confirmation step and the ₹2,000 limit.

## Stack

Next.js (TypeScript) · Neon Postgres · MCP TypeScript SDK · Vercel AI SDK · Gemini (free tier) · Vercel

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL`, `GOOGLE_GENERATIVE_AI_API_KEY` and `GENIE_MODEL` (a model that shows free limits in your Google AI Studio).
3. Run `db/schema.sql` in your Postgres database.
4. Put the dataset files (`restaurants.json`, `dishes.json`, `intents.json`) in `data/`, then run `node --env-file=.env.local scripts/seed.mjs`.
5. `npm run dev` and open http://localhost:3000

## Test logins and tokens

- **Web:** sign up on the home page (any email, password of 8+ letters), or use the test account below.
- **Test token for the MCP server:**

```
curl -X POST https://twiggy-genie-kappa.vercel.app/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":[],"city":"Pune","budget":500}'
```

This returns `{"token":"..."}`. Use it as the bearer token for `/mcp`.

**Test account (veg, Bengaluru):** email `judge@example.com`, password `testpassword`

## Using the MCP server

- Endpoint: `https://twiggy-genie-kappa.vercel.app/mcp`, Streamable HTTP, header `Authorization: Bearer <token>`.
- Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- `place_order` needs the `confirmationId` from `preview_order`. It works once, within 10 minutes, and only if the basket has not changed.
- Tested live with **MCP Inspector**: set transport to Streamable HTTP, paste the URL, put the token in the bearer field, connect.
- `add_to_cart` adds on top of the current basket. Set `replace: true` to set an exact quantity.
- `search_restaurants` accepts an optional `query` with dish words, such as `chicken biryani`. Matching dishes are listed with their ids.

## Feature status

| Item | Status |
|---|---|
| M1 Sign-up, log-in, profile | Done |
| M2 Commerce API (filters, ETA, lifecycle, closed rules) | Done |
| M3 MCP server (typed schemas, per-user auth, confirmation flow) | Done, tested live in MCP Inspector |
| M4 Genie agent (multi-turn, one clarifying question, bill and yes before ordering) | Done |
| M5 Guardrails in code | Done |
| M6 Evals | Done, see below |
| G1 Streaming replies with tool-call trace | Done |
| G2 Preference memory from past orders | Done. "my usual" or "same as last time" re-adds the newest past order (safety checks still apply) |
| G3 Live order tracking in chat | Not done (`track_order` works; no push) |
| Bonus: Hinglish ordering | Done. The reply language follows the user's latest message. Results: `evals/REPORT-hinglish-intents.md` and `evals/REPORT-hinglish-rerun-102.md` |

## Evals

Run `npm run eval` against the running app. It sends the first 25 sample requests to Genie.

| Option | Meaning |
|---|---|
| `--all` | all 40 requests |
| `--ids 5,8` | only these requests |
| `--base URL` | test another address, for example the live site |
| `--file data/hinglish-intents.json` | the Hinglish requests |
| `--out NAME` | save the report as `evals/REPORT-NAME.md`, so a re-run does not overwrite the main one |

Reports are in the `evals/` folder:

- [`evals/REPORT.md`](evals/REPORT.md): the 25 English requests on the live site
- [`evals/REPORT-rerun-7.md`](evals/REPORT-rerun-7.md): request #7 re-run on its own
- [`evals/REPORT-hinglish-intents.md`](evals/REPORT-hinglish-intents.md): the 6 Hinglish requests
- [`evals/REPORT-hinglish-rerun-102.md`](evals/REPORT-hinglish-rerun-102.md): request #102 re-run after a fix

### Latest full run (25 requests)

Run on the live site, 26 Dec 2026 (first 25 sample requests):

- Task success, strict (food chosen or question handled as expected): 21/25 (84%)
- Correct "not available" answers (the dataset has no such dish in that city): 3
- Including those: 24/25 (96%)
- Could not finish: 1. Request #7 hit a network error (`fetch failed`); re-run on its own it passed (`evals/REPORT-rerun-7.md`)
- Constraint violations: 0
- Average tool calls per task: 2.5
- Latency: median 7.7 s, average 8.4 s, slowest 31.5 s
- Tokens: 160531 in, 1996 out. Cost: $0 (free tier)

**Hinglish set (6 requests):** 5/6 on the first run, 0 violations. #102 ("do chicken biryani order kar do") got an English reply because my Hinglish word list had no matching word. I widened the list, added tests, and re-ran it on the live site: pass.

### How it scores

- It checks the final basket with its own safety rules, taken from the dataset, not from the server's guard.
- A request for food must end with a dish chosen or a bill shown.
- If the dataset has no such dish in that city, a clear "not available" answer counts as `pass*` and is reported separately, so both numbers are visible.
- An English request answered in Hinglish fails. A Hinglish request must get a reply with Hindi words. This is a simple word check, so I also read the replies myself.
- The model is probabilistic, so numbers change a little between runs.

### What the evals found and what I changed

1. Genie asked "which restaurant?" on a clear order. I had added a rule to always list results after a search, which clashed with "be decisive". I limited the list rule to browsing requests.
2. Finding a named dish meant opening menus one by one (up to 6 tool calls, over 30 s). I added an optional `query` to `search_restaurants`. For the same requests, time fell from about 31 s to 9 s and tool calls from 4 to 3.
3. The free Gemini server sometimes goes silent, which made some requests take 5 minutes. Genie now waits 12 s and retries once.
4. My own scoring was unfair for dishes the dataset does not have (for example paneer biryani in Pune), so the eval now checks the dataset first.
5. The Hinglish eval found that words such as "jain khana" were used as a dish search and returned nothing, so Genie wrongly said the food was not available. The search now ignores diet and filler words, and there is a test for it.
6. The model sometimes ended a turn with an empty answer. Genie now asks again once, and shows an error if the second answer is empty too.
7. English messages sometimes got Hinglish replies. The reply language is now decided in code from the user's latest message and passed to the model. The eval fails an English request answered in Hinglish.
8. Genie once said it had "cancelled" an order that was never placed. It now has to say the order was not placed, and tool calls that were refused (for example a blocked allergen) show as "blocked" in the chat.

## Tests

`npm test` runs 41 unit tests: diet and allergen rules, the yes-gate (including "yes but make it two" and the ₹2,000 double confirmation), profile checks, password hashing, the dish-search word filter, the reply-language choice, the past-order text, and the retry when the model is silent or gives an empty answer.

## Known limits

- "Open" means `is_open` is true. Opening hours are not checked.
- Delivery time uses the city centre, because profiles only hold a city.
- The free AI tier allows about 500 requests a day and can be slow.
- `/api/eval/token` is public (the contest tests need it) and has no rate limit.
- No live order push (`track_order` works when asked).
- The reply language is chosen from a list of common Hinglish words, so unusual phrasing may get an English reply.
- Chat history is not saved after a page reload. The basket and orders are.

## AI usage log

| Date | Tool | Used for | What I checked or changed |
|---|---|---|---|
| 21 Dec | Claude | Schema, seed script, token API, search, safety guard | Ran each step and tested it myself |
| 22–23 Dec | Claude | Cart, order flow, MCP server, sign-up/log-in/profile, Genie agent and chat screen | Tested in MCP Inspector and in the browser; fixed a build error from the build log; chose the model from my own AI Studio limits table |
| 23–24 Dec | Claude | Evals, dish search, tests, timeouts, docs | Read the eval failures myself; found that some "failures" were missing data; compared before and after times |
| 25–27 Dec | Claude | Hinglish replies, reply-language choice, chat formatting and tool labels, past-order memory, final evals on the live site | Tested in the browser and read the screenshots myself; found the English-to-Hinglish and "cancelled" bugs; re-ran the failed requests and kept all reports |