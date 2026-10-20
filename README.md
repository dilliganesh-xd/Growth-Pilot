# InGage AI

An AI business growth coach for small business owners, in English, Tamil and Hindi.
Pilot build: Boutique & Fashion owners in Tamil Nadu.

**Owner journey:** mobile OTP sign-up (name + consent) → 13-question chat interview (+ one AI follow-up) →
Growth Score across 6 areas → results walkthrough (profile, score, focus, AI, tools, plan) →
paywall *or* free 7-day challenge (A/B arm) → app: Home, 7-day challenge, 10 lessons, AI coach chat,
AI Studio, content plan, My Business (score history, business memory, plan, refunds, settings).

## Stack

| Part | Tech |
|---|---|
| Frontend | React 19 + Vite + TypeScript, Tailwind CSS 4, Radix, TanStack Query, i18next, PWA |
| Backend | Django 6 + Django REST Framework, django-modeltranslation (en/ta/hi content in the admin) |
| Data | SQLite locally, PostgreSQL via `DATABASE_URL` |
| Jobs | Celery + Redis (runs inline when `REDIS_URL` is not set) |
| AI | Anthropic API: small model for drafts, large model for coach chat (mock provider by default) |
| Payments | Razorpay one-time orders (mock checkout when keys are not set) |
| OTP | Console in development, MSG91 in production |

## Run locally

Two terminals. Nothing else is needed: no keys, no Redis, no Postgres.

```bash
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt     # macOS/Linux: .venv/bin/pip
.venv/Scripts/python manage.py migrate
.venv/Scripts/python manage.py seed               # interview, scoring rules, lessons, challenge, plans
.venv/Scripts/python manage.py createsuperuser    # for /admin (asks for phone + password)
.venv/Scripts/python manage.py runserver 127.0.0.1:8010
```

```bash
cd frontend
npm install
npm run dev        # http://127.0.0.1:5180  (proxies /api and /admin to :8010)
```

Open http://127.0.0.1:5180. In development the OTP is printed in the backend console and shown on the
code screen ("Test mode code"). Payments use a test sheet; no money moves.

Admin: http://127.0.0.1:5180/admin/ — content editor (questions, scoring points, focus rules, tools,
lessons, challenge days, plans, all with English/Tamil/Hindi tabs), owners, orders, one-click refund
approval, LLM usage, and **Pilot dashboard** (`/admin/metrics/`: funnel, conversion, revenue and LLM cost
per arm).

## Tests

```bash
cd backend && .venv/Scripts/python manage.py test apps
cd frontend && npx tsc -b && npm run build
```

## Configuration

Copy `backend/.env.example` to `backend/.env`. Key switches:

- `LLM_PROVIDER=anthropic` + `ANTHROPIC_API_KEY` — real AI. Models: `LLM_SMALL_MODEL` (default `claude-haiku-5-5`)
  and `LLM_LARGE_MODEL` (default `claude-sonnet-5-5`). Every call is logged with tokens and ₹ cost.
- `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` — real payments
  (webhook URL: `/api/webhooks/razorpay`).
- `OTP_PROVIDER=msg91` + `MSG91_AUTH_KEY` + `MSG91_TEMPLATE_ID` — real SMS.
- `DATABASE_URL=postgres://…`, `REDIS_URL=redis://…` — production data and workers.

Pilot switches live in the admin under **Site settings**: arm assignment (random split %, or force one arm),
one-challenge-day-per-calendar-day, refund window, support WhatsApp/email.

## Layout

```
backend/
  apps/accounts   users (phone), OTP, consent, account deletion
  apps/growth     segments, interview questions/options (scoring points), answers, Growth Score, focus rules, tools
  apps/learning   weeks, lessons (learn/see/try/use/save), 7-day challenge, progress, content plan, home feed
  apps/billing    plans, orders, entitlements, refunds, Razorpay, access rules (free / sprint / growth)
  apps/coach      LLM layer (mock + Anthropic), prompts, daily limits, usage/cost log, streaming chat
  apps/core       site settings, funnel events, metrics dashboard, seed content (apps/core/seed)
frontend/src
  pages/          Landing, Start (OTP), Interview, Results, Plans, Welcome, app/* (Home, Challenge, Learn, Lesson, Coach, Studio, ContentPlan, MyBusiness, Checkin)
  components/     UI kit, score ring/bars, AI generator, share card, layouts
  i18n/           en, ta, hi UI strings
```

## Before launch

- Native-speaker review of all Tamil and Hindi text (UI strings in `frontend/src/i18n`, content in `backend/apps/core/seed`).
- Lawyer review of `/terms` and `/privacy` (plain-language drafts).
- Real keys for Razorpay, MSG91 and Anthropic; production `SECRET_KEY`, `DEBUG=false`, Postgres, Redis, HTTPS.
