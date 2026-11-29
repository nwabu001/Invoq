import { useEffect, useRef, useState } from "react";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { activeChain, explorer } from "../lib/chain";
import { fmtAmount, shortAddr } from "../lib/invoice";
import { IconExternal, IconWallet } from "./Icons";

export default function ConnectButton({ size = "md" }: { size?: "md" | "lg" }) {
  const { address, isConnected, chainId } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();
  const { data: bal } = useBalance({ address, chainId: activeChain.id, query: { enabled: !!address } });
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const cls = size === "lg" ? "btn-primary btn-lg" : "btn-primary btn-sm";

  if (!isConnected) {
    const injectedConnector = connectors[0];
    const hasWallet = typeof window !== "undefined" && !!(window as unknown as { ethereum?: unknown }).ethereum;
    return (
      <div className="flex flex-col items-end">
        {hasWallet ? (
          <button className={cls} disabled={isPending} onClick={() => connect({ connector: injectedConnector, chainId: activeChain.id })}>
            <IconWallet width={16} height={16} />
            {isPending ? "Connecting…" : "Connect wallet"}
          </button>
        ) : (
          <a className={cls} href="https://www.qiewallet.me/" target="_blank" rel="noreferrer">
            <IconWallet width={16} height={16} /> Get QIE Wallet
          </a>
        )}
        {error && <span className="mt-1 text-[11px] text-red-600 max-w-[220px] text-right">{error.message.split("\n")[0]}</span>}
      </div>
    );
  }

  if (chainId !== activeChain.id) {
    return (
      <button className="btn btn-sm bg-amber-500 text-white hover:bg-amber-600" onClick={() => switchChain({ chainId: activeChain.id })}>
        Switch to {activeChain.name}
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost btn-sm pl-2 pr-3" onClick={() => setOpen((o) => !o)}>
        <span className="h-6 w-6 rounded-full bg-gradient-to-br from-brand to-ink-600" />
        <span className="num text-[13px]">{shortAddr(address)}</span>
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-64 card p-4 z-50">
          <div className="text-[12px] text-muted">Connected to {activeChain.name}</div>
          <div className="num text-[13px] mt-1 break-all">{address}</div>
          {bal && (
            <div className="mt-3 rounded-xl bg-canvas px-3 py-2">
              <div className="text-[11px] uppercase tracking-wider text-muted">Balance</div>
              <div className="num text-[15px] font-medium">
                {fmtAmount(bal.value, bal.decimals)} {bal.symbol}
              </div>
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <a className="btn-ghost btn-sm flex-1" href={explorer.address(address!)} target="_blank" rel="noreferrer">
              Explorer <IconExternal width={14} height={14} />
            </a>
            <button className="btn-ghost btn-sm flex-1" onClick={() => { disconnect(); setOpen(false); }}>
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
