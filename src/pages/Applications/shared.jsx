import React from "react";
import { Tag } from "antd";
import dayjs from "dayjs";

export const STATUS_META = {
  draft:          { label: "Draft",                     color: "default" },
  submitted:      { label: "Submitted",                 color: "blue" },
  in_review:      { label: "In review",                 color: "geekblue" },
  changes_needed: { label: "Changes needed",            color: "orange" },
  approved:       { label: "Approved, payout pending",  color: "green" },
  live:           { label: "Live",                      color: "cyan" },
  rejected:       { label: "Rejected",                  color: "red" },
  closed:         { label: "Closed",                    color: "default" },
};
export const StatusTag = ({ status }) => {
  const m = STATUS_META[status] || { label: status, color: "default" };
  return <Tag color={m.color} style={{ marginInlineEnd: 0 }}>{m.label}</Tag>;
};

export const fmtDateTime = (iso) => (iso ? dayjs(iso).format("DD MMM YYYY, h:mm A") : "—");
export const fmtDate = (d) => (d ? dayjs(d).format("DD MMM YYYY") : "—");
export const fmtHours = (h) => {
  const a = Math.abs(h);
  if (a < 1) return `${Math.max(1, Math.round(a * 60))} min`;
  const total = Math.round(a);                    // round once, so we never show "1d 24h"
  if (total < 24) return `${total}h`;
  const d = Math.floor(total / 24); const rest = total - d * 24;
  return rest ? `${d}d ${rest}h` : `${d}d`;
};

// The time limit: green while there is time, amber near the end, red when late
export const SlaChip = ({ sla }) => {
  if (!sla) return <span style={{ color: "var(--text-tertiary)" }}>—</span>;
  const late = sla.state === "overdue";
  const color = late ? "red" : sla.state === "amber" ? "gold" : "green";
  return <Tag color={color} style={{ marginInlineEnd: 0 }} data-testid="sla-chip" data-state={sla.state}>{late ? `Late by ${fmtHours(sla.hours_left)}` : `Due in ${fmtHours(sla.hours_left)}`}</Tag>;
};
