import { defineChain, type Address, isAddress, zeroAddress } from "viem";

export const qieMainnet = defineChain({
  id: 1990,
  name: "QIE Mainnet",
  nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
  rpcUrls: { default: { http: ["https://mainnet.qie.digital/api/eth-rpc"] } },
  blockExplorers: { default: { name: "QIE Explorer", url: "https://mainnet.qie.digital" } },
});

export const qieTestnet = defineChain({
  id: 1983,
  name: "QIE Testnet",
  nativeCurrency: { name: "QIE", symbol: "QIE", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc1testnet.qie.digital"] } },
  blockExplorers: { default: { name: "QIE Testnet Explorer", url: "https://testnet.qie.digital" } },
  testnet: true,
});

const baseChain = import.meta.env.VITE_CHAIN === "testnet" ? qieTestnet : qieMainnet;
const rpcOverride = import.meta.env.VITE_RPC_URL as string | undefined;

/** Optional VITE_RPC_URL lets operators point at a private / load-balanced QIE RPC. */
export const activeChain = rpcOverride
  ? { ...baseChain, rpcUrls: { default: { http: [rpcOverride] } } }
  : baseChain;

const raw = (import.meta.env.VITE_INVOQ_ADDRESS ?? "") as string;
export const INVOQ_ADDRESS: Address = isAddress(raw) ? (raw as Address) : zeroAddress;
export const isConfigured = INVOQ_ADDRESS !== zeroAddress;

export const explorer = {
  tx: (hash: string) => `${activeChain.blockExplorers.default.url}/tx/${hash}`,
  address: (a: string) => `${activeChain.blockExplorers.default.url}/address/${a}`,
};
