import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Table, Input, Button, Segmented, Tag, Badge, message, Empty } from "antd";
import { SearchOutlined, ReloadOutlined, ArrowRightOutlined } from "@ant-design/icons";
import debounce from "lodash/debounce";
import { prodeskGetApplications } from "../../services/api";
import { StatusTag, SlaChip, fmtDateTime } from "./shared";

const PLAN_COLORS = { starter: "blue", professional: "purple" };

const Stat = ({ label, value, tone, onClick, active }) => (
  <div onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onClick?.()}
    style={{ flex: 1, minWidth: 150, padding: "12px 16px", background: "var(--background-tertiary)", borderRadius: 6, cursor: "pointer",
      border: `1px solid ${active ? "var(--primary)" : "transparent"}` }}>
    <div style={{ fontSize: 22, fontWeight: 700, color: tone || "inherit" }}>{value}</div>
    <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 2 }}>{label}</div>
  </div>
);

const Applications = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState("needs_review");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, counts: {} });
  const [loading, setLoading] = useState(false);
  const req = useRef(0);

  const load = useCallback(async (status, q, p) => {
    const mine = ++req.current;
    setLoading(true);
    try {
      const res = await prodeskGetApplications({ status, search: q, page: p, limit: 15 });
      if (mine !== req.current) return;       // an older answer arriving late
      setRows(res?.data || []);
      setMeta(res?.meta || { total: 0, counts: {} });
    } catch (e) {
      if (mine === req.current) message.error(e?.message || "Could not load applications");
    } finally {
      if (mine === req.current) setLoading(false);
    }
  }, []);

  useEffect(() => { load(tab, search, page); /* eslint-disable-next-line */ }, [tab, page]);
  const debounced = useCallback(debounce((q) => { setPage(1); load(tab, q, 1); }, 450), [tab, load]);
  useEffect(() => () => debounced.cancel(), [debounced]);

  const c = meta.counts || {};
  const tabs = [
    { value: "needs_review", label: <>Needs review <Badge count={c.needs_review || 0} showZero color="#1677ff" style={{ marginLeft: 6 }} /></> },
    { value: "changes_needed", label: <>Changes needed <Badge count={c.changes_needed || 0} showZero color="#fa8c16" style={{ marginLeft: 6 }} /></> },
    { value: "approved", label: <>Payout pending <Badge count={c.approved || 0} showZero color="#52c41a" style={{ marginLeft: 6 }} /></> },
    { value: "live", label: "Live" }, { value: "rejected", label: "Rejected" }, { value: "closed", label: "Closed" },
    { value: "draft", label: "Drafts" }, { value: "all", label: "All" },
  ];

  const columns = [
    { title: "Ticket", dataIndex: "ticket_no", width: 130, render: (t) => <b>{t || "—"}</b> },
    { title: "Applicant", key: "who", render: (_, r) => (
        <div><div style={{ fontWeight: 600 }}>{r.name}</div><div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{r.email}</div></div>) },
    { title: "Type", dataIndex: "professional_type_label", render: (v) => v || "—" },
    { title: "City", dataIndex: "city", render: (v) => v || "—" },
    { title: "Plan", dataIndex: "plan", width: 110, render: (p) => (p ? <Tag color={PLAN_COLORS[p] || "default"}>{p}</Tag> : "—") },
    { title: "Status", key: "status", width: 190, render: (_, r) => <StatusTag status={r.status} /> },
    { title: "Time limit", key: "sla", width: 130, render: (_, r) => (r.sla ? <SlaChip sla={r.sla} /> : <span style={{ color: "var(--text-tertiary)" }}>—</span>) },
    { title: "Sent", key: "sent", width: 170, render: (_, r) => (
        <div><div style={{ fontSize: 13 }}>{fmtDateTime(r.submitted_at)}</div>{r.revision_no > 1 && <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>sent {r.revision_no} times</div>}</div>) },
    { title: "Reviewer", dataIndex: "reviewer", width: 130, render: (v) => v || <span style={{ color: "var(--text-tertiary)" }}>Nobody yet</span> },
    { title: "", key: "open", width: 60, render: () => <ArrowRightOutlined style={{ color: "var(--text-tertiary)" }} /> },
  ];

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Therapy Platform applications</h1>
          <p style={{ margin: 0, color: "var(--text-tertiary)", fontSize: 13 }}>Every therapist is checked before clients can see them. We reply within 2 working days.</p>
        </div>
        <Button icon={<ReloadOutlined />} onClick={() => load(tab, search, page)}>Refresh</Button>
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <Stat label="Needs review" value={c.needs_review || 0} tone="#1677ff" onClick={() => { setTab("needs_review"); setPage(1); }} active={tab === "needs_review"} />
        <Stat label="Late (past the time limit)" value={c.overdue || 0} tone={c.overdue ? "#ff4d4f" : undefined} onClick={() => { setTab("needs_review"); setPage(1); }} />
        <Stat label="Waiting for the therapist" value={c.changes_needed || 0} tone="#fa8c16" onClick={() => { setTab("changes_needed"); setPage(1); }} active={tab === "changes_needed"} />
        <Stat label="Approved, payout pending" value={c.approved || 0} tone="#52c41a" onClick={() => { setTab("approved"); setPage(1); }} active={tab === "approved"} />
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <Segmented options={tabs} value={tab} onChange={(v) => { setTab(v); setPage(1); }} />
        <Input placeholder="Search ticket, name, email, phone" prefix={<SearchOutlined />} allowClear value={search} style={{ width: 280 }}
          onChange={(e) => { setSearch(e.target.value); debounced(e.target.value); }} onPressEnter={() => { debounced.cancel(); setPage(1); load(tab, search, 1); }} />
      </div>

      <Table rowKey="id" columns={columns} dataSource={rows} loading={loading} size="middle" scroll={{ x: 1100 }}
        locale={{ emptyText: <Empty description={tab === "needs_review" ? "Nothing is waiting for review. Nice." : "No applications here"} /> }}
        pagination={{ current: page, pageSize: 15, total: meta.total, showSizeChanger: false, showTotal: (t) => `${t} application${t === 1 ? "" : "s"}`, onChange: (p) => setPage(p) }}
        onRow={(r) => ({ onClick: () => navigate(`/applications/${r.id}`), style: { cursor: "pointer" }, "data-testid": `row-${r.id}` })} />
    </div>
  );
};

export default Applications;
