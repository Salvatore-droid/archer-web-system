import { useEffect, useRef, useState } from "react";
import { api, upload, time, day, dmId } from "./api"; import { Avatar, nameColor, Icon, Media, Modal } from "./ui"; import { useT } from "./i18n";
import { NoticeCard, ReportModal, BlockedSheet, WarnSheet } from "./Safety";
const EMOJI = ["😀", "😂", "😅", "😊", "😍", "😘", "😎", "🤔", "😢", "😭", "😡", "👍", "🙏", "👏", "🔥", "🎉", "❤️", "💯", "🙌", "😴", "🤝", "🤗", "😇", "🥳"];
const pendingN = (ns, u) => ns.filter((n) => n.sender_id === u && ["new", "seen", "viewed"].includes(n.state)).length;

export default function Chats({ me, ws, online, subscribe, notices, refreshNotices, toast, safetyOn, goSafety }) {
  const { t, lang } = useT();
  const [convs, setConvs] = useState([]), [users, setUsers] = useState([]), [blocks, setBlocks] = useState([]), [active, setActive] = useState(null), [msgs, setMsgs] = useState([]), [typing, setTyping] = useState(false);
  const [reply, setReply] = useState(null), [text, setText] = useState(""), [file, setFile] = useState(null), [picker, setPicker] = useState(false), [group, setGroup] = useState(false), [qs, setQs] = useState(""), [pq, setPq] = useState("");
  const [sheet, setSheet] = useState(null), [emoji, setEmoji] = useState(false), [menu, setMenu] = useState(false), [light, setLight] = useState(null), [reportFor, setReportFor] = useState(null), [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(null), [recLang, setRecLang] = useState(lang === "sw" ? "sw-KE" : "en-KE");
  const [flt, setFlt] = useState("all"); const activeRef = useRef(null), endRef = useRef(), fileRef = useRef(), inRef = useRef(), tt = useRef(), lastTyping = useRef(0), draft = useRef(null);
  const mr = useRef(), chunks = useRef([]), sr = useRef(), timer = useRef(), cancelled = useRef(false); activeRef.current = active;
  const send = (o) => ws.current && ws.current.readyState === 1 && ws.current.send(JSON.stringify(o));
  const boot = async () => {
    const b = await api("bootstrap");
    setConvs((prev) => { const ids = new Set(b.convs.map((c) => c.id)); return [...b.convs, ...prev.filter((c) => !ids.has(c.id) && c.id === activeRef.current)]; });
    setUsers(b.users.filter((u) => u !== me)); setBlocks(b.blocks);
  };
  useEffect(() => { boot(); }, []);
  useEffect(() => { if (online.some((u) => u !== me && !users.includes(u))) boot(); }, [online]);
  useEffect(() => subscribe((m) => {
    if (m.type === "msg") {
      setConvs((cs) => { if (!cs.find((c) => c.id === m.conv)) { boot(); return cs; } return cs.map((c) => c.id === m.conv ? { ...c, last: m, unread: c.id === activeRef.current || m.from === me ? 0 : c.unread + 1 } : c); });
      if (m.conv === activeRef.current) { setMsgs((x) => [...x, m]); if (m.from !== me) send({ type: "read", conv: m.conv }); }
    } else if (m.type === "typing" && m.conv === activeRef.current) { setTyping(true); clearTimeout(tt.current); tt.current = setTimeout(() => setTyping(false), 2500); }
    else if (m.type === "receipt" && m.conv === activeRef.current) setMsgs((x) => x.map((y) => y.from === me && y.st < m.st ? { ...y, st: m.st } : y));
    else if (m.type === "conv") boot();
    else if (m.type === "blocked" && m.conv === activeRef.current) setSheet({ kind: "blocked", b: m });
    else if (m.type === "warn" && m.conv === activeRef.current) setSheet({ kind: "warn", w: m });
  }), []);
  useEffect(() => { endRef.current && endRef.current.scrollIntoView({ block: "end" }); }, [msgs, notices, active]);
  const conv = convs.find((c) => c.id === active), other = (c) => c.members.find((x) => x !== me), title = (c) => c.title || other(c) || "?", isDm = conv && !conv.title;
  async function open(id) { setActive(id); setReply(null); setTyping(false); setSheet(null); setMenu(false); setMsgs(await api(`conv/${encodeURIComponent(id)}/messages`)); send({ type: "read", conv: id }); setConvs((cs) => cs.map((c) => c.id === id ? { ...c, unread: 0 } : c)); }
  function startDm(u) { setPicker(false); const id = dmId(me, u); if (!convs.find((c) => c.id === id)) setConvs((cs) => [...cs, { id, title: null, members: [me, u], last: null, unread: 0 }]); open(id); }

  async function submit(e) {
    e && e.preventDefault(); if (!text.trim() && !file) return; setBusy(true);
    try {
      let media = null, flag = false;
      if (file) { if (window.Archer && window.Archer.media) { try { const r = await window.Archer.media(file); flag = !!r && r.action !== "deliver"; } catch (x) {} } media = await upload(file); }
      draft.current = { text, file, reply };
      send({ type: "msg", conv: active, text: text.trim(), media, reply: reply ? reply.id : null, flag, lang });
      setText(""); setFile(null); setReply(null); setEmoji(false); if (fileRef.current) fileRef.current.value = "";
    } catch (x) { toast(x.message, "warn"); } finally { setBusy(false); }
  }
  const restore = () => { const d = draft.current || {}; setText(d.text || ""); setFile(d.file || null); setReply(d.reply || null); setSheet(null); setTimeout(() => inRef.current && inRef.current.focus(), 50); };
  const outcome = (b, o) => b.attempt_id && api("safety/outcome", { body: { attempt_id: b.attempt_id, outcome: o } }).catch(() => {});

  /* voice notes: record, transcribe in the browser when possible, let the person correct the text, then send */
  async function startRec() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }), mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg", "audio/mp4"].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
      const r = new MediaRecorder(s, mime ? { mimeType: mime } : undefined); chunks.current = []; cancelled.current = false; let final = "";
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => { s.getTracks().forEach((x) => x.stop()); if (cancelled.current) return; const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" }); setRec((x) => x && { ...x, state: "review", blob, url: URL.createObjectURL(blob), mime: blob.type }); };
      mr.current = r; r.start();
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) { const sx = new SR(); sx.lang = recLang; sx.continuous = true; sx.interimResults = false; sx.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) final += e.results[i][0].transcript + " "; setRec((x) => x && { ...x, transcript: final.trim() }); }; sx.onerror = () => {}; try { sx.start(); } catch (x) {} sr.current = sx; }
      setRec({ state: "rec", secs: 0, transcript: "" }); timer.current = setInterval(() => setRec((x) => x && x.state === "rec" ? { ...x, secs: x.secs + 1 } : x), 1000);
    } catch (x) { toast("Microphone not available", "warn"); }
  }
  const stopRec = () => { clearInterval(timer.current); try { sr.current && sr.current.stop(); } catch (x) {} mr.current && mr.current.state !== "inactive" && mr.current.stop(); };
  const cancelRec = () => { cancelled.current = true; stopRec(); setRec(null); };
  async function sendVoice() {
    setBusy(true);
    try { const ext = rec.mime.includes("ogg") ? "ogg" : rec.mime.includes("mp4") ? "m4a" : "webm", media = await upload(new File([rec.blob], "voice." + ext, { type: rec.mime })); draft.current = { text: "", file: null, reply };
      send({ type: "msg", conv: active, text: "", media, reply: reply ? reply.id : null, lang, transcript: rec.transcript || "" }); setRec(null); setReply(null); } catch (x) { toast(x.message, "warn"); } finally { setBusy(false); }
  }
  async function toggleBlock() { const o = other(conv), b = blocks.includes(o); await api(b ? "unblock" : "block", { body: { name: o } }); setMenu(false); await boot(); open(active); }
  async function makeGroup(e) { e.preventDefault(); const f = new FormData(e.target), members = f.getAll("m"); try { const r = await api("groups", { body: { name: f.get("name"), members } }); setGroup(false); await boot(); open(r.id); } catch (x) { toast(x.message, "warn"); } }
  const preview = (m) => { if (!m) return ""; const k = m.media && m.media.kind; return <>{m.from === me && <span className="you">{t("you")}: </span>}{m.text || (k ? <span className="pmedia"><Icon n={k === "voice" ? "mic" : k === "video" ? "video" : "image"} s={14} />{k === "voice" ? t("voicenote") : k === "video" ? t("video1") : t("photo1")}</span> : "")}</>; };
  const sub = !conv ? "" : conv.title ? conv.members.join(", ") : typing ? t("typing") : online.includes(other(conv)) ? t("online") : t("offline");
  const onKey = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form.requestSubmit(); } };
  const list = [...convs].filter((c) => title(c).toLowerCase().includes(qs.toLowerCase())).filter((c) => flt === "all" || (flt === "unread" ? c.unread > 0 : !!c.title)).sort((a, b) => ((b.last || {}).ts || 0) - ((a.last || {}).ts || 0));
  const nots = isDm ? notices.filter((n) => n.sender_id === other(conv)) : [];
  const items = [...msgs.map((m) => ({ k: "m", ts: m.ts, m })), ...nots.map((n) => ({ k: "n", ts: n.ts, n }))].sort((a, b) => a.ts - b.ts);
  let lastDay = "";
  const mm = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");

  return (
    <div className={"chats" + (active ? " open" : "")} {...(safetyOn ? { "data-archer-ignore": "" } : {})}>
      <aside className="list">
        <div className="list-head"><div className="row"><h1 className="grow">{t("chats")}</h1><button className="iconbtn" title={t("newgroup")} aria-label={t("newgroup")} onClick={() => setGroup(true)}><Icon n="users" s={19} /></button><button className="iconbtn" title={t("newchat")} aria-label={t("newchat")} onClick={() => setPicker(true)}><Icon n="compose" s={19} /></button></div>
          <div className="searchbox"><Icon n="search" s={16} /><input placeholder={t("search")} value={qs} onChange={(e) => setQs(e.target.value)} aria-label={t("search")} /></div>
          <div className="pills" role="tablist">{[["all", t("all")], ["unread", t("unread")], ["groups", t("groups")]].map(([k, l]) => <button key={k} role="tab" aria-selected={flt === k} className={flt === k ? "on" : ""} onClick={() => setFlt(k)}>{l}</button>)}</div></div>
        <div className="items">
          {list.map((c) => { const pn = !c.title ? pendingN(notices, other(c)) : 0; return (
            <div key={c.id} className={"item" + (c.id === active ? " on" : "") + (c.unread ? " unread" : "")} onClick={() => open(c.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && open(c.id)}>
              <Avatar name={title(c)} online={!c.title && online.includes(other(c))} /><div className="grow"><b className="ellipsis" style={{ display: "block" }}>{title(c)}{pn > 0 && <span className="shieldic red shieldflag" style={{ width: 18, height: 18, borderRadius: 6 }}><Icon n="shield" s={12} /></span>}</b><div className="prev ellipsis">{preview(c.last)}</div></div>
              <div className="meta"><small>{c.last ? time(c.last.ts) : ""}</small>{c.unread > 0 && <span className="badge">{c.unread}</span>}</div></div>); })}
          {list.length === 0 && <div className="emptystate"><div className="es-ic"><Icon n="empty" s={26} /></div><b>{qs || flt !== "all" ? t("noMatch") : t("nochats")}</b>{!qs && flt === "all" && <button className="btn sm" onClick={() => setPicker(true)}><Icon n="compose" s={16} />{t("startChat")}</button>}</div>}
        </div>
      </aside>
      <section className="thread">
        {!conv ? <div className="empty"><div><div className="es-ic big"><Icon n="empty" s={30} /></div><b>{t("pick")}</b><p><Icon n="lock" s={13} />{t("privateNote")}</p></div></div> : <>
          <div className="thead"><button className="iconbtn back" onClick={() => setActive(null)} aria-label="Back"><Icon n="back" /></button><Avatar name={title(conv)} size={38} online={isDm && online.includes(other(conv))} />
            <div className="grow"><div className="t ellipsis">{title(conv)}</div><small>{safetyOn && isDm ? <span className="prot row" style={{ gap: 4 }}><Icon n="shield" s={12} />{t("protectedBy")}</span> : sub}{safetyOn && isDm && <span>· {sub}</span>}</small></div>
            {isDm && <button className="iconbtn" onClick={() => setMenu(!menu)} aria-label="Menu"><Icon n="dots" /></button>}</div>
          {menu && isDm && <div className="menu"><button onClick={toggleBlock}><Icon n="x" s={18} />{blocks.includes(other(conv)) ? t("unblock") : t("block")}</button>{safetyOn && <button onClick={() => { setMenu(false); goSafety(); }}><Icon n="shield" s={18} />{t("safety")}</button>}</div>}
          <div className="messages">
            {items.map((it, i) => {
              const d = day(it.ts, t), sep = d !== lastDay ? <div className="day" key={"d" + i}>{d}</div> : null; lastDay = d;
              if (it.k === "n") { return <div key={"n" + it.n.id} style={{ display: "contents" }}>{sep}<NoticeCard n={it.n} refresh={refreshNotices} toast={toast} onReport={setReportFor} /></div>; }
              const m = it.m, pv = items[i - 1], nx = items[i + 1], tie = (o) => o && o.k === "m" && o.m.from === m.from && Math.abs(o.ts - it.ts) < 300 && day(o.ts, t) === d, first = !tie(pv), last = !tie(nx), grp = !!conv.title, [fc, fid] = (m.flag || "").split(":");
              return (<div key={m.id} style={{ display: "contents" }}>{sep}
                <div className={"message " + (m.from === me ? "mine" : "theirs") + (first ? " first" : "") + (last ? " last" : "")} onDoubleClick={() => setReply(m)}>
                  {grp && m.from !== me && (last ? <Avatar name={m.from} size={28} /> : <span className="avsp" />)}
                  <div className="bubble">
                    {grp && m.from !== me && first && <div className="sender" style={{ color: nameColor(m.from) }}>{m.from}</div>}
                    {m.flag && <div className="trustedtag"><Icon n="shield" s={14} /><span>{t("trustedLabel")}</span>{fid && m.from !== me && <button onClick={() => setReportFor({ id: +fid, sender_name: m.from })}>{t("reportBtn")}</button>}</div>}
                    {m.reply && <div className="quote">{m.reply.from}: {m.reply.text || "[media]"}</div>}
                    <Media m={m.media} onOpen={setLight} />{m.transcript && <div className="vtext">{m.transcript}</div>}{m.text && <span className="text">{m.text}</span>}
                    <span className="meta">{time(m.ts)}{m.from === me && !conv.title && <span className={"ticks" + (m.st > 1 ? " read" : "")}><Icon n={m.st >= 1 ? "checks" : "check"} s={15} /></span>}</span>
                  </div><button type="button" className="msg-act" title={t("reply")} aria-label={t("reply")} onClick={() => setReply(m)}><Icon n="reply" s={16} /></button></div></div>);
            })}<div ref={endRef} />
          </div>
          <form className="composer" onSubmit={submit}>
            {reply && <div className="replying"><span className="grow ellipsis">{t("reply")}: {reply.from} · {reply.text || "[media]"}</span><button type="button" className="iconbtn" onClick={() => setReply(null)} aria-label={t("cancel")}><Icon n="x" s={16} /></button></div>}
            {file && <div className="filechip"><Icon n="clip" s={14} />{file.name}<button type="button" className="iconbtn" style={{ width: 22, height: 22 }} onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ""; }}><Icon n="x" s={14} /></button></div>}
            {emoji && <div className="emoji">{EMOJI.map((e) => <button type="button" key={e} onClick={() => { setText((x) => x + e); inRef.current && inRef.current.focus(); }}>{e}</button>)}</div>}
            {rec && <div className="rec">{rec.state === "rec" ? <div className="live"><span className="pulse" />{t("recording")} {mm(rec.secs)}<span className="sp" /><button type="button" className="btn sm" onClick={stopRec}>{t("done")}</button><button type="button" className="btn ghost sm" onClick={cancelRec}>{t("cancel")}</button></div>
              : <><audio controls src={rec.url} /><label>{t("transcript")}<textarea rows="2" value={rec.transcript} onChange={(e) => setRec({ ...rec, transcript: e.target.value })} placeholder="Nitakupigia kesho…" /></label><small className="muted">{t("transcriptHelp")}</small>
                <div className="row"><select style={{ width: "auto" }} value={recLang} onChange={(e) => setRecLang(e.target.value)} aria-label={t("speechLang")}><option value="sw-KE">Kiswahili</option><option value="en-KE">English (KE)</option><option value="en-US">English</option></select><span className="sp" /><button type="button" className="btn ghost sm" onClick={cancelRec}>{t("cancel")}</button><button type="button" className="btn sm" disabled={busy} onClick={sendVoice}><Icon n="send" s={16} />{t("sendvoice")}</button></div></>}</div>}
            <div className="crow">
              <button type="button" className="iconbtn" onClick={() => setEmoji(!emoji)} aria-label="Emoji"><Icon n="smile" /></button>
              <label className="iconbtn" title={t("photo")} style={{ cursor: "pointer" }}><Icon n="clip" /><input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => setFile(e.target.files[0] || null)} /></label>
              <textarea ref={inRef} className="cin" rows="1" placeholder={t("message")} value={text} onKeyDown={onKey} onChange={(e) => { setText(e.target.value); if (Date.now() - lastTyping.current > 2000) { lastTyping.current = Date.now(); send({ type: "typing", conv: active }); } }} />
              {text.trim() || file ? <button className="sendbtn" disabled={busy} aria-label={t("send")}><Icon n="send" s={20} fill /></button> : <button type="button" className="sendbtn" onClick={startRec} aria-label={t("voice")} disabled={!!rec}><Icon n="mic" s={20} /></button>}
            </div>
          </form>
          {sheet && sheet.kind === "blocked" && <BlockedSheet b={{ ...sheet.b, onHelp: () => outcome(sheet.b, "help_opened") }} onEdit={restore} onCancel={() => { outcome(sheet.b, "abandoned"); setSheet(null); }} goSafety={() => { setSheet(null); goSafety(); }} />}
          {sheet && sheet.kind === "warn" && <WarnSheet w={sheet.w} onEdit={restore} onSend={() => { send({ ...sheet.w.draft, ack: true }); setSheet(null); draft.current = null; }} />}
        </>}
      </section>
      {picker && <Modal onClose={() => setPicker(false)}><h3>{t("newchat")}</h3><input autoFocus placeholder={t("search")} value={pq} onChange={(e) => setPq(e.target.value)} /><div className="checks" style={{ maxHeight: 320 }}>{users.filter((u) => u.toLowerCase().includes(pq.toLowerCase())).map((u) => <div key={u} className="item" onClick={() => startDm(u)}><Avatar name={u} size={38} online={online.includes(u)} /><b>{u}</b></div>)}</div></Modal>}
      {group && <Modal onClose={() => setGroup(false)}><form className="stack" onSubmit={makeGroup}><h3>{t("newgroup")}</h3><input name="name" placeholder={t("groupName")} required maxLength="30" /><p className="muted" style={{ margin: 0 }}>{t("groupNeeds")}</p><div className="checks">{users.map((u) => <label key={u}><input type="checkbox" name="m" value={u} /> {u}</label>)}</div>
        <div className="row"><span className="sp" /><button type="button" className="btn ghost" onClick={() => setGroup(false)}>{t("cancel")}</button><button className="btn">{t("create1")}</button></div></form></Modal>}
      {reportFor && <ReportModal n={reportFor} toast={toast} onClose={() => { setReportFor(null); refreshNotices(); }} onDone={() => { boot(); refreshNotices(); }} />}
      {light && <div className="lightbox" onClick={() => setLight(null)}><img src={light} alt="" /></div>}
    </div>
  );
}
