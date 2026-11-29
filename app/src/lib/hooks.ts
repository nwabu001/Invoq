import { useCallback, useState } from "react";
import { BaseError, ContractFunctionRevertedError, type Hash } from "viem";
import { useAccount, usePublicClient, useReadContract, useSwitchChain } from "wagmi";
import { invoqAbi } from "./abi";
import { activeChain, INVOQ_ADDRESS, isConfigured } from "./chain";
import type { OnchainInvoice } from "./invoice";

export function useInvoice(id?: bigint) {
  return useReadContract({
    address: INVOQ_ADDRESS,
    abi: invoqAbi,
    functionName: "getInvoice",
    args: [id ?? 0n],
    query: { enabled: isConfigured && id !== undefined && id > 0n, refetchInterval: 8000 },
  }) as ReturnType<typeof useReadContract> & { data?: OnchainInvoice };
}

export function useInvoiceIds(account?: `0x${string}`, kind: "issuedBy" | "billedTo" = "issuedBy") {
  return useReadContract({
    address: INVOQ_ADDRESS,
    abi: invoqAbi,
    functionName: kind,
    args: [account!],
    query: { enabled: isConfigured && !!account, refetchInterval: 15000 },
  });
}

export function useInvoicesBatch(ids?: readonly bigint[]) {
  return useReadContract({
    address: INVOQ_ADDRESS,
    abi: invoqAbi,
    functionName: "getInvoices",
    args: [ids ? [...ids] : []],
    query: { enabled: isConfigured && !!ids && ids.length > 0, refetchInterval: 15000 },
  }) as ReturnType<typeof useReadContract> & { data?: readonly OnchainInvoice[] };
}

const friendly: Record<string, string> = {
  NotIssuer: "Only the issuer of this invoice can do that.",
  NotPayer: "This invoice is addressed to a different wallet.",
  NotAuthorized: "Your wallet is not allowed to perform this action yet.",
  InvalidAmount: "Amount must be greater than zero.",
  InvalidStatus: "The invoice is no longer in a state that allows this action.",
  InvalidParam: "One of the invoice parameters is invalid.",
  WrongValue: "Payment amount does not match the invoice total.",
  TransferFailed: "Token transfer failed. Check your balance and allowance.",
  UnsupportedToken: "This token is not supported (fee-on-transfer or not a contract).",
};

export function explainError(e: unknown): string {
  if (e instanceof BaseError) {
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName;
      if (name && friendly[name]) return friendly[name];
    }
    if (/user rejected|denied/i.test(e.message)) return "You rejected the request in your wallet.";
    if (/insufficient funds/i.test(e.message)) return "Insufficient balance to cover the amount plus network fee.";
    return e.shortMessage || e.message;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}

export type TxState = { status: "idle" | "wallet" | "pending" | "success" | "error"; hash?: Hash; error?: string };

/**
 * Wraps a write: ensures the wallet is on QIE, sends, waits for the receipt and surfaces readable errors.
 */
export function useTx() {
  const client = usePublicClient();
  const { chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const [state, setState] = useState<TxState>({ status: "idle" });

  const run = useCallback(
    async (send: () => Promise<Hash>) => {
      try {
        if (chainId !== activeChain.id) await switchChainAsync({ chainId: activeChain.id });
        setState({ status: "wallet" });
        const hash = await send();
        setState({ status: "pending", hash });
        const receipt = await client!.waitForTransactionReceipt({ hash, timeout: 120_000 });
        if (receipt.status !== "success") throw new Error("Transaction reverted on-chain.");
        setState({ status: "success", hash });
        return receipt;
      } catch (e) {
        setState((s) => ({ status: "error", hash: s.hash, error: explainError(e) }));
        return undefined;
      }
    },
    [chainId, client, switchChainAsync],
  );

  return { state, run, reset: () => setState({ status: "idle" }) };
}
