import { type Address, formatUnits, zeroAddress } from "viem";

export enum Status {
  None,
  Open,
  Paid,
  Escrowed,
  Released,
  Refunded,
  Cancelled,
}

export interface OnchainInvoice {
  issuer: Address;
  payer: Address;
  token: Address;
  amount: bigint;
  createdAt: bigint;
  dueDate: bigint;
  paidAt: bigint;
  releaseAt: bigint;
  escrowPeriod: number;
  feeBps: number;
  status: number;
  paidBy: Address;
  metadata: string;
}

/** d = description, q = quantity, p = unit price as a decimal string in token units */
export interface LineItem {
  d: string;
  q: number;
  p: string;
}
/** n = name, e = email, a = postal address / extra line */
export interface Party {
  n?: string;
  e?: string;
  a?: string;
}
export interface InvoiceMeta {
  v: 1;
  no?: string;
  title?: string;
  from?: Party;
  to?: Party;
  items: LineItem[];
  notes?: string;
}

function strip<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => {
      if (v === "" || v === undefined || v === null) return false;
      if (typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0) return false;
      return true;
    }),
  ) as Partial<T>;
}

export function encodeMeta(m: InvoiceMeta): string {
  return JSON.stringify(
    strip({
      ...m,
      no: m.no?.trim(),
      title: m.title?.trim(),
      notes: m.notes?.trim(),
      from: m.from ? strip(m.from) : undefined,
      to: m.to ? strip(m.to) : undefined,
    }),
  );
}

export function decodeMeta(s: string): InvoiceMeta {
  try {
    const o = JSON.parse(s);
    if (o && typeof o === "object") return { ...o, v: 1, items: Array.isArray(o.items) ? o.items : [] };
  } catch {
    /* not JSON — treat as free-text note */
  }
  return { v: 1, items: [], notes: s || undefined };
}

export type DisplayStatus = "open" | "overdue" | "paid" | "escrow" | "released" | "refunded" | "cancelled" | "unknown";

export function displayStatus(inv: Pick<OnchainInvoice, "status" | "dueDate">, nowSec = Date.now() / 1000): DisplayStatus {
  switch (inv.status as Status) {
    case Status.Open:
      return inv.dueDate > 0n && Number(inv.dueDate) < nowSec ? "overdue" : "open";
    case Status.Paid:
      return "paid";
    case Status.Escrowed:
      return "escrow";
    case Status.Released:
      return "released";
    case Status.Refunded:
      return "refunded";
    case Status.Cancelled:
      return "cancelled";
    default:
      return "unknown";
  }
}

export const statusLabel: Record<DisplayStatus, string> = {
  open: "Awaiting payment",
  overdue: "Overdue",
  paid: "Paid",
  escrow: "In escrow",
  released: "Paid · Released",
  refunded: "Refunded",
  cancelled: "Cancelled",
  unknown: "Not found",
};

export const isCollected = (s: DisplayStatus) => s === "paid" || s === "released";
export const isOutstanding = (s: DisplayStatus) => s === "open" || s === "overdue";

export const shortAddr = (a?: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
export const isZero = (a?: string) => !a || a.toLowerCase() === zeroAddress;

export function fmtAmount(v: bigint, decimals: number, max = 4): string {
  const s = formatUnits(v, decimals);
  const [i, f = ""] = s.split(".");
  const neg = i.startsWith("-");
  const int = BigInt(neg ? i.slice(1) : i).toLocaleString("en-US");
  const frac = f.slice(0, max).replace(/0+$/, "");
  return `${neg ? "-" : ""}${int}${frac ? `.${frac}` : ""}`;
}

export function fmtDate(sec: bigint | number, withTime = false): string {
  const n = Number(sec);
  if (!n) return "—";
  return new Date(n * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function invoiceNumber(id: bigint | number, meta?: InvoiceMeta) {
  return meta?.no?.trim() || `INV-${String(id).padStart(5, "0")}`;
}

export function humanDuration(sec: number) {
  const d = Math.round(sec / 86400);
  if (d >= 1) return `${d} day${d === 1 ? "" : "s"}`;
  const h = Math.max(1, Math.round(sec / 3600));
  return `${h} hour${h === 1 ? "" : "s"}`;
}

export const invoiceUrl = (id: bigint | number) => `${window.location.origin}/i/${id}`;
