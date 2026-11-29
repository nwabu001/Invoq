import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { type Address, isAddress, parseEventLogs, zeroAddress } from "viem";
import { useAccount, useReadContract, useWriteContract } from "wagmi";
import ConnectButton from "../components/ConnectButton";
import { IconArrowLeft, IconPlus, IconSpinner, IconTrash } from "../components/Icons";
import InvoiceDocument, { itemsTotal } from "../components/InvoiceDocument";
import { invoqAbi } from "../lib/abi";
import { INVOQ_ADDRESS, isConfigured } from "../lib/chain";
import { useTx } from "../lib/hooks";
import { encodeMeta, type InvoiceMeta, type LineItem } from "../lib/invoice";
import { KNOWN_TOKENS, NATIVE, useToken } from "../lib/tokens";

const MAX_META = 8192;
const ESCROW_OPTIONS = [
  { label: "Instant", sub: "Paid straight to your wallet", days: 0 },
  { label: "Escrow · 3 days", sub: "Auto-releases after 3 days", days: 3 },
  { label: "Escrow · 7 days", sub: "Auto-releases after 7 days", days: 7 },
  { label: "Escrow · 14 days", sub: "Auto-releases after 14 days", days: 14 },
];

const plusDays = (d: number) => {
  const t = new Date(Date.now() + d * 86400000);
  return t.toISOString().slice(0, 10);
};

export default function CreateInvoice() {
  const nav = useNavigate();
  const { address, isConnected } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const { state, run } = useTx();
  const { data: feeBps } = useReadContract({
    address: INVOQ_ADDRESS,
    abi: invoqAbi,
    functionName: "feeBps",
    query: { enabled: isConfigured },
  });

  const [no, setNo] = useState("");
  const [title, setTitle] = useState("");
  const [fromName, setFromName] = useState("");
  const [fromEmail, setFromEmail] = useState("");
  const [toName, setToName] = useState("");
  const [toEmail, setToEmail] = useState("");
  const [payer, setPayer] = useState("");
  const [tokenChoice, setTokenChoice] = useState<string>(NATIVE.address);
  const [customToken, setCustomToken] = useState("");
  const [items, setItems] = useState<LineItem[]>([{ d: "", q: 1, p: "" }]);
  const [due, setDue] = useState(plusDays(14));
  const [escrowDays, setEscrowDays] = useState(0);
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState(false);

  const tokenAddr = (tokenChoice === "custom" ? customToken.trim() : tokenChoice) as Address;
  const { token, isLoading: tokenLoading, isError: tokenError } = useToken(isAddress(tokenAddr) ? tokenAddr : undefined);
  const activeToken = token ?? NATIVE;

  const meta: InvoiceMeta = useMemo(
    () => ({
      v: 1,
      no,
      title,
      from: { n: fromName, e: fromEmail },
      to: { n: toName, e: toEmail },
      items: items.map((i) => ({ d: i.d.trim(), q: Math.max(1, Math.floor(Number(i.q) || 1)), p: i.p.trim() || "0" })),
      notes,
    }),
    [no, title, fromName, fromEmail, toName, toEmail, items, notes],
  );
  const encoded = encodeMeta(meta);
  const total = itemsTotal(meta.items, activeToken.decimals);
  const dueTs = due ? BigInt(Math.floor(new Date(due + "T23:59:59").getTime() / 1000)) : 0n;

  const errors: string[] = [];
  if (total <= 0n) errors.push("Add at least one line item with a price.");
  if (items.some((i) => i.p && !/^\d+(\.\d+)?$/.test(i.p.trim()))) errors.push("Prices must be plain numbers, e.g. 1250 or 99.50.");
  if (payer && !isAddress(payer.trim())) errors.push("Client wallet is not a valid address.");
  if (payer && address && payer.trim().toLowerCase() === address.toLowerCase()) errors.push("Client wallet cannot be your own wallet.");
  if (tokenChoice === "custom" && (!isAddress(customToken.trim()) || tokenError)) errors.push("Enter a valid ERC-20 token contract on QIE.");
  if (new TextEncoder().encode(encoded).length > MAX_META) errors.push("Invoice details are too long. Shorten notes or items.");
  if (!toName.trim()) errors.push("Add the client’s name.");

  const updateItem = (i: number, patch: Partial<LineItem>) =>
    setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  async function submit() {
    setTouched(true);
    if (errors.length || !isConfigured || !token) return;
    const receipt = await run(() =>
      writeContractAsync({
        address: INVOQ_ADDRESS,
        abi: invoqAbi,
        functionName: "createInvoice",
        args: [
          payer ? (payer.trim() as Address) : zeroAddress,
          token.native ? zeroAddress : token.address,
          total,
          dueTs,
          escrowDays * 86400,
          encoded,
        ],
      }),
    );
    if (!receipt) return;
    const [log] = parseEventLogs({ abi: invoqAbi, eventName: "InvoiceCreated", logs: receipt.logs });
    if (log) nav(`/i/${log.args.id}?created=1`);
  }

  const busy = state.status === "wallet" || state.status === "pending";

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
      <Link to="/app" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <IconArrowLeft width={15} height={15} /> Dashboard
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[40px] leading-none">New invoice</h1>
          <p className="mt-2 text-muted text-[14px]">Everything below is stored on-chain with the invoice. Don’t include passwords or sensitive personal data.</p>
        </div>
      </div>

      <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 items-start">
        {/* Form */}
        <div className="space-y-6">
          <Section title="Details">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Invoice number" hint="Optional — auto-generated if empty">
                <input className="input" value={no} onChange={(e) => setNo(e.target.value)} placeholder="INV-2026-014" maxLength={40} />
              </Field>
              <Field label="Due date">
                <input className="input" type="date" value={due} min={plusDays(0)} onChange={(e) => setDue(e.target.value)} />
              </Field>
            </div>
            <Field label="Project / title">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Website redesign — milestone 2" maxLength={120} />
            </Field>
          </Section>

          <Section title="Parties">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Your business name">
                <input className="input" value={fromName} onChange={(e) => setFromName(e.target.value)} placeholder="Northwind Studio" maxLength={80} />
              </Field>
              <Field label="Your email">
                <input className="input" type="email" value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} placeholder="billing@northwind.co" maxLength={80} />
              </Field>
              <Field label="Client name">
                <input className="input" value={toName} onChange={(e) => setToName(e.target.value)} placeholder="Halcyon Labs" maxLength={80} />
              </Field>
              <Field label="Client email">
                <input className="input" type="email" value={toEmail} onChange={(e) => setToEmail(e.target.value)} placeholder="accounts@halcyon.io" maxLength={80} />
              </Field>
            </div>
            <Field label="Client wallet" hint="Optional — leave empty so anyone with the link can pay">
              <input className="input num text-[13px]" value={payer} onChange={(e) => setPayer(e.target.value)} placeholder="0x…" spellCheck={false} />
            </Field>
          </Section>

          <Section title="Line items">
            <div className="space-y-3">
              <div className="hidden sm:grid grid-cols-[1fr_72px_120px_36px] gap-2 text-[11px] uppercase tracking-[0.1em] text-muted font-semibold">
                <span>Description</span><span>Qty</span><span>Unit price</span><span />
              </div>
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_72px] sm:grid-cols-[1fr_72px_120px_36px] gap-2">
                  <input className="input col-span-2 sm:col-span-1" value={it.d} placeholder="Description" maxLength={140} onChange={(e) => updateItem(i, { d: e.target.value })} />
                  <input className="input num" type="number" min={1} step={1} value={it.q} onChange={(e) => updateItem(i, { q: Number(e.target.value) })} aria-label="Quantity" />
                  <input className="input num" inputMode="decimal" value={it.p} placeholder="0.00" onChange={(e) => updateItem(i, { p: e.target.value.replace(",", ".") })} aria-label="Unit price" />
                  <button
                    type="button"
                    className="h-11 w-full sm:w-9 grid place-items-center rounded-xl text-muted hover:text-red-600 hover:bg-red-50 disabled:opacity-30 col-span-2 sm:col-span-1 border sm:border-0 border-line"
                    onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}
                    disabled={items.length === 1}
                    aria-label="Remove item"
                  >
                    <IconTrash width={16} height={16} />
                  </button>
                </div>
              ))}
              <button type="button" className="btn-ghost btn-sm" onClick={() => setItems((xs) => [...xs, { d: "", q: 1, p: "" }])} disabled={items.length >= 30}>
                <IconPlus width={15} height={15} /> Add item
              </button>
            </div>
          </Section>

          <Section title="Payment">
            <Field label="Currency" group>
              <div className="flex flex-wrap gap-2">
                {KNOWN_TOKENS.map((t) => (
                  <Chip key={t.address} active={tokenChoice === t.address} onClick={() => setTokenChoice(t.address)}>
                    {t.symbol}
                  </Chip>
                ))}
                <Chip active={tokenChoice === "custom"} onClick={() => setTokenChoice("custom")}>Other token</Chip>
              </div>
              {tokenChoice === "custom" && (
                <div className="mt-3">
                  <input className="input num text-[13px]" value={customToken} onChange={(e) => setCustomToken(e.target.value)} placeholder="ERC-20 contract address on QIE (e.g. QIE Stable Coin)" spellCheck={false} />
                  <div className="mt-1.5 text-[12px] text-muted h-4">
                    {tokenLoading ? "Reading token…" : token && !token.native ? `Detected ${token.symbol} · ${token.decimals} decimals` : tokenError ? "Not a readable ERC-20 on this network." : ""}
                  </div>
                </div>
              )}
            </Field>
            <Field label="Settlement" group>
              <div className="grid sm:grid-cols-2 gap-2">
                {ESCROW_OPTIONS.map((o) => (
                  <button
                    key={o.days}
                    type="button"
                    onClick={() => setEscrowDays(o.days)}
                    className={`text-left rounded-xl border px-4 py-3 transition ${
                      escrowDays === o.days ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink/30"
                    }`}
                  >
                    <div className="text-[14px] font-semibold">{o.label}</div>
                    <div className={`text-[12px] ${escrowDays === o.days ? "text-white/60" : "text-muted"}`}>{o.sub}</div>
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Notes & payment terms">
              <textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Thank you for your business. Payment due within 14 days." maxLength={1000} />
            </Field>
          </Section>

          <div className="card p-5 sticky bottom-4 z-10">
            {touched && errors.length > 0 && (
              <ul className="mb-4 space-y-1 text-[13px] text-red-700">
                {errors.map((e) => <li key={e}>• {e}</li>)}
              </ul>
            )}
            {state.status === "error" && <div className="mb-4 text-[13px] text-red-700">{state.error}</div>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-muted">
                {feeBps !== undefined && Number(feeBps) > 0
                  ? `Protocol fee ${(Number(feeBps) / 100).toFixed(2)}% on settlement`
                  : "No protocol fee · you only pay network gas"}
              </div>
              {!isConnected ? (
                <ConnectButton />
              ) : (
                <button className="btn-brand btn-lg" onClick={submit} disabled={busy || !isConfigured}>
                  {busy && <IconSpinner width={16} height={16} />}
                  {state.status === "wallet" ? "Confirm in wallet…" : state.status === "pending" ? "Recording on QIE…" : "Issue invoice"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Preview */}
        <div className="lg:sticky lg:top-24">
          <div className="mb-3 text-[12px] uppercase tracking-[0.12em] text-muted font-semibold">Live preview</div>
          <InvoiceDocument
            meta={meta}
            token={activeToken}
            amount={total}
            issuer={address}
            payer={payer && isAddress(payer.trim()) ? payer.trim() : undefined}
            dueDate={dueTs}
            escrowPeriod={escrowDays * 86400}
            preview
          />
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="text-[15px] font-semibold tracking-tight mb-5">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, hint, group, children }: { label: string; hint?: string; group?: boolean; children: React.ReactNode }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block" {...(group ? { role: "group", "aria-label": label } : {})}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[12px] text-muted">{hint}</span>}
    </Tag>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 px-4 rounded-full text-[13px] font-medium border transition ${
        active ? "bg-ink text-white border-ink" : "bg-white border-line hover:border-ink/30"
      }`}
    >
      {children}
    </button>
  );
}
