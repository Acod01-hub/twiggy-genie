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
- [ ] Commerce API, MCP server, Genie, evals
## AI usage log
- 21 Dec: Claude helped plan and draft the schema, seed and auth code.
