// Backend address. Set VITE_API_URL at build time (e.g. https://api.example.com). Empty = same origin (local dev / single deploy).
export const BASE = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
// Turn a server-relative path such as /uploads/abc.jpg into a full URL on the backend (blob:, data: and http(s): URLs pass through).
export const asset = (u) => (u && u.startsWith("/") ? BASE + u : u);
let token = localStorage.getItem("mz_token");
export const getToken = () => token;
export const setToken = (t) => { token = t; t ? localStorage.setItem("mz_token", t) : localStorage.removeItem("mz_token"); };
export async function api(path, opt = {}) {
  const body = opt.body, form = body instanceof FormData;
  const r = await fetch(BASE + "/api/" + path, { method: opt.method || (body ? "POST" : "GET"), headers: { ...(body && !form ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: "Bearer " + token } : {}) }, body: form ? body : body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(typeof e.detail === "string" ? e.detail : "Please check what you entered"); }
  return r.json();
}
export const upload = (file, name) => { const fd = new FormData(); fd.append("file", file, name || file.name); return api("upload", { body: fd }); };
export const socket = () => new WebSocket(`${(BASE || location.origin).replace(/^http/, "ws")}/ws?token=${encodeURIComponent(token)}`);
export const time = (ts) => new Date(ts * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const day = (ts, t) => { const d = new Date(ts * 1000), n = new Date(), y = new Date(Date.now() - 864e5); return d.toDateString() === n.toDateString() ? t("today") : d.toDateString() === y.toDateString() ? t("yesterday") : d.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }); };
export const ago = (ts) => { const s = Date.now() / 1000 - ts; return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : Math.round(s / 86400) + " d ago"; };
export const dmId = (a, b) => "dm:" + [a, b].sort().join("|");
