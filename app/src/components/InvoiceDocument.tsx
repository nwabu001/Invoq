import { parseUnits } from "viem";
import type { InvoiceMeta, LineItem, DisplayStatus } from "../lib/invoice";
import { fmtAmount, fmtDate, humanDuration, invoiceNumber, isZero, shortAddr } from "../lib/invoice";
import type { TokenInfo } from "../lib/tokens";
import { LogoMark } from "./Logo";
import StatusBadge from "./StatusBadge";

export function lineTotal(item: LineItem, decimals: number): bigint {
  try {
    const q = Math.max(0, Math.floor(Number(item.q) || 0));
    return parseUnits((item.p || "0").trim() || "0", decimals) * BigInt(q);
  } catch {
    return 0n;
  }
}

export function itemsTotal(items: LineItem[], decimals: number) {
  return items.reduce((s, i) => s + lineTotal(i, decimals), 0n);
}

interface Props {
  id?: bigint;
  meta: InvoiceMeta;
  token: TokenInfo;
  amount: bigint;
  issuer?: string;
  payer?: string;
  createdAt?: bigint;
  dueDate?: bigint;
  escrowPeriod?: number;
  status?: DisplayStatus;
  paidBy?: string;
  paidAt?: bigint;
  preview?: boolean;
}

export default function InvoiceDocument(p: Props) {
  const { meta, token } = p;
  const itemsSum = itemsTotal(meta.items, token.decimals);
  const showItems = meta.items.length > 0;
  const fmt = (v: bigint) => fmtAmount(v, token.decimals, 6);

  return (
    <article className="print-sheet card overflow-hidden">
      <div className="h-1.5 bg-gradient-to-r from-ink via-ink-600 to-brand" />
      <div className="p-6 sm:p-10">
        {/* Header */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-6">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">Invoice</div>
            <h2 className="mt-1 font-display text-[34px] leading-none tracking-tight">
              {p.id ? invoiceNumber(p.id, meta) : meta.no?.trim() || "Draft"}
            </h2>
            {meta.title && <p className="mt-2 text-[15px] text-ink/80">{meta.title}</p>}
          </div>
          <div className="flex sm:flex-col items-center sm:items-end gap-3">
            <div className="flex items-center gap-2">
              <LogoMark size={26} />
              <span className="text-[15px] font-semibold tracking-[-0.03em]">invoq</span>
            </div>
            {p.status && <StatusBadge status={p.status} size="md" />}
          </div>
        </div>

        {/* Parties */}
        <div className="mt-8 grid sm:grid-cols-2 gap-6 border-y border-line py-6">
          <PartyBlock label="From" name={meta.from?.n} email={meta.from?.e} extra={meta.from?.a} wallet={p.issuer} />
          <PartyBlock
            label="Bill to"
            name={meta.to?.n}
            email={meta.to?.e}
            extra={meta.to?.a}
            wallet={isZero(p.payer) ? undefined : p.payer}
            walletNote={isZero(p.payer) ? "Any wallet with this link" : undefined}
          />
        </div>

        {/* Dates */}
        <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-[13px]">
          <Meta k="Issued" v={p.createdAt ? fmtDate(p.createdAt) : fmtDate(Date.now() / 1000)} />
          <Meta k="Due" v={p.dueDate && p.dueDate > 0n ? fmtDate(p.dueDate) : "On receipt"} />
          <Meta k="Currency" v={token.symbol} />
          <Meta k="Settlement" v={p.escrowPeriod ? `Escrow · ${humanDuration(p.escrowPeriod)}` : "Instant"} />
        </dl>

        {/* Items */}
        {showItems && (
          <div className="mt-8">
            <table className="w-full text-[13px] sm:text-[14px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted">
                  <th className="pb-3 font-semibold">Description</th>
                  <th className="pb-3 pl-2 font-semibold text-right w-12">Qty</th>
                  <th className="pb-3 pl-2 font-semibold text-right">Price</th>
                  <th className="pb-3 pl-2 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {meta.items.map((it, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className="py-3.5 pr-4">{it.d || <span className="text-muted">Untitled item</span>}</td>
                    <td className="py-3.5 pl-2 text-right num whitespace-nowrap">{it.q}</td>
                    <td className="py-3.5 pl-2 text-right num whitespace-nowrap">{fmt(lineTotal({ ...it, q: 1 }, token.decimals))}</td>
                    <td className="py-3.5 pl-2 text-right num whitespace-nowrap">{fmt(lineTotal(it, token.decimals))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Total */}
        <div className="mt-6 flex justify-end">
          <div className="w-full sm:w-80">
            {showItems && itemsSum !== p.amount && (
              <Row k="Items subtotal" v={`${fmt(itemsSum)} ${token.symbol}`} />
            )}
            <div className="mt-2 flex items-baseline justify-between rounded-xl bg-ink text-white px-5 py-4">
              <span className="text-[12px] uppercase tracking-[0.14em] text-white/60">Total due</span>
              <span className="num text-[22px] font-medium">
                {fmt(p.amount)} <span className="text-[14px] text-white/70">{token.symbol}</span>
              </span>
            </div>
          </div>
        </div>

        {meta.notes && (
          <div className="mt-8">
            <div className="text-[11px] uppercase tracking-[0.1em] text-muted font-semibold">Notes</div>
            <p className="mt-2 text-[14px] text-ink/80 whitespace-pre-wrap leading-relaxed">{meta.notes}</p>
          </div>
        )}

        {p.paidBy && !isZero(p.paidBy) && (
          <div className="mt-8 rounded-xl border border-brand/20 bg-brand-soft/60 px-5 py-4 text-[13px] flex flex-wrap gap-x-6 gap-y-1">
            <span><span className="text-muted">Paid by</span> <span className="num">{shortAddr(p.paidBy)}</span></span>
            {p.paidAt ? <span><span className="text-muted">on</span> {fmtDate(p.paidAt, true)}</span> : null}
          </div>
        )}

        <div className="mt-10 pt-5 border-t border-line flex flex-wrap justify-between gap-2 text-[11px] text-muted">
          <span>{p.preview ? "Preview — figures are recorded on-chain when issued." : "This invoice is recorded immutably on the QIE blockchain."}</span>
          {p.id ? <span className="num">On-chain ID #{p.id.toString()}</span> : null}
        </div>
      </div>
    </article>
  );
}

function PartyBlock(props: { label: string; name?: string; email?: string; extra?: string; wallet?: string; walletNote?: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-[0.1em] text-muted font-semibold">{props.label}</div>
      <div className="mt-2 text-[15px] font-semibold">{props.name || <span className="text-muted font-normal">—</span>}</div>
      {props.email && <div className="text-[13px] text-ink/70">{props.email}</div>}
      {props.extra && <div className="text-[13px] text-ink/70 whitespace-pre-wrap">{props.extra}</div>}
      {props.wallet && <div className="mt-1.5 num text-[12px] text-muted break-all">{props.wallet}</div>}
      {props.walletNote && <div className="mt-1.5 text-[12px] text-muted">{props.walletNote}</div>}
    </div>
  );
}

const Meta = ({ k, v }: { k: string; v: string }) => (
  <div>
    <dt className="text-[11px] uppercase tracking-[0.1em] text-muted font-semibold">{k}</dt>
    <dd className="mt-1 font-medium">{v}</dd>
  </div>
);

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between py-1.5 text-[13px]">
    <span className="text-muted">{k}</span>
    <span className="num">{v}</span>
  </div>
);
