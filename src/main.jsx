import "@fontsource-variable/inter"; import React from "react"; import { createRoot } from "react-dom/client"; import App from "./App"; import "./styles.css"; import { BASE } from "./api";
createRoot(document.getElementById("root")).render(<App />);

// Admin "Custom code" (Settings -> Custom code). The frontend is static now, so the code is fetched from the backend and added to <head> at load.
fetch(BASE + "/api/public/head").then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!d || !d.head_code) return;
  const tpl = document.createElement("template"); tpl.innerHTML = d.head_code;
  tpl.content.childNodes.forEach((n) => {
    if (n.nodeName === "SCRIPT") { const s = document.createElement("script"); for (const a of n.attributes) s.setAttribute(a.name, a.value); s.text = n.textContent; document.head.appendChild(s); } // scripts must be re-created to run
    else document.head.appendChild(n.cloneNode(true));
  });
}).catch(() => {});
