# GrowEasy CRM CSV Importer

An AI-powered tool that ingests messy, arbitrarily-formatted lead CSVs
(from Facebook Lead Ads, Google Ads, spreadsheets, other CRMs, etc.) and
maps them onto GrowEasy's fixed CRM schema — without requiring the source
file to use any particular column names or order.

**Flow:** Upload → Preview raw file → Confirm → AI extraction → Review
imported/skipped results → Download CRM-ready CSV.

## Why it's built this way

- **The AI's job is narrow and well-specified.** It only does column
  mapping / field extraction. It never decides whether the CRM should
  ultimately keep a row — see below.
- **Business rules are enforced in code, not by trusting the model.**
  After every AI batch comes back, `backend/src/utils/validators.ts`
  independently re-checks: is `crm_status` one of the four allowed
  values? Is `data_source` one of the five? Is there a usable email or
  mobile number? Rows failing the last check are skipped with a reason;
  invalid enum values are nulled rather than causing a skip. This means a
  model having an off day can't silently corrupt the CRM or drop good
  leads — the worst case is a field going blank, which is visible and
  recoverable.
- **Batching + JSON validation.** Rows are sent in batches (`AI_BATCH_SIZE`,
  default 20) to [OpenRouter](https://openrouter.ai), using its free-tier
  auto-router (`openrouter/free`) which picks whichever currently-available
  free model supports structured JSON output — this matters because
  OpenRouter's free model lineup rotates frequently, so hardcoding one
  specific free model ID would break over time. The AI's raw response is
  never trusted blindly: it's parsed defensively (stripping markdown
  fences or stray preamble text some models add despite instructions not
  to) and validated against a `zod` schema before use. Failed batches
  retry with backoff and, if still failing, skip just that batch (with
  the real error as the reason) instead of failing the whole import.
- **Multi-value fields.** If a row has more than one email or phone
  number, the first is used as the primary value and the rest are
  appended into `crm_note` rather than discarded.

## Project layout

```
groweasy-csv-importer/
├── backend/    Express + TypeScript API (CSV parsing, AI extraction, validation)
└── frontend/   Next.js + TypeScript UI (upload, preview, results)
```

## Running it locally

### 1. Backend

```bash
cd backend
cp .env.example .env
# edit .env and set OPENROUTER_API_KEY=sk-or-v1-...
# (sign up free at https://openrouter.ai -- no card required)
npm install
npm run dev        # http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env.local   # defaults already point at localhost:4000
npm install
npm run dev         # http://localhost:3000
```

Open http://localhost:3000, upload a CSV, review the preview, confirm,
and the results screen will show what was imported vs. skipped (with
reasons), plus a button to download the mapped CRM CSV.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | backend/.env | Required. Free — sign up at [openrouter.ai](https://openrouter.ai), no card needed. |
| `OPENROUTER_MODEL` | backend/.env | Defaults to `openrouter/free` (auto-picks an available free model). Pin a specific model (e.g. `meta-llama/llama-3.3-70b-instruct:free`) if you want consistent behavior instead of auto-routing. |
| `AI_BATCH_SIZE` | backend/.env | Rows per AI call. Free-tier rate limits (commonly ~20 req/min) make smaller batches safer for large files. |
| `AI_MAX_RETRIES` | backend/.env | Retry attempts per batch before that batch is skipped. |
| `FRONTEND_ORIGIN` | backend/.env | CORS allow-list, set to your deployed frontend URL in production. |
| `NEXT_PUBLIC_API_BASE_URL` | frontend/.env.local | URL of the backend API. |

## Deploying

- **Backend**: any Node host (Render, Railway, Fly.io, a VM). `npm run build && npm start`.
- **Frontend**: Vercel is the path of least resistance for Next.js;
  `npm run build && npm start` works anywhere else too. Set
  `NEXT_PUBLIC_API_BASE_URL` to the deployed backend's URL.

## Notes / things I'd do next with more time

- Free OpenRouter models typically cap out around 20 requests/minute and
  a few hundred/day, shared across all free models on your account. Fine
  for demos and moderate CSVs; for large files or production volume,
  either add OpenRouter credits (unlocks higher limits on the same code
  path) or pin `OPENROUTER_MODEL` to a paid model.
- Add authentication in front of the import endpoint before exposing it
  publicly — right now it's rate-limited but not authenticated.
- Stream progress per-batch to the frontend (e.g. via SSE) instead of
  waiting for the whole file to finish, for very large files.
- Add a "map my own column" override step for the handful of rows the AI
  is least confident about, instead of an all-or-nothing skip.
- The system font stack is used in place of `next/font/google` so the
  project builds without needing to reach Google's font CDN; swap back to
  `next/font/google` for the exact Space Grotesk / Inter / JetBrains Mono
  typefaces once you have normal internet access at build time.
