# Twiggy Genie
## Setup
    npm install
    cp .env.example .env.local   # add your Neon connection string
    npm run seed
    npm run dev
## Test token
    curl -X POST localhost:3000/api/eval/token -H 'content-type: application/json' \
      -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
## Feature status
- [x] Schema, seed, signup, login, eval token
- [x] Commerce API, guardrails, MCP server (/mcp)
- [x] Genie chat, tool trace, cart panel, voice, Hinglish prompt (voice and Hinglish not yet verified)
- [ ] Streaming replies, evals run (script ready, results pending)
## AI usage log
- 21 Dec: Claude also wrote the commerce, MCP, Genie, eval and test code.
- 21 Dec: Claude helped plan and draft the schema, seed and auth code.
## MCP
Endpoint `/mcp` (Streamable HTTP), header `Authorization: Bearer <token>`.
Test with `npx @modelcontextprotocol/inspector`.
