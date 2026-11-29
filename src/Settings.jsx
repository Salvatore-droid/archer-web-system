import { useEffect, useState } from "react";
import { api } from "./api"; import { useT } from "./i18n"; import { Avatar, Icon, Modal, PasswordInput, Strength, RecoveryPanel } from "./ui";

const Section = ({ icon, title, help, children }) => (
  <section className="card set-section"><header><span className="set-ic"><Icon n={icon} s={20} /></span><div><h3>{title}</h3>{help && <p className="muted">{help}</p>}</div></header><div className="stack">{children}</div></section>
);

function Security({ me, toast, onLogout }) {
  const { t } = useT(), [cur, setCur] = useState(""), [pw, setPw] = useState(""), [busy, setBusy] = useState(false), [rec, setRec] = useState(null), [hasRec, setHasRec] = useState(!!me.has_recovery), [ask, setAsk] = useState(false), [rp, setRp] = useState("");
  async function change(e) {
    e.preventDefault(); setBusy(true);
    try { const r = await api("password/change", { body: { current: cur, password: pw } }); setCur(""); setPw(""); toast(t("pwUpdated")); setHasRec(true); setRec(r.recovery_code); }
    catch (x) { toast(x.message, "warn"); } finally { setBusy(false); }
  }
  async function regen(e) {
    e.preventDefault();
    try { const r = await api("recovery/regenerate", { body: { password: rp } }); setAsk(false); setRp(""); setHasRec(true); setRec(r.recovery_code); } catch (x) { toast(x.message, "warn"); }
  }
  return (
    <Section icon="lock" title={t("security")}>
      <form className="stack" onSubmit={change}><b>{t("changePw")}</b>
        <PasswordInput value={cur} onChange={(e) => setCur(e.target.value)} placeholder={t("currentPw")} autoComplete="current-password" required />
        <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t("newPw")} autoComplete="new-password" required />
        <Strength value={pw} /><div><button className="btn" disabled={busy || !cur || pw.length < 6}>{t("updatePw")}</button></div></form>
      <hr />
      <div className="set-row"><div className="grow"><b>{t("recoveryCode")}</b><p className="muted">{hasRec ? t("recOn") : t("recOff")}</p></div><button className="btn ghost sm" onClick={() => setAsk(true)}><Icon n="key" s={16} />{t("regenRecovery")}</button></div>
      <div className="set-row"><div className="grow"><b>{t("signout")}</b><p className="muted">{t("signedAs")} {me.name}</p></div><button className="btn danger sm" onClick={onLogout}><Icon n="logout" s={16} />{t("signout")}</button></div>
      {ask && <Modal onClose={() => setAsk(false)}><form className="stack" onSubmit={regen}><h3>{t("regenRecovery")}</h3><p className="muted" style={{ margin: 0 }}>{t("regenHelp")}</p>
        <PasswordInput value={rp} onChange={(e) => setRp(e.target.value)} placeholder={t("password")} autoFocus required /><div className="row"><span className="sp" /><button type="button" className="btn ghost" onClick={() => setAsk(false)}>{t("cancel")}</button><button className="btn">{t("genCode")}</button></div></form></Modal>}
      {rec && <Modal><RecoveryPanel code={rec} onDone={() => setRec(null)} doneLabel={t("done")} /></Modal>}
    </Section>
  );
}

function AdminReset({ toast }) {
  const { t } = useT(), [users, setUsers] = useState([]), [who, setWho] = useState(""), [out, setOut] = useState(null);
  useEffect(() => { api("admin/users").then((u) => setUsers(u.filter((x) => !x.admin))); }, []);
  async function go(e) { e.preventDefault(); try { setOut({ name: who, ...(await api("admin/reset", { body: { name: who } })) }); } catch (x) { toast(x.message, "warn"); } }
  return (
    <Section icon="key" title={t("adminReset")} help={t("adminResetHelp")}>
      <form className="row wrap" onSubmit={go}><select value={who} onChange={(e) => { setWho(e.target.value); setOut(null); }} aria-label={t("pickUser")} required><option value="">{t("pickUser")}</option>{users.map((u) => <option key={u.name}>{u.name}</option>)}</select><button className="btn" disabled={!who}>{t("genCode")}</button></form>
      {out && <div className="reccode code">{out.code}<small>{t("codeFor", { name: out.name })} · {t("codeExpires")}</small></div>}
    </Section>
  );
}

export default function Settings({ me, theme, setTheme, onSafety, toast, onLogout }) {
  const { t, lang, setLang } = useT(), [code, setCode] = useState(""), [sf, setSf] = useState({ url: "", enabled: false, has_key: false }), [key, setKey] = useState(""), [res, setRes] = useState(null);
  useEffect(() => { if (me.admin) { api("admin/settings").then((s) => setCode(s.head_code)); api("admin/safety").then(setSf); } }, []);
  async function saveSafety(e) { e.preventDefault(); try { setSf(await api("admin/safety", { method: "PUT", body: { url: sf.url, key, enabled: sf.enabled } })); setKey(""); toast(t("saved")); onSafety(); } catch (x) { toast(x.message, "warn"); } }
  async function test() { setRes(await api("admin/safety/test", { method: "POST", body: {} })); }
  async function saveCode(e) { e.preventDefault(); try { await api("admin/settings", { method: "PUT", body: { head_code: code } }); toast(t("saved") + ". Reload."); } catch (x) { toast(x.message, "warn"); } }
  const chip = (ok, l) => <span className={"tag " + (ok ? "ok" : "")}>{l}: {ok ? "✓" : t("failed")}</span>;
  return (
    <div className="stack settings">
      <div className="profile-hero"><Avatar name={me.name} size={72} online /><div><h1>{me.name}</h1><span className="tag blue">{me.admin ? "Admin" : t("account")}</span></div></div>
      <Section icon="sun" title={t("appearance")}>
        <div className="set-row"><b className="grow">{t("language")}</b><div className="langsw"><button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>English</button><button className={lang === "sw" ? "on" : ""} onClick={() => setLang("sw")}>Kiswahili</button></div></div>
        <div className="set-row"><b className="grow">{t("themeLabel")}</b><div className="langsw"><button className={theme === "light" ? "on" : ""} onClick={() => setTheme("light")}><Icon n="sun" s={14} /> {t("light")}</button><button className={theme === "dark" ? "on" : ""} onClick={() => setTheme("dark")}><Icon n="moon" s={14} /> {t("dark")}</button></div></div>
      </Section>
      <Security me={me} toast={toast} onLogout={onLogout} />
      {me.admin && <>
        <AdminReset toast={toast} />
        <form onSubmit={saveSafety}><Section icon="shield" title={t("integ")} help={t("integHelp")}>
          <label className="field"><span>{t("svcUrl")}</span><input value={sf.url} onChange={(e) => setSf({ ...sf, url: e.target.value })} placeholder="https://your-archer-server.example.com" /></label>
          <label className="field"><span>{t("svcKey")}</span><PasswordInput value={key} onChange={(e) => setKey(e.target.value)} placeholder={sf.has_key ? t("keySet") : "sk_…"} autoComplete="off" /></label>
          <label className="checkline"><input type="checkbox" checked={sf.enabled} onChange={(e) => setSf({ ...sf, enabled: e.target.checked })} />{t("enabled")}</label>
          <div className="row"><button className="btn">{t("save")}</button><button type="button" className="btn ghost" onClick={test}>{t("test")}</button></div>
          {res && <div className="chips">{chip(res.reachable, t("reachable"))}{chip(res.gateway, t("gatewayOk"))}{chip(res.key_ok, t("keyOk"))}</div>}</Section></form>
        <form onSubmit={saveCode}><Section icon="flag" title={t("customCode")} help={t("customHelp")}>
          <textarea className="code" rows="5" spellCheck="false" placeholder={'<script src="https://example.com/widget.js" async></script>'} value={code} onChange={(e) => setCode(e.target.value)} /><div><button className="btn">{t("save")}</button></div></Section></form></>}
    </div>
  );
}
