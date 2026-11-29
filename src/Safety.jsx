import { useEffect, useState } from "react";
import { api, ago } from "./api"; import { Icon, Modal } from "./ui"; import { useT } from "./i18n";
const catName = (t, c) => t("cat_" + c);

/* ---------- receiver: a blocked attempt, with view / trust / report ---------- */
export function NoticeCard({ n, refresh, toast, onReport, compact }) {
  const { t } = useT(), [items, setItems] = useState(null), [busy, setBusy] = useState(false);
  const act = async (action, msg) => { setBusy(true); try { await api(`safety/notices/${n.id}/action`, { body: { action } }); if (msg) toast(msg); await refresh(); } catch (x) { toast(x.message, "warn"); } finally { setBusy(false); } };
  const view = async () => { try { setItems((await api(`safety/notices/${n.id}/view`, { method: "POST", body: {} })).items); } catch (x) { toast(x.message, "warn"); } };
  if (["approved", "reported", "left"].includes(n.state)) {
    const [ic, txt] = n.state === "approved" ? ["check", t("approved", { name: n.sender_name })] : n.state === "reported" ? ["flag", t("reportedT") + ": " + n.sender_name] : ["shield", t("leftT") + ": " + n.sender_name];
    return <div className="notice compact"><span className={"shieldic" + (n.state === "reported" ? " red" : "")}><Icon n={ic} s={16} /></span><span>{txt}</span></div>;
  }
  return (
    <div className="notice" role="group" aria-label={t("notice")}>
      <div className="nhead"><span className="shieldic red"><Icon n="shield" s={18} /></span>{t("notice")}<span className="sp" /><small className="muted">{ago(n.ts)}</small></div>
      <div><b>{t("noticeBody", { name: n.sender_name })}</b></div>
      <div className="chips"><span className="tag">{catName(t, n.category)}</span>{n.media !== "text" && <span className="tag blue">{n.media === "voice" ? t("voicenote") : n.media === "video" ? t("video1") : t("photo1")}</span>}{n.count > 1 && <span className="tag warn">{t("times", { n: n.count })}</span>}</div>
      {n.pattern && <div className="warnbox">{t("pattern")}</div>}
      <small className="muted">{t("notDelivered")}</small>
      {items ? <div className="warnbox"><small>{t("contentWarning")}</small>{items.map((i, k) => <div key={k}>{i.text && <div className="big">{i.text}</div>}{i.transcript && <div className="big">🎙 {i.transcript}</div>}{i.b64 && i.kind === "image" && <img alt="" style={{ maxWidth: "100%", borderRadius: 10, marginTop: 6 }} src={`data:${i.mime};base64,${i.b64}`} />}</div>)}<button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setItems(null)}>{t("hide")}</button></div>
        : <button className="btn ghost" onClick={view}><Icon n="eye" s={18} />{t("viewSent")}</button>}
      {!compact && <div className="stack" style={{ gap: 8 }}>
        <b style={{ fontSize: 14 }}>{t("trustQ", { name: n.sender_name })}</b>
        <button className="btn ok block" disabled={busy} onClick={() => act("approve", t("approved", { name: n.sender_name }))}><Icon n="check" s={18} />{t("trust", { name: n.sender_name })}</button>
        <button className="btn danger block" disabled={busy} onClick={() => onReport(n)}><Icon n="flag" s={18} />{t("unsafe")}</button>
        <div className="row"><button className="btn ghost sm grow" disabled={busy} onClick={() => act("leave")}>{t("leave")}</button><button className="btn ghost sm grow" disabled={busy} onClick={() => act("wrong_flag", t("saved"))}>{t("wrong")}</button></div>
      </div>}
    </div>
  );
}

/* ---------- receiver: report dialog (consent is required) ---------- */
export function ReportModal({ n, onClose, onDone, toast }) {
  const { t } = useT(), [note, setNote] = useState(""), [ok, setOk] = useState(false), [done, setDone] = useState(null), [busy, setBusy] = useState(false);
  async function send() { setBusy(true); try { const r = await api("safety/report", { body: { notice_id: n.id, note, consent: true } }); setDone(r); onDone && onDone(); } catch (x) { toast(x.message, "warn"); } finally { setBusy(false); } }
  return (
    <Modal onClose={onClose}>
      {done ? <>
        <span className="shieldic big-ic" style={{ background: "var(--ok-soft)", color: "var(--ok)", width: 52, height: 52 }}><Icon n="check" s={28} /></span>
        <h3>{t("reportSent")}</h3><div className="steps"><div className="stp done"><i><Icon n="check" s={13} /></i>{t("st_submitted")} · {done.ref}</div><div className="stp"><i />{t("st_under_review")}</div><div className="stp"><i />{t("st_referred")}</div></div>
        <p className="muted">{t("reportBlocked", { name: n.sender_name })}</p><button className="btn" onClick={onClose}>{t("done")}</button></>
        : <>
        <h3>{t("reportTitle", { name: n.sender_name })}</h3>
        <label>{t("reportNote")}<textarea rows="3" maxLength="1000" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label className="row" style={{ alignItems: "flex-start", fontWeight: 500 }}><input type="checkbox" style={{ width: 20, marginTop: 3 }} checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>{t("consent")}</span></label>
        <div className="row"><span className="sp" /><button className="btn ghost" onClick={onClose}>{t("cancel")}</button><button className="btn danger" disabled={!ok || busy} onClick={send}>{t("sendReport")}</button></div></>}
    </Modal>
  );
}

/* ---------- sender: message blocked / soft warning ---------- */
export function BlockedSheet({ b, onEdit, onCancel, goSafety }) {
  const { t } = useT(), [help, setHelp] = useState(false), w = b.warning || {}, st = b.standing || {}, flagged = ["suspect", "reported", "referred"].includes(st.status);
  return (
    <div className="sheet-back" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="sheet" role="alertdialog" aria-label={w.title || t("notSent")}>
        <div className="grab" /><span className="shieldic red big-ic"><Icon n="shield" s={28} /></span>
        <h3>{w.title || t("notSent")}</h3><span className="tag">{catName(t, b.category)}</span>
        <p style={{ color: "var(--text)" }}>{w.message}</p><p>{w.tone}</p><p><small>{w.legal}</small></p>
        {b.persisted && !flagged && <div className="warnbox">{t("attempt", { n: st.persisted || 1, m: st.threshold || 3 })}</div>}
        {flagged && <div className="warnbox">{t("flagged")} <a href="#" onClick={(e) => { e.preventDefault(); goSafety(); }}>{t("sc_standing")}</a></div>}
        {help && <div className="warnbox">{w.help || t("helpline")}</div>}
        <button className="btn block" onClick={onEdit}>{t("editMsg")}</button>
        <div className="row"><button className="btn ghost grow" onClick={() => { setHelp(true); b.onHelp && b.onHelp(); }}>{t("getHelp")}</button><button className="btn ghost grow" onClick={onCancel}>{t("cancel")}</button></div>
      </div>
    </div>
  );
}
export function WarnSheet({ w, onEdit, onSend }) {
  const { t } = useT();
  return (
    <div className="sheet-back"><div className="sheet" role="alertdialog"><div className="grab" /><span className="shieldic big-ic" style={{ background: "var(--warn-soft)", color: "var(--warn)", width: 52, height: 52 }}><Icon n="shield" s={28} /></span>
      <h3>{t("softTitle")}</h3><span className="tag warn">{catName(t, w.category)}</span><p style={{ color: "var(--text)" }}>{w.message}</p>
      <button className="btn block" onClick={onEdit}>{t("editMsg")}</button><button className="btn ghost block" onClick={onSend}>{t("sendAnyway")}</button></div></div>
  );
}

/* ---------- Safety centre ---------- */
const order = ["submitted", "under_review", "referred"], idx = (s) => (s === "referred" || s === "acknowledged" ? 2 : ["dismissed", "closed", "platform_action"].includes(s) ? 2 : ["triage", "needs_information", "under_review"].includes(s) ? 1 : 0);
export default function SafetyCentre({ notices, refresh, toast, onBlocksChanged }) {
  const { t } = useT(), [tab, setTab] = useState("notices"), [trust, setTrust] = useState([]), [reports, setReports] = useState([]), [stand, setStand] = useState(null), [rep, setRep] = useState(null), [note, setNote] = useState("");
  const load = async () => { try { const [a, b, c] = await Promise.all([api("safety/trust"), api("safety/reports"), api("safety/standing")]); setTrust(a); setReports(b); setStand(c); } catch (x) { toast(x.message, "warn"); } };
  useEffect(() => { load(); refresh(); }, []);
  const open = notices.filter((n) => ["new", "seen", "viewed"].includes(n.state)).length;
  async function revoke(id) { await api("safety/trust/revoke", { body: { sender_id: id } }); toast(t("saved")); load(); refresh(); }
  async function appeal() { try { await api("safety/appeal", { body: { note } }); toast(t("appealSent")); setNote(""); load(); } catch (x) { toast(x.message, "warn"); } }
  return (
    <div className="page">
      <h1 className="row"><span className="shieldic"><Icon n="shield" s={20} /></span>{t("safety")}</h1>
      <div className="tabs" role="tablist">{[["notices", t("sc_notices"), open], ["trusted", t("sc_trusted")], ["reports", t("sc_reports")], ["standing", t("sc_standing")]].map(([k, l, b]) => <button key={k} role="tab" className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}{b > 0 && <span className="badge red">{b}</span>}</button>)}</div>
      {tab === "notices" && <div className="stack">{notices.length ? notices.map((n) => <NoticeCard key={n.id} n={n} refresh={async () => { await refresh(); load(); }} toast={toast} onReport={setRep} />) : <p className="muted center">{t("none")}</p>}</div>}
      {tab === "trusted" && <div className="card stack">{trust.length ? trust.map((x) => <div className="srow" key={x.sender_id}><span className="shieldic" style={{ background: "var(--ok-soft)", color: "var(--ok)" }}><Icon n="check" s={18} /></span><div className="grow"><b>{x.sender_name}</b><div className="muted"><small>{t("since", { d: new Date(x.ts * 1000).toLocaleDateString() })}</small></div></div><button className="btn ghost sm" onClick={() => revoke(x.sender_id)}>{t("revoke")}</button></div>) : <p className="muted center">{t("none")}</p>}</div>}
      {tab === "reports" && <div className="stack">{reports.length ? reports.map((r) => { const i = idx(r.status); return <div className="card stack" key={r.ref}><div className="srow"><b className="grow">{r.ref} · {r.reported_name}</b><span className={"tag " + (r.status === "referred" ? "" : "blue")}>{t("st_" + r.status)}</span></div>
        <div className="steps">{order.map((s, k) => <div key={s} className={"stp " + (k < i || (k === i && i === 2) ? "done" : k === i ? "cur" : "")}><i>{(k < i || (k === i && i === 2)) && <Icon n="check" s={13} />}</i>{t("st_" + s)}</div>)}</div><small className="muted">{ago(r.updated)}</small></div>; }) : <p className="muted center">{t("none")}</p>}</div>}
      {tab === "standing" && stand && <div className="stack"><div className={"stand " + stand.status}><span className="shieldic big-ic" style={{ width: 52, height: 52 }}><Icon n="shield" s={26} /></span><div><b>{t("standingTitle")}</b><div>{t("s_" + stand.status)}</div></div></div>
        <div className="card row" style={{ gap: 30 }}><div><b style={{ fontSize: 26 }}>{stand.blocked}</b><div className="muted">{t("blockedN")}</div></div><div><b style={{ fontSize: 26 }}>{stand.persisted}</b><div className="muted">{t("persisted")} / {stand.threshold}</div></div></div>
        {["watch", "suspect", "reported"].includes(stand.status) && (stand.appeal_open ? <div className="warnbox">{t("appealSent")}</div> : <div className="card stack"><label>{t("appealNote")}<textarea rows="3" maxLength="1000" value={note} onChange={(e) => setNote(e.target.value)} /></label><button className="btn shield" onClick={appeal}>{t("appeal")}</button></div>)}</div>}
      {rep && <ReportModal n={rep} toast={toast} onClose={() => { setRep(null); load(); refresh(); }} onDone={() => { onBlocksChanged && onBlocksChanged(); refresh(); }} />}
    </div>
  );
}
