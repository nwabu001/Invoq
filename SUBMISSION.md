# QIE Hackathon 3.0 — Submission copy

**Project:** Invoq
**Track:** Commerce & Real World (also relevant to DeFi & Financial Infrastructure)
**Tagline:** On-chain invoicing, payment links and escrow for the QIE economy.

**Fill in:**

- GitHub: `https://github.com/<you>/invoq`
- Live app: `https://<your-app>.vercel.app`
- Mainnet contract: `0x…` (verified on mainnet.qie.digital)

---

## Short description (≈50 words)

Invoq lets freelancers, agencies and merchants issue professional invoices on QIE, share a payment link or QR code, and get paid in QIE or stablecoins within seconds. Optional escrow holds funds until the client approves, with automatic release. Every invoice and receipt is a verifiable on-chain record, and there is no backend.

## Problem

Cross-border service businesses wait days for wires and lose part of every payment to fees and FX spreads. Raw crypto transfers are fast but come with no invoice, no record of what a payment was for, and no protection for a client paying up front.

## Solution

One smart contract and a polished web app:

- Invoices with line items, parties, due dates and notes, stored on-chain
- Shareable payment links and QR codes; clients pay with one click and no sign-up
- Native QIE and QIE Stable Coin (QUSDC) built in; any other ERC-20 on QIE by address
- Optional escrow with payer release, timed auto-release and issuer refund
- Restricted (one client wallet) or open payment links
- A dashboard of collected, outstanding, escrowed and overdue totals for invoices you issued and bills you owe
- Print-ready invoices and receipts (PDF)

## Why it matters for QIE

Every invoice is a real on-chain payment. That brings recurring transaction volume, new wallets (each client becomes a QIE wallet holder) and merchant adoption, which are the traction milestones the hackathon measures. It also creates natural demand for QIE Stable Coin as a unit of account for invoicing.

## Technical highlights

- A single dependency-free Solidity contract with a reentrancy guard and exact-amount token accounting (fee-on-transfer tokens rejected)
- Protocol fee hard-capped at 1%, defaulting to 0%, and snapshotted per invoice
- 22 Foundry unit tests, including fuzzing of fee math, plus 3 tests on a fork of QIE mainnet using the live QUSDC contract
- No indexer or database: the UI reads `issuedBy`, `billedTo` and `getInvoices` directly
- Compiled for the `paris` EVM target for Cosmos-EVM compatibility
- React, wagmi/viem and Tailwind; responsive, accessible and print-optimised

## Traction plan (90-day milestones)

1. **Merchants:** onboard 25 freelancers and small agencies from the QIE community. Invoq is free to use (0% fee).
2. **Recurring users:** 100+ wallets that issue or pay more than one invoice.
3. **Transaction volume:** track settled volume with the on-chain `InvoicePaid` events, published on a public stats page.
4. **Revenue (optional):** switch on a ≤0.5% protocol fee for escrow invoices only, once usage is established.

## Roadmap

`.qie` names through QIE ID · recurring invoices and subscriptions · partial and milestone payments · oracle-priced fiat invoices · CSV export for accounting
