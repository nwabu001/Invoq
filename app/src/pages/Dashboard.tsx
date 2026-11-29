import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import ConnectButton from "../components/ConnectButton";
import { IconArrowRight, IconDoc, IconPlus } from "../components/Icons";
import { LogoMark } from "../components/Logo";
import StatusBadge from "../components/StatusBadge";
import { activeChain, isConfigured } from "../lib/chain";
import { useInvoiceIds, useInvoicesBatch } from "../lib/hooks";
import {
  decodeMeta,
  type DisplayStatus,
  displayStatus,
  fmtAmount,
  fmtDate,
  invoiceNumber,
  isCollected,
  isOutstanding,
  isZero,
  type OnchainInvoice,
  shortAddr,
} from "../lib/invoice";
import { useToken } from "../lib/tokens";

type Tab = "issued" | "received";
type Filter = "all" | "outstanding" | "escrow" | "settled" | "closed";

const FILTERS: { k: Filter; label: string; match: (s: DisplayStatus) => boolean }[] = [
  { k: "all", label: "All", match: () => true },
  { k: "outstanding", label: "Outstanding", match: isOutstanding },
  { k: "escrow", label: "In escrow", match: (s) => s === "escrow" },
  { k: "settled", label: "Paid", match: isCollected },
  { k: "closed", label: "Closed", match: (s) => s === "cancelled" || s === "refunded" },
];

interface Row { id: bigint; inv: OnchainInvoice; status: DisplayStatus }

export default function Dashboard() {
  const { address, isConnected } = useAccount();
  const [tab, setTabState] = useState<Tab>("issued");
  const [tabTouched, setTabTouched] = useState(false);
  const setTab = (t: Tab) => {
    setTabTouched(true);
    setTabState(t);
  };
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const issuedIds = useInvoiceIds(address, "issuedBy");
  const billedIds = useInvoiceIds(address, "billedTo");
  // Wallets that only pay bills land on the "Bills to pay" tab automatically.
  useEffect(() => {
    const issued = (issuedIds.data as readonly bigint[] | undefined)?.length ?? 0;
    const billed = (billedIds.data as readonly bigint[] | undefined)?.length ?? 0;
    if (!tabTouched && issuedIds.isSuccess && billedIds.isSuccess) setTabState(issued === 0 && billed > 0 ? "received" : "issued");
  }, [issuedIds.data, billedIds.data, issuedIds.isSuccess, billedIds.isSuccess, tabTouched]);

  const ids = (tab === "issued" ? issuedIds.data : billedIds.data) as readonly bigint[] | undefined;
  const batch = useInvoicesBatch(ids);

  const rows: Row[] = useMemo(() => {
    if (!ids || !batch.data) return [];
    return ids
      .map((id, i) => ({ id, inv: batch.data![i], status: displayStatus(batch.data![i]) }))
      .filter((r) => r.inv)
      .reverse();
  }, [ids, batch.data]);

  const filtered = useMemo(() => {
    const f = FILTERS.find((x) => x.k === filter)!;
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (!f.match(r.status)) return false;
      if (!needle) return true;
      const m = decodeMeta(r.inv.metadata);
      return [invoiceNumber(r.id, m), m.title, m.to?.n, m.from?.n, r.inv.payer, r.inv.issuer]
        .filter(Boolean)
        .some((s) => String(s).toLowerCase().includes(needle));
    });
  }, [rows, filter, q]);

  const stats = useMemo(() => {
    const sum = (pred: (s: DisplayStatus) => boolean) => {
      const by = new Map<Address, bigint>();
      rows.filter((r) => pred(r.status)).forEach((r) => by.set(r.inv.token, (by.get(r.inv.token) ?? 0n) + r.inv.amount));
      return [...by.entries()];
    };
    return {
      collected: sum(isCollected),
      outstanding: sum(isOutstanding),
      escrow: sum((s) => s === "escrow"),
      overdue: rows.filter((r) => r.status === "overdue").length,
    };
  }, [rows]);

  if (!isConnected) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <div className="mx-auto w-fit"><LogoMark size={56} /></div>
        <h1 className="mt-6 font-display text-[40px] leading-tight">Your receivables, on-chain.</h1>
        <p className="mt-3 text-muted">Connect a wallet on {activeChain.name} to issue invoices and track every payment you send or receive.</p>
        <div className="mt-8 flex justify-center"><ConnectButton size="lg" /></div>
      </div>
    );
  }

  const loading = (tab === "issued" ? issuedIds.isLoading : billedIds.isLoading) || (ids && ids.length > 0 && batch.isLoading);
  const issuedCount = (issuedIds.data as readonly bigint[] | undefined)?.length ?? 0;
  const billedCount = (billedIds.data as readonly bigint[] | undefined)?.length ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[13px] text-muted num">{shortAddr(address)}</div>
          <h1 className="mt-1 font-display text-[40px] leading-none">Dashboard</h1>
        </div>
        <Link to="/app/new" className="btn-brand">
          <IconPlus width={16} height={16} /> New invoice
        </Link>
      </div>

      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={tab === "issued" ? "Collected" : "Paid"} entries={stats.collected} accent />
        <Stat label="Outstanding" entries={stats.outstanding} />
        <Stat label="In escrow" entries={stats.escrow} />
        <div className="card p-5">
          <div className="text-[12px] uppercase tracking-[0.1em] text-muted font-semibold">Invoices</div>
          <div className="mt-2 num text-[26px] font-medium leading-none">{rows.length}</div>
          <div className={`mt-2 text-[12px] ${stats.overdue ? "text-red-600" : "text-muted"}`}>
            {stats.overdue ? `${stats.overdue} overdue` : "None overdue"}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="mt-8 card overflow-hidden">
        <div className="px-5 pt-4 border-b border-line flex flex-wrap items-end justify-between gap-3">
          <div className="flex gap-6">
            <TabBtn active={tab === "issued"} onClick={() => setTab("issued")}>Issued <Count n={issuedCount} /></TabBtn>
            <TabBtn active={tab === "received"} onClick={() => setTab("received")}>Bills to pay <Count n={billedCount} /></TabBtn>
          </div>
          <div className="pb-3 w-full sm:w-64">
            <input className="input h-9 text-[13px]" placeholder="Search client, number…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <div className="px-5 py-3 flex gap-2 overflow-x-auto border-b border-line">
          {FILTERS.map((f) => (
            <button
              key={f.k}
              onClick={() => setFilter(f.k)}
              className={`h-8 px-3 rounded-full text-[12.5px] font-medium whitespace-nowrap transition ${
                filter === f.k ? "bg-ink text-white" : "text-muted hover:text-ink hover:bg-ink/[0.04]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-canvas animate-pulse" />)}
          </div>
        ) : !isConfigured ? (
          <EmptyState title="Contract not configured" body="Set VITE_INVOQ_ADDRESS to load invoices." />
        ) : filtered.length === 0 ? (
          rows.length === 0 ? (
            tab === "issued" ? (
              <EmptyState
                title="No invoices yet"
                body="Issue your first invoice and share the payment link with your client."
                cta={<Link to="/app/new" className="btn-primary btn-sm">Create invoice <IconArrowRight width={14} height={14} /></Link>}
              />
            ) : (
              <EmptyState title="No bills addressed to you" body="Invoices billed to this wallet, or paid from it, appear here." />
            )
          ) : (
            <EmptyState title="Nothing matches" body="Try a different filter or search." />
          )
        ) : (
          <RowsTable rows={filtered} tab={tab} />
        )}
      </div>
    </div>
  );
}

function RowsTable({ rows, tab }: { rows: Row[]; tab: Tab }) {
  const nav = useNavigate();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[14px] min-w-[720px]">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted">
            <th className="px-5 py-3 font-semibold">Invoice</th>
            <th className="px-5 py-3 font-semibold">{tab === "issued" ? "Client" : "From"}</th>
            <th className="px-5 py-3 font-semibold">Issued</th>
            <th className="px-5 py-3 font-semibold">Due</th>
            <th className="px-5 py-3 font-semibold text-right">Amount</th>
            <th className="px-5 py-3 font-semibold">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const m = decodeMeta(r.inv.metadata);
            const party = tab === "issued"
              ? m.to?.n || (isZero(r.inv.payer) ? "Open link" : shortAddr(r.inv.payer))
              : m.from?.n || shortAddr(r.inv.issuer);
            return (
              <tr key={r.id.toString()} onClick={() => nav(`/i/${r.id}`)} className="border-t border-line hover:bg-canvas/70 cursor-pointer transition">
                <td className="px-5 py-4">
                  <div className="font-semibold">{invoiceNumber(r.id, m)}</div>
                  {m.title && <div className="text-[12px] text-muted truncate max-w-[220px]">{m.title}</div>}
                </td>
                <td className="px-5 py-4">{party}</td>
                <td className="px-5 py-4 text-muted">{fmtDate(r.inv.createdAt)}</td>
                <td className="px-5 py-4 text-muted">{r.inv.dueDate > 0n ? fmtDate(r.inv.dueDate) : "On receipt"}</td>
                <td className="px-5 py-4 text-right"><TokenAmount token={r.inv.token} amount={r.inv.amount} /></td>
                <td className="px-5 py-4"><StatusBadge status={r.status} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TokenAmount({ token, amount, big }: { token: Address; amount: bigint; big?: boolean }) {
  const { token: t } = useToken(token);
  if (!t) return <span className="num text-muted">…</span>;
  return (
    <span className={`num ${big ? "text-[22px] font-medium" : ""}`}>
      {fmtAmount(amount, t.decimals, big ? 2 : 4)} <span className={`${big ? "text-[13px]" : "text-[12px]"} text-muted`}>{t.symbol}</span>
    </span>
  );
}

function Stat({ label, entries, accent }: { label: string; entries: [Address, bigint][]; accent?: boolean }) {
  return (
    <div className={`card p-5 ${accent ? "bg-ink text-white border-ink" : ""}`}>
      <div className={`text-[12px] uppercase tracking-[0.1em] font-semibold ${accent ? "text-white/60" : "text-muted"}`}>{label}</div>
      <div className={`mt-2 space-y-1 ${accent ? "[&_.text-muted]:text-white/50" : ""}`}>
        {entries.length === 0 ? (
          <div className="num text-[22px] font-medium leading-none">0</div>
        ) : (
          entries.map(([t, a]) => <div key={t}><TokenAmount token={t} amount={a} big /></div>)
        )}
      </div>
    </div>
  );
}

const TabBtn = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} className={`pb-3 -mb-px border-b-2 text-[14px] font-semibold inline-flex items-center gap-2 transition ${active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}>
    {children}
  </button>
);

const Count = ({ n }: { n: number }) => (
  <span className="num text-[11px] rounded-full bg-ink/[0.06] px-1.5 py-0.5 text-muted">{n}</span>
);

function EmptyState({ title, body, cta }: { title: string; body: string; cta?: React.ReactNode }) {
  return (
    <div className="px-6 py-16 text-center">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-canvas grid place-items-center text-muted"><IconDoc /></div>
      <div className="mt-4 font-semibold">{title}</div>
      <p className="mt-1 text-[14px] text-muted">{body}</p>
      {cta && <div className="mt-5">{cta}</div>}
    </div>
  );
}
