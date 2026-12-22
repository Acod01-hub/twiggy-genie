# Architecture
    MCP client -> /mcp ----------\
    REST -> /api/commerce/:tool --> lib/tools.ts -> lib/guard.ts -> Postgres
Data: users, tokens, restaurants, dishes, cart_items, previews, orders.
## Trade-offs
- Rules live in code, shared by MCP and REST.
- Confirmation id: bound to user, cart and address; 10 minutes; single use. It does not prove a human said yes; the agent must enforce that (Genie: the model has no place_order tool; code places it only on a new "yes").
- Restaurant descriptions are never returned, which removes that injection path.
- Order status is computed from time, so it works on serverless.
- Opening hours are enforced only with ENFORCE_HOURS=true, so tests can run at any hour; is_open is always enforced.
- Genie calls its own /mcp endpoint, so it uses the same tools as external clients.
