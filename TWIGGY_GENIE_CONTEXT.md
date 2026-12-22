# Twiggy Genie: project context (read this first)

Attach this file to any new AI chat. Do not ask me again for requirements that are written here.

## 1. Working rules for the AI assistant
- Zero budget. Use only free tools and free tiers, no card.
- Never run `git commit` or `git push`. I commit myself after I understand the change.
- Build one phase at a time. Explain the flow and why, in simple English, then wait.
- Keep code small and readable. I must be able to explain every line.
- After each phase, ask me 3 questions about it, as the interviewer would.
- Reply with only the changed code, to save tokens.

## 2. Contest (India AI Open, Round 2, AI Engineer, Build)
- Solo. 21 Dec 12:00 AM to **27 Dec 11:59 PM IST**. Links lock on submit.
- Any stack, any AI tool. I must understand every line I ship.
- Score: 50% project + 50% 20-minute AI walkthrough of my code. Ranked within level.
- Mandatory items count only if they work on the live link.
- Repo: public, created after 21 Dec 12 AM, commits across the 5 days.
- Live link must work without me, in incognito, until **31 Jan**.

## 3. Product
Food ordering for a 6-city app from any MCP assistant or our own chat. Example: "order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian".

Three pieces: Commerce API, remote MCP server (Streamable HTTP, per-user auth), Genie web app (streaming chat, visible tool calls, live cart panel).

Given: 120 restaurants, 3,000 dishes (cuisine, veg/non-veg, Jain-friendly, spice level, allergens, price, prep time, rating, location) as JSON and CSV; 40 sample intents with expected outcomes. Some restaurant descriptions contain prompt injections.

## 4. Required contract (tests use it, keep names exactly)
- `POST /api/eval/token`
  body: `{"diet": "veg"|"jain"|"eggetarian"|"nonveg", "allergens": [...], "city": "...", "budget": 500}`
  creates a fresh user with that profile, returns `{"token": "..."}` usable as the MCP bearer token.
- MCP endpoint: `/mcp`, bearer token per user.
- Tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order` (returns confirmation id), `place_order` (requires that id), `track_order`, `cancel_order`.
- README explains how to get a test token.

## 5. Mandatory requirements
- **M1 Auth and profile:** sign up, log in; address, diet (veg, non-veg, Jain), allergens, default budget. Every cart and order belongs to one user.
- **M2 Commerce API:** filters (cuisine, veg, price, rating, delivery ETA = prep time + distance-based travel), menus, carts, lifecycle PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED driven by a simulator. Closed restaurants can't take orders.
- **M3 MCP server:** typed input and output schemas, per-user auth, works from a real client (Claude Desktop, Cursor or MCP Inspector). `place_order` never succeeds without a valid, unexpired confirmation id from `preview_order`.
- **M4 Genie agent:** natural-language ordering on the same tools. Multi-turn ("make it two", "swap the paneer for something less spicy"). One clarifying question when ambiguous. Always shows a cart preview and waits for "yes".
- **M5 Guardrails in code, not only the prompt:** never add a dish with the user's allergen, never break diet, ask again above ₹2,000, ignore instructions hidden in restaurant data.
- **M6 Evals:** script runs at least 25 sample intents end to end; reports task success, constraint violations, average tool calls, latency, cost. Results in README.

Good to have: G1 streaming with readable tool trace, G2 memory from past orders, G3 live tracking in chat (SSE/WebSocket).
Bonus (+30, total capped at 100): voice, Hinglish, group orders by shared link, time/weather suggestions.

## 6. Scoring (100)
| Area | Looked for | Points |
|---|---|---|
| Auth and data model | Secure auth, per-user isolation, clean schema | 10 |
| Commerce API | Filters, ETA, lifecycle, closed rules | 15 |
| MCP server | Schemas, auth, confirmation flow, real client | 20 |
| Agent quality | Multi-turn edits, clarifying, confirmation | 20 |
| Guardrails | Allergen, diet, budget, injection traps | 15 |
| Evals | Reproducible script, honest numbers | 10 |
| Engineering | Deploy, README, ARCHITECTURE.md, quality, tests | 10 |

Hidden tests: 15 ordering tasks run against my MCP server.
Walkthrough asks: why the confirmation id lives in code, how the agent decides to ask vs act, one eval failure and what I changed.

## 7. Free stack
| Need | Choice |
|---|---|
| App, API, MCP | One Next.js (TypeScript) app |
| Hosting | Vercel Hobby |
| Database | Neon Postgres free |
| MCP | Official TypeScript SDK, stateless Streamable HTTP |
| Agent | Vercel AI SDK |
| LLM | Gemini free tier (check limits in AI Studio), Groq as backup |
| MCP client | MCP Inspector (free) |
| Coding help | Free chat assistants; VS Code |

Groq's free daily request cap was reportedly cut to about 100 per model on 14 Dec 2026. Check the console. Keep the model name in `.env` so it can be swapped.

## 8. Design decisions (know these for the interview)
- **Guardrails live in one service function** used by MCP, API and agent. Check at `add_to_cart`, again at `preview_order` and `place_order` (profile or menu may have changed).
- **Confirmation id:** database row with user id, cart hash, expiry (10 min), used flag. Changing the cart makes it invalid. This stops the model from ordering on its own.
- **Above ₹2,000:** preview flags it and `place_order` needs a second explicit confirmation flag. The agent sets it only after the user says yes again.
- **Order simulator:** serverless has no background worker, so compute status from `placed_at` and the current time on each read.
- **Injection:** restaurant text is data. Do not send descriptions to the model unless needed; never let text change rules. Guardrails still apply if the model is fooled.
- **Auth:** hash passwords with bcrypt; store only a hash of each token. Every query filters by user id from the token, never from tool input.
- **Unknown allergen data:** reject the dish, not allow it.

Tables: users, profiles, tokens, restaurants, dishes, carts, cart_items, confirmations, orders.

## 9. Plan and commits
Commit only when something works and I can explain it. Never fake or backdate commit dates.

| Day | Build | Commit message idea |
|---|---|---|
| 21 | Repo, schema, seed data, deploy empty app | Set up schema and seed data |
| 22 | Auth, `/api/eval/token`, search, menu, ETA | Add auth, token and search |
| 23 | Cart, guardrails, preview, place, track, cancel, tests | Add ordering with code guardrails |
| 24 | `/mcp` tools, test in Inspector on live link | Expose ordering over MCP |
| 25 | Genie chat, streaming, tool trace, cart panel | Add Genie agent and chat UI |
| 26 | Evals, fix failures, README, ARCHITECTURE.md | Add evals and docs |
| 27 | Buffer, incognito check, submit early | Fix issues found in testing |

Bonus only after all mandatory items work. Easiest: Hinglish, then time-of-day suggestions.

## 10. Before submitting
- [ ] Repo public, commits across the days
- [ ] No secrets in repo or history (`.env` in `.gitignore` from the first commit)
- [ ] Live link works in incognito
- [ ] README: setup, `.env.example`, test logins, feature status, AI usage log, eval results
- [ ] ARCHITECTURE.md: diagram, data model, trade-offs
- [ ] Endpoint and tool names exact
- [ ] 3-line summary (max 600 characters)

## 11. AI usage log (fill daily)
| Date | Tool | Used for | What I checked or changed |
| 21 Dec | Claude | Schema, seed, token API, search, safety guard | Ran and tested each step |
| 22 Dec | Claude | Sign-up, log-in, profile, MCP server, order flow | Ran tests locally and live; fixed a type error with the build log |

## 12. Progress
- Current phase: Menu and cart
- Open items: get the dataset files; check how closed restaurants are marked in the data
