// Menú de ajustes: se arma a partir de una lista de páginas (ver PAGES en app.js).
// Tipos de fila: toggle, choice (botones), select, button, html (contenido que llena la app), link (abre otra página).
const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function createMenu({ pages, get, set, actions = {}, onPage = () => {} }) {
  const root = $("menu"), body = $("menuBody"), title = $("menuTitle"), back = $("menuBack");
  let page = "home";

  function home() {
    const groups = [];
    for (const p of pages) {
      if (p.hidden) continue;
      if (p.group && (!groups.length || groups.at(-1).name !== p.group)) groups.push({ name: p.group, items: [] });
      else if (!groups.length) groups.push({ name: "", items: [] });
      groups.at(-1).items.push(p);
    }
    return `<div class="page">${groups.map((g) => `${g.name ? `<div class="gtitle">${esc(g.name)}</div>` : ""}<div class="group">${g.items.map((p) =>
      `<button class="row" data-go="${p.id}"><span class="ico">${p.icon}</span><span class="txt"><b>${esc(p.title)}</b><small>${esc(p.summary ? p.summary() : "")}</small></span><span class="chev">›</span></button>`).join("")}</div>`).join("")}</div>`;
  }
  function item(it, i) {
    const hint = it.hint ? `<small>${it.hint}</small>` : "";
    if (it.type === "toggle") return `<label class="row"><span class="txt"><b>${esc(it.label)}</b>${hint}</span><span class="switch"><input type="checkbox" data-k="${it.key}" ${get(it.key) ? "checked" : ""}><span></span></span></label>`;
    if (it.type === "choice") return `<div class="row col"><span class="txt"><b>${esc(it.label)}</b>${hint}</span><div class="seg">${it.options.map(([v, t]) =>
      `<button data-k="${it.key}" data-v="${esc(JSON.stringify(v))}" class="${get(it.key) === v ? "sel" : ""}">${esc(t)}</button>`).join("")}</div></div>`;
    if (it.type === "select") { const opts = typeof it.options === "function" ? it.options() : it.options; return `<div class="row"><span class="txt"><b>${esc(it.label)}</b>${hint}</span><select data-k="${it.key}" style="width:auto;max-width:55%">${opts.map(([v, t]) => `<option value="${esc(v)}" ${get(it.key) === v ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`; }
    if (it.type === "button") return `<div class="row col"><div class="btnrow">${(it.buttons || [it]).map((b) => `<button class="${b.style || "secondary"}" data-a="${b.action}">${esc(b.label)}</button>`).join("")}</div>${hint}</div>`;
    if (it.type === "html") return `<div class="row col" id="${it.id}"></div>`;
    if (it.type === "note") return `</div><div class="note">${it.html}</div><div class="group">`;
    if (it.type === "title") return `</div><div class="gtitle">${esc(it.label)}</div><div class="group">`;
    return "";
  }
  function sub(p) { return `<div class="page"><div class="group">${p.items.map(item).join("")}</div></div>`.replace(/<div class="group"><\/div>/g, ""); }

  function show(id) {
    page = id;
    const p = pages.find((x) => x.id === id);
    body.innerHTML = p ? sub(p) : home();
    title.textContent = p ? p.title : "Ajustes";
    back.style.visibility = p ? "visible" : "hidden";
    body.scrollTop = 0;
    onPage(id);
  }
  body.addEventListener("click", (e) => {
    const go = e.target.closest("[data-go]"); if (go) { show(go.dataset.go); return; }
    const a = e.target.closest("[data-a]"); if (a) { actions[a.dataset.a]?.(a); return; }
    const c = e.target.closest("button[data-k]");
    if (c) { set(c.dataset.k, JSON.parse(c.dataset.v)); c.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("sel", b === c)); }
  });
  body.addEventListener("change", (e) => {
    const k = e.target.dataset.k; if (!k) return;
    if (e.target.type === "checkbox") set(k, e.target.checked);
    else if (e.target.tagName === "SELECT") set(k, e.target.value);
  });
  back.onclick = () => show("home");
  $("menuClose").onclick = () => close();
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) close(); });
  function close() { root.hidden = true; document.body.classList.remove("menu-open"); }

  return {
    open(id = "home") { root.hidden = false; document.body.classList.add("menu-open"); show(id); },
    close,
    get isOpen() { return !root.hidden; },
    get page() { return page; },
    rerender() { if (!root.hidden) { const y = body.scrollTop; show(page); body.scrollTop = y; } },
  };
}
