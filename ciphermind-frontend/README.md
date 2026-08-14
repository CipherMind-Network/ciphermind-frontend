# CipherMind Frontend

A modern dApp dashboard for the CipherMind platform — connect your Freighter
wallet, submit financial data to an off-chain EZKL backend, receive a ZK-proof,
and execute on-chain verification on Soroban.

Built with Next.js 14 (App Router), TypeScript, Tailwind CSS, and the Stellar
SDK ecosystem (`@stellar/stellar-sdk`, `@stellar/freighter-api`).

## Prerequisites

- Node.js 18.17 or later
- The [Freighter](https://www.freighter.app/) browser extension (for wallet actions)
- A running EZKL proof backend (defaults to `http://localhost:8000`)

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

3. Fill in the real values in `.env.local`, especially:

   - `NEXT_PUBLIC_CONTRACT_ID` — your deployed Soroban contract ID.
   - `NEXT_PUBLIC_BACKEND_URL` — the URL of your EZKL backend.

4. Start the development server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Description | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_STELLAR_NETWORK` | Stellar network (`testnet`/`mainnet`) | `testnet` |
| `NEXT_PUBLIC_SOROBAN_RPC_URL` | Soroban RPC endpoint | `https://soroban-testnet.stellar.org` |
| `NEXT_PUBLIC_CONTRACT_ID` | Deployed `verify_and_execute` contract ID | — |
| `NEXT_PUBLIC_BACKEND_URL` | Off-chain EZKL proof backend | `http://localhost:8000` |

## Scripts

- `npm run dev` — start the development server
- `npm run build` — create a production build
- `npm run start` — serve the production build
- `npm run lint` — run ESLint

## Project structure

```
app/          Next.js App Router pages and global styles
components/   Navbar, WalletButton, and InferenceForm
lib/          Small shared utilities (cn helper)
```

## Flow

1. The form submits financial inputs to the EZKL backend at `/api/generate-proof`.
2. The backend returns `{ proof, inputs, model_hash }`.
3. A Soroban transaction invoking `verify_and_execute` is built and simulated via RPC.
4. Freighter signs the transaction XDR.
5. The signed transaction is submitted to the Stellar RPC server and polled until it lands.
