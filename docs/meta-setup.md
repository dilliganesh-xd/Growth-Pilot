# Setting up Facebook (Meta) so Growth Pilot runs owners' ads

With this set up, an owner taps **Connect Facebook** once. Growth Pilot then creates, pauses and reads their
Click-to-WhatsApp ads on **their own** ad account; Meta bills the owner directly. The code is in
`backend/apps/marketing/meta.py` and `meta_views.py`. It has only been tested against a fake Meta, so do steps 1–6
and try it with your own test ad account before inviting owners.

## 1. Business Verification (your company), a few days to 2 weeks

1. Go to https://business.facebook.com, open **Business settings**, then **Security Center**, and start verification.
2. Have ready: your company's legal name, address and phone number, plus a GST certificate or incorporation or MSME
   papers. The website on your company's domain must show the same name.

## 2. Create the Meta app

1. Go to https://developers.facebook.com/apps, tap **Create app**, and choose **Other**, then **Business**. Link it
   to your verified business.
2. Add the products **Facebook Login for Business** and **Marketing API**.
3. In **App settings → Basic**, fill in the Privacy Policy URL (`https://<your domain>/privacy`), the Terms URL,
   the app icon and the category. Note the **App ID** and **App secret**.
4. In **Facebook Login for Business → Settings**, add the valid OAuth redirect URI:
   `https://<your domain>/api/meta/callback`
5. Recommended: create a **Login configuration** with these permissions and note its **Configuration ID**:
   `ads_management, ads_read, business_management, pages_show_list, pages_read_engagement, pages_manage_ads`.
   Choose the token type **System-user access token** (business integration) and the assets **Ad accounts** and
   **Pages**. Owners then pick the account and Page inside Facebook's own screen, and the token does not expire,
   so they never have to reconnect every 60 days. (Check this option in your app's Login for Business settings
   during the first test; if it isn't offered, leave `META_TOKEN_KIND` unset and tokens last about 60 days.)
6. In **App settings → Advanced** (or **Facebook Login for Business → Settings**), set:
   - Deauthorize callback URL: `https://<your domain>/api/meta/deauthorize`
   - Data deletion request URL: `https://<your domain>/api/meta/data-deletion`

## 3. Server settings (`.env`)

```
META_APP_ID=<App ID>
META_APP_SECRET=<App secret>
META_LOGIN_CONFIG_ID=<Configuration ID>
META_TOKEN_KIND=system          # only if the configuration gives a system-user token
META_MAX_DAILY=1000             # the most one ad may spend a day, in rupees
SITE_URL=https://<your domain>
```

Restart the app. **Connect Facebook** now appears on Business → Facebook & Instagram and in each ad's checklist.
Add an hourly scheduled job for results:

```
0 * * * * cd /srv/growthpilot/backend && .venv/bin/python manage.py sync_meta_ads
30 8 * * * cd /srv/growthpilot/backend && .venv/bin/python manage.py ads_morning_check
```

`sync_meta_ads` brings spend, chats and Meta's review status every hour and alerts owners when Meta rejects an ad.
`ads_morning_check` is the AI ad manager: account check, pause ads with ₹500 spent and no chats, warn when chats
get 40% dearer, warn at 80% of the monthly limit and pause everything at 100%. It never spends money.

## 4. Test it yourself (before Meta's review)

While the app is in **development mode**, only people with a role on the app can connect. Add yourself and any testers
under **App roles**. Use a real Page and ad account with a small budget, or Meta's test ad account.

**First, the safe check (nothing is spent).** Connect your own account in the app (Business → Meta ads), then run:

```bash
python manage.py meta_check <your mobile>          # docker: docker compose exec web python manage.py meta_check <mobile>
```

It checks the app keys, the token and every permission, the ad account (active, card or UPI, INR) and the Page's
WhatsApp number. Then it builds a real Click-to-WhatsApp ad on your account with the campaign **paused**, reads it back
and deletes it. Every line should say PASS. Anything Meta refuses is printed in Meta's own words. Add `--keep` to leave
the paused campaign in Ads Manager to look at (delete it yourself afterwards).

The app uses Graph API **v27.0** (December 2026). Meta retires Marketing API versions about a year after release;
when Meta announces a new one, set `META_GRAPH_VERSION` and run `meta_check` again.

**Then a real ₹100 test.** Check:

1. Connect, pick the ad account and Page, and confirm the WhatsApp number shows.
2. Make an ad, add photos, make the pictures, and launch ₹100 for 1 day.
3. In Ads Manager, the campaign should show Engagement, WhatsApp as the destination, your picture and the
   **Send WhatsApp message** button.
4. Pause, resume and stop from Growth Pilot, and tap **Refresh results**.

Anything Meta rejects appears as a message in the app. Send me the text and I'll adjust the code.

## 5. App Review (to let any owner connect), usually 2–6 weeks

1. Ask for **Advanced Access** to the permissions in step 2.5. For the Marketing API, the access tier is now called
   **Full Access** (it used to be "Ads Management Standard Access"). New apps start on **Limited Access**, which is
   for development only and heavily rate-limited. Meta grants Full Access after at least **500 Marketing API calls in
   the last 15 days with an error rate under 15%**: your own testing (connect, `meta_check`, the hourly sync) counts.
2. For each permission, write one line on why it's needed and attach a screen recording: connect, pick account and
   Page, make and launch an ad, pause it.
3. Switch the app to **Live** once approved.

## 6. What each owner needs (the app explains this)

- A Facebook Page for the business.
- A Facebook ad account with a card or UPI added. Meta charges it for the budget they choose.
- Their WhatsApp Business number linked to the Page (Page settings → WhatsApp).

## Limits and notes

- Meta reviews every new ad, usually within hours and sometimes a day. Ads with claims like "best", fake
  discounts or before/after promises get rejected.
- The owner confirms the picture and the full amount before every launch. Daily budget and end date are set on
  the ad set, so spend stops on its own.
- With a system-user token (step 2.5) the connection does not expire. With a user token it lasts about 60 days,
  and the app asks the owner to connect again.

## 7. The Meta Ads Connector (how the code is organised)

Everything that touches an owner's ad account goes through `backend/apps/marketing/connector.py`, whoever asks:

| Driver | Where | Can do straight away | Needs the owner's approval |
|---|---|---|---|
| The owner | the app | everything, within their monthly limit | (they are the owner) |
| The AI ad manager | `ads_morning_check` | read, pause, alert | launch, turn back on, raise a budget |
| The team | MCP server, ops page | read, draft, pause, stop | launch, turn back on, raise a budget |

**Autopilot within my limit** lets the AI and the team skip the approval step; the limit still applies. It is off, and owners are
not offered it, until `META_AUTOPILOT=1` is set. Leave it off until App Review is done.

- **Money rules:** this month's spend (from Meta) + what running ads may still spend + the new amount must fit the
  owner's monthly limit; one ad spends at most `META_MAX_DAILY` a day; Click-to-WhatsApp ads only.
- **Consent:** after picking the ad account and Page and passing the account check (active, card or UPI, INR,
  WhatsApp linked), the owner sets the limit and agrees to the exact words on screen. The words are stored.
- **Activity log:** every draft, launch, pause, budget change, approval and alert, with who did it. Owners see
  theirs in Business → Facebook; the team sees everyone's on `/ops`.
- **Emergency stop:** on `/ops` (or the `emergency_stop` tool) pauses every running ad for every owner and blocks
  launches until it is turned off.

## 8. The team's access: ops page and Claude (MCP)

1. Sign in to the app once with your mobile number, then on the server:
   `python manage.py make_staff <your mobile number>`
2. Open `https://<your domain>/ops`. It shows connected owners, money against limits, approvals waiting, alerts,
   activity and the emergency stop.
3. In the Claude (MCP) card, tap **Create a key**. Copy it; it is shown once. Then:
   - **Claude Code:** `claude mcp add --transport http growth-pilot https://<your domain>/mcp --header "Authorization: Bearer <key>"`
   - **Claude Desktop:** Settings → Developer → Edit config, and add the `mcp-remote` block the ops page shows
     (the key sits in `env` as `AUTH_HEADER`, because Claude Desktop on Windows breaks arguments with spaces).
4. Ask things like "Which owners spent over ₹500 this week with no chats?" or "Draft a Deepavali ad for owner 12,
   ₹300 a day for 5 days". Drafts and pauses happen at once; launches go to the owner for approval.

Revoke a key on the ops page when a laptop is lost or someone leaves. Only staff accounts' keys work.

## 9. Trying it on a laptop without Facebook

Set `META_FAKE=1` in `backend/.env`. Connect comes straight back with a pretend ad account and Page, ads are
"created" and paused or launched, and nothing reaches Meta. The app shows a "Test mode" note. Results stay at zero
(it never invents numbers). Remove the line before using a real Meta app.
