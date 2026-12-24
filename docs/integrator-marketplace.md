# PayStream Integrator Marketplace Listing

> **Status:** PROD-66 — assembled and ready for submission.
>
> **Owner:** assign via repo settings or the `integrations` team label.

This document is the source of truth for PayStream's listing in the Stellar
ecosystem integrator marketplace. It bundles the SDK reference, documentation
links, and a minimal sample application so ecosystem partners can get from zero
to a working integration in minutes.

---

## Overview

**PayStream** is a Soroban smart-contract platform for real-time salary streaming
on Stellar. Employers lock tokens into on-chain escrow; employees earn and
withdraw per-second without waiting for a payroll cycle.

| Attribute        | Value                                                                   |
|------------------|-------------------------------------------------------------------------|
| Category         | Payroll / DeFi                                                          |
| Network          | Stellar (Soroban); testnet + mainnet                                    |
| Token standard   | SEP-41 (any compliant token; native XLM via SAC)                        |
| License          | Apache 2.0                                                              |
| Source           | <https://github.com/veracindarella/paystream-contracts>                 |
| Contract IDs     | See [docs/testnet.md](testnet.md) and [docs/mainnet.md](mainnet.md)     |
| SDK              | [`examples/dashboard/src/lib/stellar.ts`](../examples/dashboard/src/lib/stellar.ts) |
| Sample app       | [`examples/dashboard/`](../examples/dashboard/)                         |

---

## Quick integration checklist

- [ ] Read the [Integration Guide](integration-guide.md) end-to-end (~15 min)
- [ ] Copy `.env.example` → `.env.local` in `examples/dashboard/` and set your contract IDs
- [ ] Run the sample app locally (`npm install && npm run dev` from `examples/dashboard/`)
- [ ] Integrate the SDK helpers from `stellar.ts` into your own frontend
- [ ] Sign up for the indexer API if you need historical stream data (see [API Reference](api-reference.md))

---

## SDK

The PayStream TypeScript SDK lives in
[`examples/dashboard/src/lib/stellar.ts`](../examples/dashboard/src/lib/stellar.ts).
It wraps `@stellar/stellar-sdk` and the Freighter browser wallet to provide a
typed, high-level interface over the contract.

### Key exports

| Export                   | Description                                                        |
|--------------------------|--------------------------------------------------------------------|
| `loadEmployerStreams`     | Fetch all streams created by an employer                           |
| `loadEmployeeStreams`     | Fetch all streams paying an employee (paginated)                   |
| `createStream`           | Build, sign (Freighter), and submit a `create_stream` transaction  |
| `withdraw`               | Submit a single-stream withdrawal                                  |
| `withdrawAll`            | Sweep all claimable streams in one transaction                     |
| `getMinDeposit`          | Read the contract's minimum deposit setting                        |
| `getPaused`              | Check whether the contract is paused                               |
| `getProtocolFeeBps`      | Read the current protocol fee in basis points                      |
| `subscribeClaimable`     | Poll claimable amounts on a timer (live-updating dashboard ticker) |
| `burnRate`               | Sum `rate_per_second` over all active streams                      |
| `formatAmount`           | Format base-unit amounts for display (7 decimal places)            |
| `ensureConnected`        | Connect the Freighter wallet (prompts if needed)                   |
| `checkWalletConnection`  | Non-prompting wallet check for session restore                     |

### Installation

The SDK has no package of its own yet — copy `stellar.ts` and `network.ts` into
your project and install the peer dependencies:

```bash
npm install @stellar/stellar-sdk @stellar/freighter-api
```

> **Note:** A standalone npm package (`@paystream/sdk`) is planned as part of
> the integrator marketplace initiative (PROD-66). Until published, copy the
> source files directly.

### Minimal usage example

```typescript
import {
  ensureConnected,
  loadEmployerStreams,
  createStream,
  formatAmount,
} from "./lib/stellar";

// Connect wallet
const employer = await ensureConnected();

// List streams
const streams = await loadEmployerStreams(employer);
console.log(`${streams.length} streams`);
streams.forEach((s) =>
  console.log(`  #${s.id}: ${formatAmount(s.claimable)} claimable`)
);

// Create a new stream
const stream = await createStream({
  employer,
  employee: "GEMPLOYEE...",
  deposit: 10_000_000n,  // 1 XLM (7 decimals)
  ratePerSecond: 1n,      // 1 base unit / second
  stopTime: 0n,           // indefinite
});
console.log(`Created stream #${stream.id}`);
```

---

## Sample application

A complete, production-quality Next.js dashboard is included in
[`examples/dashboard/`](../examples/dashboard/).

### What it demonstrates

- Connecting a Freighter wallet
- Listing employer and employee streams in a table with live claimable amounts
- **Creating streams** with inline validation matching contract error codes
  E001/E007/E022/E028 (see `CreateStreamForm.tsx`)
- Withdrawing from individual streams or all at once
- **Address book** for saving labelled employee addresses with import/export
  (see `AddressBook.tsx` and `addressBook.ts`)
- **Stream health scores** combining on-chain signals into a 0–100 badge
  (see `HealthBadge.tsx` and `healthScore.ts`)
- Persisting the connected session across page loads

### Running locally

```bash
cd examples/dashboard
cp .env.example .env.local
# Edit .env.local: set NEXT_PUBLIC_STREAM_CONTRACT_ID to your contract address
npm install
npm run dev
# Open http://localhost:3000
```

---

## Documentation

| Document                                     | Purpose                                                   |
|----------------------------------------------|-----------------------------------------------------------|
| [Quickstart](quickstart.md)                  | Deploy to testnet and create a stream in 5 minutes        |
| [Integration Guide](integration-guide.md)    | Events, queries, auth, fee estimation, error handling     |
| [API Reference](api-reference.md)            | Every contract entrypoint with parameters and error codes |
| [Client Guide](client-guide.md)              | End-user flows: create, withdraw, cancel, top-up          |
| [Events Schema](events-schema.md)            | On-chain event topics, payloads, and indexer notes        |
| [Storage Layout](storage-layout.md)          | Key layout for custom indexers                            |
| [SEP-41 Compliance](sep41-compliance.md)     | Token standard conformance notes                          |
| [Testnet](testnet.md)                        | Current testnet contract IDs and RPC endpoints            |
| [FAQ](faq.md)                                | Common integration questions                              |

---

## Support and community

- **GitHub Issues:** <https://github.com/veracindarella/paystream-contracts/issues>
- **Contributing:** [CONTRIBUTING.md](../CONTRIBUTING.md)
- **Security disclosures:** [SECURITY.md](../SECURITY.md)

---

## Listing assets

> Assets below are placeholders. Replace with final copy and links before
> submitting to the marketplace.

| Asset          | Location / Notes                               |
|----------------|------------------------------------------------|
| Logo (SVG)     | `docs/assets/paystream-logo.svg` (TODO)        |
| Short tagline  | "Real-time per-second salary streaming on Stellar" |
| Long copy      | Use the "Why PayStream?" section from [README](../README.md) |
| Screenshot     | Add a dashboard screenshot to `docs/assets/`   |
| Contact email  | Set in repo settings → Marketplace listing     |
