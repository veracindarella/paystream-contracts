"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * CreateStreamForm — FE-1 (#627)
 *
 * Employer form for calling `create_stream` on the PayStream contract.
 *
 * Client-side validation mirrors the contract's error codes:
 *   E001 — rate_per_second must be > 0
 *   E002 — deposit must be positive
 *   E007 — deposit below minimum
 *   E008 — rate_per_second exceeds 1 000 000 000
 *   E022 — stop_time must be in the future
 *   E028 — employer must not equal employee
 *
 * Features:
 *   - Fee estimate shown before submission (derived from protocol fee bps)
 *   - Transaction signed via Freighter; on success the new stream row is
 *     appended to the employer table without a full page reload
 *   - Prefill via the address book (parent passes `prefillEmployee`)
 *   - Validation unit helpers exported for standalone test coverage
 */

import { useEffect, useState } from "react";
import {
  createStream,
  formatAmount,
  getMinDeposit,
  getPaused,
  getProtocolFeeBps,
  STREAM_CONTRACT_ID,
  type StreamRow,
} from "@/lib/stellar";
import { prefillLabel } from "@/lib/addressBook";

// ---------------------------------------------------------------------------
// Validation helpers (exported for unit tests — FE-1 AC: "Validation unit
// tests for the form helpers")
// ---------------------------------------------------------------------------

/** E002 / E007 */
export function validateDeposit(
  raw: string,
  minDeposit: bigint,
  maxDeposit: bigint | null,
): string | null {
  const v = raw.trim();
  if (!v) return "Deposit is required.";
  let n: bigint;
  try {
    n = BigInt(v);
  } catch {
    return "Deposit must be a whole number (base units).";
  }
  if (n <= 0n) return `E002: deposit must be positive.`;
  if (n < minDeposit) return `E007: deposit is below the minimum of ${formatAmount(minDeposit)}.`;
  if (maxDeposit !== null && maxDeposit > 0n && n > maxDeposit)
    return `Deposit exceeds the maximum of ${formatAmount(maxDeposit)}.`;
  return null;
}

/** E001 / E008 */
export function validateRate(raw: string): string | null {
  const v = raw.trim();
  if (!v) return "Rate per second is required.";
  let n: bigint;
  try {
    n = BigInt(v);
  } catch {
    return "Rate must be a whole number (base units per second).";
  }
  if (n <= 0n) return "E001: rate_per_second must be greater than zero.";
  if (n > 1_000_000_000n) return "E008: rate_per_second exceeds the maximum of 1 000 000 000.";
  return null;
}

/** E022 — stop_time must be in the future (0 = no stop time). */
export function validateStopTime(raw: string, nowMs: number): string | null {
  const v = raw.trim();
  if (!v || v === "0") return null; // optional
  const ms = Date.parse(v);
  if (Number.isNaN(ms)) return "E022: stop time is not a valid date.";
  if (ms <= nowMs) return "E022: stop_time must be in the future.";
  return null;
}

/** E028 */
export function validateDifferentAddresses(employer: string, employee: string): string | null {
  if (!employee.trim()) return "Employee address is required.";
  if (employer === employee.trim())
    return "E028: employer and employee must be different addresses.";
  return null;
}

// ---------------------------------------------------------------------------
// Fee estimation
// ---------------------------------------------------------------------------

/** Compute the protocol fee in base units from the gross deposit. */
export function estimateFee(deposit: bigint, feeBps: number): bigint {
  if (feeBps <= 0 || deposit <= 0n) return 0n;
  return (deposit / 10_000n) * BigInt(feeBps) + ((deposit % 10_000n) * BigInt(feeBps)) / 10_000n;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface CreateStreamFormProps {
  /** Connected employer (signer). */
  employer: string;
  /** Called with the new StreamRow after a successful create. */
  onCreated: (stream: StreamRow) => void;
  /** Optional prefilled employee address (e.g. from the address book). */
  prefillEmployee?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function CreateStreamForm({
  employer,
  onCreated,
  prefillEmployee = "",
}: CreateStreamFormProps) {
  const [employee, setEmployee] = useState(prefillEmployee);
  const [employeeLabel, setEmployeeLabel] = useState("");
  const [deposit, setDeposit] = useState("");
  const [rate, setRate] = useState("");
  const [stopTime, setStopTime] = useState("");
  const [minDeposit, setMinDeposit] = useState<bigint>(0n);
  const [feeBps, setFeeBps] = useState<number>(0);
  const [paused, setPaused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [txResult, setTxResult] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Load contract state once.
  useEffect(() => {
    if (!STREAM_CONTRACT_ID) return;
    Promise.all([getMinDeposit(employer), getPaused(employer), getProtocolFeeBps(employer)]).then(
      ([min, isPaused, bps]) => {
        setMinDeposit(min);
        setPaused(isPaused);
        setFeeBps(bps);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employer]);

  // Sync prefill from address book.
  useEffect(() => {
    if (prefillEmployee) {
      setEmployee(prefillEmployee);
      setEmployeeLabel(prefillLabel(employer, prefillEmployee));
    }
  }, [prefillEmployee, employer]);

  // Derived fee estimate.
  let depositBig: bigint | null = null;
  try {
    depositBig = deposit.trim() ? BigInt(deposit.trim()) : null;
  } catch {
    // invalid – handled in validation
  }
  const feeEstimate = depositBig !== null ? estimateFee(depositBig, feeBps) : null;
  const netDeposit = depositBig !== null && feeEstimate !== null ? depositBig - feeEstimate : null;

  // ---------------------------------------------------------------------------
  // Validate all fields and return true when clean.
  // ---------------------------------------------------------------------------
  const validate = (): boolean => {
    const now = Date.now();
    const errs: Record<string, string> = {};

    const depositErr = validateDeposit(deposit, minDeposit, null);
    if (depositErr) errs.deposit = depositErr;

    const rateErr = validateRate(rate);
    if (rateErr) errs.rate = rateErr;

    const stopErr = validateStopTime(stopTime, now);
    if (stopErr) errs.stopTime = stopErr;

    const addrErr = validateDifferentAddresses(employer, employee);
    if (addrErr) errs.employee = addrErr;

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ---------------------------------------------------------------------------
  // Submit
  // ---------------------------------------------------------------------------
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setTxResult(null);
    try {
      const stopTimeSecs =
        stopTime.trim() && stopTime.trim() !== "0"
          ? BigInt(Math.floor(Date.parse(stopTime.trim()) / 1000))
          : 0n;

      const newStream = await createStream({
        employer,
        employee: employee.trim(),
        deposit: BigInt(deposit.trim()),
        ratePerSecond: BigInt(rate.trim()),
        stopTime: stopTimeSecs,
      });

      setTxResult(`Stream #${newStream.id} created.`);
      // Reset form
      setEmployee("");
      setEmployeeLabel("");
      setDeposit("");
      setRate("");
      setStopTime("");
      setErrors({});
      onCreated(newStream);
    } catch (err) {
      setTxResult(`Error: ${(err as Error).message ?? String(err)}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="create-stream-heading" style={{ marginBottom: 24 }}>
      <h2 id="create-stream-heading" style={{ fontSize: 16 }}>
        Create stream
      </h2>

      {paused && (
        <div className="notice" style={{ marginBottom: 8 }}>
          Contract is paused — new streams cannot be created right now.
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate aria-disabled={paused || submitting}>
        {/* Employee address */}
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="cs-employee" style={{ display: "block", marginBottom: 4 }}>
            Employee address
            {employeeLabel && (
              <span className="muted" style={{ marginLeft: 8 }}>
                ({employeeLabel})
              </span>
            )}
          </label>
          <input
            id="cs-employee"
            type="text"
            placeholder="G… Stellar account address"
            value={employee}
            onChange={(e) => {
              setEmployee(e.target.value);
              setEmployeeLabel(prefillLabel(employer, e.target.value.trim()));
            }}
            aria-describedby={errors.employee ? "cs-employee-err" : undefined}
            aria-invalid={!!errors.employee}
            disabled={submitting}
            style={{ width: "100%" }}
          />
          {errors.employee && (
            <div id="cs-employee-err" className="muted" role="alert" style={{ color: "red", fontSize: 12 }}>
              {errors.employee}
            </div>
          )}
        </div>

        {/* Deposit */}
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="cs-deposit" style={{ display: "block", marginBottom: 4 }}>
            Gross deposit (base units)
          </label>
          <input
            id="cs-deposit"
            type="text"
            inputMode="numeric"
            placeholder={minDeposit > 0n ? `Minimum: ${formatAmount(minDeposit)}` : "e.g. 10000000"}
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            aria-describedby={errors.deposit ? "cs-deposit-err" : "cs-deposit-hint"}
            aria-invalid={!!errors.deposit}
            disabled={submitting}
            style={{ width: "100%" }}
          />
          {minDeposit > 0n && (
            <div id="cs-deposit-hint" className="muted" style={{ fontSize: 12 }}>
              Minimum: {formatAmount(minDeposit)}
            </div>
          )}
          {errors.deposit && (
            <div id="cs-deposit-err" className="muted" role="alert" style={{ color: "red", fontSize: 12 }}>
              {errors.deposit}
            </div>
          )}
          {/* Fee estimate */}
          {feeEstimate !== null && feeEstimate > 0n && (
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              Protocol fee ({feeBps} bps): {formatAmount(feeEstimate)} · Net locked:{" "}
              {netDeposit !== null ? formatAmount(netDeposit) : "—"}
            </div>
          )}
        </div>

        {/* Rate per second */}
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="cs-rate" style={{ display: "block", marginBottom: 4 }}>
            Rate per second (base units)
          </label>
          <input
            id="cs-rate"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 1 (= 1 base unit / second)"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            aria-describedby={errors.rate ? "cs-rate-err" : undefined}
            aria-invalid={!!errors.rate}
            disabled={submitting}
            style={{ width: "100%" }}
          />
          {errors.rate && (
            <div id="cs-rate-err" className="muted" role="alert" style={{ color: "red", fontSize: 12 }}>
              {errors.rate}
            </div>
          )}
        </div>

        {/* Stop time (optional) */}
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="cs-stop" style={{ display: "block", marginBottom: 4 }}>
            Stop time <span className="muted">(optional)</span>
          </label>
          <input
            id="cs-stop"
            type="datetime-local"
            value={stopTime}
            onChange={(e) => setStopTime(e.target.value)}
            aria-describedby={errors.stopTime ? "cs-stop-err" : "cs-stop-hint"}
            aria-invalid={!!errors.stopTime}
            disabled={submitting}
            style={{ width: "100%" }}
          />
          <div id="cs-stop-hint" className="muted" style={{ fontSize: 12 }}>
            Leave empty for an indefinite stream (no hard stop).
          </div>
          {errors.stopTime && (
            <div id="cs-stop-err" className="muted" role="alert" style={{ color: "red", fontSize: 12 }}>
              {errors.stopTime}
            </div>
          )}
        </div>

        <button type="submit" disabled={submitting || paused || !STREAM_CONTRACT_ID}>
          {submitting ? "Creating…" : "Create stream"}
        </button>
      </form>

      {txResult && (
        <div
          className="notice"
          role="status"
          style={{ marginTop: 8, color: txResult.startsWith("Error") ? "red" : undefined }}
        >
          {txResult}
        </div>
      )}
    </section>
  );
}
