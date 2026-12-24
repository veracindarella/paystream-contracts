// SPDX-License-Identifier: Apache-2.0
/**
 * Employer address book — off-chain, stored in localStorage.
 *
 * Implements PROD-64: employers can save labelled Stellar addresses, prefill
 * create-stream forms, and import/export the entire book as JSON or CSV.
 *
 * All storage is scoped to the connected employer address so books do not
 * bleed across accounts on a shared browser.
 */

/** A single entry in the address book. */
export interface AddressEntry {
  /** Stellar account address (G…). */
  address: string;
  /** Human-readable label (e.g. "Alice – Engineering"). */
  label: string;
  /** ISO-8601 timestamp when this entry was added or last edited. */
  updatedAt: string;
}

/** Full address book as persisted in localStorage. */
export interface AddressBook {
  /** Employer-scoped entries. */
  entries: AddressEntry[];
}

const bookKey = (employer: string) => `paystream.addressBook.${employer}`;

// ---------------------------------------------------------------------------
// Read / write helpers
// ---------------------------------------------------------------------------

function readBook(employer: string): AddressBook {
  try {
    const raw = window.localStorage.getItem(bookKey(employer));
    if (!raw) return { entries: [] };
    const parsed = JSON.parse(raw) as Partial<AddressBook>;
    if (!Array.isArray(parsed.entries)) return { entries: [] };
    return { entries: parsed.entries };
  } catch {
    return { entries: [] };
  }
}

function writeBook(employer: string, book: AddressBook): void {
  try {
    window.localStorage.setItem(bookKey(employer), JSON.stringify(book));
  } catch {
    /* quota exceeded — silently ignore */
  }
}

// ---------------------------------------------------------------------------
// CRUD operations
// ---------------------------------------------------------------------------

/** Return all saved entries for `employer`. */
export function listEntries(employer: string): AddressEntry[] {
  return readBook(employer).entries;
}

/**
 * Save or update an entry.
 *
 * If an entry with the same `address` already exists it is overwritten;
 * otherwise a new entry is appended.
 */
export function upsertEntry(
  employer: string,
  address: string,
  label: string,
): AddressEntry {
  const book = readBook(employer);
  const now = new Date().toISOString();
  const idx = book.entries.findIndex((e) => e.address === address);
  const entry: AddressEntry = { address, label: label.trim(), updatedAt: now };
  if (idx >= 0) {
    book.entries[idx] = entry;
  } else {
    book.entries.push(entry);
  }
  writeBook(employer, book);
  return entry;
}

/** Remove the entry for `address`. No-op when not found. */
export function removeEntry(employer: string, address: string): void {
  const book = readBook(employer);
  book.entries = book.entries.filter((e) => e.address !== address);
  writeBook(employer, book);
}

/** Look up a single entry by address. Returns `undefined` when not found. */
export function findEntry(employer: string, address: string): AddressEntry | undefined {
  return readBook(employer).entries.find((e) => e.address === address);
}

// ---------------------------------------------------------------------------
// Prefill helper
// ---------------------------------------------------------------------------

/**
 * Return the label for `address` if it exists in the address book, or `""`.
 *
 * Use this to prefill the "employee" label field on the create-stream form
 * when the employer types a known address.
 */
export function prefillLabel(employer: string, address: string): string {
  return findEntry(employer, address)?.label ?? "";
}

// ---------------------------------------------------------------------------
// Batch import (reusable across the create-stream batch import flow)
// ---------------------------------------------------------------------------

/**
 * Merge an array of raw entries into the employer's address book.
 *
 * Existing entries are updated; new ones are appended. Invalid rows (missing
 * address) are skipped and returned as the second element of the tuple.
 *
 * @returns `[imported, skipped]` — counts of merged and rejected rows.
 */
export function importEntries(
  employer: string,
  rows: Array<{ address?: string; label?: string }>,
): [number, number] {
  let imported = 0;
  let skipped = 0;
  for (const row of rows) {
    const addr = (row.address ?? "").trim();
    if (!addr) {
      skipped++;
      continue;
    }
    upsertEntry(employer, addr, (row.label ?? "").trim());
    imported++;
  }
  return [imported, skipped];
}

// ---------------------------------------------------------------------------
// Export helpers
// ---------------------------------------------------------------------------

/** Serialise the address book to a JSON string for download. */
export function exportJson(employer: string): string {
  return JSON.stringify(readBook(employer).entries, null, 2);
}

/**
 * Serialise the address book to a CSV string for download.
 *
 * Header row: `address,label,updatedAt`
 * Values are double-quoted and internal double-quotes are escaped.
 */
export function exportCsv(employer: string): string {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = readBook(employer).entries.map(
    (e) => `${q(e.address)},${q(e.label)},${q(e.updatedAt)}`,
  );
  return ["address,label,updatedAt", ...rows].join("\n");
}

/**
 * Parse a CSV string (e.g. produced by `exportCsv`) back into entry rows
 * suitable for passing to `importEntries`.
 *
 * Skips the header row. Tolerates missing columns.
 */
export function parseCsv(
  csv: string,
): Array<{ address: string; label: string }> {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  // Drop header
  const dataLines = lines[0]?.toLowerCase().startsWith("address") ? lines.slice(1) : lines;
  return dataLines.map((line) => {
    // Naive CSV split: handles quoted fields with escaped quotes.
    const cols = line.match(/("(?:[^"]|"")*"|[^,]*)/g) ?? [];
    const unquote = (s: string) => s.replace(/^"|"$/g, "").replace(/""/g, '"').trim();
    return { address: unquote(cols[0] ?? ""), label: unquote(cols[1] ?? "") };
  });
}
