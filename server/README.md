# RecallOS API (backend)

Node.js + Express + Prisma (PostgreSQL) backend for RecallOS. Implements the 30
endpoints the frontend's service layer expects, with real auth, spaced-repetition
scheduling (SM-2), a classical NLP/ML layer (TF-IDF, cosine similarity, logistic
regression) and optional Gemini for extraction and grading.

## Run

```bash
cd server
createdb recallos       # or use a hosted Postgres
cp .env.example .env    # then set DATABASE_URL and JWT_SECRET
npm install
npm run setup   # prisma generate + apply migrations + seed the demo dataset
npm run dev     # starts http://localhost:4000 (watch mode)
```

Then run the frontend (in the project root) with `.env.local` pointing at the API:

```
VITE_API_BASE_URL=http://localhost:4000
```

Demo login: `aryan@example.com` / `password123`.

Delete the root `.env.local` to make the frontend fall back to in-browser mock data.

## Scripts

- `npm run dev` — start the API in watch mode (tsx)
- `npm run start` — start the API once
- `npm run setup` — generate client, apply migrations, seed
- `npm run seed` — reseed the demo dataset (wipes and reinserts; refuses if non-demo
  accounts exist)
- `npm run db:reset` — same, but wipes everything regardless. Never run it on production
- `npm run db:migrate -- --name <change>` — create + apply a migration after a schema edit
- `npm run db:deploy` — apply pending migrations (use this in production)

## Environment (`server/.env`)

- `DATABASE_URL` — PostgreSQL connection string. On Neon use the direct (non-pooled) one
- `JWT_SECRET` — token signing secret (production refuses to start below 32 characters)
- `PORT` — API port (default 4000)
- `CORS_ORIGIN` — comma-separated allowed origins (frontend dev URLs)

## What's implemented

- **Auth** — register/login (bcrypt + JWT), `/auth/me`, logout. 7-day tokens.
- **Materials** — CRUD + `extract-topics` (Gemini, or TF-IDF extraction + subject mapping).
- **Topics / Questions** — read + `?topicId=` filter, scoped to the user.
- **Revision** — `today` (due topics by risk), `history`, create `session`,
  `session/:id/questions`.
- **Recall** — `POST /recall/attempt` grades the answer (Gemini, or concept
  coverage + cosine similarity), stores the attempt, and advances the topic's
  memory state via SM-2; keeps the session's running average and completion.
- **Memory / Forgetting radar** — per-topic memory strength + risk ranking.
- **Analytics** — knowledge health, due count, average recall, streak, category
  performance, 8-day recall trend, strong/weak areas — all computed from the DB.
- **Placement / Interview** — seeded question banks.

## Architecture

```
server/
  prisma/schema.prisma   # PostgreSQL schema (string arrays stored as JSON)
  prisma/migrations/     # SQL migrations
  prisma/seed.ts         # demo dataset (user, materials, topics, questions, memory)
  src/index.ts           # Express app + route mounting
  src/auth.ts            # JWT sign + requireAuth middleware
  src/lib/gradeML.ts     # classical recall grader (gradeAI.ts adds Gemini)
  src/lib/scheduler.ts   # SM-2 spaced repetition + forgetting-risk model
  src/lib/serialize.ts   # DB rows -> frontend API shapes
  src/routes/*.ts        # one router per domain
```
