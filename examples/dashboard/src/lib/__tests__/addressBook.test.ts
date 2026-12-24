// SPDX-License-Identifier: Apache-2.0
/**
 * Unit tests for the employer address book — PROD-64 (#624)
 */

import {
  exportCsv,
  exportJson,
  findEntry,
  importEntries,
  listEntries,
  parseCsv,
  prefillLabel,
  removeEntry,
  upsertEntry,
} from "../addressBook";

// Mock localStorage so tests run in Node (Jest jsdom or plain Node).
const store: Record<string, string> = {};
const localStorageMock = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
};
Object.defineProperty(globalThis, "localStorage", { value: localStorageMock });

const EMPLOYER = "GEMPLOYER1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789AB";
const ALICE    = "GALICE1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ01234567890123";
const BOB      = "GBOB12345678901234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ012345";

beforeEach(() => {
  // Clear the store between tests.
  Object.keys(store).forEach((k) => delete store[k]);
});

describe("listEntries", () => {
  it("returns empty array for a new employer", () => {
    expect(listEntries(EMPLOYER)).toEqual([]);
  });
});

describe("upsertEntry", () => {
  it("adds a new entry", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    const entries = listEntries(EMPLOYER);
    expect(entries).toHaveLength(1);
    expect(entries[0].address).toBe(ALICE);
    expect(entries[0].label).toBe("Alice");
  });

  it("updates an existing entry", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    upsertEntry(EMPLOYER, ALICE, "Alice Updated");
    const entries = listEntries(EMPLOYER);
    expect(entries).toHaveLength(1);
    expect(entries[0].label).toBe("Alice Updated");
  });

  it("stores multiple entries", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    upsertEntry(EMPLOYER, BOB, "Bob");
    expect(listEntries(EMPLOYER)).toHaveLength(2);
  });

  it("trims labels", () => {
    upsertEntry(EMPLOYER, ALICE, "  Alice  ");
    expect(listEntries(EMPLOYER)[0].label).toBe("Alice");
  });
});

describe("removeEntry", () => {
  it("removes an existing entry", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    removeEntry(EMPLOYER, ALICE);
    expect(listEntries(EMPLOYER)).toHaveLength(0);
  });

  it("is a no-op for an unknown address", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    removeEntry(EMPLOYER, BOB);
    expect(listEntries(EMPLOYER)).toHaveLength(1);
  });
});

describe("findEntry", () => {
  it("returns undefined when not found", () => {
    expect(findEntry(EMPLOYER, ALICE)).toBeUndefined();
  });

  it("returns the entry when found", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    expect(findEntry(EMPLOYER, ALICE)?.label).toBe("Alice");
  });
});

describe("prefillLabel", () => {
  it("returns empty string when not in book", () => {
    expect(prefillLabel(EMPLOYER, ALICE)).toBe("");
  });

  it("returns the label when found", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    expect(prefillLabel(EMPLOYER, ALICE)).toBe("Alice");
  });
});

describe("importEntries", () => {
  it("imports valid rows", () => {
    const [imported, skipped] = importEntries(EMPLOYER, [
      { address: ALICE, label: "Alice" },
      { address: BOB, label: "Bob" },
    ]);
    expect(imported).toBe(2);
    expect(skipped).toBe(0);
    expect(listEntries(EMPLOYER)).toHaveLength(2);
  });

  it("skips rows with missing address", () => {
    const [imported, skipped] = importEntries(EMPLOYER, [
      { label: "No address" },
      { address: ALICE, label: "Alice" },
    ]);
    expect(imported).toBe(1);
    expect(skipped).toBe(1);
  });

  it("merges with existing entries (upsert behaviour)", () => {
    upsertEntry(EMPLOYER, ALICE, "Old label");
    importEntries(EMPLOYER, [{ address: ALICE, label: "New label" }]);
    expect(findEntry(EMPLOYER, ALICE)?.label).toBe("New label");
    expect(listEntries(EMPLOYER)).toHaveLength(1);
  });
});

describe("exportJson / exportCsv", () => {
  beforeEach(() => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    upsertEntry(EMPLOYER, BOB, "Bob");
  });

  it("exportJson produces parseable JSON with correct entries", () => {
    const json = exportJson(EMPLOYER);
    const parsed = JSON.parse(json) as Array<{ address: string; label: string }>;
    expect(parsed).toHaveLength(2);
    expect(parsed[0].address).toBe(ALICE);
  });

  it("exportCsv includes header and two data rows", () => {
    const csv = exportCsv(EMPLOYER);
    const lines = csv.split("\n").filter(Boolean);
    expect(lines[0]).toMatch(/address/i);
    expect(lines).toHaveLength(3); // header + 2 entries
  });
});

describe("parseCsv", () => {
  it("parses a CSV exported by exportCsv", () => {
    upsertEntry(EMPLOYER, ALICE, "Alice");
    upsertEntry(EMPLOYER, BOB, "Bob");
    const csv = exportCsv(EMPLOYER);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].address).toBe(ALICE);
    expect(rows[0].label).toBe("Alice");
  });

  it("handles labels with commas (quoted fields)", () => {
    const csv = `address,label\n"${ALICE}","Alice, the engineer"`;
    const rows = parseCsv(csv);
    expect(rows[0].label).toBe("Alice, the engineer");
  });

  it("handles labels with escaped double-quotes", () => {
    const csv = `address,label\n"${ALICE}","She said ""hello"""`;
    const rows = parseCsv(csv);
    expect(rows[0].label).toBe(`She said "hello"`);
  });
});
