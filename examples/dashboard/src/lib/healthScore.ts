// SPDX-License-Identifier: Apache-2.0
/**
 * Stream health score — PROD-65
 *
 * Combines on-chain + indexed signals into a single 0–100 score per stream.
 * Higher is healthier. The score drives dashboard badges and notifications.
 *
 * ## Scoring model
 *
 * | Signal                  | Deduction (max)         | Description                                       |
 * |-------------------------|-------------------------|---------------------------------------------------|
 * | Low balance             | –30 pts                 | remaining < low_balance_threshold                 |
 * | Near expiry             | –25 pts                 | stop_time is set and < 7 days away                |
 * | Paused duration         | –20 pts                 | stream has been Paused for > 24 h                 |
 * | Missed top-ups          | –15 pts                 | auto top-up configured but cap reached            |
 * | Past stop time          | –10 pts (overrides all) | stop_time passed and stream still Active          |
 *
 * A stream with no adverse signals scores 100.
 *
 * ## Thresholds for labels
 *
 * | Score   | Label     | CSS class  |
 * |---------|-----------|------------|
 * | 80–100  | Healthy   | health-ok  |
 * | 50–79   | Warning   | health-warn|
 * | 0–49    | Critical  | health-bad |
 */

import type { StreamRow } from "./stellar";

/** Human-readable health label. */
export type HealthLabel = "Healthy" | "Warning" | "Critical";

/** Computed health result for a stream. */
export interface StreamHealth {
  /** 0–100 composite score. */
  score: number;
  /** Categorical label derived from score. */
  label: HealthLabel;
  /** CSS class name for styling the badge. */
  cssClass: "health-ok" | "health-warn" | "health-bad";
  /** Short descriptions of every deduction that was applied. */
  reasons: string[];
}

/** Optional indexed signals that the on-chain StreamRow does not carry. */
export interface IndexedSignals {
  /**
   * Unix seconds when the stream entered Paused status.
   * Pass `undefined` / 0 when unknown or not paused.
   */
  pausedSince?: number;
  /**
   * Whether the stream's auto top-up has hit its configured cap.
   * Pass `false` / `undefined` when no auto top-up is configured.
   */
  autoTopupCapReached?: boolean;
}

/** Seven days in seconds — used for the near-expiry deduction. */
const SEVEN_DAYS = 7 * 24 * 60 * 60;

/** 24 hours in seconds — used for the paused-duration deduction. */
const ONE_DAY = 24 * 60 * 60;

/**
 * Compute the health score for a single stream.
 *
 * @param stream   - On-chain stream data (from `get_stream` / `hydrate`).
 * @param nowSecs  - Current Unix timestamp in seconds (use `Date.now() / 1000`).
 * @param signals  - Optional indexed signals (pause timestamp, top-up cap).
 */
export function computeHealthScore(
  stream: StreamRow,
  nowSecs: number,
  signals: IndexedSignals = {},
): StreamHealth {
  const reasons: string[] = [];
  let deduction = 0;

  // --- Past stop time (overrides most other deductions) --------------------
  const stopTime = Number(stream.stop_time);
  if (stopTime > 0 && nowSecs >= stopTime && stream.status_label === "Active") {
    deduction += 10;
    reasons.push("Stream has passed its stop time and is unresolved");
  }

  // --- Low balance ---------------------------------------------------------
  const remaining = Number(stream.remaining);
  const threshold = Number(stream.low_balance_threshold ?? 0n);
  if (threshold > 0 && remaining < threshold) {
    // Scale deduction by how far below the threshold: 0 at threshold, 30 at 0.
    const ratio = Math.max(0, 1 - remaining / threshold);
    const pts = Math.round(30 * ratio);
    deduction += pts;
    reasons.push(`Low balance: ${formatAmount(stream.remaining)} remaining (threshold ${formatAmount(stream.low_balance_threshold ?? 0n)})`);
  }

  // --- Near expiry ---------------------------------------------------------
  if (stopTime > 0 && nowSecs < stopTime) {
    const secsLeft = stopTime - nowSecs;
    if (secsLeft < SEVEN_DAYS) {
      const ratio = 1 - secsLeft / SEVEN_DAYS;
      const pts = Math.round(25 * ratio);
      deduction += pts;
      reasons.push(`Expiring soon: ${Math.ceil(secsLeft / 3600)} h remaining`);
    }
  }

  // --- Paused duration -----------------------------------------------------
  if (stream.status_label === "Paused" && signals.pausedSince) {
    const pausedFor = nowSecs - signals.pausedSince;
    if (pausedFor > ONE_DAY) {
      const days = pausedFor / ONE_DAY;
      // Up to 20 pts over 7 days.
      const pts = Math.min(20, Math.round((days / 7) * 20));
      deduction += pts;
      reasons.push(`Paused for ${Math.floor(days)} day${Math.floor(days) === 1 ? "" : "s"}`);
    }
  }

  // --- Missed top-ups ------------------------------------------------------
  if (signals.autoTopupCapReached) {
    deduction += 15;
    reasons.push("Auto top-up cap reached — no further top-ups will occur");
  }

  const score = Math.max(0, 100 - deduction);
  let label: HealthLabel;
  let cssClass: StreamHealth["cssClass"];

  if (score >= 80) {
    label = "Healthy";
    cssClass = "health-ok";
  } else if (score >= 50) {
    label = "Warning";
    cssClass = "health-warn";
  } else {
    label = "Critical";
    cssClass = "health-bad";
  }

  return { score, label, cssClass, reasons };
}

/**
 * Compute health scores for a list of streams.
 *
 * Returns a `Map<string, StreamHealth>` keyed by stream ID string.
 */
export function computeHealthScores(
  streams: StreamRow[],
  nowSecs: number,
  signals: Map<string, IndexedSignals> = new Map(),
): Map<string, StreamHealth> {
  const result = new Map<string, StreamHealth>();
  for (const stream of streams) {
    const key = stream.id.toString();
    result.set(key, computeHealthScore(stream, nowSecs, signals.get(key) ?? {}));
  }
  return result;
}

// ---------------------------------------------------------------------------
// Notification helper
// ---------------------------------------------------------------------------

/** A notification message derived from a health check. */
export interface HealthNotification {
  streamId: string;
  severity: "warning" | "critical";
  message: string;
}

/**
 * Derive a list of notifications for streams that fall below the Healthy
 * threshold. Used to drive dashboard alerts and push notifications.
 */
export function healthNotifications(
  healthMap: Map<string, StreamHealth>,
): HealthNotification[] {
  const notes: HealthNotification[] = [];
  for (const [streamId, health] of healthMap) {
    if (health.label === "Healthy") continue;
    notes.push({
      streamId,
      severity: health.label === "Critical" ? "critical" : "warning",
      message: health.reasons[0] ?? health.label,
    });
  }
  return notes;
}

// ---------------------------------------------------------------------------
// Local formatting helper (keeps the module self-contained)
// ---------------------------------------------------------------------------
function formatAmount(base: bigint, decimals = 7): string {
  const neg = base < 0n;
  const abs = (neg ? -base : base).toString().padStart(decimals + 1, "0");
  const int = abs.slice(0, -decimals) || "0";
  const frac = abs.slice(-decimals).replace(/0+$/, "");
  return `${neg ? "-" : ""}${int}${frac ? "." + frac : ""}`;
}
