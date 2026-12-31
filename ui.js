// Drawing helpers shared by every screen.
export const view = document.getElementById("view"), tabs = document.getElementById("tabs");
const toast = document.getElementById("toast"), ask_ = document.getElementById("ask");
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const date = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
export const many = (n, w = "reflection") => `${n} ${w}${n === 1 ? "" : "s"}`;
export const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export const boat = (cls = "") => `<svg class="boat ${cls}" viewBox="0 0 320 340" aria-hidden="true"><g class="hull" stroke-width="5"><path class="ink" d="M160 14v232" fill="none"/><path class="ink s1" d="M152 34C128 104 100 160 66 214h86z"/><path class="ink s2" d="M168 54c18 62 42 112 72 160h-72z"/><path class="ink h" d="M50 238h216l-34 50H88z"/><path class="trim" d="M72 256h170"/></g><path class="rip" d="M10 304c25-12 50-12 75 0s50 12 75 0 50-12 75 0 50 12 75 0M50 326c25-10 50-10 75 0s50 10 75 0 50-10 75 0" stroke-width="4"/></svg>`;
export const themer = `<button class="themer" type="button" aria-label="Switch theme"><svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 019.500 4 8.500 8.500 0 1020 14.500z"/></svg><svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/></svg></button>`;
export const help = `<p class="small help">Would you like to talk to someone? <a class="link" href="https://findahelpline.com" target="_blank" rel="noopener">Find free support near you<span class="sr"> (opens in a new tab)</span></a></p>`;

const TABS = [
  ["harbour","Harbour",'<path d="M4 11l8-7 8 7v9H4z"/><path d="M9.500 20v-6h5v6"/>'],
  ["compass","Compass",'<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>'],
  ["voyage","Voyage",'<path d="M20 4L4 11l7 2 2 7z"/>'],
  ["anchor","Anchor",'<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 11h8M4 14c0 4 4 7 8 7s8-3 8-7"/>'],
  ["horizon","Horizon",'<path d="M3 17h18M6 21h12M7 17a5 5 0 0110 0M12 4v4M4.500 8.500l2 2M19.500 8.500l-2 2"/>'],
];

/** Draws a screen. flow: one question filling the page, with no tabs. */
export function show(html, { tab, flow = false, note = "", scroll = 0 } = {}) {
  view.className = flow ? "flow" : "";
  view.innerHTML = `<div class="in">${note}${html}</div>`;
  tabs.hidden = !tab;
  tabs.innerHTML = tab ? TABS.map(([id, name, d]) => `<a href="#${id}" ${id === tab ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>${name}</a>`).join("") : "";
  window.theme?.apply();
  scrollTo(0, scroll);
  const h = view.querySelector("h1");
  if (h) { document.title = `${h.textContent.trim().slice(0, 60)} · Swing Sailor`; h.tabIndex = -1; h.focus({ preventScroll: true }); }
}

let timer;
/** A short message at the foot of the page, with an optional action. */
export function say(text, label, run) {
  clearTimeout(timer);
  toast.innerHTML = `<span>${esc(text)}</span>${label ? `<button class="link">${esc(label)}</button>` : ""}`;
  toast.classList.add("on");
  if (label) toast.querySelector("button").onclick = () => { hush(); run(); };
  timer = setTimeout(hush, label ? 9000 : 5000);
}
export function hush() { clearTimeout(timer); toast.classList.remove("on"); toast.textContent = ""; }

/** Asks before something that can't be undone. word: what must be typed first. */
export function ask({ title, body, yes, no = "Cancel", danger = false, word }) {
  return new Promise((done) => {
    ask_.innerHTML = `<form method="dialog"><h2 class="serif" id="at">${esc(title)}</h2><p class="sub">${esc(body)}</p>${word ? `<label class="small" for="aw">Type “${word}” to confirm</label><input type="text" id="aw" autocomplete="off" autocapitalize="off">` : ""}
      <div class="stack"><button class="btn ${danger ? "bad" : ""}" value="yes" ${word ? "disabled" : ""}>${esc(yes)}</button><button class="link" value="no" formnovalidate>${esc(no)}</button></div></form>`;
    ask_.setAttribute("aria-labelledby", "at");
    ask_.returnValue = "no";
    const w = ask_.querySelector("#aw");
    if (w) w.oninput = () => { ask_.querySelector(".btn").disabled = w.value.trim().toLowerCase() !== word; };
    ask_.onclose = () => done(ask_.returnValue === "yes");
    ask_.showModal();
    (w ?? ask_.querySelector('[value="no"]')).focus();
  });
}
