<p align="center">
  <img src="app/public/logo.svg" width="72" alt="Invoq logo" />
</p>

<h1 align="center">Invoq</h1>
<p align="center"><b>On-chain invoicing, payment links and escrow for the QIE economy.</b></p>

---

## The problem

Freelancers, agencies and small merchants who bill internationally wait days for wires, lose a slice of each payment to platform fees and FX spreads, and have no shared record both sides trust. Crypto payments fix the speed but bring their own problems: copy-pasting wallet addresses, no invoice document, no proof of what a payment was for, and no protection for the client who pays up front.

## The product

Invoq turns a wallet into a full accounts-receivable tool on **QIE mainnet**:

| | |
|---|---|
| **Professional invoices** | Line items, client details, invoice number, due date and notes. Print or save as PDF. |
| **Payment links + QR** | Share `/i/<id>`. The client pays in one click. No account or sign-up. |
| **QIE + QUSDC** | Bill in native QIE or QIE Stable Coin (QUSDC, built in), or any standard ERC-20 on QIE. |
| **Escrow (optional)** | Funds are held by the contract until the client releases them, or automatically after a 3/7/14-day window. The issuer can refund at any time before release. |
| **Restricted or open payer** | Lock an invoice to one client wallet, or let anyone holding the link pay it. |
| **Live dashboard** | Collected, outstanding, in-escrow and overdue totals per token. "Issued" and "Bills to pay" views, filters and search. |
| **Non-custodial** | Instant invoices pay out to the issuer in the same transaction. The contract only holds funds while an escrow is open. |
| **Self-contained** | All invoice data lives in contract storage. There is no backend and no database to run or lose. |

## Repository layout

```
invoq/
├── contracts/            Foundry project
│   ├── src/Invoq.sol     the protocol (single contract, no dependencies)
│   ├── test/Invoq.t.sol  22 unit tests incl. fuzzing
│   ├── test/InvoqFork.t.sol  3 tests on a live QIE-mainnet fork with real QUSDC
│   └── script/Deploy.s.sol
└── app/                  React + Vite + wagmi/viem + Tailwind frontend
    ├── src/pages         Landing, Dashboard, CreateInvoice, InvoicePage
    ├── src/components    InvoiceDocument, ConnectButton, Logo…
    └── src/lib           chain config, ABI, hooks, formatting
```

## Smart contract

`Invoq.sol` (Solidity 0.8.24, compiled for the `paris` EVM target for Cosmos-EVM compatibility).

| Function | Who | What |
|---|---|---|
| `createInvoice(payer, token, amount, dueDate, escrowPeriod, metadata)` | anyone | Issues an invoice. `payer = 0x0` makes an open payment link. `token = 0x0` means native QIE. |
| `payInvoice(id)` | client | Pays the exact amount. Instant invoices settle to the issuer; escrow invoices are held. |
| `releaseEscrow(id)` | payer anytime, or anyone after `releaseAt` | Sends escrowed funds to the issuer. |
| `refundEscrow(id)` | issuer | Returns escrowed funds to the payer. |
| `cancelInvoice(id)` | issuer | Withdraws an unpaid invoice. |
| `getInvoice`, `getInvoices`, `issuedBy`, `billedTo` | view | Everything the UI needs, with no indexer. |

Safety properties, each covered by a test:

- Reentrancy guard on every function that moves value. State is updated before any transfer.
- Exact-amount accounting. Fee-on-transfer and rebasing tokens are rejected.
- Protocol fee is hard-capped at 1%, defaults to **0**, and is snapshotted per invoice so the owner cannot change terms after issue.
- Two-step ownership transfer. The admin cannot move or freeze user funds.
- Metadata is capped at 8 KB, escrow at 180 days, and an issuer cannot pay their own invoice.

```bash
cd contracts
forge test -vv
forge test --match-contract InvoqForkTest --fork-url qie -vv   # against real QIE mainnet state
```

## Run locally

```bash
cd app
cp .env.example .env.local   # set VITE_INVOQ_ADDRESS
npm install
npm run dev
```

| Variable | Purpose |
|---|---|
| `VITE_CHAIN` | `mainnet` (chain 1990) or `testnet` (chain 1983) |
| `VITE_INVOQ_ADDRESS` | Deployed `Invoq` address |
| `VITE_TOKENS` | Optional JSON list of extra ERC-20s (QUSDC is already built in) |
| `VITE_RPC_URL` | Optional custom RPC |

## Deploy

See [DEPLOY.md](DEPLOY.md).

## QIE integration

- Deployed and verified on **QIE mainnet** (chain ID 1990).
- Works with **QIE Wallet** and any injected EVM wallet. The "Get QIE Wallet" call-to-action is shown when no wallet is installed.
- Native **QIE** and **QIE Stable Coin (QUSDC)** `0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5` built in; other QIE ERC-20s through `VITE_TOKENS` or by pasting a token address.
- Tested on a fork of QIE mainnet against the live QUSDC contract.
- Links to the **QIE Explorer** for every contract, token and transaction.

## Roadmap

- `.qie` name resolution through QIE ID for issuer and client display names
- Recurring invoices and subscriptions
- Partial payments and milestone schedules
- CSV export for accounting, and email notifications through an optional relay
- Settlement price quotes through QIE oracles for fiat-denominated invoices

## License

MIT
