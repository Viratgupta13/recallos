# RecallOS

A placement-focused spaced-repetition learning app. It tracks how well you remember
each topic, flags what you are about to forget, and quizzes you with active-recall
questions — backed by a real API with an SM-2 spaced-repetition scheduler.

> Status: in progress. The React frontend and a real Node/Express + SQLite backend run
> end-to-end, including placement mock tests that feed weak topics back into revision.
> Topic extraction, question generation and answer grading use Google Gemini when a key is
> set and fall back to deterministic logic otherwise. Not deployed yet.

## Features

- **Auth** — register / login with bcrypt password hashing and JWT-protected routes.
- **Learning inbox** — add study notes by typing, pasting, or **importing a PDF** (text
  extracted in the browser).
- **Topic & question generation** — notes are turned into topics, each with recall
  questions and key concepts. Uses Gemini when `GEMINI_API_KEY` is set; otherwise
  deterministic keyword/phrase extraction.
- **Revision engine** — a daily plan of the topics that are actually due, by forgetting risk.
- **Answer evaluation** — typed answers are scored with "remembered" vs "missing" concepts:
  by meaning with Gemini, or by keyword/stem concept coverage without it.
- **Memory & scheduler** — an SM-2 scheduler updates each topic's memory strength and
  next-review date after every attempt.
- **Forgetting radar** — per-topic risk (low / medium / high) from memory strength and how
  overdue the review is.
- **Placement mock tests** — 10 timed MCQ tests (aptitude, DSA, OOP, DBMS, OS, networks,
  coding) with per-subject scores and an answer review. Every wrong answer is mapped onto
  the student's own topics; those topics lose memory strength, become due now, and are
  flagged so they jump to the top of today's revision and the forgetting radar.
- **Dashboard & analytics** — knowledge health, due count, average recall, streak, recall
  trend and strong / weak areas.

## Tech stack

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Zustand,
React Hook Form + Zod, Recharts, pdf.js.

**Backend:** Node.js, Express, TypeScript, Prisma ORM, SQLite, JWT, bcrypt, optional
Google Gemini. The SM-2 scheduler, risk model, fallback grader and placement engine are
hand-written. Unit tests use Node's built-in test runner.

**Planned:** classical NLP/ML layer (TF-IDF topic extraction, CS-subject mapping,
cosine-similarity grading, logistic-regression risk), Postgres, and deployment.

## Run it locally

Requires Node.js 18+.

**1. Backend** (from `server/`):

```bash
cd server
cp .env.example .env
npm install
npm run setup   # generate Prisma client, create the DB, seed demo data
npm run dev     # http://localhost:4000
```

**2. Frontend** (from the project root, in another terminal):

```bash
npm install
echo "VITE_API_BASE_URL=http://localhost:4000" > .env.local
npm run dev     # http://localhost:5173
```

Demo login: `aryan@example.com` / `password123`.

Optional: put a free Gemini key in `server/.env` (`GEMINI_API_KEY`) for AI extraction and
grading. Without it everything still works with the deterministic fallback.

**Tests and checks**

```bash
cd server && npm test        # grader, scheduler, risk model, placement engine
cd server && npm run db:reset  # wipe and reseed the local database
npm run lint && npm run build  # frontend lint + type-check + production build
```

> Remove `.env.local` (or leave `VITE_API_BASE_URL` empty) to run the frontend on built-in
> mock data, without the backend.

## Project structure

```
src/        React app (pages, components, services, stores, types)
server/     Express + Prisma API
  src/routes/     one router per domain (auth, materials, revision, recall, ...)
  src/lib/        grader, SM-2 scheduler, topic/question generator, placement engine
  prisma/         schema + seed
  test/           unit tests
shared/     placement question bank (used by the API and the frontend mock mode)
```

---

© 2026 Virat Gupta. **All rights reserved.** Code is public for viewing only; reuse needs written permission.
