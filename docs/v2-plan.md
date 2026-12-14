# Growth Pilot v2: from one line to a WhatsApp lead

Branch `v2-marketing`. The learning version is saved on `main` (commit 10c881e).

## The idea

Owners subscribe and do their branding and marketing with AI. There is no learning, no lessons and no daily path.

1. **Describe your business** in one line (plus category, products, city, WhatsApp number).
2. **AI builds the ad or post:** picture (drawn on the phone with the brand kit), caption, WhatsApp button text, audience and budget.
3. **Publish or launch:** posts are shared through the phone's share menu (Instagram, Facebook, WhatsApp, X, YouTube Shorts). Ads are launched on Facebook and Instagram as Click-to-WhatsApp ads.
4. **Customers message on WhatsApp → leads list:** every enquiry becomes a lead with a status and a follow-up date.

References: growthpilot-pink.vercel.app (describe, create, publish, campaign, leads) and AiSensy Ads ("from one line to a WhatsApp lead").

## Decisions (user, 2026-11-23)

| Topic | Decision |
|---|---|
| Look | Keep the current Growth Pilot colours, logo and fonts |
| Publishing | Phone share menu; no direct posting yet |
| Ad launch | **Guided now:** everything ready to paste into Meta, step by step. A Meta Marketing API launcher slot (`apps/marketing/meta.py`, `META_ADS_ENABLED`) switches on once a Meta app has ads access |
| Ad money | The owner's own Meta ad account. Growth Pilot charges only its subscription; no ad-credit wallet |
| Leads | Owner adds them; a public enquiry page per business; tracked WhatsApp click links |

## Build

### Backend: new app `apps/marketing`

- `describe`: one-line onboarding that fills the business profile and replaces the interview.
- `AdCampaign`: the AI ad.
  - Words: headline, text, poster words, WhatsApp message.
  - Audience: place, age, interests.
  - Budget: per day, number of days, start date.
  - Status: draft → launched → ended. The owner enters results.
- `TrackedLink` + `LinkClick`: `/w/<code>` redirects to `wa.me/<owner>?text=...` and counts the click. Every ad and post gets one.
- `Lead`: name, phone, what they asked, source, status, follow-up date, order value, note.
- `EnquiryPage`: `/p/<slug>`, a public page with the shop, offer and an enquiry form. Each form becomes a lead.
- `dashboard`: new leads, follow-ups due, clicks this week, ads live.

### Frontend

- **Landing:** rewritten for "one line → WhatsApp lead".
- **Onboarding:** Start (OTP) → Describe your business → first ad preview → plans.
- **App tabs:**
  - Home: today's post, quick create, leads due
  - Create: ad maker, posts, posters, videos, captions, calendar
  - Ads: campaigns
  - Leads
  - Business: brand kit, enquiry page, links
- **Removed from navigation:** My plan, lessons, skilling, missions, daily days, check-in score.
- **Demo mirror** (`src/demo/server.ts`) for the static build.

### Later (needs outside setup)

- Real Meta launch: a Meta Business account, a verified developer app with ads access, and the owner connecting their ad account.
- Direct posting to Instagram and Facebook through the Graph API.
- WhatsApp Business API inbox, so leads come in automatically from chats.
