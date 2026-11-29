import { useEffect, useRef, useState } from "react";
import { api, upload, ago } from "./api"; import { Avatar, Icon, Media, Skeleton, Empty } from "./ui"; import { useT } from "./i18n";
function Comments({ pid, me, onChange }) {
  const { t } = useT(), [items, setItems] = useState([]), [text, setText] = useState("");
  const load = () => api(`posts/${pid}/comments`).then(setItems);
  useEffect(() => { load(); }, []);
  async function add(e) { e.preventDefault(); if (!text.trim()) return; try { await api(`posts/${pid}/comments`, { body: { text } }); setText(""); await load(); onChange(); } catch (x) { alert(x.message); } }
  return (<div className="comments">{items.map((c) => <div key={c.id} className={"comment" + (c.author === me ? " mine" : "")}><Avatar name={c.author} size={32} /><div className="comment-body"><b>{c.author}</b> <span>{c.text}</span><small>{ago(c.ts)}</small></div></div>)}
    <form className="row" onSubmit={add}><input placeholder={t("writeComment")} value={text} onChange={(e) => setText(e.target.value)} /><button className="btn">{t("comment")}</button></form></div>);
}
function Post({ p, me, reload }) {
  const [open, setOpen] = useState(false);
  const like = async () => { await api(`posts/${p.id}/like`, { method: "POST", body: {} }); reload(); };
  return (<article className={"card post" + (p.author === me ? " mine" : "")}><div className="post-head"><Avatar name={p.author} /><div><b>{p.author}</b><small>{ago(p.ts)}</small></div></div>
    {p.text && <p className="post-body">{p.text}</p>}<div className="post-media"><Media m={p.media} /></div>
    <div className="post-actions"><button className={p.liked ? "on" : ""} onClick={like}><Icon n="heart" s={18} fill={p.liked} />{p.likes}</button><button onClick={() => setOpen(!open)}><Icon n="msg" s={18} />{p.comments}</button></div>
    {open && <Comments pid={p.id} me={me} onChange={reload} />}</article>);
}
export default function Feed({ me }) {
  const { t } = useT(), [posts, setPosts] = useState([]), [text, setText] = useState(""), [file, setFile] = useState(null), [busy, setBusy] = useState(false), fileRef = useRef();
  const load = () => api("feed").then(setPosts);
  useEffect(() => { load(); }, []);
  async function submit(e) {
    e.preventDefault(); if (!text.trim() && !file) return; setBusy(true);
    try { const media = file ? await upload(file) : null; await api("posts", { body: { text, media } }); setText(""); setFile(null); if (fileRef.current) fileRef.current.value = ""; await load(); } catch (x) { alert(x.message); } finally { setBusy(false); }
  }
  return (<div><h1>{t("home")}</h1><form className="card composer-card" onSubmit={submit}><div className="row top"><Avatar name={me} size={40} /><textarea rows="3" placeholder={t("feedPlace", { name: me })} value={text} onChange={(e) => setText(e.target.value)} /></div>
    <div className="row"><label className="btn ghost sm"><Icon n="image" s={16} />{t("photo")}<input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => setFile(e.target.files[0] || null)} /></label>{file && <small>{file.name}</small>}<span className="sp" /><button className="btn" disabled={busy}>{t("post")}</button></div></form>
    {posts === null && [0, 1].map((i) => <div key={i} className="card post"><Skeleton lines={3} /></div>)}{posts && posts.length === 0 && <Empty icon="home" title={t("noPosts")} text={t("feedEmpty")} />}{(posts || []).map((p) => <Post key={p.id} p={p} me={me} reload={load} />)}</div>);
}
