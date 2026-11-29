import { useEffect, useRef, useState } from "react";
import { api, upload, time, dmId } from "./api"; import { Avatar, Icon, Media } from "./ui"; import { useT } from "./i18n";
function Viewer({ items, me, ws, onClose }) {
  const { t } = useT(), [i, setI] = useState(0), [reply, setReply] = useState(""), s = items[i], timer = useRef();
  useEffect(() => { if (!s) return onClose(); api(`status/${s.id}/view`, { method: "POST", body: {} }).catch(() => {}); clearTimeout(timer.current); timer.current = setTimeout(() => setI((x) => x + 1), s.media && s.media.kind === "video" ? 90000 : 7000); return () => clearTimeout(timer.current); }, [i]);
  if (!s) return null;
  function send(e) { e.preventDefault(); if (!reply.trim()) return; ws.current.send(JSON.stringify({ type: "msg", conv: dmId(me, s.owner), text: "↩ " + t("status") + ": " + reply.trim() })); setReply(""); }
  return (<div className="status-viewer-back"><div className="status-viewer"><div className="row"><Avatar name={s.owner} size={36} /><div className="grow"><b>{s.owner}</b> <small>{time(s.ts)} · {i + 1}/{items.length}{s.owner === me ? ` · 👁 ${s.views}` : ""}</small></div><button className="iconbtn" onClick={onClose} aria-label={t("close")}><Icon n="x" /></button></div>
    <div className="status-content"><div className="status-media"><Media m={s.media} /></div>{s.text && <p className="status-caption">{s.text}</p>}</div>
    <div className="row"><button className="iconbtn" onClick={() => setI(Math.max(0, i - 1))}><Icon n="back" /></button><span className="sp" />{s.owner !== me && <form className="row grow" onSubmit={send}><input placeholder={t("reply")} value={reply} onChange={(e) => setReply(e.target.value)} /><button className="btn">{t("send")}</button></form>}<span className="sp" /><button className="iconbtn" style={{ transform: "scaleX(-1)" }} onClick={() => setI(i + 1)}><Icon n="back" /></button></div></div></div>);
}
export default function Status({ me, ws }) {
  const { t } = useT(), [list, setList] = useState([]), [text, setText] = useState(""), [file, setFile] = useState(null), [view, setView] = useState(null), fileRef = useRef();
  const load = () => api("statuses").then(setList);
  useEffect(() => { load(); }, []);
  async function post(e) { e.preventDefault(); if (!text.trim() && !file) return; try { const media = file ? await upload(file) : null; await api("status", { body: { text, media } }); setText(""); setFile(null); if (fileRef.current) fileRef.current.value = ""; await load(); } catch (x) { alert(x.message); } }
  const by = {}; list.forEach((s) => (by[s.owner] = by[s.owner] || []).push(s)); const mine = by[me] || [];
  return (<div><h1>{t("status")}</h1><form className="card composer-card" onSubmit={post}><b>{t("shareStatus")}</b><p className="muted" style={{ margin: 0 }}>{t("statusHelp")}</p><textarea rows="2" value={text} onChange={(e) => setText(e.target.value)} />
    <div className="row"><label className="btn ghost sm"><Icon n="image" s={16} />{t("photo")}<input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => setFile(e.target.files[0] || null)} /></label>{file && <small>{file.name}</small>}<span className="sp" /><button className="btn">{t("share")}</button></div></form>
    <div className="stories">{[me, ...Object.keys(by).filter((o) => o !== me)].map((o) => <button key={o} type="button" className="story" onClick={() => (by[o] || []).length && setView(o)}><Avatar name={o} size={62} ring={o === me ? ((by[o] || []).length ? "seen" : "") : by[o].some((x) => !x.seen) ? "ring" : "seen"} /><small className="ellipsis">{o === me ? t("yourStatus") : o}</small></button>)}</div>
    <div className="card"><div className="status-card" onClick={() => mine.length && setView(me)}><Avatar name={me} ring={mine.length ? "seen" : ""} /><div><b>{t("myStatus")}</b><div className="muted">{mine.length ? `${mine.length} · 👁 ${mine.reduce((a, s) => a + (s.views || 0), 0)}` : t("noUpd")}</div></div></div>
      {Object.keys(by).filter((o) => o !== me).map((o) => <div key={o} className="status-card" onClick={() => setView(o)}><Avatar name={o} ring={by[o].some((s) => !s.seen) ? "ring" : "seen"} /><div><b>{o}</b><div className="muted">{by[o].length} · {time(by[o][by[o].length - 1].ts)}</div></div></div>)}</div>
    {view && <Viewer items={by[view] || []} me={me} ws={ws} onClose={() => { setView(null); load(); }} />}</div>);
}
