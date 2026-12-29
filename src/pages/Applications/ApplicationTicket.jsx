import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Row, Col, Button, Tag, Alert, Spin, Modal, Input, Select, Checkbox, Tabs, Timeline, Collapse, Tooltip, message, Space, Switch } from "antd";
import {
  ArrowLeftOutlined, CheckCircleFilled, CloseCircleFilled, ExclamationCircleFilled, FileTextOutlined, EyeOutlined, LinkOutlined,
  CheckOutlined, FlagOutlined, UserOutlined, SwapOutlined,
} from "@ant-design/icons";
import {
  prodeskGetApplication, prodeskStartApplicationReview, prodeskSaveApplicationCheck, prodeskAddApplicationNote,
  prodeskGetApplicationDocumentLink, prodeskDecideApplication,
} from "../../services/api";
import { StatusTag, SlaChip, fmtDateTime, fmtDate } from "./shared";

const { TextArea } = Input;
const GREEN = "#52c41a"; const RED = "#ff4d4f"; const AMBER = "#fa8c16";

const Panel = ({ title, extra, children, testid }) => (
  <div data-testid={testid} style={{ background: "var(--background-tertiary)", borderRadius: 6, padding: "16px 18px", marginBottom: 16 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
      <div style={{ fontWeight: 600, fontSize: 12, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{title}</div>
      {extra}
    </div>
    {children}
  </div>
);
const Fact = ({ label, children }) => (
  <div style={{ display: "flex", gap: 12, padding: "7px 0", borderBottom: "1px solid var(--border-light, var(--border-primary))" }}>
    <span style={{ width: 150, flexShrink: 0, color: "var(--text-tertiary)", fontSize: 13 }}>{label}</span>
    <span style={{ fontSize: 13, fontWeight: 500, minWidth: 0, wordBreak: "break-word" }}>{children || "—"}</span>
  </div>
);
const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// One uploaded file: "Open" (new tab) or "Preview" here. Every opening is written to the history, so nothing loads by itself.
const DocCard = ({ doc, label }) => {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  const [broken, setBroken] = useState(false);
  const isImage = /^image\//.test(doc.mime_type);
  const link = async () => {
    const res = await prodeskGetApplicationDocumentLink(doc.id);
    if (!res?.status) throw new Error(res?.message || "Could not open the file");
    return res.data.url;
  };
  const open = async () => {
    const w = window.open("", "_blank"); setBusy(true);
    try { const url = await link(); if (w) w.location.href = url; } catch (e) { w?.close(); message.error(e.message); } finally { setBusy(false); }
  };
  const show = async () => {
    if (preview) { setBroken(false); return setPreview(""); }
    setBusy(true);
    try { setPreview(await link()); } catch (e) { message.error(e.message); } finally { setBusy(false); }
  };
  return (
    <div data-testid={`doc-${doc.id}`} style={{ border: "1px solid var(--border-primary)", borderRadius: 6, padding: 10, marginTop: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <FileTextOutlined style={{ fontSize: 18, color: "var(--text-tertiary)" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{label}{doc.gov_id_type ? ` (${doc.gov_id_type.toUpperCase()})` : ""}</div>
          <div style={{ fontSize: 12, color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{doc.file_name} · {fmtSize(doc.size_bytes)}</div>
        </div>
        {isImage && <Button size="small" icon={<EyeOutlined />} loading={busy} onClick={show} data-testid={`preview-${doc.id}`}>{preview ? "Hide" : "Preview"}</Button>}
        <Button size="small" icon={<LinkOutlined />} loading={busy && !isImage} onClick={open} data-testid={`open-${doc.id}`}>Open</Button>
      </div>
      {preview && !broken && <img src={preview} alt={label} onError={() => setBroken(true)} style={{ marginTop: 10, maxWidth: "100%", maxHeight: 420, borderRadius: 4, display: "block" }} />}
      {preview && broken && <div style={{ marginTop: 10, fontSize: 12, color: AMBER }} data-testid={`preview-failed-${doc.id}`}>This image could not be shown. It may be damaged or not a real image, which is itself worth noting. Use "Open" to try the file directly.</div>}
    </div>
  );
};

const CheckRow = ({ check, hints, disabled, onSave }) => {
  const [flagging, setFlagging] = useState(false);
  const [note, setNote] = useState(check.note || "");
  const [saving, setSaving] = useState(false);
  useEffect(() => { setNote(check.note || ""); setFlagging(false); }, [check.result, check.note]);
  const save = async (result, n = "") => { setSaving(true); try { await onSave(check.key, result, n); } finally { setSaving(false); } };
  const icon = check.result === "pass" ? <CheckCircleFilled style={{ color: GREEN }} /> : check.result === "flag" ? <CloseCircleFilled style={{ color: RED }} /> : <span style={{ width: 14, height: 14, borderRadius: "50%", border: "1.5px solid var(--text-tertiary)", display: "inline-block" }} />;
  return (
    <div data-testid={`check-${check.key}`} data-result={check.result || "none"} style={{ padding: "12px 0", borderBottom: "1px solid var(--border-light, var(--border-primary))" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <div style={{ paddingTop: 3 }}>{icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>{check.title}</div>
          <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{check.question}</div>
        </div>
        {!disabled && (
          <Space size={6}>
            <Button size="small" data-testid={`pass-${check.key}`} loading={saving} type={check.result === "pass" ? "primary" : "default"} icon={<CheckOutlined />}
              style={check.result === "pass" ? { background: GREEN, borderColor: GREEN } : undefined} onClick={() => save("pass")}>Pass</Button>
            <Button size="small" data-testid={`flag-${check.key}`} danger type={check.result === "flag" ? "primary" : "default"} icon={<FlagOutlined />} onClick={() => setFlagging(true)}>Flag</Button>
          </Space>
        )}
      </div>

      {hints.length > 0 && (
        <div style={{ marginTop: 8, marginLeft: 24 }}>
          {hints.map((h, i) => (
            <div key={i} style={{ fontSize: 12, color: h.ok ? "var(--text-secondary)" : AMBER, display: "flex", gap: 6, alignItems: "flex-start", marginTop: 2 }}>
              {h.ok ? <CheckCircleFilled style={{ color: GREEN, marginTop: 3 }} /> : <ExclamationCircleFilled style={{ marginTop: 3 }} />}<span>{h.text}</span>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginLeft: 24 }}>
        <Collapse ghost size="small" items={[{ key: "g", label: <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>What to look for</span>,
          children: (
            <div style={{ fontSize: 12 }}>
              <ul style={{ margin: "0 0 8px", paddingLeft: 18 }}>{check.verify.map((v) => <li key={v}>{v}</li>)}</ul>
              <div style={{ background: "rgba(250,140,22,0.08)", border: "1px solid rgba(250,140,22,0.3)", borderRadius: 4, padding: "6px 10px" }}>
                <div style={{ fontWeight: 600, color: AMBER, fontSize: 11, letterSpacing: "0.05em", textTransform: "uppercase" }}>Red flags</div>
                <ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{check.red_flags.map((v) => <li key={v}>{v}</li>)}</ul>
              </div>
            </div>) }]} />
      </div>

      {check.result === "flag" && !flagging && (
        <div style={{ marginLeft: 24, marginTop: 4, fontSize: 12, color: RED }} data-testid={`flag-note-${check.key}`}>Flagged: {check.note}</div>
      )}
      {flagging && (
        <div style={{ marginLeft: 24, marginTop: 8 }}>
          <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is wrong? The next person will see this." data-testid={`flag-input-${check.key}`} />
          <Space style={{ marginTop: 6 }}>
            <Button size="small" danger type="primary" loading={saving} disabled={note.trim().length < 3} onClick={() => save("flag", note)} data-testid={`flag-save-${check.key}`}>Save flag</Button>
            <Button size="small" onClick={() => setFlagging(false)}>Cancel</Button>
          </Space>
        </div>
      )}
      {check.checked_at && !flagging && (
        <div style={{ marginLeft: 24, marginTop: 4, fontSize: 11, color: "var(--text-tertiary)" }}>
          {check.checked_by} · {fmtDateTime(check.checked_at)}{!disabled && <> · <a onClick={() => save(null)} data-testid={`clear-${check.key}`}>clear</a></>}
        </div>
      )}
    </div>
  );
};

const EVENT_LABEL = {
  started: "Applicant started the form", reopened: "Applicant reopened it", submitted: "Applicant submitted", resubmitted: "Applicant sent the changes",
  in_review: "Opened for review", assigned: "Review assigned", check_saved: "Check saved", document_viewed: "Opened a document",
  changes_requested: "Asked for changes", approved: "Approved", rejected: "Rejected", barred: "Barred from applying again", closed: "Closed", live: "Went live",
};
const EVENT_COLOR = { approved: "green", live: "green", rejected: "red", barred: "red", changes_requested: "orange", submitted: "blue", resubmitted: "blue", closed: "gray" };

const ApplicationTicket = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noteText, setNoteText] = useState("");
  const [noteBusy, setNoteBusy] = useState(false);
  const [modal, setModal] = useState(null);          // 'approve' | 'changes' | 'reject' | 'close'
  const [mText, setMText] = useState("");
  const [mMonths, setMMonths] = useState(6);
  const [mBar, setMBar] = useState(false);
  const [mBusy, setMBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);       // history: every check saved and document opened

  const load = useCallback(async () => {
    try {
      let res = await prodeskGetApplication(id);
      if (res?.data?.application?.status === "submitted") res = await prodeskStartApplicationReview(id);   // opening it = "in review"
      setD(res.data); setError("");
    } catch (e) { setError(e?.message || "Could not load this application"); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { setLoading(true); load(); }, [load]);

  if (loading) return <div style={{ textAlign: "center", padding: 80 }}><Spin size="large" /></div>;
  if (error || !d) return <div><Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/applications")}>Back to applications</Button><Alert style={{ marginTop: 16 }} type="error" message={error || "Not found"} /></div>;

  const { application: app, therapist, form_data: f, documents, agreements, checks, hints, notes, events, duplicates, sla } = d;
  const p = f.profile, q = f.qualifications, pr = f.practice, opts = d.options;
  const docsOf = (k) => documents.filter((x) => x.kind === k);
  const checkedCount = checks.filter((c) => c.result).length;
  const label = (list, v, key = "value") => (list.find((x) => x[key] === v) || {}).label || v;
  const typeLabel = d.professional_type_label;
  const editable = d.can_decide;

  const saveCheck = async (check_key, result, note) => {
    try { const res = await prodeskSaveApplicationCheck({ application_id: app.id, check_key, result, note }); setD(res.data); }
    catch (e) { message.error(e?.message || "Could not save the check"); }
  };
  const addNote = async () => {
    setNoteBusy(true);
    try { const res = await prodeskAddApplicationNote(app.id, noteText); setD(res.data); setNoteText(""); }
    catch (e) { message.error(e?.message || "Could not add the note"); } finally { setNoteBusy(false); }
  };
  const take = async () => { try { const res = await prodeskStartApplicationReview(app.id, true); setD(res.data); message.success("This review is now yours"); } catch (e) { message.error(e?.message || "Failed"); } };

  const openModal = (m) => {
    setModal(m); setMBar(false); setMMonths(6);
    if (m === "changes") setMText(checks.filter((c) => c.result === "flag" && c.note).map((c) => c.note).join("\n"));
    else if (m === "reject") setMText(checks.filter((c) => c.result === "flag" && c.note).map((c) => c.note).join("\n"));
    else setMText("");
  };
  const submitDecision = async () => {
    setMBusy(true);
    try {
      const res = await prodeskDecideApplication({ application_id: app.id, decision: modal, note: mText, reapply_months: mMonths, bar: mBar });
      setD(res.data); setModal(null);
      message.success({ approve: res.data.application.status === "live" ? "Approved. Their payout account is already active, so they are live now." : "Approved. The therapist has been told.", changes: "Sent back to the therapist with your note.", reject: "Rejected. The therapist has been told by email.", close: "Application closed." }[modal]);
    } catch (e) { message.error(e?.message || "Could not save the decision"); } finally { setMBusy(false); }
  };

  const MODAL = {
    approve: { title: "Approve this application?", ok: "Approve", okType: "primary", body: "The therapist gets an email (and WhatsApp once it is switched on) with the link to set up their payout account. Their profile goes live once that account is active." },
    changes: { title: "Ask for changes", ok: "Send to the therapist", okType: "primary", label: "What exactly should they fix? They will see this word for word.",
      help: 'Always say exactly what to fix, for example: "Please upload a clear photo of your degree certificate. Everything else looks good." Never just "documents unclear".', min: 10 },
    reject: { title: "Reject this application", ok: "Reject", okType: "primary", danger: true, label: "Reason (the therapist will read this)",
      help: 'Be kind and clear. Never accuse; say what we could not verify. For example: "We could not verify your RCI registration number, so we cannot list you as a clinical psychologist."', min: 10 },
    close: { title: "Close this application", ok: "Close it", okType: "default", label: "Why is it closed?", help: "For example a duplicate: keep the newest ticket and close the older one with a note. The therapist is not emailed and does not see this note.", min: 3 },
  }[modal || "approve"];

  return (
    <div data-testid="ticket-page" data-status={app.status}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/applications")} style={{ marginBottom: 12 }}>All applications</Button>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }} data-testid="ticket-no">{app.ticket_no || `Application #${app.id}`}</h1>
            <span data-testid="ticket-status"><StatusTag status={app.status} /></span>
            <SlaChip sla={sla} />
            {app.revision_no > 1 && <Tag color="purple">Sent {app.revision_no} times</Tag>}
            {app.is_barred && <Tag color="red">Barred</Tag>}
          </div>
          <div style={{ marginTop: 4, color: "var(--text-secondary)", fontSize: 14 }}>
            <b>{p.full_name || therapist.name}</b> · {therapist.email}{therapist.phone ? ` · ${therapist.phone}` : ""}
          </div>
          <div style={{ marginTop: 2, color: "var(--text-tertiary)", fontSize: 12 }}>
            Sent {fmtDateTime(app.submitted_at)} · Reviewer: {app.reviewer || "nobody yet"}
            {editable && app.reviewer_id && !app.reviewer_is_me && <> · <a onClick={take} data-testid="take-over"><SwapOutlined /> Take over</a></>}
          </div>
        </div>
      </div>

      {duplicates.length > 0 && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }} data-testid="duplicates"
          message="This person may have applied twice"
          description={<>Keep the newest ticket and close the older one with a note. {duplicates.map((x) => <div key={x.id}><a onClick={() => navigate(`/applications/${x.id}`)}>{x.ticket_no || `#${x.id}`}</a> · {x.name} · {x.email} · {x.status}</div>)}</>} />
      )}

      <Row gutter={20}>
        {/* ── Their answers, next to their documents ───────────────── */}
        <Col xs={24} xl={14}>
          <Panel title="Profile" testid="panel-profile">
            <Fact label="Full name">{p.full_name}{therapist.name !== p.full_name && <span style={{ color: "var(--text-tertiary)", fontWeight: 400 }}> (account: {therapist.name})</span>}</Fact>
            <Fact label="Title">{p.designation}</Fact>
            <Fact label="Gender">{p.gender}</Fact>
            <Fact label="Languages">{(p.languages || []).join(", ")}</Fact>
            <Fact label="City">{p.city}</Fact>
            <Fact label="Bio"><span style={{ fontWeight: 400, whiteSpace: "pre-wrap" }}>{p.bio}</span></Fact>
            {docsOf("photo").map((x) => <DocCard key={x.id} doc={x} label="Profile photo" />)}
          </Panel>

          <Panel title="Qualifications" testid="panel-quals">
            <Fact label="Professional type">{typeLabel}</Fact>
            <Fact label="Highest degree">{[q.highest_degree, q.degree_university, q.degree_year].filter(Boolean).join(", ")}</Fact>
            <Fact label="Registration">{q.registration_number ? `${q.registration_number}${q.registration_council ? ` (${q.registration_council})` : ""}` : null}
              {d.register && <> · <a href={d.register.url} target="_blank" rel="noreferrer" data-testid="register-link">Look it up <LinkOutlined /></a></>}</Fact>
            <Fact label="Experience">{q.years_experience != null ? `${q.years_experience} years` : null}</Fact>
            <Fact label="ID type">{q.gov_id_type ? label(opts.gov_id_types, q.gov_id_type) : null}</Fact>
            {docsOf("gov_id").map((x) => <DocCard key={x.id} doc={x} label="Government ID" />)}
            {docsOf("degree").map((x) => <DocCard key={x.id} doc={x} label="Degree certificate" />)}
            {docsOf("registration").map((x) => <DocCard key={x.id} doc={x} label="Registration certificate" />)}
            {docsOf("training").map((x) => <DocCard key={x.id} doc={x} label="Training certificate" />)}
          </Panel>

          <Panel title="Practice details" testid="panel-practice">
            <Fact label="Concerns">{(pr.concerns || []).map((c) => <Tag key={c} style={{ marginBottom: 4 }}>{c}</Tag>)}</Fact>
            <Fact label="Sees">{(pr.client_types || []).map((c) => label(opts.client_types, c)).join(", ")}</Fact>
            <Fact label="Session type">{(pr.session_modes || []).map((c) => label(opts.session_modes, c)).join(", ")}</Fact>
            {(pr.session_modes || []).includes("in_person") && <Fact label="In-person area">{pr.in_person_area}</Fact>}
            <Fact label="Fee and length">{pr.fee ? `₹${pr.fee} for ${pr.session_minutes} minutes` : null}</Fact>
            <Fact label="Free cancellation">{pr.free_cancel_hours ? `${pr.free_cancel_hours} hours before` : null}</Fact>
          </Panel>

          <Panel title="Agreements" testid="panel-agreements">
            {agreements.map((a) => (
              <div key={a.key} style={{ display: "flex", gap: 10, padding: "7px 0", borderBottom: "1px solid var(--border-light, var(--border-primary))", fontSize: 13 }}>
                {a.accepted ? <CheckCircleFilled style={{ color: GREEN, marginTop: 3 }} /> : <CloseCircleFilled style={{ color: RED, marginTop: 3 }} />}
                <div style={{ flex: 1 }}><b>{a.title}</b>{a.key === "plan" && app.plan ? ` · ${app.plan === "professional" ? "Professional" : "Starter"}` : ""}
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{a.accepted ? `Ticked ${fmtDateTime(a.accepted_at)} · version ${a.accepted_version}${a.ip_address ? ` · ${a.ip_address}` : ""}` : "Not ticked"}</div></div>
              </div>
            ))}
            <Fact label="Signed as">{app.signature_name}{app.signed_at ? <span style={{ color: "var(--text-tertiary)", fontWeight: 400 }}> · {fmtDateTime(app.signed_at)}</span> : null}</Fact>
          </Panel>
        </Col>

        {/* ── Checks, decision, notes ───────────────────────────────── */}
        <Col xs={24} xl={10}>
          <div style={{ position: "sticky", top: 12 }}>
            <Panel title={`The four checks · ${checkedCount} of 4`} testid="panel-checks"
              extra={d.register && <a href={d.register.url} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>{d.register.label} <LinkOutlined /></a>}>
              {checks.map((c) => <CheckRow key={c.key} check={c} hints={hints.filter((h) => h.check === c.key)} disabled={!editable} onSave={saveCheck} />)}
            </Panel>

            <Panel title="Decision" testid="panel-decision">
              {editable ? (
                <>
                  <Space direction="vertical" style={{ width: "100%" }} size={8}>
                    <Tooltip title={!d.all_checked ? "Tick all four checks first" : !d.all_passed ? "A check is flagged. Ask for changes or reject." : ""}>
                      <Button block type="primary" size="large" disabled={!d.all_passed} onClick={() => openModal("approve")} data-testid="decide-approve" style={d.all_passed ? { background: GREEN, borderColor: GREEN } : undefined}>Approve</Button>
                    </Tooltip>
                    <Button block size="large" disabled={!d.all_checked} onClick={() => openModal("changes")} data-testid="decide-changes">Ask for changes</Button>
                    <Button block danger size="large" disabled={!d.all_checked} onClick={() => openModal("reject")} data-testid="decide-reject">Reject</Button>
                  </Space>
                  <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 10 }}>
                    {d.all_checked ? "Most problems can be fixed, so ask for changes first. Reject only when someone is not qualified or the documents are fake." : "The buttons unlock once every check is ticked (pass or flag)."}
                  </div>
                  <div style={{ marginTop: 8 }}><a style={{ fontSize: 12 }} onClick={() => openModal("close")} data-testid="decide-close">Close without a decision (duplicate)…</a></div>
                </>
              ) : (
                <div data-testid="outcome">
                  <StatusTag status={app.status} />
                  {app.decided_at && <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 6 }}>Decided {fmtDateTime(app.decided_at)}</div>}
                  {app.decision_note && <div style={{ marginTop: 8, fontSize: 13, whiteSpace: "pre-wrap" }}>{app.decision_note}</div>}
                  {app.status === "rejected" && <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 6 }}>{app.is_barred ? "Never allowed to apply again." : app.reapply_after ? `Can apply again from ${fmtDate(app.reapply_after)}.` : ""}</div>}
                  {app.status === "changes_needed" && <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 6 }}>Waiting for the therapist. A reminder goes after 7 days; it closes after 14.</div>}
                  {app.status === "approved" && <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 6 }}>Waiting for the payout account to become active.</div>}
                  {app.status === "live" && <div style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 6 }}>Live. Their payout account is active and clients can book with their profile link.</div>}
                </div>
              )}
            </Panel>

            <Panel title="Notes and history" testid="panel-history">
              <Tabs size="small" items={[
                { key: "notes", label: `Notes (${notes.length})`, children: (
                  <div>
                    <TextArea rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Internal note. The therapist never sees it." data-testid="note-input" />
                    <Button size="small" type="primary" style={{ marginTop: 6 }} loading={noteBusy} disabled={!noteText.trim()} onClick={addNote} data-testid="note-add">Add note</Button>
                    <div style={{ marginTop: 12 }}>
                      {notes.length === 0 && <div style={{ color: "var(--text-tertiary)", fontSize: 12 }}>No notes yet.</div>}
                      {notes.map((n) => (
                        <div key={n.id} data-testid="note-item" style={{ padding: "8px 0", borderBottom: "1px solid var(--border-light, var(--border-primary))" }}>
                          <div style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{n.note}</div>
                          <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}><UserOutlined /> {n.by} · {fmtDateTime(n.created_at)}</div>
                        </div>
                      ))}
                    </div>
                  </div>) },
                { key: "history", label: "History", children: (
                  <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--text-tertiary)" }}>
                    <Switch size="small" checked={showAll} onChange={setShowAll} data-testid="history-all" /> Show every action (checks saved, documents opened)
                  </div>
                  <Timeline style={{ marginTop: 12 }} data-testid="history"
                    items={events.filter((e) => showAll || !["check_saved", "document_viewed"].includes(e.event)).map((e) => ({ color: EVENT_COLOR[e.event] || "blue", children: (
                      <div style={{ fontSize: 13 }}>
                        <b>{EVENT_LABEL[e.event] || e.event}</b>
                        {e.note && <div style={{ fontSize: 12, color: "var(--text-secondary)", whiteSpace: "pre-wrap" }}>{e.note}</div>}
                        <div style={{ fontSize: 11, color: "var(--text-tertiary)" }}>{e.by} · {fmtDateTime(e.created_at)}</div>
                      </div>) }))} />
                  </div>) },
              ]} />
            </Panel>
          </div>
        </Col>
      </Row>

      <Modal open={!!modal} title={MODAL.title} onCancel={() => setModal(null)} destroyOnClose width={560}
        okText={MODAL.ok} okButtonProps={{ danger: !!MODAL.danger, loading: mBusy, disabled: modal !== "approve" && mText.trim().length < (MODAL.min || 0), "data-testid": "modal-confirm" }}
        onOk={submitDecision}>
        {modal === "approve" ? <p>{MODAL.body}</p> : (
          <div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>{MODAL.label}</div>
            <TextArea rows={5} value={mText} onChange={(e) => setMText(e.target.value)} data-testid="modal-note" />
            <div style={{ fontSize: 12, color: "var(--text-tertiary)", margin: "6px 0 12px" }}>{MODAL.help}</div>
            {modal === "reject" && (
              <div>
                <div style={{ marginBottom: 8 }}>
                  <span style={{ marginRight: 8 }}>They can apply again after</span>
                  <Select value={mMonths} onChange={setMMonths} disabled={mBar} style={{ width: 130 }} data-testid="modal-months"
                    options={[3, 6, 12, 24].map((m) => ({ value: m, label: `${m} months` }))} />
                </div>
                <Checkbox checked={mBar} onChange={(e) => setMBar(e.target.checked)} data-testid="modal-bar">
                  Fake documents: never allow this person to apply again
                </Checkbox>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ApplicationTicket;
