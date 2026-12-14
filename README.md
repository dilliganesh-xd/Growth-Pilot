# Growth Pilot

AI marketing for small shops, in English, Tamil and Hindi: the AI makes the ads, posters, carousels and reels and plans
the month; ads run on the owner's own Meta ad account; customers message on WhatsApp and land in one leads list.
This is **v2** (branch `v2-marketing`). The earlier learning version (daily lessons and coaching) is on `main` and is
described further down, under "Learning version".

## What the owner gets (v2)

1. **Describe** (`/describe`, no sign-up yet): one line about the business (type or speak), category, shop, city,
   products and WhatsApp number, then the logo and 1-6 product photos. The first ad is made straight away.
2. **First ad** (`/first-ad`): an Instagram & Facebook ad from their own photo and logo. "Save my ad, start free" asks
   for the mobile number; sign-up saves the business, the logo and photos and the ad, and starts 7 free days.
3. **Meta ads** (`apps/marketing/connector.py`, `meta.py`): Connect Meta account once (Facebook Login for Business),
   pick the ad account and Page, pass the account check (active, card or UPI, INR, WhatsApp linked), set a monthly
   limit and agree to the wording on screen. Then Launch: a Click-to-WhatsApp ad on their own account. Meta bills the
   owner; Growth Pilot never holds ad money. Pause, resume, stop, budget changes and hourly results from Meta.
4. **Creatives**: posters (3 designs, brand kit), carousels (5 slides, `lib/carousel.ts`), reels from photos
   (`lib/reel.ts`), posts and captions, the daily ready post, festival packs. Everything carries the logo and number.
5. **Marketing calendar** (`apps/marketing/calendar_plan.py`, `/app/calendar`): the month planned from the business and
   festivals (3, 4, 5 or 7 posts a week; reels, carousels, posters; suggested Meta ads that fit the monthly limit).
6. **Leads** (`/app/leads`): WhatsApp chats, the free enquiry page (`/p/<slug>`) and tracked WhatsApp links
   (`/w/<code>`), with follow-up reminders and "bought" with the order value.
7. **Results** (`/app/results`, `apps/marketing/results.py`): each week's spend, chats, buyers and sales against the week
   before, with up to three next steps; a Monday message with last week's numbers.
8. **The AI and the team** run ads through the same connector: the AI ad manager's morning check pauses waste and
   alerts; the team uses `/ops` and the MCP server (`/mcp`, Claude Desktop / Claude Code). Launches and budget rises
   by them wait for the owner's approval (autopilot is off: `META_AUTOPILOT`). Every action is in the activity log.

**Pricing** (`apps/billing/allowance.py`): 7 days free (3 AI ads, 15 AI creatives), Growth ₹499 launch / ₹699
(8 ads, 40 creatives a month, up to 4 AI videos), Growth Pro ₹1,299 (25 ads, 100 creatives, up to 6 AI videos), 20 credits ₹199 (20 creatives or 4 ads).
After the trial the owner keeps leads, results, the page and ad controls; making new things needs a plan.

---

## Learning version (on `main`)

An AI business growth coach for small business owners, in English, Tamil and Hindi.
Pilot build: Boutique & Fashion owners in Tamil Nadu.

**The integrated platform (current, from the Growth Pilot infographic):**

1. **Discover**: landing page (about, how it works, the four studios, business categories, plans with 7 days free,
   testimonials, FAQs and contact) → Get started / Register (mobile + code + name).
2. **Assess**: 11 parts (personal details at registration, then business information, category, stage, products &
   services, digital presence, challenges, digital skill level, goals, learning interests, preferred language) →
   **Personalised Business Profile + AI recommendations**. The goal answer becomes the plan goal; the language answer
   switches the app and the AI.
3. **Learn**: **7 days free** (no payment): the daily plan's week 1 and every lesson are open; Creative, Marketing and the
   Assistant work with small daily limits (Site settings: `trial_ai_per_day`, `trial_coach_per_day`, `trial_days`).
   After the trial: choose Growth or Growth Pro → payment → subscription active. Profile and progress stay visible after
   the trial; new work asks for a plan. The Rs 149 week is no longer sold.
4. **Grow**: five tabs: Home, Learn (AI Skilling Studio), Create (AI Creative Studio: posters & flyers, posts, captions,
   festival creatives, reels & short videos, brand templates), Market (AI Marketing Studio: marketing plans, content
   calendar, campaigns, offers, target customers, insights) and Assistant (AI Business Assistant). CRM, lead management,
   follow-ups, social inbox, visibility and analytics are shown as "coming soon".

**Central business profile** (Profile, via the avatar): business information, goal, preferences, the daily reminder
and the **brand kit**: logo (upload, or "make one from my shop name"), two colours, a poster style (Elegant, Bold sale,
Minimal, Festive), mobile / WhatsApp number, email, Instagram (optional) and a tagline. **No poster or video is made
before the brand kit is complete**: the daily poster/video tasks and the Posters, Video and Pack studios show the
brand kit first (`brand.complete` in `GET /api/business`). Every poster then carries the logo, the colours and a
contact strip (phone and Instagram), drawn in the chosen style (`frontend/src/lib/poster.ts`, `drawStyled`); the owner
can switch style on each poster.

**The daily plan: a personal syllabus.** After the goal, every day is one topic: **Learn** (a recorded video, the
lesson, 3 key points and a one-question knowledge check), then **3-4 tasks**, each **Do → Run**, about **20-40 minutes**
in all (every task shows its minutes). The day is done (and the streak grows) when every task is ticked.

- **Syllabus** (`apps/core/seed/syllabus.py`, admin: Modules, Topics with their tasks inline): 8 modules, 39 topics,
  151 tasks. 1 Get set up online, 2 Content that sells (posters), 3 Short videos, 4 WhatsApp selling, 5 Offers,
  6 Customers coming back, 7 AI for your business, 8 Numbers and growth, plus a weekly review.
- **Built from the assessment** (`apps/learning/path.py`): the goal sets the order of modules; intermediate owners skip
  set-up topics for channels they already use (Instagram, Google, WhatsApp, AI) and get the extra tasks; learning
  interests come first inside a module; the weakest Growth Score area gets its topic on day 2; every 7th day is the
  weekly review. A new goal only reorders the days ahead, never days already started. Modules are numbered in the
  owner's own order.
- **Learn**: `video_url` per topic and per language (empty shows "video coming soon"); the check answer is stored
  (`check_correct`), right or wrong it shows the answer and the day goes on.
- **Do / Run, by task type**: *poster* (4 brand styles, photo, product, offer), *video* (9:16 from photos, made on the
  phone), *WhatsApp message* (AI words, open WhatsApp), *AI text* (caption, 3 post ideas, offer message, follow-up,
  quick replies, reel script, product details, reply to a complaint, business bio, month plan; Run shows where to put
  it: catalogue, profile, Google, quick replies, boosted post, notes) and *numbers* (this week's enquiries and orders,
  saved as the week's result).
- **Habit**: daily streak with one streak saver a week (one missed day does not break it), badges at 1/3/7/14/28/60
  days, proof counters (posts, messages, texts, enquiries, orders), a weekly recap (days, tasks, minutes), an "only 10
  minutes today?" card, an evening nudge on Today after 6 pm, and a path that keeps going (all done shows "your path
  keeps going"; new topics added in the admin join the end).
- **Reminders**: on at 9 am when the goal is set; the owner picks the time and the 8 pm evening nudge on Profile
  (`daily/reminder`). `python manage.py send_daily_reminders` sends what is due (run it every 15 minutes): the daily
  and evening nudges, the Monday "your plan is ready", Sunday 6 pm numbers (only if not entered), a festival 7 days
  before, and the monthly check-in. Each goes to the owner's phone as a **web push notification** when they turned
  it on (Profile reminder card or the welcome tour; needs the installed app or a browser with push) and is recorded
  as a `reminder_sent` event. WhatsApp: plug a provider into `apps/learning/reminders.py` `notify()`.
- **Content calendar** (Grow -> Plan your marketing, `/app/content`, API `calendar?start=`): one week, Monday to
  Sunday. Each day shows the weekly plan's tasks, festivals and the posts the owner scheduled. Saved posts with no
  day sit below and go onto the chosen day in one tap; a post can also be written straight onto a day
  (`content` POST with `planned_for`). On the morning of a scheduled post the owner gets a reminder naming it
  (kind `post`, `apps/learning/calendar.py` + `reminders.py`).
- **Grow mode (Weekly Plan)**: after the learning path, Today runs on a plan made every Monday
  (`apps/learning/weekly_plan.py`, API `weekplan`, `weekplan/<key>/done`). Growth and the trial get 5 tasks
  (Mon offer, Tue poster, Thu follow-up, Fri old customers, Sun numbers); Pro gets one every day (adds a reel and
  reviews) plus a 4-week campaign in the first week of the month. Last week's numbers steer it (few enquiries ->
  more posting; many enquiries, few orders -> follow-up), the weakest area gets its task, a festival within 10 days
  swaps in its poster pack (Growth: once a month; Pro: every festival) and the monthly check-in lands on Sunday
  every 28 days. Each task opens the AI studio that does it. While learning, the same plan shows on Grow and each
  day shows where it sits in the weekly routine (Plan, Make & post, Follow up, Bring back, Numbers).

The free trial covers days 1-7; Growth opens the whole path. Days open one after another: finish one and the next opens at once, no waiting for the next day (Site
settings can switch to one day per calendar day). API: `daily`, `daily/goals`, `daily/goal`, `daily/reminder`, `daily/<n>`, `daily/<n>/learned`
(`{answer}`), `daily/<n>/tasks/<t>/words|made|posted` (`apps/learning/daily.py`).
The earlier tools below (Campaign Studio, Missions, coach, lesson library, packs, check-ins) are still in the code
and reachable by URL, but no longer linked from the app.

**Growth Score and Your Revenue Opportunity** (Growth Pilot spec; `apps/growth/scoring.py`, `apps/growth/report.py`):

- **Six dimensions, weighted:** enquiry conversion 25%, social discovery 20%, repeat business 15%, customer
  reactivation 15%, marketing consistency 15%, customer engagement 10% (`AREA_WEIGHTS`). Overall = sum of
  sub-score x weight. The score is diagnostic only: it finds the gaps and never turns into rupees.
- **Revenue Opportunity Map:** one card per gap, each from its own business driver. Enquiry conversion = enquiries a
  month x (potential - current conversion) x order value; repeat = customers a month x repeat-rate lift x order value;
  reactivation = inactive customers (half of saved numbers) x reactivation lift x order value. Social discovery shows
  as an enquiry opportunity without rupees (no validated funnel yet). Every input carries its source (your answer,
  your weekly numbers, typed by you, typical for the business type, model assumption) and every card a confidence
  level; answers are ranges, so medium/low confidence shows a range (25% / 40%). The model constants sit at the top
  of the section in `report.py`, to be checked and changed as pilot data comes in.
- **Combined total:** conversion + repeat + reactivation, cut by 15% when conversion and repeat overlap, and never more
  than half of today's estimated monthly sales; labelled "Estimated combined opportunity".
- **Action plan:** the top gaps become actions, each linked to the first day in the owner's plan that works on it.
- **Results tracking:** each score snapshot keeps its opportunity map; the weekly numbers task also takes repeat
  customers, old customers back and sales in rupees (optional). The report's "Your results so far" compares the
  starting estimate with what happened, and logged enquiries replace the estimate (high confidence).
- `python manage.py seed` re-scores snapshots saved before the six-dimension score.

**Owner journey:** 25 questions with insight screens (no account needed; answers stay on the phone) → four screens
at `/score` (`POST /api/onboarding/score`, nothing saved): 1 Growth Score, 2 Your Revenue Opportunity, 3 combined
opportunity, 4 action plan → "Start my 7 free days" → mobile OTP sign-up (name + consent), which moves the answers to
the account, builds the report and starts the free trial → app. The full report is under Profile →
Growth Report (score across 6 dimensions, comparison with other shops, 3 things to fix, 4-week projection, AI help,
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

Weekly Missions (Growth): 8 weeks for Boutique & Fashion, each ending in one finished result and an asset pack
(1 AI Boutique Kickstart, 2 AI Model & Lookbook, 3 Product Ad Films, 4 Owner as Brand Face, 5 Festive & Wedding
Campaign, 6 WhatsApp Sales System, 7 Customer Reach-out & Reviews, 8 Run Your Month + Dashboard). Each week: Learn
points (and an optional longer lesson), Do and Run steps that open the existing tools (posters, festival pack, AI
helpers, messages, weekly numbers, Campaign Studio), and an asset pack (sheets, scripts, prompt packs, trackers as CSV,
the festival calendar) filled from the business profile with no AI cost. Each mission opens when the one before it is
finished. Beginners read the Learn points before the steps open; intermediate owners answer a short "what do you
already have" check that skips those steps, the lesson is optional, and they get extra Run steps. Week 8 ticks itself
when a campaign is planned and the week's numbers are in, so the 8 weeks lead into the monthly campaign loop.
Content lives in `apps/core/seed/missions.py` and is editable in the admin (Missions).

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
- `WEBPUSH_PUBLIC_KEY` / `WEBPUSH_PRIVATE_KEY` / `WEBPUSH_SUBJECT` (`mailto:` or `https:` contact) — phone
  notifications. Make a key pair once (`python -c` with `cryptography`, or any VAPID generator) and keep it: changing
  it drops every phone that turned reminders on. Without keys the reminder toggle is hidden.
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
  apps/learning   weeks, lessons (learn/see/try/use/save), daily tasks (7-day challenge + weeks 2-4), weekly missions, progress, content plan, home feed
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

**Timed jobs**: the `scheduler` service runs `python manage.py run_schedule`: reminders every 15 minutes
(`send_daily_reminders`), Meta results every hour (`sync_meta_ads`) and the AI's morning ad check at 08:30
(`ads_morning_check`). Run exactly one scheduler. On a platform without docker-compose, run it as its own worker.

**Meta ads**: follow `docs/meta-setup.md` (business verification, the Meta app, App Review). Set `META_APP_ID`,
`META_APP_SECRET`, `META_LOGIN_CONFIG_ID` and `META_TOKEN_KIND=system`. Meta's callbacks:
`https://<your-domain>/api/meta/callback`, `/api/meta/deauthorize` and `/api/meta/data-deletion`. Never set
`META_FAKE` on a real server (it is the pretend Meta for laptops).

**AI (Gemini)**: one `GEMINI_API_KEY` does the words (`LLM_PROVIDER=gemini`), the posters and the short videos
(`STUDIO_PROVIDER=gemini`, `apps/marketing/studio.py`). Posters and videos are made from the owner's own product photos,
logo, brand colours and business; they run in the Celery worker. Before launch, try the key and look at the results:
`python manage.py ai_check --photo <a product photo> --logo <logo.png>` (add `--video` once: a video costs more).
It saves the pictures in `media/ai-check/` and prints the cost of each. Check that Tamil and Hindi words are spelled
right; if not, set `STUDIO_IMAGE_MODEL=gemini-3-pro-image` (sharper text, about 4x the price).

**The team** (ops page and MCP): sign in once with the mobile number, then
`docker compose exec web python manage.py make_staff <mobile>`. Open `/ops` to see every connected owner and to create
an MCP key for Claude (`/mcp`).

**Uploads** (logos, product photos, ad pictures, AI backgrounds) live in the `media` volume, shared by web, worker and
scheduler. Back it up with the database.

CI (`.github/workflows/ci.yml`) runs the backend tests, a missing-migrations check, the frontend type check and
build, and a Docker build on every push and pull request.

## Before launch

These need people, keys or decisions, not code:

- **v2**: Meta business verification, the Meta app and App Review (`docs/meta-setup.md`), then
  `python manage.py meta_check <mobile>` (a paused test ad, nothing spent) and a ₹100 test ad on your own Page through the app.
- **v2**: a Gemini key, then `python manage.py ai_check --photo ...` to see real posters (English and Tamil) and their cost. Until then owners use "Launch it myself, step by step".
- **v2**: Terms and Privacy Policy must say the Growth Pilot team can act on connected ad accounts, and give the data
  deletion address.
- **v2**: check on a real phone that offline support and phone notifications work (the service worker could not be
  checked in the build machine's browser).

- Native-speaker review of all Tamil and Hindi text (UI strings in `frontend/src/i18n`, content in `backend/apps/core/seed`).
- Lawyer review of `/terms` and `/privacy` (plain-language drafts).
- Real keys for Razorpay, MSG91 (with a DLT-approved OTP template) and Gemini; production `SECRET_KEY`, domain, HTTPS.
- Try it with 2-3 boutique owners on real phones (Android Chrome and iPhone Safari), including the PDF download.
- Pick an analytics tool if you want one beyond the built-in pilot dashboard.
- Record the topic videos (39 topics, per language) and paste their links in the admin (Topics, video URL).
- Choose a WhatsApp Business API or SMS provider for the daily reminders and connect it in `apps/learning/reminders.py`.
