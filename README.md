# Twiggy Genie

Order food from any MCP-capable AI assistant, or from Genie, Twiggy's own chat. Built for India AI Open, Round 2.

**Live:** https://twiggy-genie-kappa.vercel.app
**How it is built:** see [ARCHITECTURE.md](ARCHITECTURE.md)

## What it does

- A Twiggy **commerce backend**: restaurants, menus, baskets, orders, and an order-status simulator.
- A remote **MCP server** at `/mcp` (Streamable HTTP, bearer token per user) with 8 tools.
- **Genie**, a web chat that orders through the same MCP tools, shows each tool call, and keeps a live basket.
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

Test account:Test_Email:sravani@gmail.com & Test_Password:testpassword

## Using the MCP server

- Endpoint: `https://twiggy-genie-kappa.vercel.app/mcp`, Streamable HTTP, header `Authorization: Bearer <token>`.
- Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- `place_order` needs the `confirmationId` from `preview_order`. It works once, within 10 minutes, and only if the basket has not changed.
- Tested live with **MCP Inspector**: set transport to Streamable HTTP, paste the URL, put the token in the bearer field, connect.
- `add_to_cart` adds on top of the current basket. Set `replace: true` to set an exact quantity. `search_restaurants` accepts an optional `query` such as `chicken biryani`.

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
| G2 Preference memory from past orders | Not done |
| G3 Live order tracking in chat | Not done (`track_order` works; no push) |
| Bonus features | None |

## Evals

Run: `npm run eval` (first 25 sample requests; `--all` for all 40; `--ids 5,8` for chosen ones). The app must be running. Full results for each run are in [`evals/REPORT.md`](evals/REPORT.md).

**Latest full run (25 requests):** _paste the summary lines from `evals/REPORT.md` here_

How it scores:

- It checks the final basket with its own safety rules, taken from the dataset, not from the server's guard.
- A request for food must end with a dish chosen or a bill shown.
- If the dataset has no such dish in that city, a clear "not available" answer counts as `pass*` and is reported separately, so both numbers are visible.
- The model is probabilistic, so numbers change a little between runs.

**What the evals found and what I changed:**

1. Genie asked "which restaurant?" on a clear order. I had added a rule to always list results after a search, which clashed with "be decisive". I limited the list rule to browsing requests.
2. Finding a named dish meant opening menus one by one (up to 6 tool calls, over 30 s). I added an optional `query` to `search_restaurants`. For the same requests, time fell from about 31 s to 9 s and tool calls from 4 to 3.
3. The free Gemini server sometimes goes silent, which made some requests take 5 minutes. Genie now waits 12 s and retries once.
4. My own scoring was unfair for dishes the dataset does not have (for example paneer biryani in Pune), so the eval now checks the dataset first.

## Tests

`npm test` runs 19 unit tests: diet and allergen rules, the yes-gate, profile checks and password hashing.

## Known limits

- "Open" means `is_open` is true. Opening hours are not checked.
- Delivery time uses the city centre, because profiles only hold a city.
- The free AI tier allows about 500 requests a day and can be slow.
- `/api/eval/token` is public (the contest tests need it) and has no rate limit.
- No live order push, no preference memory.

## AI usage log

| Date | Tool | Used for | What I checked or changed |
|---|---|---|---|
| 21 Dec | Claude | Schema, seed script, token API, search, safety guard | Ran each step and tested it myself |
| 22–23 Dec | Claude | Cart, order flow, MCP server, sign-up/log-in/profile, Genie agent and chat screen | Tested in MCP Inspector and in the browser; fixed a build error from the build log; chose the model from my own AI Studio limits table |
| 23–24 Dec | Claude | Evals, dish search, tests, timeouts, docs | Read the eval failures myself; found that some "failures" were missing data; compared before and after times |

