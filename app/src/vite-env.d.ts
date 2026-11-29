/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CHAIN?: "mainnet" | "testnet";
  readonly VITE_INVOQ_ADDRESS?: string;
  readonly VITE_TOKENS?: string;
  readonly VITE_RPC_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
