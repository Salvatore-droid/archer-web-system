import { useEffect, useRef, useState } from "react";
import { api, setToken, getToken, socket } from "./api"; import { LangCtx, makeT } from "./i18n"; import { Icon, Toasts, Avatar, PasswordInput, Strength, RecoveryPanel } from "./ui";
import Feed from "./Feed"; import Chats from "./Chats"; import Status from "./Status"; import Settings from "./Settings"; import SafetyCentre from "./Safety";

function Auth({ onAuth, lang, setLang, t }) {
  const [mode, setMode] = useState("login"), [name, setName] = useState(""), [pw, setPw] = useState(""), [code, setCode] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [rec, setRec] = useState(null);
  const go = (m) => { setMode(m); setErr(""); setPw(""); };
  async function submit(e) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = mode === "forgot" ? await api("password/reset", { body: { name, code, password: pw } }) : await api(mode, { body: { name, password: pw } });
      setToken(r.token); if (r.recovery_code) setRec(r.recovery_code); else onAuth();
    } catch (x) { setErr(mode === "register" && !x.message.includes("taken") ? t("pwMin") + " · 2-20 letters, numbers, _ . -" : x.message); } finally { setBusy(false); }
  }
  const title = { login: t("welcomeBack"), register: t("create"), forgot: t("resetTitle") }[mode];
  return (
    <div className="auth-page">
      <div className="auth-art">
        <div className="brand"><span className="logo-mark"><Icon n="chat" s={19} /></span>Mazungumzo</div>
        <div className="art-copy"><h2>{t("tagline")}</h2>
          <ul className="feats">{["f1", "f2", "f3", "f4"].map((k) => <li key={k}><Icon n="check" s={16} />{t(k)}</li>)}</ul></div>
        <div className="mock" aria-hidden="true"><div className="mock-list">{[["Amina", "Tuonane kesho saa nne"], ["Juma", "Poa sana!"], ["Familia", "Wanjiru: Nimefika"]].map(([n, m], i) => <div key={n} className={"mrow" + (i === 0 ? " on" : "")}><Avatar name={n} size={30} /><div><b>{n}</b><span>{m}</span></div></div>)}</div>
          <div className="mock-thread"><span className="mb in">Mambo vipi? 👋</span><span className="mb out">Poa! Tuonane kesho?</span><span className="mb in">Sawa, saa nne.</span></div></div></div>
      <div className="auth-form"><div className="langsw auth-lang"><button type="button" className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>EN</button><button type="button" className={lang === "sw" ? "on" : ""} onClick={() => setLang("sw")}>SW</button></div>
        {rec ? <div className="auth-card"><RecoveryPanel code={rec} onDone={onAuth} /></div> :
        <form className="auth-card" onSubmit={submit}>
          <div><h1>{title}</h1>{mode === "register" && <p className="muted sub">{t("createSub")}</p>}{mode === "forgot" && <p className="muted sub">{t("resetHelp")}</p>}{mode === "login" && <p className="muted sub">{t("loginSub")}</p>}</div>
          <label className="field"><span>{t("username")}</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoFocus placeholder={t("username")} required /></label>
          {mode === "forgot" && <label className="field"><span>{t("codeLabel")}</span><input className="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="one-time-code" spellCheck="false" required /></label>}
          <label className="field"><span className="row"><span className="grow">{mode === "forgot" ? t("newPw") : t("password")}</span>{mode === "login" && <a href="#" className="forgot" onClick={(e) => { e.preventDefault(); go("forgot"); }}>{t("forgot")}</a>}</span>
            <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder={mode === "forgot" ? t("newPw") : t("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} required /></label>
          {mode !== "login" && <Strength value={pw} />}
          {mode === "forgot" && <p className="hint"><Icon n="info" s={15} />{t("noCode")}</p>}
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn lg block" disabled={busy}>{busy ? "…" : mode === "login" ? t("signin") : mode === "register" ? t("create") : t("setNewPw")}</button>
          <p className="muted center switch">{mode === "login" ? <>{t("newhere")} <a href="#" onClick={(e) => { e.preventDefault(); go("register"); }}>{t("create")}</a></> : mode === "register" ? <>{t("have")} <a href="#" onClick={(e) => { e.preventDefault(); go("login"); }}>{t("signin")}</a></> : <a href="#" onClick={(e) => { e.preventDefault(); go("login"); }}>← {t("backSignin")}</a>}</p>
        </form>}
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLangS] = useState(localStorage.getItem("mz_lang") || ((navigator.language || "").startsWith("sw") ? "sw" : "en")), [theme, setThemeS] = useState(localStorage.getItem("mz_theme") || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  const setLang = (l) => { localStorage.setItem("mz_lang", l); setLangS(l); }, setTheme = (x) => { localStorage.setItem("mz_theme", x); setThemeS(x); };
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; }, [theme, lang]);
  const t = makeT(lang);
  const [me, setMe] = useState(null), [ready, setReady] = useState(false), [tab, setTab] = useState("chats"), [online, setOnline] = useState([]), [notices, setNotices] = useState([]), [toasts, setToasts] = useState([]);
  const ws = useRef(null), subs = useRef(new Set()), meRef = useRef(null); meRef.current = me;
  const subscribe = (fn) => { subs.current.add(fn); return () => subs.current.delete(fn); };
  const toast = (text, kind) => { const id = Math.random(); setToasts((x) => [...x, { id, text, kind }]); setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 4200); };
  const refreshNotices = async () => { if (!meRef.current || !meRef.current.safety) return; try { setNotices(await api("safety/notices")); } catch (x) {} };
  function connect() {
    const s = socket(); ws.current = s;
    s.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === "presence") setOnline(m.online); if (m.type === "notice") { refreshNotices(); toast(t("noticeBody", { name: m.notice.sender_name }), "warn"); } subs.current.forEach((f) => f(m)); };
    s.onclose = () => { if (ws.current === s && getToken()) setTimeout(() => ws.current === s && getToken() && connect(), 1500); };
  }
  async function init() {
    if (getToken()) { try { const u = await api("me"); setMe(u); meRef.current = u; connect(); if (u.safety) refreshNotices(); } catch { setToken(null); } }
    setReady(true);
  }
  useEffect(() => { init(); }, []);
  const logout = () => { if (ws.current) { ws.current.onclose = null; ws.current.close(); ws.current = null; } setToken(null); setMe(null); setNotices([]); };
  const ctx = { lang, setLang, t };
  if (!ready) return null;
  if (!me) return <LangCtx.Provider value={ctx}><Auth onAuth={init} lang={lang} setLang={setLang} t={t} /></LangCtx.Provider>;
  const pending = notices.filter((n) => ["new", "seen", "viewed"].includes(n.state)).length;
  const tabs = [["chats", t("chats"), "chat"], ["status", t("status"), "status"], ["feed", t("home"), "home"], ...(me.safety ? [["safety", t("safety"), "shield"]] : []), ["settings", t("settings"), "gear"]];
  return (
    <LangCtx.Provider value={ctx}>
      <div className="shell">
        <nav className="rail" aria-label="Main"><div className="rail-brand" title="Mazungumzo"><span className="logo-mark"><Icon n="chat" s={19} /></span></div>
          {tabs.map(([k, l, ic]) => <button key={k} className={"nav" + (tab === k ? " on" : "")} title={l} aria-label={l} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}><Icon n={ic} s={21} /><span className="nl">{l}</span>{k === "safety" && pending > 0 && <span className="badge red">{pending}</span>}</button>)}
          <span className="sp" />
          <button className="nav util" title={theme === "dark" ? t("light") : t("dark")} aria-label={t("theme")} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><Icon n={theme === "dark" ? "sun" : "moon"} s={20} /><span className="nl">{theme === "dark" ? t("light") : t("dark")}</span></button>
          <button className="me-btn" title={me.name} aria-label={me.name} onClick={() => setTab("settings")}><Avatar name={me.name} size={34} online /></button></nav>
        <main className="main">
          {tab === "chats" && <Chats me={me.name} ws={ws} online={online} subscribe={subscribe} notices={notices} refreshNotices={refreshNotices} toast={toast} safetyOn={!!me.safety} goSafety={() => setTab("safety")} />}
          {tab === "status" && <div className="page"><Status me={me.name} ws={ws} /></div>}
          {tab === "feed" && <div className="page"><Feed me={me.name} /></div>}
          {tab === "safety" && me.safety && <SafetyCentre notices={notices} refresh={refreshNotices} toast={toast} onBlocksChanged={() => {}} />}
          {tab === "settings" && <div className="page"><Settings me={me} theme={theme} setTheme={setTheme} onSafety={init} toast={toast} onLogout={logout} /></div>}
        </main>
      </div>
      <Toasts items={toasts} />
    </LangCtx.Provider>
  );
}
