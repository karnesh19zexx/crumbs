import Link from 'next/link';
import QRCode from 'qrcode';
import { Icon, LogoMark } from '@/components/icons';
import { SoundToggle } from '@/components/SoundToggle';
import { buildUpiUri } from '@/domain/upi';
import { getCurrentUser } from '@/server/session';

const STEPS = [
  {
    n: '01',
    title: 'Create a group and add expenses',
    body: 'Add the people in your room, flat or trip. Log who paid, how much, and split it equally, by exact amount or by ratio.',
  },
  {
    n: '02',
    title: 'Share one link',
    body: 'Send the link to the group chat. Friends open it in a browser — no app, no account. They pick their name and see exactly what they owe.',
  },
  {
    n: '03',
    title: 'They pay by UPI, you confirm',
    body: 'Friends pay with a UPI button, QR code or copied UPI ID, then tap “I’ve paid”. You check your bank app and confirm. Balances update.',
  },
];

const FEATURES = [
  {
    icon: 'scale' as const,
    title: 'Split your way',
    body: 'Equally, exact amounts or by ratio. Every rupee is divided in paise, and leftover paise are handed out one each so the totals always match.',
  },
  {
    icon: 'spark' as const,
    title: 'Who pays whom, simplified',
    body: 'Instead of a tangle of IOUs, everyone gets a short list of payments. The largest debtor always pays the largest creditor first.',
  },
  {
    icon: 'qr' as const,
    title: 'UPI, QR and copy',
    body: 'One tap opens the UPI app with the payee, amount and note filled in. A QR code and a copyable UPI ID are there as fallbacks.',
  },
  {
    icon: 'users' as const,
    title: 'Friends never sign up',
    body: 'Only the organiser has an account. A guest needs nothing more than the link and a name to see their balance.',
  },
  {
    icon: 'shield' as const,
    title: 'Confirmed means confirmed',
    body: 'A payment stays pending until the organiser checks it. Only confirmed payments move a balance, so a wrong claim never changes the ledger.',
  },
  {
    icon: 'clock' as const,
    title: 'An activity log you can trust',
    body: 'Added or edited an expense? Reset the link? Confirmed a payment? Every action is written down with who did it and when.',
  },
];

export default async function HomePage() {
  const user = await getCurrentUser();

  const sampleUpi = buildUpiUri({
    upiId: 'ravi@okaxis',
    payeeName: 'Ravi Kumar',
    amountPaise: 124000,
    note: 'Goa Trip 26',
  });
  const sampleQr = await QRCode.toString(sampleUpi, {
    type: 'svg',
    margin: 1,
    width: 132,
    color: { dark: '#2B1A10', light: '#ffffff' },
  }).catch(() => null);

  return (
    <div className="relative overflow-hidden">
      {/* soft background wash */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[44rem]">
        <div className="absolute -top-40 right-[-10rem] h-[36rem] w-[36rem] rounded-full bg-accent/12 blur-3xl" />
        <div className="absolute top-10 left-[-12rem] h-[30rem] w-[30rem] rounded-full bg-caramel/10 blur-3xl" />
      </div>

      <header className="sticky top-0 z-40 border-b border-transparent bg-paper/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Crumbs home">
            <LogoMark size={32} />
            <span className="font-display text-xl leading-none tracking-tight">Crumbs</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-medium text-ink-soft md:flex" aria-label="Main">
            <a href="#how" className="transition hover:text-ink">How it works</a>
            <a href="#features" className="transition hover:text-ink">Features</a>
            <a href="#privacy" className="transition hover:text-ink">Before you share</a>
          </nav>
          <div className="flex items-center gap-2">
            <SoundToggle />
            {user ? (
              <Link href="/dashboard" className="btn btn-primary btn-sm sm:px-5 sm:py-2.5 sm:text-sm">
                Open dashboard
                <Icon name="arrow-right" size={15} />
              </Link>
            ) : (
              <>
                <Link href="/signin" className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition hover:text-ink">
                  Sign in
                </Link>
                <Link href="/signin?mode=signup" className="btn btn-primary btn-sm sm:px-5 sm:py-2.5 sm:text-sm">
                  Start a group
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pt-12 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:pt-20 lg:pb-28">
          <div className="animate-rise">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-soft">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              For hostel rooms, trips and flatmates
            </p>
            <h1 className="mt-6 font-display text-[clamp(2.9rem,7.4vw,5.4rem)] leading-[0.96] tracking-[-0.02em] text-ink">
              Split the bill.
              <br />
              <span className="text-accent-dark italic">Settle in one tap.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-soft">
              Shared food, rent, Wi-Fi, trip costs. Crumbs keeps track of who paid what, works out who pays
              whom, and lets your friends pay you by UPI. Only you need an account — they just open a link.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={user ? '/dashboard' : '/signin?mode=signup'} className="btn btn-primary px-6 py-3 text-[0.95rem]">
                {user ? 'Open your dashboard' : 'Start a group'}
                <Icon name="arrow-right" size={16} />
              </Link>
              <a href="#how" className="btn btn-ghost px-6 py-3 text-[0.95rem]">
                See how it works
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <li className="flex items-center gap-1.5">
                <Icon name="check" size={15} className="text-accent-dark" />
                No sign-up for friends
              </li>
              <li className="flex items-center gap-1.5">
                <Icon name="check" size={15} className="text-accent-dark" />
                UPI, QR and copy-ID fallback
              </li>
              <li className="flex items-center gap-1.5">
                <Icon name="check" size={15} className="text-accent-dark" />
                Works in any browser
              </li>
            </ul>
          </div>

          {/* Guest view mock */}
          <div className="relative mx-auto w-full max-w-md lg:mr-0">
            <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-accent/15 via-transparent to-caramel/15 blur-2xl" />

            <div className="animate-rise relative rounded-[1.75rem] border border-line bg-surface p-5 shadow-lift [animation-delay:120ms] sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">Guest view</p>
                  <h2 className="mt-1 font-display text-2xl leading-none">Goa Trip ’26</h2>
                </div>
                <span className="badge badge-neutral">5 members</span>
              </div>

              <div className="mt-5 rounded-2xl bg-ink px-5 py-5 text-on-ink">
                <p className="text-xs font-medium text-on-ink-muted">Hi Asha, you owe</p>
                <p className="mt-1 font-display text-5xl leading-none tracking-tight">₹1,240</p>
                <p className="mt-2 text-sm text-on-ink-soft">
                  to <span className="font-semibold text-on-ink">Ravi Kumar</span> · ravi@okaxis
                </p>
                <div className="mt-4 flex gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-primary">
                    Pay via UPI
                    <Icon name="external" size={13} />
                  </span>
                  <span className="inline-flex items-center rounded-full border border-on-ink/25 px-4 py-2 text-xs font-semibold text-on-ink">
                    I’ve paid
                  </span>
                </div>
              </div>

              <ul className="mt-4 space-y-2.5 text-sm">
                <li className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent-soft text-[10px] font-bold text-accent-dark">RK</span>
                    Ravi paid for dinner
                  </span>
                  <span className="amount text-ink-soft">₹2,480</span>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-caramel-soft text-[10px] font-bold text-caramel">AS</span>
                    Asha paid for cab
                  </span>
                  <span className="amount text-ink-soft">₹620</span>
                </li>
                <li className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-soft text-[10px] font-bold text-amber">MK</span>
                    Meera paid for stay
                  </span>
                  <span className="amount text-ink-soft">₹3,100</span>
                </li>
              </ul>
            </div>

            {sampleQr ? (
              <div className="animate-rise absolute -bottom-8 -left-3 hidden rounded-2xl border border-line bg-surface p-3 shadow-lift [animation-delay:260ms] sm:block lg:-left-10">
                <div
                  className="h-[104px] w-[104px] [&>svg]:h-full [&>svg]:w-full"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: sampleQr }}
                />
                <p className="mt-1.5 text-center text-[10px] font-semibold text-muted">Scan to pay</p>
              </div>
            ) : null}

            <div className="animate-rise absolute -top-5 -right-2 flex items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-lift [animation-delay:320ms] lg:-right-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-soft text-amber">
                <Icon name="clock" size={16} />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-ink">₹640 marked as paid</p>
                <p className="text-[11px] text-muted">Pending organiser review</p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-y border-line bg-surface/60">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 lg:py-24">
            <div className="max-w-2xl">
              <p className="eyebrow">How it works</p>
              <h2 className="mt-3 font-display text-[clamp(2.1rem,4.5vw,3.25rem)] leading-[1.02] tracking-[-0.015em]">
                Three steps. No group-chat arithmetic.
              </h2>
            </div>
            <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
              {STEPS.map((step) => (
                <li key={step.n} className="relative border-t border-ink/15 pt-5">
                  <span className="font-mono text-xs font-semibold tracking-widest text-accent-dark">{step.n}</span>
                  <h3 className="mt-3 font-display text-2xl leading-tight">{step.title}</h3>
                  <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-soft">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto w-full max-w-6xl px-5 py-20 lg:py-28">
          <div className="max-w-2xl">
            <p className="eyebrow">Features</p>
            <h2 className="mt-3 font-display text-[clamp(2.1rem,4.5vw,3.25rem)] leading-[1.02] tracking-[-0.015em]">
              Everything a shared bill needs. Nothing it doesn’t.
            </h2>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="card p-6 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-dark">
                  <Icon name={f.icon} size={20} />
                </span>
                <h3 className="mt-4 font-display text-[1.35rem] leading-tight">{f.title}</h3>
                <p className="mt-2 text-[0.93rem] leading-relaxed text-ink-soft">{f.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Honest note before sharing */}
        <section id="privacy" className="mx-auto w-full max-w-6xl px-5 pb-20 lg:pb-28">
          <div className="grid gap-8 rounded-[1.75rem] border border-line bg-surface p-7 shadow-card sm:p-10 lg:grid-cols-[auto_1fr] lg:gap-10">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-caramel-soft text-caramel">
              <Icon name="shield" size={24} />
            </span>
            <div>
              <p className="eyebrow">Before you share the link</p>
              <h2 className="mt-3 font-display text-[clamp(1.8rem,3.6vw,2.5rem)] leading-[1.05]">
                A link is convenient. Here’s exactly what it allows.
              </h2>
              <div className="mt-5 grid gap-4 text-[0.95rem] leading-relaxed text-ink-soft sm:grid-cols-2">
                <p>
                  Anyone with the link can view the group, including members’ UPI IDs, and can claim any name to mark a
                  payment. That is the trade for friends never having to sign up.
                </p>
                <p>
                  A claim stays <strong className="font-semibold text-ink">pending</strong> and never changes a balance. Only
                  the organiser can confirm or reject it, and resetting the link makes the old one stop working at once.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 pb-20">
          <div className="relative overflow-hidden rounded-[1.75rem] bg-ink px-7 py-12 text-on-ink sm:px-12 sm:py-16">
            <div aria-hidden="true" className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-accent/30 blur-3xl" />
            <div aria-hidden="true" className="absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-caramel/30 blur-3xl" />
            <div className="relative max-w-2xl">
              <h2 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.0] tracking-[-0.015em]">
                Start the group.
                <br />
                <span className="text-green-on-ink italic">Let the link do the chasing.</span>
              </h2>
              <p className="mt-5 max-w-lg text-on-ink-soft">
                Set up your first group in under a minute. Add members, log the first expense and share the link.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={user ? '/dashboard' : '/signin?mode=signup'} className="btn btn-accent px-6 py-3 text-[0.95rem]">
                  {user ? 'Open your dashboard' : 'Create your first group'}
                  <Icon name="arrow-right" size={16} />
                </Link>
                {!user ? (
                  <Link href="/signin" className="btn border-on-ink/40 bg-on-ink/10 px-6 py-3 text-[0.95rem] text-on-ink hover:bg-on-ink/20">
                    I already have an account
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <LogoMark size={26} />
            <span className="font-display text-lg">Crumbs</span>
          </div>
          <p className="text-sm text-muted">Split it, down to the last bit.</p>
          <p className="text-xs text-muted">Crumbs never holds money. Payments go directly through UPI.</p>
        </div>
      </footer>
    </div>
  );
}
