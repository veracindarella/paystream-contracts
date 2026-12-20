# Mainnet Launch Checklist

Single source of truth for the PayStream mainnet go-live. Every item must be
checked, have a named owner, and meet its completion criteria before the
launch is announced. Related: [mainnet.md](mainnet.md),
[operations-runbook.md](operations-runbook.md),
[security/admin-multisig.md](security/admin-multisig.md).

**Sign-off:** this checklist must be reviewed and approved by at least two
team members before launch (see [Approvals](#approvals)).

## 1. Security

- [ ] **Audit completion (SEC-36: v0.2 external audit)**
  - Owner: ______
  - Completion criteria: independent external audit of both contracts
    (stream and token) scoped and completed for v0.2 mainnet readiness;
    final audit report published under `audits/`; every finding tracked as
    an issue labeled with its severity; all Critical/High remediation
    issues closed and re-verified by the auditor; Medium/Low findings fixed
    or documented as accepted risk; report linked from `SECURITY.md`.
- [ ] **LOW-02 resolution (re-initialization guard)**
  - Owner: ______
  - Completion criteria: `initialize` panics with `already initialized` on a
    second call; covered by a passing test; fix included in the release WASM.
- [ ] **Multisig admin setup**
  - Owner: ______
  - Completion criteria: mainnet admin is a multisig account (2-of-3 or
    stronger) configured per [admin-multisig.md](security/admin-multisig.md);
    signer keys held by distinct people on separate devices; `admin()`
    returns the multisig address after `propose_admin` / `accept_admin`.

## 2. Build and verification

- [ ] **WASM hash verification**
  - Owner: ______
  - Completion criteria: release WASMs built reproducibly from the tagged
    commit; SHA-256 hashes independently reproduced by a second team member;
    on-chain installed WASM hash matches the published hash.

## 3. Testing

- [ ] **Testnet smoke test**
  - Owner: ______
  - Completion criteria: the exact release WASM deployed to testnet;
    initialize, create_stream, withdraw, top_up, pause/resume, cancel, and
    upgrade flows executed successfully; results recorded in the release PR.

## 4. Deployment and publication

- [ ] **Contract ID publication**
  - Owner: ______
  - Completion criteria: mainnet stream and token contract IDs published in
    `README.md`, [mainnet.md](mainnet.md), and the release notes, with
    Stellar Expert links; IDs cross-checked by a second team member.
- [ ] **DNS / contact updates**
  - Owner: ______
  - Completion criteria: website/DNS records point to mainnet frontends;
    `stellar.toml` (if used) updated; security contact in `SECURITY.md` and
    support channels verified reachable.

## 5. Release sign-off workflow

Release tagging is gated by `.github/workflows/release-signoff.yml`. Pushing a
`v*` tag (or dispatching the workflow with a tag) runs the checklist and fails
the release if any item is missing:

- [ ] **Audit pass** — a report exists under `audits/` and is linked from
  `SECURITY.md`.
- [ ] **Tests green** — `cargo test --workspace` passes on the tagged commit.
- [ ] **Interface diff clean** — `scripts/check-interface.sh` reports no drift
  against `contracts/stream/interface.json`.
- [ ] **WASM hash recorded** — SHA-256 hashes of the built WASMs are recorded in
  `docs/releases/<tag>.md`.
- [ ] **Docs updated** — `CHANGELOG.md` contains an entry for the tag.
- [ ] **Security review** — a security review sign-off is recorded in
  `docs/releases/<tag>.md`.
- [ ] **Manual approval** — a maintainer approves the `release-approval`
  environment before the tag is published.

## Approvals

| Reviewer | Role | Date | Approved |
|---|---|---|---|
| ______ | ______ | ______ | ☐ |
| ______ | ______ | ______ | ☐ |
