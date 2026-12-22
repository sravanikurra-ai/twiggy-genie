# Twiggy Genie

Order food from any MCP-capable AI assistant, or from Genie, Twiggy's own chat.

Live: https://twiggy-genie-kappa.vercel.app

## Stack
Next.js (TypeScript), Neon Postgres, MCP TypeScript SDK (Streamable HTTP), Vercel AI SDK, Gemini free tier.

## Setup
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. Run `db/schema.sql` in your Postgres database.
4. `node --env-file=.env.local scripts/seed.mjs`
5. `npm run dev`

## Test token
`POST /api/eval/token` with `{"diet":"veg","allergens":[],"city":"Pune","budget":500}` returns `{"token":"..."}`. Use it as the bearer token for `/mcp`.

## MCP
Endpoint `/mcp` (Streamable HTTP, bearer token). Tools: search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order.

## Feature status
| Item | Status |
|---|---|
| M1 Sign-up, log-in, profile | API done, screen in progress |
| M2 Commerce API | Done |
| M3 MCP server | Done, tested live in MCP Inspector |
| M4 Genie agent | Backend done, chat screen in progress |
| M5 Guardrails in code | Done |
| M6 Evals | Not started |

## Known limits
- "Open" means `is_open` is true; clock hours are not checked.
- Delivery time uses the city centre until the user sets an address.

## AI usage log
| Date | Tool | Used for | What I checked or changed |
|---|---|---|---|
| 21 Dec | Claude | Schema, seed, token API, search, safety guard | Ran and tested each step |
| 22 Dec | Claude | Sign-up, log-in, profile, MCP server, order flow, Genie agent | Ran tests locally and live; fixed a type error from the build log; chose the model from my own AI Studio limits table |