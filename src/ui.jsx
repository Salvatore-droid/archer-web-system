import { useEffect, useRef, useState } from "react"; import { asset } from "./api"; import { useT } from "./i18n";
import { MessageCircle, CircleDashed, House, ShieldCheck, Settings, SendHorizontal, Paperclip, Mic, ChevronLeft, Check, CheckCheck, X, Plus, Search, Smile, UsersRound, Play, Pause, EllipsisVertical, Heart, MessageSquare, Eye, EyeOff, Flag, Moon, Sun, Lock, Trash2, Copy, KeyRound, LogOut, Download, Info, User, Image as ImageIcon, Video, Reply, SquarePen, MessagesSquare, Ban } from "lucide-react";
const ICONS = { chat: MessageCircle, status: CircleDashed, home: House, shield: ShieldCheck, gear: Settings, send: SendHorizontal, clip: Paperclip, mic: Mic, back: ChevronLeft, check: Check, checks: CheckCheck, x: X, plus: Plus, search: Search, smile: Smile, users: UsersRound, play: Play, pause: Pause, dots: EllipsisVertical, heart: Heart, msg: MessageSquare, eye: Eye, eyeoff: EyeOff, flag: Flag, moon: Moon, sun: Sun, lock: Lock, trash: Trash2, copy: Copy, key: KeyRound, logout: LogOut, download: Download, info: Info, user: User, image: ImageIcon, video: Video, reply: Reply, compose: SquarePen, empty: MessagesSquare, ban: Ban };
export const Icon = ({ n, s = 20, fill, ...r }) => { const C = ICONS[n] || Info; return <C size={s} strokeWidth={1.75} absoluteStrokeWidth fill={fill ? "currentColor" : "none"} aria-hidden="true" {...r} />; };
const hueOf = (name) => { let h = 5381; for (const c of name || "?") h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h % 360; };   // djb2: spreads hues evenly
export function Avatar({ name, ring, size = 44, online }) {
  return <div className={"avatar" + (ring ? " " + ring : "")} style={{ width: size, height: size, fontSize: Math.round(size * 0.4), background: `hsl(${hueOf(name)} 36% 42%)` }}>{(name || "?")[0].toUpperCase()}{online && <i className="dot" />}</div>;
}
export const nameColor = (name) => `hsl(${hueOf(name)} 55% var(--name-l))`;
export function VoicePlayer({ src }) {
  const a = useRef(), [on, setOn] = useState(false), [p, setP] = useState(0), [d, setD] = useState(0);
  const fmt = (x) => isFinite(x) ? Math.floor(x / 60) + ":" + String(Math.floor(x % 60)).padStart(2, "0") : "0:00";
  return <div className="voice"><audio ref={a} src={src} preload="metadata" onLoadedMetadata={(e) => setD(e.target.duration)} onTimeUpdate={(e) => setP(e.target.currentTime / (e.target.duration || 1))} onEnded={() => { setOn(false); setP(0); }} />
    <button type="button" className="vbtn" aria-label="Play" onClick={() => { const x = a.current; if (x.paused) { x.play(); setOn(true); } else { x.pause(); setOn(false); } }}><Icon n={on ? "pause" : "play"} s={18} fill={!on} /></button>
    <div className="wave">{Array.from({ length: 28 }, (_, i) => <i key={i} className={i / 28 < p ? "on" : ""} style={{ height: 6 + ((i * 7) % 14) + "px" }} />)}</div><small>{fmt(d)}</small></div>;
}
export const Media = ({ m, onOpen }) => !m ? null : m.kind === "voice" ? <VoicePlayer src={asset(m.url)} /> : m.kind === "video" ? <video src={asset(m.url)} controls preload="metadata" /> : <img src={asset(m.url)} alt="" onClick={() => onOpen && onOpen(asset(m.url))} />;
export function Modal({ children, onClose, wide }) {
  useEffect(() => { const f = (e) => e.key === "Escape" && onClose && onClose(); document.addEventListener("keydown", f); return () => document.removeEventListener("keydown", f); }, []);
  return <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose && onClose()}><div className={"modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true">{children}</div></div>;
}
export function Toasts({ items }) { return <div className="toasts" aria-live="polite">{items.map((t) => <div key={t.id} className={"toast " + (t.kind || "")}>{t.text}</div>)}</div>; }

/* ---- password field with show/hide, strength meter, recovery-code panel, skeleton ---- */
export function PasswordInput({ value, onChange, placeholder, autoComplete = "current-password", id, autoFocus, ...r }) {
  const { t } = useT(), [show, setShow] = useState(false);
  return <div className="pw"><input id={id} type={show ? "text" : "password"} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} autoFocus={autoFocus} aria-label={placeholder} {...r} />
    <button type="button" className="pw-eye" aria-label={show ? t("hide") : t("show")} aria-pressed={show} title={show ? t("hide") : t("show")} onClick={() => setShow(!show)}><Icon n={show ? "eyeoff" : "eye"} s={19} /></button></div>;
}
export function Strength({ value }) {
  const { t } = useT(); if (!value) return null;
  const sc = (value.length >= 6) + (value.length >= 10) + (/[a-z]/.test(value) && /[A-Z]/.test(value)) + (/\d/.test(value)) + (/[^A-Za-z0-9]/.test(value)), lv = value.length < 6 ? 0 : Math.min(4, Math.max(1, sc - 1));
  const names = [t("strWeak"), t("strWeak"), t("strFair"), t("strGood"), t("strStrong")];
  return <div className={"meter lv" + lv} aria-live="polite"><div className="bars">{[1, 2, 3, 4].map((i) => <i key={i} className={i <= lv ? "on" : ""} />)}</div><small>{value.length < 6 ? t("pwMin") : names[lv]}</small></div>;
}
export function RecoveryPanel({ code, onDone, doneLabel }) {
  const { t } = useT(), [ok, setOk] = useState(false), [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch (e) {} };
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["Mazungumzo recovery code\n\n" + code + "\n\nKeep this private. It resets your password once, then a new one is issued.\n"], { type: "text/plain" })); a.download = "mazungumzo-recovery-code.txt"; a.click(); setOk(true); };
  return <div className="recpanel stack">
    <div className="shieldic big"><Icon n="key" s={24} /></div><h2 style={{ margin: 0 }}>{t("recTitle")}</h2><p className="muted" style={{ margin: 0 }}>{t("recHelp")}</p>
    <div className="reccode code" aria-label={t("recoveryCode")}>{code}</div>
    <div className="row"><button type="button" className="btn ghost sm" onClick={copy}><Icon n={copied ? "check" : "copy"} s={16} />{copied ? t("copied") : t("copyCode")}</button><button type="button" className="btn ghost sm" onClick={save}><Icon n="download" s={16} />{t("downloadCode")}</button></div>
    <label className="checkline"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />{t("savedIt")}</label>
    <button type="button" className="btn block" disabled={!ok} onClick={onDone}>{doneLabel || t("continue")}</button></div>;
}
export const Skeleton = ({ lines = 3, h = 14 }) => <div className="skel" aria-hidden="true">{Array.from({ length: lines }, (_, i) => <i key={i} style={{ height: h, width: i === lines - 1 ? "60%" : "100%" }} />)}</div>;
export const Empty = ({ icon = "chat", title, text, children }) => <div className="emptystate"><div className="es-ic"><Icon n={icon} s={30} /></div><b>{title}</b>{text && <p>{text}</p>}{children}</div>;
