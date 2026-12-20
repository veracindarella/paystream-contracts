# ADR-006: Split Streams (Multi-Beneficiary Vesting)

- **Status:** Accepted
- **Date:** 2026-01-01
- **Issue:** #544 (DOC-45)
- **Deciders:** Smart Contract Team
- **Related:** docs/adr/template.md, docs/adr/ADR-002-per-second-accrual.md

## Context

Some grants are shared: a team allocation, a co-founder vest, or a bounty split
between several contributors. Without native support, an employer must either
deploy one stream per beneficiary (N deposits, N rate-limit entries, N lifecycle
transactions) or stream to a single address and rely on off-chain distribution,
which reintroduces custody risk and trust in the recipient.

We want a single funded stream whose claimable amount is routed to several
beneficiaries, while keeping the existing linear-vest accrual model, the
per-second accrual invariant (ADR-002), and total-deposit conservation.

## Decision

Add `create_split_vest` (and the `SplitBeneficiary` type) alongside
`create_linear_vest`:

- A split stream is a linear vest stream with an attached beneficiary list.
  Accrual, cliff, cancellation and settlement are unchanged; only the payout
  routing differs.
- Each beneficiary carries `basis_points: u32`, where `10000` = 100% and
  `100` = 1%. The list must contain between 2 and `MAX_SPLIT_BENEFICIARIES`
  (20) entries, and the basis points must sum to **exactly** `10000`
  (`Error::SplitTooFew`, `Error::SplitTooMany`, `Error::SplitBasisInvalid`).
- The first beneficiary is the nominal `employee` of the stream record, used
  for indexing, events and existing single-recipient queries. All beneficiaries
  are indexed via `index_employee_stream`.
- A `split_stream_created` event is emitted on creation.

### Basis-point semantics and rounding policy

For a claimable amount `A` and beneficiary share `b` basis points, the payout is

```
share = floor(A * b / 10000)
```

- **Rounding is always down (floor), per beneficiary, per withdrawal.** No
  rounding is carried between withdrawals and no dust is credited to any
  beneficiary.
- Because the shares are floored individually, the sum of payouts may be less
  than `A` by at most `n - 1` base units for `n` beneficiaries. The remainder
  stays in the stream's unwithdrawn balance and is therefore claimable later —
  it is never burned and never assigned to a beneficiary out of policy.
- Conservation holds: total paid out across all beneficiaries over the life of
  the stream never exceeds the deposit, and the final withdrawal settles the
  stream to zero claimable.
- Flooring (rather than rounding to nearest or distributing dust to the largest
  share) is chosen because it is order-independent, requires no extra storage,
  and cannot over-pay the deposit.

## Alternatives considered

- **One stream per beneficiary.** Rejected: multiplies deposits, rate-limit
  entries and lifecycle transactions, and makes partial cancellation and
  reporting inconsistent across the split.
- **Stream to one address and split off-chain.** Rejected: reintroduces
  custody/trust risk and moves a protocol guarantee off-chain.
- **Absolute amounts per beneficiary instead of basis points.** Rejected:
  shares would not scale with partial withdrawals or rate changes, and the
  employer would have to recompute amounts on every top-up.
- **Rounding to nearest / dust to the largest beneficiary.** Rejected: adds
  state and ordering rules for at most a few base units, and risks over-paying
  the deposit if applied naively.
- **Unbounded beneficiary lists.** Rejected: withdrawal cost grows with the
  number of beneficiaries; capped at 20 to bound per-withdrawal work.

## Consequences

- Employers can fund one stream for a whole team; beneficiaries withdraw their
  own share independently.
- Withdrawal loops over beneficiaries, so gas grows linearly with list size
  (bounded by 20).
- Dust from flooring remains claimable in the stream rather than being lost.
- Follow-up: document split streams in `docs/protocol-spec.md` §3 and expose
  the beneficiary list in the dashboard data model.
