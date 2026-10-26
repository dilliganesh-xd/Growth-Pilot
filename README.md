# InGage AI

An AI business growth coach for small business owners, in English, Tamil and Hindi.
Pilot build: Boutique & Fashion owners in Tamil Nadu.

**Owner journey:** 14 tap questions with insight screens (no account needed; answers stay on the phone) →
mobile OTP sign-up (name + consent), which moves the answers to the account → one AI follow-up question →
Growth Report (score across 6 areas, comparison with other shops, 3 things to fix, 4-week projection, AI help,
tools, plan, PDF, share card) → 7-Day Growth Challenge (₹149, one-time), Growth (₹699/month, ₹499 launch price for
early users, ₹4,999/year after the first success) or Growth Pro (₹1,299/month, ₹8,999/year after the first success);
plans renew until cancelled; there is no free plan, "Not now" goes back to the report → app: Home (streak and today's step),
My plan: one path of 22 days over 4 weeks, each day a short lesson (where one fits) then a task with an AI helper
(week 1 on every plan, weeks 2-4 on the Growth plan; lessons open with their day), a post maker that turns the
owner's photo and the AI caption into a ready Instagram post, "one photo → a week of marketing", a "Write in"
language choice on every AI helper, lesson library, AI coach chat, AI Studio, My posts, weekly check-in and weekly
report, My Business (level, business memory, plan, refunds, language, theme, delete account).

Owner level: the Growth Score sets Beginner (below 55: lessons first, 3 campaign tasks a week) or Intermediate
(lessons optional, campaign first on Home, 4 tasks a week). The owner can change it in My Business.

Campaign Studio (Growth): one campaign every 4 weeks. The owner picks a goal (more orders, more walk-ins, clear slow
stock) and gets a 4-week plan: week 1 plan and create, week 2 create, week 3 run, week 4 improve. A festival inside the
campaign adds its pack a week before the day. Tools: "Create 3 posters" (1080 x 1350, drawn on the phone in Tamil,
Hindi or English fonts; AI writes the words only, the owner's offer is drawn exactly as typed), festival packs (4 posts,
poster, WhatsApp broadcast, greeting), and "My month" (numbers vs the last campaign, sales total, Growth Score change,
which posts worked, one tip worked out from the numbers, "Plan next month"). AI never adds prices, discounts or dates:
an answer with a number the owner did not give falls back to the template.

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
lessons with an optional picture (Learn step) and YouTube or .mp4 video link (See step), challenge days, plans,
all with English/Tamil/Hindi tabs), owners, orders, one-click refund
approval, LLM usage, and **Pilot dashboard** (`/admin/metrics/`: funnel, conversion, revenue and LLM cost
by plan).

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
- `DATABASE_URL=postgres://…`, `REDIS_URL=redis://…` — production data and workers. With Redis, AI backgrounds
  are made by a Celery worker (`celery -A config worker`); without it they run inside the request.
- `IMAGE_PROVIDER=gemini` + `GEMINI_API_KEY`, or `IMAGE_PROVIDER=openai` + `OPENAI_API_KEY` — real AI poster
  backgrounds (default `mock`: drawn patterns, no cost). `IMAGE_MODEL` overrides the model; `IMAGE_COST_INR` is the
  cost logged per new image. Check model names and prices before launch. Everything goes through
  `apps/coach/images.py`, so the provider can change without touching the app.

Pilot switches live in the admin under **Site settings**: one-challenge-day-per-calendar-day, refund window,
support WhatsApp/email, and the launch offer (on/off and an optional end date).

## Layout

```
backend/
  apps/accounts   users (phone), OTP, consent, account deletion
  apps/growth     segments, interview questions/options (scoring points), answers, Growth Score, focus rules, tools
  apps/learning   weeks, lessons (learn/see/try/use/save), daily tasks (7-day challenge + weeks 2-4), progress, content plan, home feed
  apps/billing    plans, orders, entitlements, refunds, Razorpay, access rules (sprint / growth; no free plan)
  apps/coach      LLM layer (mock + Anthropic), prompts, daily limits, usage/cost log, streaming chat
  apps/core       site settings, funnel events, metrics dashboard, seed content (apps/core/seed)
frontend/src
  pages/          Landing, Interview, Start (OTP), Results, Plans, Welcome, app/* (Home, Challenge, PlanTasks, Learn, Lesson, Coach, Studio, ContentPlan, MyBusiness, Checkin, WeeklyReport)
  components/     UI kit, score ring/bars, AI generator, share card, layouts
  i18n/           en, ta, hi UI strings
```

## Payments and subscriptions

- **7-Day Growth Challenge** (₹149) is a one-time Razorpay order. **Growth** monthly (₹699) and yearly (₹4,999) are
  Razorpay Subscriptions (UPI autopay or card mandate) that renew until the owner cancels in My Business; access
  continues to the end of the paid period.
- Setup: in Razorpay Dashboard > Subscriptions > Plans, create a monthly ₹699 plan and a yearly ₹4,999 plan, then
  paste each plan id into Admin > Plans > *Razorpay plan id*. Webhook URL `/api/webhooks/razorpay` with events
  `payment.captured`, `order.paid`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`,
  `subscription.completed`. Each renewal charge becomes an order and extends access by one period.
- Test mode (no keys): payments are test payments. Run `python manage.py renew_mock_subscriptions` daily to simulate
  renewals of test subscriptions.
- Pricing ladder (`apps/core/seed/pricing.py`): the launch price plan (`growth_launch`, ₹499) replaces Growth monthly
  while Site settings > launch offer is on; owners keep it while they stay subscribed. Yearly plans (`after_success`)
  are offered after the owner's first success: finished the 7-day challenge, did 4 campaign tasks, or read a monthly
  review; Home then shows the yearly saving to monthly owners. Create Razorpay plans for `growth_launch`,
  `growth_monthly`, `growth_yearly`, `pro_monthly` and `pro_yearly`.
- Switching plans: the new subscription is created with `start_at` = the end of the paid period (no overlap, no
  proration); the old one is set to stop at its cycle end. One switch at a time; cancelling also drops the switch.
- Business Packs (₹199-499, one-time Razorpay orders): content in Admin > Packs (tasks with a tool, AI helper or fixed
  message). Festival is included in Growth; Growth Pro includes every pack.
- AI backgrounds: 20 a month on Growth, 75 on Pro (`ALLOWANCE` in `apps/coach/images.py`), then bought credits
  (`images_20`, ₹199 for 20, no expiry). Warning at 80%. Owners pick a style, never free text; a style has 4 variants
  shared by everyone, so repeats cost nothing but still count. Admin > Image jobs shows cost per image.
- Expert help (review ₹999, call ₹1,999, setup ₹4,999-7,500) and the Do-it-for-me waitlist are requests in Admin >
  Service requests: call the owner back, confirm, then take payment. Expert help opens after the first success.
- Campaigns pick their tasks from Admin > Week actions (the template library; tool, topic and fixed message per task)
  and Festivals. Task order per goal is `LAYOUTS` in `apps/learning/campaign.py`. Check moving festival dates
  (Diwali) every year.

## Static demo (no backend)

A clickable demo of the full owner journey that runs on any static host (Netlify, Vercel, GitHub Pages,
Cloudflare Pages, S3) with no server. The Django API is re-implemented in the browser (`frontend/src/demo/server.ts`)
with the same rules and response shapes, and the owner's data is kept in the browser's localStorage.

```bash
cd backend && .venv/Scripts/python manage.py export_demo ../frontend/src/demo/content.json   # after content changes
cd frontend && npm run build:demo                                                              # -> frontend/dist-demo/
```

Upload the contents of `frontend/dist-demo/`. It uses `#/` URLs and relative paths, so it works in any folder with no
rewrite rules. In the demo: the sign-in code is shown on screen, payments are test payments, AI answers are the
backend's template answers, daily tasks open one after another without waiting a day, and the weekly check-in
can be tried once straight away. "Delete my account" in My Shop resets the demo. The normal build (`npm run build`)
does not include any demo code.

## Deploy

One Docker image serves the API, the admin and the built React app (WhiteNoise, compressed, hashed files cached).
`docker-compose.yml` runs it with a Celery worker, Postgres 17 and Redis 7 on one machine.

```bash
cp .env.example .env              # fill in SECRET_KEY, hosts, POSTGRES_PASSWORD and the service keys
docker compose up -d --build
docker compose exec web python manage.py seed             # first time only: it overwrites content edited in the admin
docker compose exec web python manage.py createsuperuser
```

Put HTTPS in front (Caddy, Nginx, or the platform's load balancer) and point it at port 8000. The container runs
migrations on start. Health check: `GET /api/health` (exempt from the HTTPS redirect).
The same image runs on Render, Railway, Fly.io or a VPS: set the variables from `.env.example`, plus
`DATABASE_URL` and `REDIS_URL` from the platform, and run a second service with
`celery -A config worker` for background jobs. Razorpay webhook URL: `https://<your-domain>/api/webhooks/razorpay`.

CI (`.github/workflows/ci.yml`) runs the backend tests, a missing-migrations check, the frontend type check and
build, and a Docker build on every push and pull request.

## Before launch

These need people, keys or decisions, not code:

- Native-speaker review of all Tamil and Hindi text (UI strings in `frontend/src/i18n`, content in `backend/apps/core/seed`).
- Lawyer review of `/terms` and `/privacy` (plain-language drafts).
- Real keys for Razorpay, MSG91 (with a DLT-approved OTP template) and Anthropic; production `SECRET_KEY`, domain, HTTPS.
- Try it with 2-3 boutique owners on real phones (Android Chrome and iPhone Safari), including the PDF download.
- Pick an analytics tool if you want one beyond the built-in pilot dashboard.
