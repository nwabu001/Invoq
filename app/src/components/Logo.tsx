import { Link } from "react-router-dom";

export function LogoMark({ size = 32, invert = false }: { size?: number; invert?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect width="40" height="40" rx="10" fill={invert ? "#F6F5F1" : "#0A0F1C"} />
      <path
        d="M27.46 22.08A9 9 0 1 1 25.89 13.21"
        stroke={invert ? "#0A0F1C" : "#F6F5F1"}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M15.6 19.4l4.2 4.2L31 12.4"
        stroke={invert ? "#0E9F6E" : "#34D399"}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ invert = false, to = "/" }: { invert?: boolean; to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 group" aria-label="Invoq home">
      <LogoMark size={30} invert={invert} />
      <span className={`text-[19px] font-semibold tracking-[-0.03em] ${invert ? "text-white" : "text-ink"}`}>
        invoq
      </span>
    </Link>
  );
}
