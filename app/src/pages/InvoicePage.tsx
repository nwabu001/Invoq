import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { useAccount, useBalance, useReadContract, useWriteContract } from "wagmi";
import ConnectButton from "../components/ConnectButton";
import { IconArrowLeft, IconCheck, IconCopy, IconExternal, IconPrint, IconShield, IconSpinner } from "../components/Icons";
import InvoiceDocument from "../components/InvoiceDocument";
import { erc20Abi, invoqAbi } from "../lib/abi";
import { activeChain, explorer, INVOQ_ADDRESS, isConfigured } from "../lib/chain";
import { useInvoice, useTx } from "../lib/hooks";
import {
  decodeMeta,
  displayStatus,
  fmtAmount,
  fmtDate,
  humanDuration,
  invoiceNumber,
  invoiceUrl,
  isZero,
  type OnchainInvoice,
} from "../lib/invoice";
import { useToken } from "../lib/tokens";

export default function InvoicePage() {
  const { id: idParam } = useParams();
  const [search] = useSearchParams();
  const id = idParam && /^\d+$/.test(idParam) ? BigInt(idParam) : undefined;
  const { data: inv, isLoading, refetch, isError } = useInvoice(id);

  useEffect(() => {
    if (inv && id) document.title = `${invoiceNumber(id, decodeMeta(inv.metadata))} · Invoq`;
    return () => {
      document.title = "Invoq — On-chain invoicing for the QIE economy";
    };
  }, [inv, id]);

  if (!id) return <Empty title="Invalid invoice link" body="Check the link and try again." />;
  if (!isConfigured) return <Empty title="App not configured" body="The Invoq contract address is missing." />;
  if (isLoading) return <Skeleton />;
  if (isError || !inv || inv.status === 0)
    return <Empty title="Invoice not found" body={`There is no invoice #${id} on ${activeChain.name}.`} />;

  return <Loaded id={id} inv={inv} justCreated={search.get("created") === "1"} refetch={refetch} />;
}

function Loaded({ id, inv, justCreated, refetch }: { id: bigint; inv: OnchainInvoice; justCreated: boolean; refetch: () => void }) {
  const { address } = useAccount();
  const meta = decodeMeta(inv.metadata);
  const { token } = useToken(inv.token);
  const status = displayStatus(inv);
  const me = address?.toLowerCase();
  const isIssuer = me === inv.issuer.toLowerCase();
  const isPaidBy = me === inv.paidBy.toLowerCase();

  if (!token) return <Skeleton />;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
      <div className="no-print flex items-center justify-between gap-4">
        <Link to="/app" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
          <IconArrowLeft width={15} height={15} /> Dashboard
        </Link>
        <div className="flex gap-2">
          <button className="btn-ghost btn-sm" onClick={() => window.print()}>
            <IconPrint width={15} height={15} /> Print / PDF
          </button>
        </div>
      </div>

      {justCreated && isIssuer && (
        <div className="no-print mt-5 rounded-2xl border border-brand/25 bg-brand-soft px-5 py-4 text-[14px] text-brand-deep flex items-center gap-3">
          <span className="h-7 w-7 rounded-full bg-brand text-white grid place-items-center"><IconCheck width={15} height={15} /></span>
          Invoice issued on {activeChain.name}. Share the link or QR code with your client.
        </div>
      )}

      <div className="mt-6 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8 items-start">
        <InvoiceDocument
          id={id}
          meta={meta}
          token={token}
          amount={inv.amount}
          issuer={inv.issuer}
          payer={inv.payer}
          createdAt={inv.createdAt}
          dueDate={inv.dueDate}
          escrowPeriod={inv.escrowPeriod}
          status={status}
          paidBy={inv.paidBy}
          paidAt={inv.paidAt}
        />

        <aside className="no-print space-y-5 order-first lg:order-none lg:sticky lg:top-24">
          {isIssuer ? (
            <IssuerPanel id={id} inv={inv} refetch={refetch} />
          ) : (
            <PayPanel id={id} inv={inv} token={token} refetch={refetch} isPaidBy={isPaidBy} />
          )}
          <SharePanel id={id} />
          <div className="card p-5 text-[13px] space-y-2">
            <Line k="Network" v={activeChain.name} />
            <Line k="Contract" v={<a className="num hover:text-brand inline-flex items-center gap-1" href={explorer.address(INVOQ_ADDRESS)} target="_blank" rel="noreferrer">{INVOQ_ADDRESS.slice(0, 8)}… <IconExternal width={12} height={12} /></a>} />
            {!token.native && <Line k="Token" v={<a className="num hover:text-brand inline-flex items-center gap-1" href={explorer.address(token.address)} target="_blank" rel="noreferrer">{token.symbol} <IconExternal width={12} height={12} /></a>} />}
            {inv.feeBps > 0 && <Line k="Protocol fee" v={`${(inv.feeBps / 100).toFixed(2)}% (paid by issuer)`} />}
          </div>
        </aside>
      </div>
    </div>
  );
}

function PayPanel({ id, inv, token, refetch, isPaidBy }: {
  id: bigint;
  inv: OnchainInvoice;
  token: { address: `0x${string}`; symbol: string; decimals: number; native?: boolean };
  refetch: () => void;
  isPaidBy: boolean;
}) {
  const { address, isConnected } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const approveTx = useTx();
  const payTx = useTx();
  const releaseTx = useTx();
  const status = displayStatus(inv);

  const { data: nativeBal } = useBalance({ address, query: { enabled: !!address && !!token.native } });
  const { data: tokenBal } = useReadContract({
    address: token.address, abi: erc20Abi, functionName: "balanceOf", args: [address!],
    query: { enabled: !!address && !token.native },
  });
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: token.address, abi: erc20Abi, functionName: "allowance", args: [address!, INVOQ_ADDRESS],
    query: { enabled: !!address && !token.native },
  });

  const balance = token.native ? nativeBal?.value : (tokenBal as bigint | undefined);
  const needsApproval = !token.native && (allowance as bigint | undefined ?? 0n) < inv.amount;
  const restricted = !isZero(inv.payer) && address && inv.payer.toLowerCase() !== address.toLowerCase();
  const insufficient = balance !== undefined && balance < inv.amount;
  const amountStr = `${fmtAmount(inv.amount, token.decimals, 6)} ${token.symbol}`;

  async function approve() {
    const r = await approveTx.run(() =>
      writeContractAsync({ address: token.address, abi: erc20Abi, functionName: "approve", args: [INVOQ_ADDRESS, inv.amount] }),
    );
    if (r) refetchAllowance();
  }
  async function pay() {
    const r = await payTx.run(() =>
      writeContractAsync({
        address: INVOQ_ADDRESS, abi: invoqAbi, functionName: "payInvoice", args: [id],
        value: token.native ? inv.amount : 0n,
      }),
    );
    if (r) refetch();
  }
  async function release() {
    const r = await releaseTx.run(() => writeContractAsync({ address: INVOQ_ADDRESS, abi: invoqAbi, functionName: "releaseEscrow", args: [id] }));
    if (r) refetch();
  }

  if (status === "paid" || status === "released") {
    return (
      <div className="card p-6 text-center">
        <div className="mx-auto h-12 w-12 rounded-full bg-brand text-white grid place-items-center"><IconCheck width={22} height={22} /></div>
        <div className="mt-4 font-display text-[26px]">Paid in full</div>
        <div className="mt-1 text-[13px] text-muted">{amountStr} settled {fmtDate(inv.paidAt, true)}</div>
        {(payTx.state.hash || releaseTx.state.hash) && (
          <a className="mt-4 btn-ghost btn-sm" href={explorer.tx((releaseTx.state.hash || payTx.state.hash)!)} target="_blank" rel="noreferrer">
            View transaction <IconExternal width={13} height={13} />
          </a>
        )}
      </div>
    );
  }

  if (status === "escrow") {
    const canAuto = Date.now() / 1000 >= Number(inv.releaseAt);
    return (
      <div className="card p-6">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-amber-50 text-amber-700 grid place-items-center"><IconShield /></span>
          <div>
            <div className="font-semibold">Funds held in escrow</div>
            <div className="text-[13px] text-muted">{amountStr}</div>
          </div>
        </div>
        <p className="mt-4 text-[13px] text-muted leading-relaxed">
          {isPaidBy
            ? "Release the payment to the issuer once you are satisfied with the delivery."
            : "The payer can release at any time."}{" "}
          Auto-release {canAuto ? "is now available to anyone." : `opens ${fmtDate(inv.releaseAt, true)}.`}
        </p>
        {(isPaidBy || canAuto) && (
          <button className="mt-5 btn-brand w-full" onClick={release} disabled={releaseTx.state.status === "wallet" || releaseTx.state.status === "pending"}>
            {releaseTx.state.status === "pending" && <IconSpinner width={16} height={16} />}
            {releaseTx.state.status === "wallet" ? "Confirm in wallet…" : releaseTx.state.status === "pending" ? "Releasing…" : "Release payment"}
          </button>
        )}
        <TxError s={releaseTx.state} />
      </div>
    );
  }

  if (status === "cancelled" || status === "refunded") {
    return (
      <div className="card p-6">
        <div className="font-semibold">{status === "cancelled" ? "This invoice was cancelled" : "Payment refunded"}</div>
        <p className="mt-1 text-[13px] text-muted">
          {status === "cancelled" ? "The issuer withdrew this invoice. No payment is due." : "The issuer returned the escrowed funds to the payer."}
        </p>
      </div>
    );
  }

  const busy = [approveTx, payTx].some((t) => t.state.status === "wallet" || t.state.status === "pending");

  return (
    <div className="card p-6">
      <div className="text-[12px] uppercase tracking-[0.12em] text-muted font-semibold">Amount due</div>
      <div className="mt-1 num text-[30px] font-medium leading-tight">
        {fmtAmount(inv.amount, token.decimals, 6)} <span className="text-[16px] text-muted">{token.symbol}</span>
      </div>
      <div className="mt-1 text-[13px] text-muted">
        {inv.dueDate > 0n ? `Due ${fmtDate(inv.dueDate)}` : "Due on receipt"}
        {status === "overdue" && <span className="text-red-600 font-medium"> · Overdue</span>}
      </div>

      {inv.escrowPeriod > 0 && (
        <div className="mt-4 rounded-xl bg-amber-50/70 border border-amber-200/70 px-4 py-3 text-[12.5px] text-amber-900 flex gap-2.5">
          <IconShield width={16} height={16} className="shrink-0 mt-0.5" />
          <span>Protected payment. Funds are held in escrow until you release them, or automatically after {humanDuration(inv.escrowPeriod)}.</span>
        </div>
      )}

      <div className="mt-5 space-y-2.5">
        {!isConnected ? (
          <div className="flex justify-center"><ConnectButton size="lg" /></div>
        ) : restricted ? (
          <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-[13px]">This invoice is addressed to a different wallet. Switch to the billed account to pay.</div>
        ) : (
          <>
            {needsApproval && (
              <button className="btn-primary w-full" onClick={approve} disabled={busy || insufficient}>
                {approveTx.state.status === "pending" && <IconSpinner width={16} height={16} />}
                {approveTx.state.status === "wallet" ? "Confirm in wallet…" : approveTx.state.status === "pending" ? "Approving…" : `1. Approve ${token.symbol}`}
              </button>
            )}
            <button className="btn-brand btn-lg w-full" onClick={pay} disabled={busy || needsApproval || insufficient}>
              {payTx.state.status === "pending" && <IconSpinner width={16} height={16} />}
              {payTx.state.status === "wallet" ? "Confirm in wallet…" : payTx.state.status === "pending" ? "Settling on QIE…" : `${needsApproval ? "2. " : ""}Pay ${amountStr}`}
            </button>
            {balance !== undefined && (
              <div className={`text-center text-[12px] ${insufficient ? "text-red-600" : "text-muted"}`}>
                Wallet balance {fmtAmount(balance, token.decimals)} {token.symbol}
                {insufficient && " — insufficient"}
              </div>
            )}
          </>
        )}
        <TxError s={approveTx.state} />
        <TxError s={payTx.state} />
      </div>
    </div>
  );
}

function IssuerPanel({ id, inv, refetch }: { id: bigint; inv: OnchainInvoice; refetch: () => void }) {
  const { writeContractAsync } = useWriteContract();
  const cancelTx = useTx();
  const refundTx = useTx();
  const status = displayStatus(inv);
  const [confirm, setConfirm] = useState<"cancel" | "refund" | null>(null);

  async function cancel() {
    const r = await cancelTx.run(() => writeContractAsync({ address: INVOQ_ADDRESS, abi: invoqAbi, functionName: "cancelInvoice", args: [id] }));
    setConfirm(null);
    if (r) refetch();
  }
  async function refund() {
    const r = await refundTx.run(() => writeContractAsync({ address: INVOQ_ADDRESS, abi: invoqAbi, functionName: "refundEscrow", args: [id] }));
    setConfirm(null);
    if (r) refetch();
  }

  const copy: Record<string, [string, string]> = {
    open: ["Waiting for your client", "You’ll see the payment here the moment it settles on-chain."],
    overdue: ["Payment is overdue", "Send your client a reminder with the payment link below."],
    paid: ["Paid in full", `Settled to your wallet on ${fmtDate(inv.paidAt, true)}.`],
    released: ["Paid in full", "Escrow released to your wallet."],
    escrow: ["Funds in escrow", `Releases to you when the client approves, or from ${fmtDate(inv.releaseAt, true)}.`],
    refunded: ["Refunded", "Escrowed funds were returned to the payer."],
    cancelled: ["Cancelled", "This invoice can no longer be paid."],
    unknown: ["", ""],
  };
  const [t, d] = copy[status];
  const busy = [cancelTx, refundTx].some((x) => x.state.status === "wallet" || x.state.status === "pending");

  return (
    <div className="card p-6">
      <div className="text-[12px] uppercase tracking-[0.12em] text-muted font-semibold">You issued this invoice</div>
      <div className="mt-2 font-display text-[24px] leading-tight">{t}</div>
      <p className="mt-1 text-[13px] text-muted leading-relaxed">{d}</p>

      {(status === "open" || status === "overdue") && (
        confirm === "cancel" ? (
          <div className="mt-5 flex gap-2">
            <button className="btn-danger btn-sm flex-1" onClick={cancel} disabled={busy}>
              {busy ? "Cancelling…" : "Confirm cancel"}
            </button>
            <button className="btn-ghost btn-sm flex-1" onClick={() => setConfirm(null)} disabled={busy}>Keep</button>
          </div>
        ) : (
          <button className="mt-5 btn-danger btn-sm w-full" onClick={() => setConfirm("cancel")}>Cancel invoice</button>
        )
      )}
      {status === "escrow" && (
        confirm === "refund" ? (
          <div className="mt-5 space-y-2">
            <p className="text-[12px] text-red-700">This returns the full amount to the payer. It cannot be undone.</p>
            <div className="flex gap-2">
              <button className="btn-danger btn-sm flex-1" onClick={refund} disabled={busy}>{busy ? "Refunding…" : "Confirm refund"}</button>
              <button className="btn-ghost btn-sm flex-1" onClick={() => setConfirm(null)} disabled={busy}>Back</button>
            </div>
          </div>
        ) : (
          <button className="mt-5 btn-ghost btn-sm w-full" onClick={() => setConfirm("refund")}>Refund client</button>
        )
      )}
      <TxError s={cancelTx.state} />
      <TxError s={refundTx.state} />
    </div>
  );
}

function SharePanel({ id }: { id: bigint }) {
  const url = invoiceUrl(id);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };
  return (
    <div className="card p-6">
      <div className="text-[12px] uppercase tracking-[0.12em] text-muted font-semibold">Payment link</div>
      <div className="mt-4 flex gap-4 items-center">
        <div className="rounded-xl border border-line p-2 bg-white shrink-0">
          <QRCodeSVG value={url} size={92} fgColor="#0A0F1C" level="M" />
        </div>
        <div className="min-w-0">
          <div className="num text-[12px] text-muted break-all">{url.replace(/^https?:\/\//, "")}</div>
          <button className="mt-3 btn-ghost btn-sm" onClick={copy}>
            {copied ? <IconCheck width={14} height={14} /> : <IconCopy width={14} height={14} />}
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TxError({ s }: { s: { status: string; error?: string; hash?: string } }) {
  if (s.status !== "error") return null;
  return (
    <div className="mt-3 text-[12.5px] text-red-700">
      {s.error}
      {s.hash && (
        <a className="ml-1 underline" href={explorer.tx(s.hash)} target="_blank" rel="noreferrer">View tx</a>
      )}
    </div>
  );
}

const Line = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-3">
    <span className="text-muted">{k}</span>
    <span className="text-right">{v}</span>
  </div>
);

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <div className="font-display text-[34px]">{title}</div>
      <p className="mt-2 text-muted">{body}</p>
      <Link to="/app" className="mt-6 btn-primary">Go to dashboard</Link>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
      <div className="mt-6 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8">
        <div className="card h-[620px] animate-pulse bg-white" />
        <div className="card h-[300px] animate-pulse bg-white" />
      </div>
    </div>
  );
}
