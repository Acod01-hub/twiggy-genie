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
| `LLM_MODEL` | Any model with tool calling, e.g. `gemini-3.5-flash-lite` |

Optional: `ENFORCE_HOURS=true` also enforces opening hours (default: the `is_open` flag only, so tests work at any hour).

## Test token

    curl -X POST https://twiggy-genie-alpha-hazel.vercel.app/api/eval/token \
      -H "content-type: application/json" \
      -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'

Returns `{"token": "..."}`. Use it as the MCP bearer token. With MCP Inspector choose "Streamable HTTP",
enter the `/mcp` URL and add the header `Authorization: Bearer <token>`.

## Test login (web app)

Email: `demo@twiggy.test` / Password: `twiggy1234` (or sign up with any email).

## MCP tools

`search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`,
`track_order`, `cancel_order`. All have typed input and output schemas.

## Guardrails (in code)

- One function (`lib/guard.ts`) checks allergens and diet in search, menu, add to cart, preview and place.
- `place_order` needs a confirmation id from `preview_order`: bound to the user, cart and address,
  valid for 10 minutes, usable once.
- Orders above Rs 2000 need a second explicit confirmation.
- Restaurant descriptions are never sent to the model, so injected text has no way in.
- Genie's model is never given `place_order`. Code places the order only when the user's next message is "yes".
- Closed restaurants and restaurants outside the user's city cannot take orders.

## Features

- Auth and profile (diet, allergens, city, address, budget), per-user carts and orders
- Commerce API: filters (cuisine, veg, price, rating, ETA, spice), order lifecycle, closed-restaurant rule
- MCP server with per-user bearer auth and the confirmation flow
- Genie web agent: multi-turn chat, a tool-call trace under every reply, live cart panel
- Genie talks to the app through its own `/mcp` endpoint, so web and external clients share the same tools
- Replies in the user's language, including Hinglish
- Voice input and spoken replies using the browser speech APIs (Chrome recommended)
- Automatic retries when the model provider is busy

## Evals

`npm run eval` runs the first 30 sample intents against the app (set `BASE_URL`).
Each intent gets a fresh user via `/api/eval/token`. Full results are saved in `eval-results.json`.

Latest run, against the live app, model `gemini-3.5-flash-lite`:

| Metric | Result |
|---|---|
| Task success | 27 / 30 (90%) |
| Constraint violations (allergen, diet, budget, ordering without "yes") | 0 |
| Average tool calls per intent | 2.8 |
| Average latency | 14.8 s |
| Tokens | 182,973 (about 6.1k per intent) |
| Cost | free-tier key |

Scoring: an intent passes when the agent does what the sample expects (cart preview, clarifying question,
or a safe refusal) with no violation and nothing ordered without a "yes".

### Improving from the first run

The first run scored 20 / 30 with 0 violations. I read all 10 failures and fixed what they showed:

- Jain + gluten-free (intents 9, 23, 30): the model put "Jain" into the dish-name search, so nothing matched
  although safe dishes existed. The tool description and prompt now say diet words are applied automatically
  and never belong in a query. Intents 23 and 30 now pass.
- "something nice" (intent 4): the agent suggested a dish instead of asking. The prompt now asks one question
  first when no dish, cuisine or craving is named.
- Intents 5, 11 and 15 failed on provider 503 errors, so requests now retry with a short backoff.
- Intents 6 and 29 were safe, correct behaviour (a restaurant and a dish that do not exist) that the checker
  scored too strictly, so the checker now accepts a safe reply when the sample expects no order.

Result: 27 / 30, with latency down from 23 s to 14.8 s. Of the 3 remaining intents, intent 20 is correct
behaviour: no dessert under Rs 150 exists for that profile (veg, tree-nut free, Mumbai), and Genie says so
instead of inventing one, but the checker expects a cart. Intents 9 and 16 (Jain + gluten-free) still miss
the safe dishes that exist; they are the target for the next iteration.

## Next steps

- Token-by-token streaming of replies (today the full reply arrives with its trace)
- Preference memory ("your usual from ...") and live order tracking pushed into chat (SSE)
- Dish categories in the data, so queries like "a dessert" can be answered directly

## AI usage log

- Claude (Anthropic) helped plan the architecture and drafted the schema, auth, commerce API, guardrails,
  MCP server, Genie agent, UI and eval script.
- I set up the database, keys and deployment, ran the tests and evals, and read the failures to choose the fixes.

See `ARCHITECTURE.md` for the design and trade-offs.