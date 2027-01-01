# Influencer Finder

*Find the perfect creators. Build powerful partnerships.*

An international marketplace where brands discover TikTok, Instagram and YouTube creators, talk to them, and agree on collaborations. English and French.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Supabase (Postgres, Auth, Storage, Realtime) and Stripe Billing.

- [Run it locally](#run-it-locally)
- [Tests](#tests)
- [How it is organised](#how-it-is-organised)
- [Database and migrations](#database-and-migrations)
- [Administrators](#administrators)
- [Payments](#payments)
- [Social accounts](#social-accounts)
- [Deploy](#deploy)
- [Security](#security)
- [Before you launch](#before-you-launch)
- [Known limits](#known-limits)

## Run it locally

You need Node.js 20.9 or later and Docker.

```bash
npm install
npm run db:start      # starts Supabase in Docker; the first run downloads images
npm run db:reset      # applies the migrations and loads the demo creators
npm run env:local     # writes .env.local with the local keys
npm run dev
```

Open http://localhost:3000. Emails sent by the app land in the local inbox at http://127.0.0.1:54324.

To look around without registering:

```bash
npm run demo:logins
```

This prints random passwords for a demo creator, a demo brand (with a complimentary Business plan) and a demo administrator. It refuses to run against anything but a local database.

### Demo data

`supabase/seed.sql` adds 24 invented creators. Each has `is_demo = true`, carries a "Demo" badge, uses self-reported numbers and links to `example.com`. They are left out of the public statistics and the sitemap. `supabase db push`, the command used for production, does not load this file. To remove them:

```sql
delete from auth.users where email like '%@demo.invalid';
```

## Tests

| Command | What it covers | Needs |
| --- | --- | --- |
| `npm run typecheck` | TypeScript | |
| `npm run lint` | ESLint | |
| `npm test` | Validation, plan rules, encryption, statistics parsing, translations in sync | |
| `npm run test:integration` | Registration, roles, row-level security, search, favorites, messaging, collaborations, campaigns, moderation, Stripe webhook, attacks made with the public key | Local Supabase with demo data |
| `npm run build && npm run test:e2e` | Whole journeys in a browser, on desktop and phone sizes | Local Supabase with demo data |
| `npm run check` | Type check, lint, unit tests and build in one go | |

Integration and browser tests create and delete accounts, so they stop if the configured database is not on localhost. If Playwright has no browser yet, run `npx playwright install chromium` once.

## How it is organised

```
messages/{en,fr}/      All interface text, one file per area
src/app/[locale]/      Pages: (site) public, (auth), dashboard, admin
src/app/api/           Stripe webhook, data export, social OAuth, daily sync
src/features/          Server actions, queries and form schemas, by domain
src/components/        Interface components
src/lib/               Supabase clients, plans, Stripe, social providers, security
src/proxy.ts           Session refresh, language routing, first access check
supabase/migrations/   Schema, triggers, row-level security, functions
supabase/templates/    Bilingual emails
tests/                 unit, integration, e2e
```

**Where rules live.** The browser holds a public database key, so anyone can call the database directly. Every rule that matters (who can read what, plan limits, who may accept a proposal, minimum age) is therefore enforced in Postgres. The app repeats some checks only to give a faster, clearer message.

**Languages.** English is served at `/`, French at `/fr`. The choice is kept in a cookie and on the account. To add a language, copy `messages/en`, translate it, and add the code to `src/i18n/routing.ts` and to the `preferred_locale` checks in a new migration.

**Prices in several currencies.** Creators price in their own currency. The app does not convert: a budget filter returns only creators who price in the selected currency, and says so.

## Database and migrations

Create a migration, edit it, then rebuild the local database and regenerate the types:

```bash
npx supabase migration new my_change
npm run db:reset
npm run db:types
```

Apply migrations to a hosted project:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

Once a migration has reached production, add a new one rather than editing it.

Plan limits are in the `plan_limits` table and mirrored in `src/lib/plans.ts`. A test fails if they differ.

## Administrators

Nobody can become an administrator through the site. Register normally, then run this in the Supabase SQL editor:

```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'you@example.com';
```

The administration area is at `/admin`. It lists users, creator profiles, reports, subscriptions, support requests and an audit log. Moderators see a copy of a reported message, never the whole conversation.

## Payments

| Plan | Price | Adds |
| --- | --- | --- |
| Free | €0 | Profile, search, 5 favorites, 20 messages a day |
| Pro | €19.99 a month | Budget and engagement filters, unlimited favorites, 200 messages a day, 30-day analytics |
| Business | €49.99 a month | Campaigns, team access, views and verified-data filters, 1,000 messages a day, 90-day analytics, priority support |

Without Stripe keys the site says that payment is not available and grants nothing. To switch it on:

1. In Stripe, create two products with **monthly** EUR prices of 19.99 and 49.99. Put their ids in `STRIPE_PRICE_PRO` and `STRIPE_PRICE_BUSINESS`, and the secret key in `STRIPE_SECRET_KEY`.
2. Add a webhook endpoint at `https://YOUR_DOMAIN/api/stripe/webhook` for `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.payment_failed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. In Billing > Customer portal, allow invoices, payment methods and cancellation. If you allow plan changes, list both prices.

To test on your computer with Stripe test mode:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

A plan changes only when a signed webhook arrives, never because a browser came back from Checkout. An administrator can also grant a complimentary plan, which is labelled as such.

## Social accounts

Creators can always type in their numbers, which are then labelled **Self-reported**. With credentials configured they can connect an account through the platform's official OAuth screen. The numbers then come from the platform, are labelled **Verified data**, show their sync date, and refresh daily.

Set `TOKEN_ENCRYPTION_KEY` and `CRON_SECRET`, then add the credentials of each platform. The redirect address is `https://YOUR_DOMAIN/api/social/PLATFORM/callback`, with `youtube`, `tiktok` or `instagram`.

| Platform | Where | Permissions requested | Approval |
| --- | --- | --- | --- |
| YouTube | Google Cloud Console, enable YouTube Data API v3, create an OAuth web client | `youtube.readonly` | Google must verify the consent screen before the public can use it. Until then, listed test users only |
| TikTok | TikTok for Developers, Login Kit | `user.info.basic`, `user.info.profile`, `user.info.stats`, `video.list` | App review for these scopes. Sandbox users before that |
| Instagram | Meta for Developers, Instagram API with Instagram Login | `instagram_business_basic` | App Review and business verification. Creators need a professional account |

These requirements change; check each platform's current documentation when you apply.

How numbers are computed: average views and engagement cover up to 20 recent posts. Instagram average views stay empty because they need a further permission. Nothing is ever estimated.

To add a platform, implement `SocialProvider` (`src/lib/social/types.ts`), register it in `src/lib/social/index.ts`, and add a value to the `social_platform` type in a migration.

## Deploy

**Supabase**

1. Create a project in the region where your users are, then run `npx supabase db push` as above.
2. Authentication > URL Configuration: set the Site URL to `https://YOUR_DOMAIN` and add `https://YOUR_DOMAIN/**` to the redirect URLs.
3. Authentication > Sign In / Providers > Email: keep email confirmation on, minimum password length 10, letters and digits.
4. Authentication > Emails: connect your own SMTP provider (the built-in one is only for trying things out). Paste the subjects from `supabase/config.jsonc` and the bodies from `supabase/templates/` for "Confirm sign up", "Reset password" and "Change email address".

Do not run `supabase config push`: it would copy the localhost addresses to production.

**Vercel**

1. Import the repository. The framework is detected; no build settings are needed.
2. Add the variables from `.env.example`. `NEXT_PUBLIC_*` values are read at build time, so redeploy after changing them.
3. Deploy, register, and make yourself administrator.

`vercel.json` schedules the daily statistics sync. Another host works too: run `npm run build` and `npm run start`, call `/api/cron/sync-social` daily with `Authorization: Bearer CRON_SECRET`, and make sure your proxy overwrites `X-Forwarded-For`, which rate limiting relies on.

## Security

**Accounts**
- Passwords need 12 characters, upper and lower case, a digit and a symbol, must not be easy to guess (names, common words, keyboard runs), and must not appear in known leaks. The leak check sends Have I Been Pwned the first five characters of a hash, never the password. If that service is down, registration goes on.
- The database refuses new accounts that did not come through the site's own registration, so the public Supabase key cannot be used to get around these rules. A new registration also replaces one that was never confirmed, so nobody can reserve someone else's address with a password of their own.
- Two-step verification with an authenticator app and eight single-use recovery codes. Until the code is given, the database API, stored files and live updates answer nothing. Administrators must turn it on.
- People see the devices that are logged in and can log them out, which takes effect at once. They are notified of new devices and of password, email and two-step changes.
- Changing a password needs the current one or a link emailed within the last hour, and logs out other devices.
- Limits on login, codes, registration, recovery, messages, reports, contact and payment pages.

**Site**
- Session cookies cannot be read by scripts. The browser holds a short-lived token only for live updates, in memory.
- The content security policy allows only scripts that carry a nonce made for each request. Pages are therefore rendered on demand.
- Images can be added only by the server, which identifies them by their bytes and re-encodes them (this strips location data).
- Row-level security on every table, and column-level grants. Users cannot change their status, type, plan, birth date or verification labels.
- The birth date is removed from session tokens by a database trigger.
- Prices come only from the server's Stripe settings. The browser sends the name of a plan, and anything else it adds is ignored.
- The database limits the length and content of every field again, in case someone skips the forms. A TikTok, Instagram or YouTube link must lead to that network.
- Stripe events are verified by signature, applied once, and ignored when older than what is stored.
- Social tokens are encrypted with AES-256-GCM and readable only by the server.
- An answer to a proposal applies only to the version the person was looking at.
- Administrative actions are logged with their reason, and the log cannot be edited through the app.

No site is impossible to attack. Have a specialist test it before you handle many customers or large payments.

Lost phone and lost recovery codes: after checking who is asking, delete the person's factor in Supabase (Authentication, Users).

## Before you launch

- **Legal texts are drafts.** The privacy policy and terms describe what the software does, show a draft notice, and contain [brackets] to complete. A qualified lawyer must review them. Nothing here is a claim of legal compliance.
- **Minimum ages** are 18, with higher values for some countries in `eligibility_rules`. They are a starting point, not legal advice.
- **Age is declared, not verified.**
- **VAT and invoices** need setting up in Stripe.
- **Password settings in Supabase**: under Authentication, set the minimum length to 12 and require all character types, to match `supabase/config.jsonc`. Leaked-password protection needs a paid Supabase plan. The site has its own check either way.
- **Login limits in Supabase** count by IP address, and logins reach Supabase from the hosting server. Before you have many users, set up IP address forwarding (Authentication, Rate Limits).
- **Cookies** are limited to the session, the language, the known-device mark and short-lived security cookies, so there is no consent banner. If you add analytics or advertising, add consent first.
- **Backups**: check the backup options of your Supabase plan.

## Known limits

- Payments for campaigns happen outside the platform.
- Notifications appear in the app only. Team invitations and proposals do not send an email.
- Messages are text only.
