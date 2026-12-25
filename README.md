# Krikbuzz Live
Node, Express, ws, MongoDB, plain HTML/CSS/JS, Groq (optional), Redis (optional).

## Run
`npm install`, then set the variables from `.env.example` and run `npm start` (or `node --env-file=.env server.js`).
Tests: `npm test`. Contract test: `BASE_URL=http://localhost:3000 npm test`.

## Deploy free
1. MongoDB Atlas: create a free M0 cluster and a database user, allow network access from 0.0.0.0/0, copy the connection string.
2. Groq console: create an API key.
3. Push this folder to GitHub.
4. Render: New > Blueprint, pick the repo, fill in the variables.
5. Free instances sleep when idle. Point an uptime monitor at `/api/health` every 5-10 minutes.
6. Two instances (G1): set the same `REDIS_URL` (e.g. Upstash, TCP `rediss://` URL) and `MONGODB_URI` on both.

## Walkthrough answers
**Missed balls:** every ball gets a seq and is saved before fan-out. A reconnect sends `since`; the server buffers live messages, replays from the database, then flushes the buffer without duplicates.

**No invented stats:** the model only picks an intent for Ask; code computes the answer. Commentary and summaries containing a number absent from the facts are discarded.

**At 100,000 fans:** first, connections and fan-out CPU/bandwidth on each instance (add instances behind Redis). Then reconnect storms hitting MongoDB (cache recent balls in Redis), and per-message LLM moderation hitting rate limits.

## Known limits
Moderation falls back to a word list if the LLM is unavailable. Redis leader failover is not fenced. No push notifications or PWA.
