# Krikbuzz Live — Architecture

## 1. High-Level System Diagram

```text
+-------------------------------------------------------------------+
|                     Client (PWA - Dark Mode)                      |
|  public/index.html • public/style.css • public/app.js • sw.js     |
|  - Live T20 Demo HUD, Ball-by-Ball Commentary, Win Prob & Field   |
|  - Over Predictions (0-5, 6-10, 11+) & Top Fans Leaderboard       |
|  - Moderated Fan Chat, Ask the Match (AI), Always-Visible Auth    |
+------------------------+-----------------------+------------------+
                         | HTTPS / REST          | WebSocket (ws)
                         v                       v
+-------------------------------------------------------------------+
|                 Backend (Node.js + Express on Render)             |
|                         server.js • logic.js                      |
|  - JWT + bcrypt Stateless Auth (/api/auth/login, /api/auth/signup)|
|  - Prediction Engine & Over-Lock Validation (400 / 409 guards)    |
|  - Live T20 Match Simulator & External Scores/News Fetcher        |
+-------+-------------------------+-----------------------+---------+
        |                         |                       |
        v                         v                       v
+---------------+        +----------------+      +-----------------+
| MongoDB Atlas |        | Redis (opt.)   |      | Groq AI (opt.)  |
| - Users       |        | - API Caching  |      | - Match Q&A     |
| - Predictions |        | - Chat Rate    |      |   ("Ask the     |
| - Fan Chat    |        |   Limiting     |      |    Match")      |
| - Leaderboard |        +----------------+      +-----------------+
+---------------+

2. Data Model
Users (users collection in MongoDB)
_id: ObjectId

name: String (display name shown in Fan Chat & Leaderboard)

email: String (unique, indexed)

passwordHash: String (bcrypt salted hash)

createdAt: Date

Predictions (predictions collection in MongoDB)
_id: ObjectId

userId: ObjectId (references users._id)

matchId: String

innings: Number

over: Number

bucket: String ("0-5" | "6-10" | "11+")

pointsAwarded: Number (used to aggregate Top Fans leaderboard)

createdAt: Date

Constraint: Prevents duplicate submissions for the same user/over (409 Conflict when locked or already submitted).

Fan Chat (messages collection in MongoDB)
_id: ObjectId

userId: ObjectId

userName: String

text: String (moderated)

mood: String (crowd mood tag)

createdAt: Date

Ephemeral / Cached Layer (Redis)
Cached external match/news responses (reduces upstream API latency and rate-limit hits).

Per-user rate-limiting keys for real-time Fan Chat.

3. Key Architectural Trade-Offs
Render (Persistent Node Server) vs. Serverless (Vercel Functions):

Choice: Deployed on Render with a persistent Express + ws process.

Trade-off: Slightly slower cold starts on the free tier, but enables real-time WebSocket broadcasts for the live T20 simulator and Fan Chat without external pub/sub brokers.

MongoDB Atlas + Optional Redis vs. Strictly Relational SQL:

Choice: MongoDB for flexible match/chat/prediction documents, with Redis treated as optional for caching and rate limiting.

Trade-off: Gives up strict multi-table foreign-key joins in favor of fast iteration, easy leaderboard aggregations, and graceful fallback when Redis isn't configured locally.

Vanilla HTML/CSS/JS + PWA Service Worker (krikbuzz-v3) vs. Heavy Frontend Framework:

Choice: Zero-build plain JS/CSS frontend with a versioned Service Worker.

Trade-off: Requires careful manual DOM state management and cache busting (?v=3) on updates, but keeps bundle size tiny, eliminates build complexity, and ensures instant load times on mobile networks.

Floating HTML Auth Trigger vs. Dynamic Header Injection:

Choice: Pinned #fixedAuthBtn directly inside public/index.html instead of injecting it solely inside the dynamic ticker strip via JS.

Trade-off: Occupies a small corner of the viewport, but guarantees the Login/Sign Up control is always accessible across desktop, mobile portrait/landscape, and Incognito sessions regardless of ticker re-renders.
