import { NavLink, Outlet } from "react-router-dom";
import { activeChain, INVOQ_ADDRESS, isConfigured, explorer } from "../lib/chain";
import { shortAddr } from "../lib/invoice";
import ConnectButton from "./ConnectButton";
import { Logo } from "./Logo";

const nav = ({ isActive }: { isActive: boolean }) =>
  `px-3 h-9 inline-flex items-center rounded-lg text-[13px] font-medium transition ${
    isActive ? "bg-ink/[0.06] text-ink" : "text-muted hover:text-ink"
  }`;

export default function AppShell() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="no-print sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Logo />
            <nav className="hidden sm:flex items-center gap-1">
              <NavLink to="/app" end className={nav}>Dashboard</NavLink>
              <NavLink to="/app/new" className={nav}>New invoice</NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden md:inline-flex items-center gap-1.5 text-[12px] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" /> {activeChain.name}
            </span>
            <ConnectButton />
          </div>
        </div>
      </header>

      {!isConfigured && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 text-[13px]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-2.5">
            Contract address not configured. Set <code className="num">VITE_INVOQ_ADDRESS</code> to your deployed Invoq contract and rebuild.
          </div>
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print border-t border-line">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row gap-2 justify-between text-[12px] text-muted">
          <span>© {new Date().getFullYear()} Invoq · Settled on {activeChain.name}</span>
          {isConfigured && (
            <a className="num hover:text-ink" href={explorer.address(INVOQ_ADDRESS)} target="_blank" rel="noreferrer">
              Contract {shortAddr(INVOQ_ADDRESS)}
            </a>
          )}
        </div>
      </footer>
    </div>
  );
}
