"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * AddressBook component — PROD-64
 *
 * Renders the employer's saved address book with:
 *   - Add / edit entries with a label
 *   - One-click prefill of the "employee" field on the create-stream form
 *   - Delete an entry
 *   - Export the whole book as JSON or CSV
 *   - Import from a JSON or CSV file (also usable in the batch create flow)
 */

import { useEffect, useRef, useState } from "react";
import {
  exportCsv,
  exportJson,
  importEntries,
  listEntries,
  parseCsv,
  removeEntry,
  upsertEntry,
  type AddressEntry,
} from "@/lib/addressBook";

// ---------------------------------------------------------------------------
// Small download helper (no external deps)
// ---------------------------------------------------------------------------
function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface AddressBookProps {
  /** Connected employer address — used as the storage scope key. */
  employer: string;
  /**
   * Optional callback invoked when the user clicks "Use" on an entry.
   * Receives the address so the parent form can prefill its employee field.
   */
  onSelectAddress?: (address: string, label: string) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function AddressBook({ employer, onSelectAddress }: AddressBookProps) {
  const [entries, setEntries] = useState<AddressEntry[]>([]);
  const [newAddress, setNewAddress] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [editingAddress, setEditingAddress] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = () => setEntries(listEntries(employer));

  // Load on mount and whenever employer changes.
  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employer]);

  // ----- Add entry ----------------------------------------------------------
  const handleAdd = () => {
    const addr = newAddress.trim();
    if (!addr) return;
    upsertEntry(employer, addr, newLabel);
    setNewAddress("");
    setNewLabel("");
    reload();
  };

  // ----- Edit entry ---------------------------------------------------------
  const startEdit = (entry: AddressEntry) => {
    setEditingAddress(entry.address);
    setEditLabel(entry.label);
  };

  const commitEdit = () => {
    if (!editingAddress) return;
    upsertEntry(employer, editingAddress, editLabel);
    setEditingAddress(null);
    setEditLabel("");
    reload();
  };

  // ----- Remove entry -------------------------------------------------------
  const handleRemove = (address: string) => {
    removeEntry(employer, address);
    reload();
  };

  // ----- Export -------------------------------------------------------------
  const handleExportJson = () =>
    downloadText(`address-book-${employer.slice(0, 8)}.json`, exportJson(employer), "application/json");

  const handleExportCsv = () =>
    downloadText(`address-book-${employer.slice(0, 8)}.csv`, exportCsv(employer), "text/csv");

  // ----- Import -------------------------------------------------------------
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      let rows: Array<{ address?: string; label?: string }> = [];
      if (file.name.endsWith(".csv")) {
        rows = parseCsv(text);
      } else {
        try {
          const parsed = JSON.parse(text);
          rows = Array.isArray(parsed) ? parsed : [];
        } catch {
          setImportStatus("Failed to parse file — expected JSON array or CSV.");
          return;
        }
      }
      const [imported, skipped] = importEntries(employer, rows);
      setImportStatus(`Imported ${imported} entr${imported === 1 ? "y" : "ies"}${skipped > 0 ? `, skipped ${skipped}` : ""}.`);
      reload();
      // Reset the file input so the same file can be re-selected after editing.
      if (fileRef.current) fileRef.current.value = "";
    };
    reader.readAsText(file);
  };

  return (
    <section aria-labelledby="address-book-heading" style={{ marginTop: 24 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 8,
        }}
      >
        <h2 id="address-book-heading" style={{ fontSize: 16, margin: 0 }}>
          Address book
        </h2>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="secondary"
            onClick={handleExportJson}
            disabled={entries.length === 0}
            title="Export as JSON"
          >
            Export JSON
          </button>
          <button
            className="secondary"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            title="Export as CSV"
          >
            Export CSV
          </button>
          <label
            style={{
              cursor: "pointer",
              padding: "6px 12px",
              border: "1px solid currentColor",
              borderRadius: 4,
              fontSize: 14,
            }}
            title="Import JSON or CSV"
          >
            Import
            <input
              ref={fileRef}
              type="file"
              accept=".json,.csv"
              style={{ display: "none" }}
              onChange={handleImport}
            />
          </label>
        </div>
      </div>

      {importStatus && (
        <div className="notice" style={{ marginBottom: 8 }}>
          {importStatus}
          <button
            className="secondary"
            style={{ marginLeft: 8 }}
            onClick={() => setImportStatus(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* Add new entry form */}
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input
          type="text"
          placeholder="Stellar address (G…)"
          value={newAddress}
          onChange={(e) => setNewAddress(e.target.value)}
          style={{ flex: 2 }}
          aria-label="New address"
        />
        <input
          type="text"
          placeholder="Label (e.g. Alice – Eng)"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          style={{ flex: 2 }}
          aria-label="Label"
        />
        <button onClick={handleAdd} disabled={!newAddress.trim()}>
          Add
        </button>
      </div>

      {entries.length === 0 ? (
        <div className="notice">No saved addresses yet. Add one above or import a file.</div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Address</th>
              <th>Label</th>
              <th>Last updated</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.address}>
                <td>
                  <code title={entry.address}>
                    {entry.address.slice(0, 6)}…{entry.address.slice(-4)}
                  </code>
                </td>
                <td>
                  {editingAddress === entry.address ? (
                    <span style={{ display: "flex", gap: 4 }}>
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        aria-label="Edit label"
                      />
                      <button onClick={commitEdit}>Save</button>
                      <button className="secondary" onClick={() => setEditingAddress(null)}>
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <span
                      role="button"
                      tabIndex={0}
                      style={{ cursor: "pointer" }}
                      title="Click to edit"
                      onClick={() => startEdit(entry)}
                      onKeyDown={(e) => e.key === "Enter" && startEdit(entry)}
                    >
                      {entry.label || <em className="muted">—</em>}
                    </span>
                  )}
                </td>
                <td className="muted" style={{ fontSize: 12 }}>
                  {new Date(entry.updatedAt).toLocaleDateString()}
                </td>
                <td style={{ textAlign: "right" }}>
                  <span style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    {onSelectAddress && (
                      <button
                        className="secondary"
                        onClick={() => onSelectAddress(entry.address, entry.label)}
                        title="Prefill create-stream form with this address"
                      >
                        Use
                      </button>
                    )}
                    <button
                      className="secondary"
                      onClick={() => handleRemove(entry.address)}
                      title="Remove from address book"
                      aria-label={`Remove ${entry.label || entry.address}`}
                    >
                      ✕
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
