# RecallOS

A placement-focused spaced-repetition learning app. It tracks how well you remember
each topic, flags what you are about to forget, and quizzes you with active-recall
questions — backed by a real API with an SM-2 spaced-repetition scheduler.

**Live:** https://recallos-self.vercel.app (demo login: `aryan@example.com` / `password123`)

[![Watch the RecallOS video (56 seconds, with sound)](docs/video-cover.jpg)](https://cdn.jsdelivr.net/gh/Viratgupta13/recallos@main/docs/video.mp4)

*Click to watch: RecallOS in 56 seconds, with sound.*

> The React frontend, Express API and PostgreSQL database are deployed on Vercel and Neon.
> Topic extraction, question generation and answer grading use Google Gemini when a key is
> set and fall back to a classical NLP/ML layer (TF-IDF, cosine similarity, logistic
> regression) otherwise.

## Features

- **Auth** — register / login with bcrypt password hashing and JWT-protected routes.
- **Learning inbox** — add study notes by typing, pasting, or **importing a PDF** (text
  extracted in the browser).
- **Topic & question generation** — notes are turned into topics, each with recall
  questions and key concepts. Uses Gemini when `GEMINI_API_KEY` is set; otherwise
  TF-IDF keyphrase extraction. Notes filed under a generic category ("Other", "Java"...)
  are mapped onto a CS subject by cosine similarity, so they line up with placement tests.
- **Revision engine** — a daily plan of the topics that are actually due, by forgetting risk.
- **Answer evaluation** — typed answers are scored with "remembered" vs "missing" concepts:
  by meaning with Gemini, or without it by 65% concept coverage (stemmed) + 35% TF-IDF
  cosine similarity to the model answer, so paraphrases still earn credit.
- **Memory & scheduler** — an SM-2 scheduler updates each topic's memory strength and
  next-review date after every attempt.
- **Forgetting radar** — per-topic risk (low / medium / high) = a logistic-regression
  model's probability that the topic is forgotten, from memory strength, time since review,
  how overdue it is, review count and mock-test weakness.
- **Placement mock tests** — 10 timed MCQ tests, 120 questions (aptitude, DSA, OOP, DBMS,
  OS, networks, coding) with per-subject scores and an answer review. Every wrong answer is mapped onto
  the student's own topics; those topics lose memory strength, become due now, and are
  flagged so they jump to the top of today's revision and the forgetting radar.
- **Dashboard & analytics** — knowledge health, due count, average recall, streak, recall
  trend and strong / weak areas.

## Tech stack

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Zustand,
React Hook Form + Zod, Recharts, pdf.js.

**Backend:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, JWT, bcrypt, optional
Google Gemini. The SM-2 scheduler, placement engine and classical NLP/ML layer are
hand-written (no ML libraries). Unit tests use Node's built-in test runner.

**Testing:** Vitest + Testing Library (frontend), `node:test` (backend).

**Hosting:** Vercel (web + API) and Neon (PostgreSQL).

## Classical NLP / ML layer

Used whenever Gemini is not configured or fails, so the app works offline.

| Job | Method | Code |
| --- | --- | --- |
| Text preprocessing | tokenizing, stop words, suffix-stripping stemmer | `server/src/lib/nlp/text.ts` |
| Topic extraction | TF-IDF ranking of acronyms, two-word phrases and words; IDF over a CS reference corpus + the note's sentences | `server/src/lib/extract.ts` |
| Subject mapping | cosine similarity of TF-IDF vectors against six subject profiles (DSA, OOP, DBMS, OS, CN, React) | `server/src/lib/nlp/subjects.ts` |
| Answer grading | concept coverage + cosine similarity to the model answer | `server/src/lib/gradeML.ts` |
| Forgetting risk | logistic regression (gradient descent, L2) | `server/src/lib/riskModel.ts` |

The risk model has no real review history to learn from yet, so it is trained on 3,000
reviews simulated from an exponential forgetting curve (seeded, deterministic). On 2,000
held-out simulated reviews it reaches about 81% accuracy (AUC 0.86). Print the weights and
scores with `cd server && npm run model:report`.

## Run it locally

Requires Node.js 20.19+ and PostgreSQL (local, or a hosted one such as Neon).

**1. Backend** (from `server/`):

```bash
cd server
createdb recallos       # or create a database on a hosted Postgres
cp .env.example .env    # then set DATABASE_URL and JWT_SECRET
npm install
npm run setup   # generate Prisma client, apply migrations, seed demo data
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
grading. Without it everything still works with the classical NLP/ML layer.

**Tests and checks**

```bash
cd server && npm test           # 35 tests: NLP/ML layer, scheduler, placement engine
cd server && npm run model:report  # risk-model weights + held-out accuracy
cd server && npm run db:reset   # wipe ALL data in DATABASE_URL and reseed the demo
npm test                        # 12 frontend tests (Vitest, mock mode)
npm run lint && npm run build   # frontend lint + type-check + production build
```

> Remove `.env.local` (or leave `VITE_API_BASE_URL` empty) to run the frontend on built-in
> mock data, without the backend.

## Deploy

Two Vercel projects from this repo, plus a hosted PostgreSQL database (e.g. Neon).

| Project | Root directory | Environment variables |
| --- | --- | --- |
| API | `server` | `DATABASE_URL` (pooled), `JWT_SECRET` (32+ random characters), `CORS_ORIGIN` (the web URL), optional `GEMINI_API_KEY` |
| Web | repo root | `VITE_API_BASE_URL` (the API URL; without it the site runs on mock data) |

Apply migrations with the direct (non-pooled) connection string before the first deploy and
after each schema change: `cd server && DATABASE_URL="..." npm run db:deploy`.

## Project structure

```
src/        React app (pages, components, services, stores, types)
server/     Express + Prisma API
  src/routes/     one router per domain (auth, materials, revision, recall, ...)
  src/lib/        graders, SM-2 scheduler, risk model, topic generator, placement engine
  src/lib/nlp/    stemmer, TF-IDF, subject profiles + mapping
  prisma/         schema, migrations, seed
  scripts/        model report
  test/           unit tests
shared/     placement question bank (used by the API and the frontend mock mode)
```

---

© 2026 Virat Gupta. **All rights reserved.** Code is public for viewing only; reuse needs written permission.
