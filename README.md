# Crumbs

**Crumbs: split it, down to the last bit.** (Formerly Split & Settle.)

Crumbs is an expense splitter for hostel rooms, trips and flatmates. The organiser signs in, adds expenses and shares one link. Friends open the link, see what they owe and pay by UPI. Only the organiser has an account.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase Postgres with Drizzle ORM (`postgres` driver, `prepare: false` for the transaction pooler)
- Cookie sessions signed with HMAC (scrypt password hashes)
- Rate limits stored in Postgres (`rate_limits`)
- Zod validation, `qrcode` for UPI QR codes, Vitest + fast-check for domain tests
- Vercel Hobby hosting (Mumbai region `bom1`), GitHub Actions for CI and daily backups

## How the numbers work

- All amounts are integer paise, stored as `bigint`.
- Splits: equal, exact, ratio. Leftover paise go one each in member order (₹100 ÷ 3 = 33.34, 33.33, 33.33).
- Balance = paid − own shares + confirmed sent − confirmed received. Balances always sum to zero.
- Simplify: the largest debtor pays the largest creditor, at most n − 1 payments.
- Payments are `pending`, `confirmed` or `rejected`. Only confirmed payments change balances.
- Members with history are deactivated, never deleted.

## Security

- Invite token = `HMAC(INVITE_SECRET, group_id + link_version)`. Resetting the link bumps `link_version`, so old links stop working.
- Session cookie = `HMAC(SESSION_SECRET, user_id + expiry)`. HTTP-only, `SameSite=Lax`, `Secure` in production.
- Permission checks run in the services before every write (`src/server/`).
- Guest, auth and reset-link routes are rate limited in Postgres.
- Row level security is enabled on every table with **no policies**, so Supabase's public API (`anon` / `authenticated`) can read nothing. The app connects as the table owner through the pooler and still checks permissions in code.
- Secrets come only from environment variables. Never commit `.env.local`.

## Environment variables

| Name | Used by | Notes |
| --- | --- | --- |
| `DATABASE_URL` | App | Supabase **transaction pooler** string, port `6543` |
| `MIGRATION_URL` | Migrations, backups | Supabase **session pooler** string, port `5432` |
| `SESSION_SECRET` | Session cookies | 32+ random bytes (`openssl rand -base64 32`) |
| `INVITE_SECRET` | Invite links | 32+ random bytes, different from `SESSION_SECRET` |
| `APP_URL` | Share links, metadata | Your deployed URL, e.g. `https://crumbs.vercel.app` |

## Manual steps (do these once)

1. **Create the Supabase project.** Go to the Supabase dashboard, create a project named `crumbs` in region **Mumbai (`ap-south-1`)**, and save the database password.
2. **Copy the connection strings.** In Project Settings → Database → Connection string, copy:
   - the **Transaction pooler** string (port `6543`) into `DATABASE_URL`;
   - the **Session pooler** string (port `5432`) into `MIGRATION_URL`.
   Replace the `[YOUR-PASSWORD]` placeholder in both.
3. **Generate the secrets.**
   ```bash
   openssl rand -base64 32   # SESSION_SECRET
   openssl rand -base64 32   # INVITE_SECRET (use a different value)
   openssl rand -base64 32   # BACKUP_PASSPHRASE (for backups)
   ```
4. **Run the migrations** (this creates the tables and turns on row level security):
   ```bash
   npm install
   MIGRATION_URL="<session pooler string>" npm run db:migrate
   ```
   This only creates new tables (`users`, `groups`, `members`, `expenses`, `shares`, `settlements`, `activity`, `rate_limits`). It does not delete data. Do not run destructive SQL against a database with real data.
5. **Run locally.**
   ```bash
   # put DATABASE_URL and MIGRATION_URL in .env.local first
   npm run dev
   ```
6. **Push to GitHub.** Create a private repository named `crumbs` and push this folder.
7. **Deploy on Vercel.** Import the repository (project named `crumbs`). `vercel.json` sets the function region to `bom1`. Add these environment variables for Production (and Preview if wanted):
   `DATABASE_URL`, `MIGRATION_URL`, `SESSION_SECRET`, `INVITE_SECRET`, `APP_URL` (your `https://….vercel.app` URL). Deploy.
8. **GitHub Actions secrets.** In the repository settings → Secrets and variables → Actions, add:
   - `MIGRATION_URL` — session pooler string, for the daily backup;
   - `BACKUP_PASSPHRASE` — the passphrase from step 3.
   The `Daily database backup` workflow runs at 02:00 IST, dumps the `public` schema, encrypts it with AES-256 (`openssl enc`) and uploads it as an artifact kept for 30 days.
9. **Restore a backup (test it once).** Download an artifact, then:
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -in crumbs-YYYY-MM-DD.sql.enc -out crumbs.sql -pass env:BACKUP_PASSPHRASE
   psql "$MIGRATION_URL" -f crumbs.sql
   ```
   Restore into a fresh or local Postgres first to test it.
10. **Check on real phones.** Sign up, create a group, add an expense, open the link on a phone, pay by UPI, confirm the payment.

There is no password reset yet. A paused Supabase project (after about a week idle on the free plan) makes the app stop working until you resume it from the dashboard.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app on `http://127.0.0.1:3000` |
| `npm run build` | Production build |
| `npm test` | Domain tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run db:generate` | Generate a new SQL migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations in `drizzle/` using `MIGRATION_URL` |
