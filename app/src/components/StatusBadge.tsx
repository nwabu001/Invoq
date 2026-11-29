import { type DisplayStatus, statusLabel } from "../lib/invoice";

const styles: Record<DisplayStatus, string> = {
  open: "bg-sky-50 text-sky-800 ring-sky-200",
  overdue: "bg-red-50 text-red-700 ring-red-200",
  paid: "bg-brand-soft text-brand-deep ring-brand/25",
  released: "bg-brand-soft text-brand-deep ring-brand/25",
  escrow: "bg-amber-50 text-amber-800 ring-amber-200",
  refunded: "bg-zinc-100 text-zinc-700 ring-zinc-200",
  cancelled: "bg-zinc-100 text-zinc-500 ring-zinc-200",
  unknown: "bg-zinc-100 text-zinc-500 ring-zinc-200",
};

export default function StatusBadge({ status, size = "sm" }: { status: DisplayStatus; size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset font-medium ${styles[status]} ${
        size === "md" ? "px-3 py-1 text-[13px]" : "px-2.5 py-0.5 text-[12px]"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {statusLabel[status]}
    </span>
  );
}
