// SPDX-License-Identifier: Apache-2.0
/**
 * Unit tests for CreateStreamForm validation helpers — FE-1 (#627)
 *
 * Tests verify client-side validation matches the contract's error codes:
 *   E001 — rate_per_second must be > 0
 *   E002 — deposit must be positive
 *   E007 — deposit below minimum
 *   E008 — rate_per_second exceeds 1 000 000 000
 *   E022 — stop_time must be in the future
 *   E028 — employer must not equal employee
 */

import {
  validateDeposit,
  validateDifferentAddresses,
  validateRate,
  validateStopTime,
  estimateFee,
} from "../../../components/CreateStreamForm";

const MIN_DEPOSIT = 1_000_000n; // 0.1 XLM

describe("validateDeposit", () => {
  it("accepts a deposit at the minimum", () => {
    expect(validateDeposit(MIN_DEPOSIT.toString(), MIN_DEPOSIT, null)).toBeNull();
  });

  it("accepts a deposit above the minimum", () => {
    expect(validateDeposit("2000000", MIN_DEPOSIT, null)).toBeNull();
  });

  it("E002: rejects zero", () => {
    expect(validateDeposit("0", MIN_DEPOSIT, null)).toMatch(/E002/);
  });

  it("E002: rejects negative", () => {
    expect(validateDeposit("-1", MIN_DEPOSIT, null)).toMatch(/E002/);
  });

  it("E007: rejects below minimum", () => {
    expect(validateDeposit("500000", MIN_DEPOSIT, null)).toMatch(/E007/);
  });

  it("rejects empty string", () => {
    expect(validateDeposit("", MIN_DEPOSIT, null)).not.toBeNull();
  });

  it("rejects non-numeric input", () => {
    expect(validateDeposit("abc", MIN_DEPOSIT, null)).not.toBeNull();
  });

  it("rejects when above max deposit", () => {
    const max = 5_000_000n;
    expect(validateDeposit("6000000", MIN_DEPOSIT, max)).not.toBeNull();
  });

  it("accepts when exactly at max deposit", () => {
    const max = 5_000_000n;
    expect(validateDeposit("5000000", MIN_DEPOSIT, max)).toBeNull();
  });
});

describe("validateRate", () => {
  it("accepts rate of 1", () => {
    expect(validateRate("1")).toBeNull();
  });

  it("accepts rate at the maximum (1_000_000_000)", () => {
    expect(validateRate("1000000000")).toBeNull();
  });

  it("E001: rejects zero", () => {
    expect(validateRate("0")).toMatch(/E001/);
  });

  it("E001: rejects negative", () => {
    expect(validateRate("-5")).toMatch(/E001/);
  });

  it("E008: rejects rate exceeding maximum", () => {
    expect(validateRate("1000000001")).toMatch(/E008/);
  });

  it("rejects empty string", () => {
    expect(validateRate("")).not.toBeNull();
  });

  it("rejects non-numeric input", () => {
    expect(validateRate("fast")).not.toBeNull();
  });
});

describe("validateStopTime", () => {
  const futureMs = Date.now() + 86_400_000; // 1 day ahead
  const pastMs = Date.now() - 1_000;

  it("accepts empty (indefinite stream)", () => {
    expect(validateStopTime("", Date.now())).toBeNull();
  });

  it("accepts '0' (indefinite stream)", () => {
    expect(validateStopTime("0", Date.now())).toBeNull();
  });

  it("accepts a future ISO datetime", () => {
    const future = new Date(futureMs).toISOString();
    expect(validateStopTime(future, Date.now())).toBeNull();
  });

  it("E022: rejects a past datetime", () => {
    const past = new Date(pastMs).toISOString();
    expect(validateStopTime(past, Date.now())).toMatch(/E022/);
  });

  it("E022: rejects an invalid date string", () => {
    expect(validateStopTime("not-a-date", Date.now())).toMatch(/E022/);
  });
});

describe("validateDifferentAddresses", () => {
  const employer = "GEMPLOYER1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ01234567890";
  const employee = "GEMPLOYEE1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ01234567890";

  it("accepts different addresses", () => {
    expect(validateDifferentAddresses(employer, employee)).toBeNull();
  });

  it("E028: rejects same address", () => {
    expect(validateDifferentAddresses(employer, employer)).toMatch(/E028/);
  });

  it("rejects empty employee", () => {
    expect(validateDifferentAddresses(employer, "")).not.toBeNull();
  });

  it("trims whitespace before comparing", () => {
    expect(validateDifferentAddresses(employer, `  ${employer}  `)).toMatch(/E028/);
  });
});

describe("estimateFee", () => {
  it("returns 0 when feeBps is 0", () => {
    expect(estimateFee(10_000_000n, 0)).toBe(0n);
  });

  it("returns 0 when deposit is 0", () => {
    expect(estimateFee(0n, 50)).toBe(0n);
  });

  it("computes 50 bps (0.5%) correctly", () => {
    // 50 bps on 10_000_000 = 5000
    expect(estimateFee(10_000_000n, 50)).toBe(5000n);
  });

  it("computes 100 bps (1%) correctly", () => {
    // 100 bps on 10_000_000 = 10000
    expect(estimateFee(10_000_000n, 100)).toBe(10_000n);
  });

  it("handles fractional bps correctly (no over-charge)", () => {
    // 50 bps on 1 = 0 (rounds down)
    expect(estimateFee(1n, 50)).toBe(0n);
  });
});
