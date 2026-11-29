import { type Address, isAddress, zeroAddress } from "viem";
import { useReadContracts } from "wagmi";
import { erc20Abi } from "./abi";
import { activeChain } from "./chain";

export interface TokenInfo {
  address: Address;
  symbol: string;
  decimals: number;
  native?: boolean;
}

export const NATIVE: TokenInfo = {
  address: zeroAddress,
  symbol: activeChain.nativeCurrency.symbol,
  decimals: 18,
  native: true,
};

function parseEnvTokens(): TokenInfo[] {
  try {
    const list = JSON.parse(import.meta.env.VITE_TOKENS || "[]");
    return (Array.isArray(list) ? list : [])
      .filter((t) => t && isAddress(t.address) && typeof t.symbol === "string")
      .map((t) => ({ address: t.address as Address, symbol: t.symbol, decimals: Number(t.decimals ?? 18) }));
  } catch {
    return [];
  }
}

/**
 * QIE Stable Coin (QUSDC), pegged 1:1 to USD. Listed in QIEDEX's official token list and
 * checked live on chain 1990 (symbol "QUSDC", 6 decimals).
 */
export const QUSDC: TokenInfo = {
  address: "0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5",
  symbol: "QUSDC",
  decimals: 6,
};

const builtIn = activeChain.id === 1990 ? [QUSDC] : [];
const extra = parseEnvTokens().filter((t) => !builtIn.some((b) => b.address.toLowerCase() === t.address.toLowerCase()));

export const KNOWN_TOKENS: TokenInfo[] = [NATIVE, ...builtIn, ...extra];

export const findKnownToken = (a?: string) => KNOWN_TOKENS.find((t) => t.address.toLowerCase() === a?.toLowerCase());

/** Resolve symbol/decimals for any token; native and configured tokens resolve without a network call. */
export function useToken(address?: Address) {
  const k = findKnownToken(address);
  const enabled = !!address && !k && isAddress(address);
  const { data, isLoading, isError } = useReadContracts({
    allowFailure: false,
    contracts: [
      { address: address ?? zeroAddress, abi: erc20Abi, functionName: "symbol" },
      { address: address ?? zeroAddress, abi: erc20Abi, functionName: "decimals" },
    ],
    query: { enabled, staleTime: Infinity, retry: 1 },
  });
  if (k) return { token: k, isLoading: false, isError: false };
  if (data && address) {
    return { token: { address, symbol: data[0], decimals: Number(data[1]) } as TokenInfo, isLoading: false, isError: false };
  }
  return { token: undefined, isLoading: enabled && isLoading, isError: enabled && isError };
}
