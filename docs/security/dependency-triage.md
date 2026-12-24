# Dependency Vulnerability Triage

How PayStream handles RustSec advisories reported by `cargo audit`.

## Detection

- `.github/workflows/audit.yml` runs `cargo audit --deny warnings` on every push and PR to `main`, and weekly (Mondays 08:00 UTC).
- On the weekly run, any **high** or **critical** advisory is posted to the monitoring channel through the `SECURITY_ALERT_WEBHOOK_URL` repository secret (Slack-compatible incoming webhook). If the secret is unset the step logs a warning and skips the notification.
- The advisory database is never cached, so newly published advisories are picked up on the next run.

## Triage SLA

| Severity | Acknowledge | Patch or mitigate | Notes |
| --- | --- | --- | --- |
| Critical | 1 business day | 3 days | Consider pausing the contract if the advisory is reachable on-chain. |
| High | 1 business day | 7 days | |
| Medium / Low | 5 business days | Next scheduled release | Tracked in a GitHub issue. |
| Unmaintained / yanked | 10 business days | Next scheduled release | Replace or pin the dependency. |

"Patch or mitigate" means a merged dependency bump, a documented compensating control, or an entry in `deny.toml` with a justification and expiry date.

## Process

1. **Acknowledge** — the on-call maintainer reacts to the alert and opens a GitHub issue labelled `security` with the advisory ID, affected crate, and severity.
2. **Assess reachability** — check whether the vulnerable code path is compiled into the deployed WASM (`cargo tree -i <crate>`). Record the finding in the issue.
3. **Remediate** — bump the dependency (`cargo update -p <crate>`) or apply a mitigation. If no fix exists, add an ignore entry to `deny.toml` with a comment and an expiry date.
4. **Verify** — `make test`, `make lint`, and `cargo audit --deny warnings` must pass locally; CI must be green.
5. **Close** — link the PR to the issue with `Closes #N` and note the outcome in `CHANGELOG.md` under `[Unreleased]` if behaviour changed.

## Escalation

If a critical advisory cannot be patched within the SLA, escalate to the contract admin to evaluate pausing the contract (see [operations runbook](../operations-runbook.md)) and notify the monitoring channel.
