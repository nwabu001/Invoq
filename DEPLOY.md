# Deploying Invoq to QIE mainnet

Deadline for QIE Hackathon 3.0 submissions: **23:59 CET, 30 November 2026**.

You need:

- A wallet holding a small amount of **QIE** for gas (mainnet, chain 1990)
- [Foundry](https://book.getfoundry.sh/) (`forge`, `cast`)
- Node 18+ and a free [Cloudflare](https://dash.cloudflare.com) account (Vercel or Netlify also work)
- A GitHub account

> Never paste your private key into chat, code or a committed file. The steps below keep it in Foundry's encrypted keystore.

## 1. Import your deployer key into an encrypted keystore (one time)

```bash
cast wallet import invoq-deployer --interactive
```

You type the private key and a password into your own terminal. Foundry stores it encrypted.

## 2. (Recommended) Rehearse on testnet

Get test QIE from https://www.qie.digital/faucet, then:

```bash
cd contracts
forge script script/Deploy.s.sol --rpc-url qie_testnet --broadcast --account invoq-deployer --legacy
```

## 3. Deploy to mainnet

```bash
cd contracts
forge test
forge test --match-contract InvoqForkTest --fork-url qie -vv   # rehearsal against real mainnet state + real QUSDC
forge script script/Deploy.s.sol --rpc-url qie --broadcast --account invoq-deployer --legacy
```

Copy the address printed after `Invoq deployed at`.

Optional environment variables before running the script:

- `TREASURY=0x…` sets the fee recipient (defaults to the deployer).
- `FEE_BPS=0` sets the protocol fee. Leave it at 0 for the hackathon.

QIE mainnet supports EIP-1559 fees (it reports a base fee), so `--legacy` is optional. A gas estimate for this deployment on mainnet came back at about 1.95M gas, which is roughly 0.002 QIE at 1.125 gwei.

## 4. Verify the source on the QIE explorer

Judges are asked to read verified source. The QIE explorer at https://mainnet.qie.digital is Blockscout-style, so try:

```bash
forge verify-contract <ADDRESS> src/Invoq.sol:Invoq \
  --chain-id 1990 \
  --verifier blockscout \
  --verifier-url https://mainnet.qie.digital/api/ \
  --constructor-args $(cast abi-encode "constructor(address,uint16)" <TREASURY> 0) \
  --compiler-version 0.8.24 --evm-version paris --num-of-optimizations 500
```

If the API path differs, use the explorer's **Verify & Publish** page with these settings:

- Compiler: v0.8.24
- EVM: paris
- Optimizer: enabled, 500 runs
- License: MIT
- Source: the single file `src/Invoq.sol`

## 5. Deploy the web app

The site is hosted on **Cloudflare Pages**, connected to this GitHub repository, so every push to `main` redeploys automatically.

1. Push this repository to GitHub (see below).
2. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git** and pick the repo.
3. Build settings:
   - Framework preset: `Vite` (or None)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `app`
4. Environment variables (Production):
   - `VITE_CHAIN` = `mainnet`
   - `VITE_INVOQ_ADDRESS` = `<ADDRESS from step 3>`
   - `NODE_VERSION` = `20`
   - QUSDC (`0x3F43DA82eC9A4f5285F10FaF1F26EcA7319E5DA5`, 6 decimals) is built in, so no token setting is needed. `VITE_TOKENS` only adds extra tokens.
5. Save and deploy. Deep links such as `/i/42` work because Cloudflare Pages serves `index.html` for unknown paths when the site has no `404.html`.

Changing an environment variable later (for example, adding the contract address) needs a new deployment: **Deployments → … → Retry deployment**, or push any commit.

**Live site:** https://invoq.pages.dev (Cloudflare Pages project `invoq`, uploaded with Wrangler).

To redeploy after a change, for example once the contract address is known (PowerShell, inside `app`):

```powershell
$env:VITE_CHAIN="mainnet"; $env:VITE_INVOQ_ADDRESS="0xYourContract"; npm run build
npx wrangler@3.99.0 pages deploy dist --project-name invoq --branch main
```

Vercel also works: import the repo with **Root Directory** `app` and the same variables. `vercel.json` handles deep links there.

## 6. Push to GitHub

```bash
cd invoq
git init
git add .
git commit -m "Invoq: on-chain invoicing for QIE"
git branch -M main
git remote add origin https://github.com/<you>/invoq.git
git push -u origin main
```

`contracts/lib/forge-std` is vendored, so the repo builds without submodules.

## 7. Smoke-test on mainnet before submitting

1. Open the live URL and connect your wallet.
2. Create an invoice for a small amount (e.g. 0.1 QIE).
3. Open the link from a **second** wallet and pay it.
4. Check the dashboard and the explorer transaction.

These real transactions are also your first traction data.

## 8. Submit at hackathon.qie.digital

- Track: **Commerce & Real World**
- GitHub repository URL
- Live demo URL (from Cloudflare Pages, `*.pages.dev`)
- Mainnet contract address (verified)

See [SUBMISSION.md](SUBMISSION.md) for ready-to-paste copy.
