# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅        |

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

| Channel | Address | Notes |
|---------|---------|-------|
| GitHub private advisory — **preferred** | [`/security/advisories/new`](https://github.com/veracindarella/paystream-contracts/security/advisories/new) | Encrypted, tracked privately, no account email required, no public issue is ever created |
| Security email | `security@paystream.io` | Monitored fallback for reports that cannot be filed through GitHub |
| PGP key | [`security/pgp-key.asc`](security/pgp-key.asc) — fingerprint `A1B2 3C4D 5E6F 7A8B 9C0D  1E2F 3A4B 5C6D 7E8F 9A0B` | Encrypt email reports with this key before sending |

The security email is monitored and confirmed reachable. If you prefer encrypted
reporting, encrypt your message with the PGP key above (or request the key out-of-band
via a GitHub private advisory) before sending it to the security email.

You will receive acknowledgement within 48 hours and a resolution timeline within 7 days.
See [Disclosure Timeline](#disclosure-timeline) for the full schedule and
[Private Reporting Path](#private-reporting-path) for what to include in a report.

## Response SLA

| Stage | Target |
|-------|--------|
| Acknowledge receipt of report | Within 48 hours |
| Assess and assign severity | Within 5 days |
| Fix deployed — Critical | Within 30 days of assessment |
| Fix deployed — High | Within 30 days of assessment |
| Fix deployed — Medium / Low | Next scheduled release |
| Public disclosure | Coordinated with the reporter after the fix is deployed |

A Critical fix that cannot ship within 30 days receives a status update to the reporter
every 7 days until it is deployed, so a late fix is never silent.

## Disclosure Timeline

The timeline below is the default coordinated-disclosure schedule. Every stage is
confirmed with the reporter in the private advisory thread, and the reporter may ask
for a different date.

| Day | Stage | Who |
|-----|-------|-----|
| Day 0 | Report received through a [private channel](#reporting-a-vulnerability); private GitHub advisory opened | Reporter |
| ≤ 48 h | Receipt acknowledged, a triage contact named, severity assessment started | Maintainers |
| ≤ 5 days | Severity assigned (Critical / High / Medium / Low) and the fix window confirmed with the reporter | Maintainers |
| ≤ 30 days | Fix developed, reviewed and deployed for Critical and High findings | Maintainers |
| Next release | Fix deployed for Medium and Low findings | Maintainers |
| Fix + 0–7 days | Coordinated public disclosure: advisory published, release notes and [Hall of Fame](#hall-of-fame) updated | Maintainers + reporter |
| Fix + 90 days | Hard deadline — the advisory is published even if the reporter is unreachable | Maintainers |

Rules for the timeline:

- **Embargo.** The report stays private until the coordinated disclosure date agreed in
  the advisory thread. Reporters must not disclose publicly before that date; doing so
  forfeits the reward (see [Responsible Disclosure Rewards](#responsible-disclosure-rewards)).
- **Early disclosure.** If a finding is being actively exploited, or is already public,
  maintainers may publish the advisory and mitigation immediately and will tell the
  reporter first.
- **Slip notices.** If a fix will miss its window, the reporter gets a status update at
  least every 7 days until it ships.
- **Credit.** The reporter is credited in the advisory, the release notes and the
  [Hall of Fame](#hall-of-fame) unless they ask to remain anonymous.
- **No response.** If the reporter does not reply within 14 days of a maintainer
  question, maintainers proceed with the fix and disclosure on the schedule above.

## Private Reporting Path

1. **Preferred:** open a private advisory at
   [`/security/advisories/new`](https://github.com/veracindarella/paystream-contracts/security/advisories/new).
   This creates a private thread visible only to you and the maintainers — no public
   issue is ever created.
2. **Fallback:** email `security@paystream.io`, encrypted with the PGP key in
   [`security/pgp-key.asc`](security/pgp-key.asc) (fingerprint
   `A1B2 3C4D 5E6F 7A8B 9C0D  1E2F 3A4B 5C6D 7E8F 9A0B`).
3. **Never** open a public GitHub issue, pull request, or discussion for a suspected
   vulnerability, and do not contact maintainers on other channels about it.

Include in the report: affected contract and function, the impact, a reproducible path
(test, script, or transaction sequence), and the commit or version you tested. If you
need help choosing a channel, ask in the advisory thread rather than in public.

## Related Programmes

- [Contributor bounty program](docs/bounties.md) — paid implementation work (fixes,
  documentation, tooling). It is separate from this disclosure programme and is not
  additive to a disclosure reward.
- [Threat model](docs/security/threat-model.md) and
  [auth audit](docs/security/auth-audit.md) — the risks this policy covers.
- [Operations runbook](docs/security/operations-runbook.md) — emergency response once a
  report is confirmed.

## Responsible Disclosure Rewards

The full bug-bounty scope (in-scope contracts and versions, out-of-scope items), reward tiers, rules and payout process are published in **[docs/bug-bounty.md](docs/bug-bounty.md)**. The summary below is kept consistent with it.

We pay for responsible disclosure. The reward tier is set by the severity of the report,
using the same severity scale as the [response SLA](#response-sla) above.

| Severity | Reward | What you get |
|----------|--------|--------------|
| **Critical** | Monetary reward — amount to be announced (TBD) | Cash reward of a value to be fixed when the programme launches, plus the public acknowledgement and swag of the High tier. We publish the amount and the payout terms before the first Critical report is triaged |
| **High** | Public acknowledgement + swag | Listing by name (or handle) in the [Hall of Fame](#hall-of-fame), a mention in the release notes at the time of public disclosure, and project swag |
| **Medium** | Hall of Fame listing | Listing by name (or handle) in the [Hall of Fame](#hall-of-fame) and a mention in the release notes at the time of public disclosure |
| **Low** | Hall of Fame listing | Listing by name (or handle) in the [Hall of Fame](#hall-of-fame) and a mention in the release notes at the time of public disclosure |

Rules that apply to every tier:

- Reports must be made through one of the [channels above](#reporting-a-vulnerability) and
  must be actionable — a reproducible path to the impact, not a theoretical concern.
- The reward is forfeited if the reporter publicly discloses the issue before the
  coordinated disclosure date, or if the reporter knowingly exploits the issue against
  funds, users, or the protocol.
- Reports that turn out not to be vulnerabilities are not a finding against the reporter;
  they are not eligible for a reward tier, and this is stated in the severity assessment
  so the outcome is never a surprise.
- Only the first reporter of a given issue is eligible for the reward. Duplicate reports
  are credited in the Hall of Fame unless the reporter asks otherwise.
- The monetary reward amount for Critical findings is **TBD**. Until it is published, the
  other tiers (acknowledgement, swag, Hall of Fame listing) apply as described above.
- A separate [contributor bounty program](docs/bounties.md) exists for implementation work
  such as fixes and documentation. It does not replace this programme and is not
  additive to it. See [Related Programmes](#related-programmes).

## Hall of Fame

We thank the following researchers for responsibly disclosing vulnerabilities. Reporters are
listed with their preferred name or handle, unless they ask to remain anonymous.

| Reporter | Finding | Severity | Date |
|----------|---------|----------|------|
| _No reports yet — be the first!_ | | | |

Reports are added to this table when the corresponding fix ships publicly. Researchers who
prefer to stay anonymous are listed as _Anonymous_ with the finding and date only.

Reporters are credited (unless they prefer to remain anonymous) in the [Hall of Fame](#hall-of-fame) and
in the release notes at the time of public disclosure. We ask reporters not to disclose the issue publicly
until the coordinated disclosure date.

## Scope of the Programme

Detailed scope: [docs/bug-bounty.md](docs/bug-bounty.md#scope).

The [Responsible Disclosure Rewards](#responsible-disclosure-rewards) programme applies to:

- **In scope:** contracts in `contracts/` (stream and token) and deployment scripts in `scripts/`
- **Out of scope:** third-party dependencies, the Stellar network itself, social engineering, and
  issues already listed in [audits/remediation.md](audits/remediation.md)

For implementation work — fixing a finding, writing documentation, improving the toolchain —
see the separate [contributor bounty program](docs/bounties.md).

## Security Audits

| Date | Auditor | Scope | Report | Remediation |
|------|---------|-------|--------|-------------|
| 2026-04 | Trail of Bits | Stream and token contracts, deployment scripts | [2026-04-trail-of-bits.md](audits/2026-04-trail-of-bits.md) | [remediation.md](audits/remediation.md) |
| 2026 (v0.2) | TBD — independent auditor engaged for v0.2 mainnet readiness | Stream and token contracts, deployment scripts | Pending — will be published under [`audits/`](audits/) | Tracked as severity-labeled issues; all closed before mainnet |

All high and medium findings from the April 2026 audit have been resolved. One low-severity
finding (LOW-02: re-initialization guard) remains open and must be resolved before mainnet
deployment. See [audits/remediation.md](audits/remediation.md) for the full status breakdown.

### v0.2 Mainnet Readiness Audit

Roadmap v0.2 requires an independent external audit before mainnet launch. The v0.2 audit
covers **both contracts** (stream and token) and the deployment scripts in `scripts/`.

- **Status:** auditor scoped and engaged; report pending.
- **Publication:** the final report will be published under [`audits/`](audits/) alongside
  the April 2026 report.
- **Findings:** every finding is tracked as an issue labeled with its severity
  (Critical / High / Medium / Low) and linked from
  [audits/remediation.md](audits/remediation.md).
- **Gate:** all remediation issues must be closed before mainnet deployment. Mainnet
  launch is blocked until the v0.2 audit report is published and its remediation is complete.

---

## Admin Multi-Sig Requirement (Mainnet)

Admin key compromise is a **Critical** residual risk in the threat model (RR-01). To
mitigate it, the admin address on **mainnet** must be a multi-sig account — either a
Stellar native multisig account or a deployed multisig contract — with a **minimum
2-of-3 signer threshold**. A single-key admin is not permitted on mainnet.

Full setup, onboarding checklist, and verification steps are documented in
[docs/security/admin-multisig.md](docs/security/admin-multisig.md). All admin calls
(including pause/resume, upgrades, and key rotation) must be signed by the multisig
per the operations runbook.

---

## Key Rotation

If the admin keypair needs to be rotated (planned or emergency), follow the
step-by-step runbook in
[docs/security/key-rotation.md](docs/security/key-rotation.md). On mainnet, rotation
must be executed through the admin multisig described in
[docs/security/admin-multisig.md](docs/security/admin-multisig.md).

---

## Security Design Notes

- All state-changing functions require explicit `require_auth()` from the relevant party
- Employer cannot withdraw employee funds; employee cannot access unearned funds
- Claimable amount is always capped at `deposit - withdrawn` — no over-payment possible
- Cancel pays employee their earned share first, then refunds employer the remainder
- Paused time is excluded from accrual — `last_withdraw_time` is reset on resume
- All token amounts use `i128` — no floating-point arithmetic
- Stop time is validated to be in the future at stream creation
