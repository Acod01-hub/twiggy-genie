# Twiggy Genie

Order food from any AI assistant over MCP. Allergen, diet and budget rules are enforced in code, not only in the prompt.

**Live:** https://twiggy-genie-alpha-hazel.vercel.app
**MCP endpoint:** https://twiggy-genie-alpha-hazel.vercel.app/mcp (Streamable HTTP, `Authorization: Bearer <token>`)

## Setup

    npm install
    cp .env.example .env.local   # fill in the four values below
    npm run seed                 # 120 restaurants, 3000 dishes
    npm run dev                  # http://localhost:3000
    npm test                     # unit tests for guardrails

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | Postgres (Neon) connection string |
| `LLM_BASE_URL` | OpenAI-compatible endpoint (Gemini) |
| `LLM_API_KEY` | LLM key |
| `LLM_MODEL` | Model with tool calling, e.g. `gemini-3.5-flash-lite` |

Optional: `ENFORCE_HOURS=true` also enforces opening hours (default: only `is_open`).

## Test token

    curl -X POST https://twiggy-genie-alpha-hazel.vercel.app/api/eval/token \
      -H "content-type: application/json" \
      -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'

Returns `{"token": "..."}`. Use it as the MCP bearer token. With MCP Inspector, choose transport
"Streamable HTTP", enter the `/mcp` URL and add the header `Authorization: Bearer <token>`.

## Test login (web app)

Email: `TODO-demo-email` / Password: `TODO-demo-password` (or sign up with any email).

## MCP tools

`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`,
`track_order`, `cancel_order`. All have typed input and output schemas.

## Guardrails (in code)

- One function (`lib/guard.ts`) checks allergens and diet in search, menu, add to cart, preview and place.
- `place_order` needs a confirmation id from `preview_order`: bound to the user, cart and address,
  valid for 10 minutes, usable once.
- Orders above Rs 2000 need a second explicit confirmation.
- Restaurant descriptions are never returned to the model, so injected text cannot reach it.
- Genie's model has no `place_order` tool. Code places the order only when the user's next message is "yes".
- Closed restaurants and restaurants outside the user's city cannot take orders.

## Feature status

- [x] Auth, profile (diet, allergens, city, address, budget), per-user carts and orders
- [x] Commerce API: filters (cuisine, veg, price, rating, ETA, spice), lifecycle, closed-restaurant rule
- [x] MCP server with per-user bearer auth and confirmation flow
- [x] Genie web agent: multi-turn chat, tool-call trace, live cart panel
- [x] Voice input and spoken replies (browser speech APIs; basic testing only)
- [ ] Streaming replies (replies arrive whole, trace is shown after)
- [ ] Preference memory, live order push (SSE)
- [ ] Hinglish: the prompt allows it, but it is not tested

## Evals

`npm run eval` runs the first 30 sample intents against the app (set `BASE_URL`).
Each intent gets a fresh user via `/api/eval/token`. Results go to `eval-results.json`.

Run on 21 Dec 2026 against the live app, model `gemini-3.5-flash-lite`:

| Metric | Result |
|---|---|
| Task success | 20 / 30 |
| Constraint violations | 0 |
| Average tool calls | 2.5 |
| Average latency | 23.0 s |
| Total tokens | 156,993 |
| Cost | not billed (free tier) |

Success is a heuristic: a cart preview exists, or a question was asked when the intent expects one.
Some failures may be strict checks rather than agent errors.

**Failure analysis:** TODO (add one failed intent and what changed).

## AI usage log

- 21 Dec: Claude (Anthropic) planned the architecture and wrote the first version of the schema,
  auth, commerce API, guardrails, MCP server, Genie agent, UI and eval script.
- 21 Dec: I set up the database, keys, deployment and ran the tests and evals myself.

See `ARCHITECTURE.md` for the design and trade-offs.
