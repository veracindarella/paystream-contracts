// SPDX-License-Identifier: Apache-2.0
/**
 * Unit tests for the stream health score — PROD-65 (#625)
 */

import {
  computeHealthScore,
  computeHealthScores,
  healthNotifications,
} from "../healthScore";
import type { StreamRow } from "../stellar";

const NOW = 1_700_000_000; // fixed timestamp for deterministic tests

/** Build a minimal StreamRow for testing. */
function makeStream(overrides: Partial<StreamRow> = {}): StreamRow {
  return {
    id: 1n,
    employer: "GEMPLOYER",
    employee: "GEMPLOYEE",
    token: "GTOKEN",
    deposit: 10_000_000n,
    withdrawn: 0n,
    rate_per_second: 1n,
    start_time: BigInt(NOW - 1000),
    stop_time: 0n,
    last_withdraw_time: BigInt(NOW - 1000),
    status: "Active",
    pending_accrual: 0n,
    locked: false,
    low_balance_threshold: 0n,
    status_label: "Active",
    type_label: "Payroll",
    claimable: 0n,
    remaining: 10_000_000n,
    ...overrides,
  };
}

describe("computeHealthScore — healthy stream", () => {
  it("scores 100 with no adverse signals", () => {
    const { score, label, cssClass } = computeHealthScore(makeStream(), NOW);
    expect(score).toBe(100);
    expect(label).toBe("Healthy");
    expect(cssClass).toBe("health-ok");
  });

  it("produces no reasons for a healthy stream", () => {
    const { reasons } = computeHealthScore(makeStream(), NOW);
    expect(reasons).toHaveLength(0);
  });
});

describe("computeHealthScore — low balance", () => {
  it("deducts points when remaining < threshold", () => {
    const stream = makeStream({
      low_balance_threshold: 5_000_000n,
      remaining: 2_000_000n, // 40% of threshold → ~18 pts deduction
    });
    const { score, label } = computeHealthScore(stream, NOW);
    expect(score).toBeLessThan(100);
    expect(label).not.toBe("Healthy");
  });

  it("deducts 30 pts when remaining is 0", () => {
    const stream = makeStream({
      low_balance_threshold: 5_000_000n,
      remaining: 0n,
    });
    const { score } = computeHealthScore(stream, NOW);
    expect(score).toBe(70);
  });

  it("does not deduct when threshold is 0", () => {
    const stream = makeStream({ low_balance_threshold: 0n, remaining: 0n });
    const { score } = computeHealthScore(stream, NOW);
    expect(score).toBe(100);
  });
});

describe("computeHealthScore — near expiry", () => {
  it("deducts points when stop_time is less than 7 days away", () => {
    const stopTime = NOW + 2 * 24 * 3600; // 2 days
    const stream = makeStream({ stop_time: BigInt(stopTime) });
    const { score } = computeHealthScore(stream, NOW);
    expect(score).toBeLessThan(100);
  });

  it("does not deduct when stop_time is more than 7 days away", () => {
    const stopTime = NOW + 10 * 24 * 3600; // 10 days
    const stream = makeStream({ stop_time: BigInt(stopTime) });
    const { score } = computeHealthScore(stream, NOW);
    expect(score).toBe(100);
  });

  it("does not deduct when stop_time is 0 (indefinite)", () => {
    const stream = makeStream({ stop_time: 0n });
    const { score } = computeHealthScore(stream, NOW);
    expect(score).toBe(100);
  });
});

describe("computeHealthScore — paused duration", () => {
  it("deducts when paused for more than 24 hours", () => {
    const stream = makeStream({ status_label: "Paused" });
    const pausedSince = NOW - 2 * 24 * 3600; // 2 days ago
    const { score } = computeHealthScore(stream, NOW, { pausedSince });
    expect(score).toBeLessThan(100);
  });

  it("does not deduct when pausedSince is undefined", () => {
    const stream = makeStream({ status_label: "Paused" });
    const { score } = computeHealthScore(stream, NOW, {});
    expect(score).toBe(100);
  });
});

describe("computeHealthScore — missed top-ups", () => {
  it("deducts 15 pts when auto top-up cap reached", () => {
    const { score } = computeHealthScore(makeStream(), NOW, { autoTopupCapReached: true });
    expect(score).toBe(85);
  });
});

describe("computeHealthScore — past stop time", () => {
  it("deducts 10 pts when stop_time passed and stream is Active", () => {
    const stopTime = NOW - 3600; // 1 hour ago
    const stream = makeStream({ stop_time: BigInt(stopTime), status_label: "Active" });
    const { score } = computeHealthScore(stream, NOW);
    expect(score).toBe(90);
  });
});

describe("computeHealthScore — labels", () => {
  it("labels 80–100 as Healthy", () => {
    expect(computeHealthScore(makeStream(), NOW).label).toBe("Healthy");
  });

  it("labels 50–79 as Warning", () => {
    // near expiry at ~half-way through the 7-day window → ~12–13 pts deduction
    const stopTime = NOW + 3.5 * 24 * 3600;
    const stream = makeStream({
      stop_time: BigInt(stopTime),
      low_balance_threshold: 5_000_000n,
      remaining: 0n, // -30 pts
    });
    const { label } = computeHealthScore(stream, NOW);
    // 100 - 30 - ~12 = ~58 → Warning
    expect(label).toBe("Warning");
  });

  it("labels 0–49 as Critical", () => {
    const stopTime = NOW + 1 * 24 * 3600; // 1 day → near-max near-expiry deduction
    const stream = makeStream({
      stop_time: BigInt(stopTime),
      low_balance_threshold: 5_000_000n,
      remaining: 0n, // -30 pts
      status_label: "Active",
    });
    const { label } = computeHealthScore(stream, NOW, { autoTopupCapReached: true });
    // 100 - 30 - ~21 - 15 = ~34 → Critical
    expect(label).toBe("Critical");
  });
});

describe("computeHealthScores", () => {
  it("returns a map keyed by stream id string", () => {
    const streams = [makeStream({ id: 1n }), makeStream({ id: 2n })];
    const map = computeHealthScores(streams, NOW);
    expect(map.has("1")).toBe(true);
    expect(map.has("2")).toBe(true);
  });
});

describe("healthNotifications", () => {
  it("produces no notifications for healthy streams", () => {
    const streams = [makeStream()];
    const map = computeHealthScores(streams, NOW);
    expect(healthNotifications(map)).toHaveLength(0);
  });

  it("produces a notification for a critical stream", () => {
    const stopTime = NOW + 1 * 24 * 3600;
    const stream = makeStream({
      stop_time: BigInt(stopTime),
      low_balance_threshold: 5_000_000n,
      remaining: 0n,
    });
    const map = computeHealthScores([stream], NOW, new Map([["1", { autoTopupCapReached: true }]]));
    const notes = healthNotifications(map);
    expect(notes.length).toBeGreaterThan(0);
    expect(notes[0].severity).toMatch(/warning|critical/);
  });
});
