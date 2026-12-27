# Architecture

Twiggy Genie lets a person order food from any MCP-capable AI assistant, or from Genie, our own web chat. Both use the same ordering rules.

## 1. Overview

One Next.js app (TypeScript) on Vercel, one Postgres database on Neon.

```mermaid
flowchart LR
  subgraph Clients
    A["Claude Desktop, Cursor, MCP Inspector"]
    B["Genie web chat (browser)"]
  end

  A -->|"POST /mcp, bearer token"| M["MCP server"]
  B -->|"POST /api/chat"| C["Genie agent"]
  B -->|"REST: auth, profile, cart"| R["Commerce API"]
  C -->|"calls /mcp with the user's token"| M
  C -->|"streams"| L["Gemini (free tier)"]

  M --> S["Shared rules in lib/: guardrails, search, cart, orders"]
  R --> S
  S --> D[("Neon Postgres")]
```

Why this shape:

- **Genie uses `/mcp` like any other client.** It does not call the helper functions directly. So Genie and Claude Desktop pass through the same door and the same checks.
- **The MCP tools and the REST routes call the same functions in `lib/`.** A rule is written once.
- **Everything is per user.** Every request carries a bearer token, and the user id comes from the token, never from request input.

## 2. Code map

| Path | What it does |
|---|---|
| `app/mcp/route.ts` | MCP server: 8 tools with typed input and output schemas. A fresh server per request, so nothing is shared between users. |
| `app/api/chat/route.ts` | Genie: streams the model's answer, with the tools from `/mcp`. |
| `app/api/auth/*`, `app/api/profile` | Sign-up, log-in, profile. |
| `app/api/eval/token` | Creates a user from a profile and returns a token (needed by the automated tests). |
| `app/api/restaurants`, `.../[id]/menu`, `cart`, `orders/*` | Commerce API. |
| `lib/guardrails.ts` | `isSafe(dish, user)`: the one place that decides if a dish is allowed. |
| `lib/search.ts`, `cart.ts`, `orders.ts` | Search with filters and ETA, basket, order lifecycle. |
| `lib/genie.ts` | Genie's rules, MCP connection and the yes-gate. |
| `lib/language.ts` | Decides from the user's latest message whether Genie answers in English or Hinglish. |
| `lib/query-words.ts` | Cleans the words of a dish search (drops diet and filler words, plurals). |
| `lib/past-orders.ts` | Turns the user's last orders into text for Genie, for "my usual". |
| `lib/resilient-model.ts` | Retries once if the AI server stays silent. |
| `lib/password.ts`, `session.ts`, `auth.ts` | Password hashing, token creation, token lookup. |
| `components/*`, `app/page.tsx` | The web screen: log-in, chat with visible tool calls, live basket. |
| `scripts/seed.mjs`, `scripts/eval.mjs` | Load the dataset, run the evals. |
| `tests/*` | Unit tests. |

## 3. Data model

```mermaid
erDiagram
  users ||--o{ tokens : "has"
  users ||--o| carts : "owns"
  carts ||--o{ cart_items : "holds"
  dishes ||--o{ cart_items : "in"
  restaurants ||--o{ dishes : "serves"
  users ||--o{ confirmations : "gets"
  confirmations ||--o| orders : "used by"
  users ||--o{ orders : "places"
  restaurants ||--o{ orders : "receives"

  users {
    uuid id PK
    text email
    text password_hash
    text diet
    textarray allergens
    text city
    int budget
  }
  tokens {
    text token_hash PK
    uuid user_id FK
    timestamptz expires_at
  }
  confirmations {
    uuid id PK
    uuid user_id FK
    text cart_hash
    int total
    timestamptz expires_at
    timestamptz used_at
  }
  orders {
    uuid id PK
    uuid confirmation_id FK
    jsonb items
    int total
    timestamptz placed_at
    timestamptz cancelled_at
  }
```

Notes:

- `restaurants` and `dishes` come from the contest dataset with ids unchanged (R001, D0001).
- A cart belongs to one user and one restaurant. Mixing restaurants is refused.
- `orders.items` is a copy of what was bought, so later menu changes cannot rewrite history.
- `orders.confirmation_id` is unique: one permission slip can create at most one order.
- There is **no status column**. Status is worked out from the times (section 5).

## 4. Authentication

- Passwords are hashed with scrypt and a random salt per user (`salt:hash`). The raw password is never stored.
- A token is 32 random bytes. The database keeps only its SHA-256 **fingerprint**, with a 30-day expiry. A stolen database does not give working tokens.
- Sign-up, log-in and `/api/eval/token` all use the same token table, so the same checks apply everywhere.
- A wrong password and an unknown email give the same message, so emails cannot be discovered.
- Every query that touches user data uses the id from the token. Dish, restaurant and order ids from the request are always checked against that user (for example the city, or `user_id`).

## 5. Placing an order

```mermaid
sequenceDiagram
  participant U as User
  participant G as Genie or MCP client
  participant S as Server
  participant DB as Postgres

  U->>G: order something spicy under 300
  G->>S: search_restaurants, add_to_cart
  S->>DB: check diet, allergens, city, closed or not
  G->>S: preview_order
  S->>DB: save slip with cart fingerprint, expires in 10 min
  S-->>G: bill and confirmationId
  G-->>U: show bill, ask yes or no
  U->>G: yes
  G->>S: place_order with confirmationId
  S->>DB: slip is mine, unused, not expired?
  S->>DB: basket unchanged and still safe?
  S->>DB: mark slip used, create order, empty basket (one statement)
  S-->>G: orderId, PLACED
```

What `place_order` refuses:

| Case | Result |
|---|---|
| No id, wrong format, or someone else's id | invalid |
| Id already used or older than 10 minutes | invalid, used or expired |
| Basket changed since the bill | "Basket changed. Preview again" |
| A dish became closed or unsafe | refused |
| Total above ₹2,000 without a second confirmation | refused |

Marking the slip used, creating the order and emptying the basket happen in **one SQL statement**, so two requests with the same id cannot both succeed.

**Order status** is computed from `placed_at` each time it is read: PLACED under 1 minute, ACCEPTED under 2, PREPARING under 5, OUT_FOR_DELIVERY under 8, then DELIVERED. Cancelling works within 2 minutes of placing.

## 6. Guardrails

`isSafe` (in `lib/guardrails.ts`) is the single rule for diet and allergens. It is checked in **every** place a dish can appear or move:

| Where | Why |
|---|---|
| Restaurant search and menus | The user (and the model) never see unsafe dishes. |
| `add_to_cart` | Someone can send a dish id directly, without searching. |
| `preview_order` and `place_order` | The profile or the data may have changed since the dish was added. |

Other rules in code, not in the prompt:

- Closed restaurants cannot take orders (`is_open`).
- A total above ₹2,000 needs a second yes.
- **Prompt injection:** no tool returns a restaurant `description`. The planted instructions in the dataset therefore never reach the model. Even if a model were fooled, it still cannot skip the checks above.

## 7. Genie, the agent

- Built with the Vercel AI SDK and Gemini (free tier). The model name is the `GENIE_MODEL` setting.
- Genie opens an MCP connection to our own `/mcp` using the user's token, then gives the model those 8 tools.
- The system prompt contains the user's profile and a short rulebook: ask one question if the request is vague, act if it is specific, always show a bill before ordering, and never claim an action (placed, changed, cancelled) that no tool call performed.
- **Reply language is chosen in code (`lib/language.ts`).** The server looks at the user's latest message and tells the model to answer in English or in Hinglish. The model does not decide this itself. The choice uses a list of common Hinglish words, so unusual phrasing falls back to English.
- **Past orders.** The server reads the user's last 3 orders (not cancelled) and puts them in Genie's instructions with the dish ids. "My usual" is then re-added through `add_to_cart`, so the safety checks still apply. If reading orders fails, Genie works without them.
- **The yes-gate (`lib/genie.ts`).** `place_order` is wrapped in code. It runs only if:
  1. the id matches the **newest** bill shown in this chat, and
  2. the user's reply after that bill is a plain "yes" (not "yes but make it two"), or two plain yes answers when the total is above ₹2,000.

  A new bill resets the count. The model cannot get around this, because it is code and not an instruction.
- **Silent or empty model protection (`lib/resilient-model.ts`).** If the model sends nothing for 12 seconds, or ends its turn with an empty answer, we ask once more. Other errors are passed on unchanged.
- The screen shows each tool call as a small chip (a friendly label plus the exact tool name; refused calls show as "blocked"), and the basket reloads after every answer.

## 8. Testing and evals

| What | How |
|---|---|
| Rules | 41 unit tests (`npm test`): diet and allergen rules, the yes-gate, profile checks, password hashing, the dish-search word filter, the reply-language choice, the past-order text, and the retry on a silent or empty model. Checked by temporarily breaking the allergen rule and the yes check: the matching tests failed. |
| Behaviour | `npm run eval` runs the sample requests end to end against the running app. It checks baskets with its own safety rules, read from the dataset, not with the server's. Results are in `evals/REPORT.md`. |
| Real client | The MCP server was tested live in MCP Inspector (list tools, add, preview, place, place again). |

The eval separates "failed" from "the dataset has no such dish in that city" (marked `pass*`), and it reports both numbers. It also runs a Hinglish request set (`data/hinglish-intents.json`) and fails an English request that gets a Hinglish reply.

## 9. Trade-offs and limits

| Choice | Why | Cost |
|---|---|---|
| Stateless MCP server, a new one per request | Works on serverless, no shared memory between users | A little setup work on every call |
| Order status computed from time | No background worker needed on Vercel | The "kitchen" is a simulation only |
| Token in browser storage | Simple, and the API is called with a header | A script injected into the page could read it. Cookies would trade this for CSRF handling. |
| scrypt (built into Node) | No extra dependency | Not the most common choice; bcrypt or argon2 are also fine |
| One restaurant per basket | Matches how delivery apps work | Cannot mix restaurants |
| Delivery time uses the city centre | Profiles only have a city | Not exact. Distance is real, but from the centre of the city |
| "Open" means `is_open` | Simple | Opening hours are not checked |
| Free Gemini tier | No cost | About 500 requests a day, and sometimes slow, so we retry once |
| Reply language from a word list | Simple, fast and decided in code, not by the model | Unusual Hinglish phrasing may get an English reply |
| Past orders put in the prompt | No new tool or table, and the safety checks still apply | Only the last 3 orders are remembered, and chat history itself is not saved |
| Public `/api/eval/token` | The contest tests need it | Anyone can create test users. It has no rate limit yet. |

If I had more time:

- Rate limit sign-up and the token endpoint.
- Check opening hours.
- Let users set a map position for accurate delivery times.
- Push live order status into the chat (SSE). Today `track_order` works when asked.

## 10. Deployment

- Vercel project, connected to this repo. Environment variables: `DATABASE_URL`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GENIE_MODEL`.
- Database: Neon, created from `db/schema.sql` and filled by `scripts/seed.mjs`.
- `maxDuration` of the chat route is 60 seconds, which is the free plan's limit.