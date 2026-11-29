import { Link } from "react-router-dom";
import { Logo, LogoMark } from "../components/Logo";
import ConnectButton from "../components/ConnectButton";
import { IconArrowRight, IconBolt, IconDoc, IconGlobe, IconLink, IconLock, IconShield } from "../components/Icons";
import { activeChain, INVOQ_ADDRESS, explorer, isConfigured } from "../lib/chain";

const features = [
  {
    icon: IconDoc,
    title: "Professional invoices",
    body: "Line items, client details, due dates and notes — a polished document your client can open, print or save as PDF.",
  },
  {
    icon: IconLink,
    title: "One link to get paid",
    body: "Share a link or QR code. Clients pay in QIE or any supported stablecoin straight from their wallet, no account needed.",
  },
  {
    icon: IconShield,
    title: "Built-in escrow",
    body: "Optionally hold funds in the contract until work is accepted. Auto-release after a window you choose protects both sides.",
  },
  {
    icon: IconBolt,
    title: "Seconds, not days",
    body: "Settlement finalises on QIE in a few seconds with negligible network fees — no wires, no chargebacks, no 3% card cut.",
  },
  {
    icon: IconLock,
    title: "Non-custodial",
    body: "Instant invoices pay out directly to your wallet in the same transaction. Invoq never holds your money.",
  },
  {
    icon: IconGlobe,
    title: "Borderless by default",
    body: "Bill a client in Lagos, Lisbon or Seoul the same way. Every invoice and receipt is a verifiable on-chain record.",
  },
];

const steps = [
  { n: "01", t: "Create", d: "Add your client, line items, currency and due date. Choose instant or escrowed settlement." },
  { n: "02", t: "Share", d: "Send the payment link or QR code. The invoice is stored on QIE — nothing to host, nothing to lose." },
  { n: "03", t: "Get paid", d: "Your client pays in one click. You see it settle live on your dashboard with a permanent receipt." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-canvas">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            background:
              "radial-gradient(600px 300px at 80% 10%, rgba(52,211,153,.25), transparent 60%), radial-gradient(500px 300px at 10% 90%, rgba(184,151,90,.18), transparent 60%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
        <header className="relative mx-auto max-w-6xl px-4 sm:px-6 h-20 flex items-center justify-between">
          <Logo invert />
          <div className="flex items-center gap-2 sm:gap-4">
            <a href="#how" className="hidden sm:inline text-[13px] text-white/70 hover:text-white">How it works</a>
            <a href="#features" className="hidden sm:inline text-[13px] text-white/70 hover:text-white">Features</a>
            <Link to="/app" className="btn btn-sm bg-white text-ink hover:bg-white/90">
              Open app
            </Link>
          </div>
        </header>

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-24 sm:pt-20 sm:pb-32 grid lg:grid-cols-[1.1fr_.9fr] gap-14 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[12px] text-white/80">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-glow" /> Live on {activeChain.name}
            </span>
            <h1 className="mt-6 font-display text-[46px] sm:text-[64px] leading-[1.02] tracking-[-0.01em]">
              Invoice anyone.
              <br />
              <span className="italic text-brand-glow">Get paid in seconds.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-white/70">
              Invoq is on-chain invoicing for freelancers, agencies and merchants. Issue a professional invoice, share a
              link, and receive QIE or stablecoins — with optional escrow that protects both sides.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/app/new" className="btn btn-lg bg-brand text-white hover:bg-brand-deep">
                Create an invoice <IconArrowRight width={16} height={16} />
              </Link>
              <Link to="/app" className="btn btn-lg bg-white/10 text-white border border-white/15 hover:bg-white/15">
                View dashboard
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-[13px] text-white/55">
              <span>No sign-up</span>
              <span>Non-custodial</span>
              <span>~3s finality</span>
              <span>Open source</span>
            </div>
          </div>

          <HeroCard />
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-4 sm:px-6 py-24">
        <div className="max-w-2xl">
          <div className="eyebrow">How it works</div>
          <h2 className="mt-3 font-display text-[40px] leading-tight">From work done to money received, in three steps.</h2>
        </div>
        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {steps.map((s) => (
            <div key={s.n} className="card p-7">
              <div className="num text-[13px] text-brand">{s.n}</div>
              <div className="mt-4 text-[19px] font-semibold tracking-tight">{s.t}</div>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-24">
          <div className="max-w-2xl">
            <div className="eyebrow">Why Invoq</div>
            <h2 className="mt-3 font-display text-[40px] leading-tight">
              The accounts-receivable stack, rebuilt on QIE.
            </h2>
            <p className="mt-4 text-[16px] text-muted leading-relaxed">
              Cross-border freelancers routinely lose days — and a real cut of every payment — to wires, platform fees and FX spreads. Invoq
              replaces that with a signed, verifiable invoice and a direct wallet-to-wallet settlement.
            </p>
          </div>
          <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12">
            {features.map((f) => (
              <div key={f.title}>
                <div className="h-11 w-11 rounded-xl bg-ink text-brand-glow grid place-items-center">
                  <f.icon width={20} height={20} />
                </div>
                <div className="mt-5 text-[17px] font-semibold tracking-tight">{f.title}</div>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-24 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="eyebrow">Made for</div>
          <h2 className="mt-3 font-display text-[40px] leading-tight">Every business that sends a bill.</h2>
          <ul className="mt-8 space-y-5">
            {[
              ["Freelancers & creators", "Bill international clients without platform fees or week-long payouts."],
              ["Agencies & studios", "Milestone invoices with escrow, so clients pay up-front with confidence."],
              ["Merchants & SMEs", "Payment links and QR codes for orders, deposits and B2B settlement."],
              ["DAOs & Web3 teams", "Pay contributors and vendors against a transparent, auditable record."],
            ].map(([t, d]) => (
              <li key={t} className="flex gap-4">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
                <div>
                  <div className="font-semibold">{t}</div>
                  <div className="text-[14px] text-muted">{d}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-8 bg-ink text-white border-ink">
          <div className="text-[12px] uppercase tracking-[0.14em] text-white/50">Escrow, explained</div>
          <ol className="mt-6 space-y-6">
            {[
              ["Client pays", "Funds move into the Invoq contract — not to you, not to us."],
              ["Work is delivered", "Client releases with one click whenever they are satisfied."],
              ["Window elapses", "If the client goes quiet, anyone can trigger release after your protection window."],
              ["Need to refund?", "You can return escrowed funds to the client at any time before release."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="num h-7 w-7 shrink-0 rounded-full border border-white/20 grid place-items-center text-[12px]">
                  {i + 1}
                </span>
                <div>
                  <div className="font-semibold">{t}</div>
                  <div className="text-[14px] text-white/60">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-24">
        <div className="card overflow-hidden">
          <div className="p-10 sm:p-14 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
            <div>
              <h3 className="font-display text-[36px] leading-tight">Send your first invoice in under a minute.</h3>
              <p className="mt-2 text-muted">Connect a wallet on {activeChain.name}. That’s the whole onboarding.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/app/new" className="btn-brand btn-lg">
                Create invoice <IconArrowRight width={16} height={16} />
              </Link>
              <ConnectButton size="lg" />
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 flex flex-col md:flex-row gap-6 justify-between">
          <div className="flex items-center gap-3">
            <LogoMark size={28} />
            <div className="text-[13px] text-muted">On-chain invoicing for the QIE economy.</div>
          </div>
          <div className="flex flex-wrap gap-6 text-[13px] text-muted">
            <Link to="/app" className="hover:text-ink">Dashboard</Link>
            <Link to="/app/new" className="hover:text-ink">New invoice</Link>
            {isConfigured && (
              <a href={explorer.address(INVOQ_ADDRESS)} target="_blank" rel="noreferrer" className="hover:text-ink">
                Verified contract
              </a>
            )}
            <a href="https://www.qie.digital" target="_blank" rel="noreferrer" className="hover:text-ink">QIE Blockchain</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function HeroCard() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[28px] bg-gradient-to-br from-brand/25 to-transparent blur-2xl" />
      <div className="relative rounded-2xl bg-white text-ink shadow-lift overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-ink via-ink-600 to-brand" />
        <div className="p-7">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-muted font-semibold">Invoice</div>
              <div className="font-display text-[28px] leading-none mt-1">INV-00042</div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft text-brand-deep ring-1 ring-inset ring-brand/25 px-2.5 py-0.5 text-[12px] font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" /> Paid
            </span>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-4 text-[13px]">
            <div>
              <div className="text-[10px] uppercase tracking-[0.12em] text-muted font-semibold">From</div>
              <div className="mt-1 font-semibold">Northwind Studio</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.12em] text-muted font-semibold">Bill to</div>
              <div className="mt-1 font-semibold">Halcyon Labs</div>
            </div>
          </div>
          <div className="mt-6 space-y-2.5 text-[13px]">
            {[
              ["Brand identity system", "1,800"],
              ["Website design · 6 pages", "2,400"],
              ["Launch support", "300"],
            ].map(([d, a]) => (
              <div key={d} className="flex justify-between border-t border-line pt-2.5">
                <span>{d}</span>
                <span className="num">{a}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-baseline justify-between rounded-xl bg-ink text-white px-4 py-3.5">
            <span className="text-[11px] uppercase tracking-[0.14em] text-white/60">Total</span>
            <span className="num text-[20px]">4,500 <span className="text-[13px] text-white/60">QUSDC</span></span>
          </div>
          <div className="mt-4 flex items-center gap-2 text-[12px] text-muted">
            <span className="h-4 w-4 rounded-full bg-brand grid place-items-center text-white text-[9px]">✓</span>
            Settled on QIE in 3.4s · receipt on-chain
          </div>
        </div>
      </div>
    </div>
  );
}
