"use client";
// SPDX-License-Identifier: Apache-2.0
/**
 * HealthBadge — PROD-65
 *
 * Renders the per-stream health score as a small coloured badge with an
 * accessible tooltip listing the deduction reasons.
 *
 * Usage in a table row:
 *   <HealthBadge health={healthMap.get(stream.id.toString())} />
 */

import type { StreamHealth } from "@/lib/healthScore";

interface HealthBadgeProps {
  health: StreamHealth | undefined;
}

export default function HealthBadge({ health }: HealthBadgeProps) {
  if (!health) return <span className="muted">—</span>;

  const { score, label, cssClass, reasons } = health;
  const tooltip = reasons.length > 0 ? reasons.join("\n") : label;

  return (
    <span
      className={`pill ${cssClass}`}
      title={tooltip}
      aria-label={`Health: ${label} (${score}/100)${reasons.length > 0 ? " — " + reasons[0] : ""}`}
      style={{ cursor: reasons.length > 0 ? "help" : "default" }}
    >
      {score} · {label}
    </span>
  );
}
