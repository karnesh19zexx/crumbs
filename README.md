# Crumbs — Split it, down to the last bit.

Crumbs is a small web app to split expenses with friends, roommates, or trip groups. One person makes a group and adds the costs. Friends open one link. They see what they owe and can pay by UPI.

I built the whole app: design, code, database, login, and hosting.

Live app: https://crumbs-iota-ten.vercel.app

---

## Screenshots

### Landing page — light and dark

![Landing page, light mode](docs/screenshots/landing-light.png)
![Landing page, dark mode](docs/screenshots/landing-dark.png)

### Sign in — light and dark

![Sign in, light mode](docs/screenshots/signin-light.png)
![Sign in, dark mode](docs/screenshots/signin-dark.png)

### Organiser dashboard — light and dark

![Dashboard, light mode](docs/screenshots/dashboard-light.png)
![Dashboard, dark mode](docs/screenshots/dashboard-dark.png)

### Guest view — no account needed

![Guest view, light mode: what you owe](docs/screenshots/guest-light.png)
![Guest view, light mode: who pays whom and expenses](docs/screenshots/guest-light-2.png)
![Guest view, dark mode](docs/screenshots/guest-dark.png)

---

## What I did and developed

- **Built the full app** with Next.js, TypeScript, and Tailwind CSS.
- **Set up the database** with Supabase Postgres and Drizzle ORM.
- **Made the money math safe.** All amounts are stored as integer paise. No rounding errors.
- **Added 3 ways to split a bill:** equal, exact amount, and by ratio (for example 2:1).
- **Added a "who pays whom" simplifier.** It makes the fewest payments possible.
- **Built the login system** with email and password, and with Google sign-in.
- **Secured the app.** Passwords are hashed. Sessions use signed cookies. Every write checks the user's rights. Row level security is on for all tables.
- **Added rate limits** on guest, login, and reset routes to stop abuse.
- **Made share links safe.** Each link uses a secret token. A reset makes the old link stop working.
- **Built payment tracking.** A payment can be pending, confirmed, or rejected. Only a confirmed payment changes balances.
- **Added a leave request flow.** A member can ask to leave. The organiser can approve or reject.
- **Added group delete** for the organiser.
- **Designed the "Dark Chocolate" theme** with light and dark mode. I checked contrast in both modes to meet the 4.5:1 standard.
- **Added small touches:** a mascot called Crumbo, a confetti effect, and soft bakery sounds with a sound toggle.
- **Wrote tests** for the money and split logic.
- **Set up hosting on Vercel** and a daily encrypted database backup with GitHub Actions.

---

## What users can do

### As an organiser (you make an account)
- Sign up with email and password, or with Google.
- Create a group for your room, flat, or trip.
- Add members.
- Add expenses and pick how to split each one: equal, exact, or ratio.
- See each person's balance at a glance: green if they get money, red if they owe.
- Share one link with the whole group.
- Copy your UPI ID into the app so friends can pay you with one tap.
- Confirm or reject a payment when a friend says "I paid".
- Approve or reject leave requests from members.
- Read the activity log to see who did what.
- Delete a group you no longer need.
- Reset the share link if it leaks.

### As a friend (no account needed)
- Open the group link. No sign-up.
- See the group total, who paid, and what you owe.
- Pay your share with a UPI QR code or a payment link.
- Mark your payment as sent.
- Ask to leave the group.
- Pick your name from the member list.

### Everyday use
- Works on phone, tablet, and desktop.
- Light and dark mode follow your device setting.
- Turn sound on or off.
- Amounts show in Indian Rupees (₹).

---

## Built with

| Part | Tool |
| --- | --- |
| App | Next.js, TypeScript, Tailwind CSS |
| Database | Supabase Postgres, Drizzle ORM |
| Login | Email + password, Google OAuth 2.0 |
| Payments | UPI QR codes |
| Tests | Vitest, fast-check |
| Hosting | Vercel (Mumbai region) |
| Backups | GitHub Actions with AES-256 encryption |

---

## One thing to know

There is no password reset yet. If you forget your password, you cannot get back into your account.
