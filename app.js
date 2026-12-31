import { EMOTIONS, EFFECTS, LEVELS, AXES, MEANINGS, HELPED, EXAMPLE } from "./data.js";
import * as cloud from "./cloud.js";
import { view, esc, date, many, own, boat, themer, help, show, say, hush, ask } from "./ui.js";

const ELSE = "Something else", NOTHING = "Nothing yet", OLD = "swing-sailor", DRAFT = "swing-sailor-draft";
let user = null;      // who is signed in
let me = null;        // { name, aside, entries }, newest first
let trying = false;   // looking at the example
let notice = "";      // shown once on the sign-in page
let loadedAt = 0, search = "", shown = 40, voyageAt = 0, fromTab = false;

const sorted = (es) => es.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
const go = (h) => (location.hash === "#" + h ? route() : (location.hash = h));
const swap = (h) => { history.replaceState(null, "", "#" + h); route(); };
const store = (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch {} };
const why = (e) => (navigator.onLine === false || /fetch|network|load failed/i.test(e?.message ?? "") ? "You seem to be offline." : /reflection limit/.test(e?.message ?? "") ? "This journal is full." : "Something went wrong.");
/** Runs a change with its button held, so it can't be sent twice. True when it worked. */
async function busy(button, label, work) {
  const was = button?.textContent;
  if (button) { button.disabled = true; button.textContent = label; }
  try { await work(); return true; }
  catch (e) { console.error(e); say(`${why(e)} Nothing was changed, so please try again.`); return false; }
  finally { if (button?.isConnected) { button.disabled = false; button.textContent = was; } }
}

// ---------- Reading entries from a file or an older version ----------
const words = (a, most) => (Array.isArray(a) ? [...new Set(a.filter((v) => typeof v === "string").map((v) => v.trim().slice(0, 60)).filter(Boolean))].slice(0, most) : []);
function clean(e) {
  if (!e || typeof e.text !== "string" || !e.text.trim() || typeof e.at !== "string" || isNaN(Date.parse(e.at))) return null;
  const effects = {};
  for (const k of EFFECTS) if (e.effects && own(e.effects, k) && LEVELS[e.effects[k] - 1]) effects[k] = e.effects[k];
  return { id: typeof e.id === "string" && /^[\w-]{1,64}$/.test(e.id) ? e.id : newId(), at: new Date(e.at).toISOString(), text: e.text.trim().slice(0, 2000),
    emotions: words(e.emotions, 4), effects, meanings: words(e.meanings, 3), helped: words(e.helped, 20) };
}
const newId = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const older = () => { try { return (JSON.parse(localStorage.getItem(OLD))?.entries ?? []).map(clean).filter(Boolean); } catch { return []; } };

// ---------- Patterns: counted from the person's own answers, never inferred ----------
const tally = (es, key, skip = []) => {
  const n = new Map();
  for (const e of es) for (const v of e[key]) if (!skip.includes(v)) n.set(v, (n.get(v) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]);
};
const repeated = (es, key, skip) => tally(es, key, skip).find(([, c]) => c > 1);
const patterns = () => tally(me.entries, "meanings", [ELSE]).filter(([m, n]) => n > 1 && !me.aside.includes(m)).map(([meaning, n]) => {
  const es = me.entries.filter((e) => e.meanings.includes(meaning));
  return { meaning, n, feel: repeated(es, "emotions", [ELSE]), help: repeated(es, "helped", [NOTHING, ELSE]) };
});
const axesOf = (m) => (own(MEANINGS, m) ? MEANINGS[m] : []);
const link = (kind, v) => `#voyage/${kind}/${encodeURIComponent(v)}`;

const patternCard = (p) => `<div class="card"><p class="serif">Across ${many(p.n)}, you described “${esc(p.meaning)}”.</p>
  <p class="sub">${p.feel ? `You recorded feeling ${esc(p.feel[0].toLowerCase())} in ${p.feel[1]} of them. ` : ""}${p.help ? `“${esc(p.help[0])}” was something you said helped, ${p.help[1]} times.` : ""}</p>
  <div class="acts"><a class="link" href="${link("meaning", p.meaning)}">See these reflections</a><button class="link" data-do="aside" data-m="${esc(p.meaning)}">This doesn't feel like me now</button></div></div>`;
const card = (e) => `<a class="card" href="#entry/${e.id}"><time>${date(e.at)}</time><b class="clamp">${esc(e.text)}</b><span class="tags">${e.emotions.map((x) => `<span>${esc(x)}</span>`).join("")}</span><span class="means">${e.meanings.map(esc).join("; ")}</span></a>`;
const note = () => (trying ? `<div class="note"><span>You're looking at example reflections.</span><button class="link" data-do="own">Start my own</button></div>` : "");
const page = (tab, html, more = {}) => show(html, { tab, note: note(), ...more });
const empty = (h, p) => `<h1>${h}</h1><p class="sub">${p}</p><div class="boatbox">${boat()}</div><a class="btn" href="#reflect">Begin a reflection</a>`;

// ---------- Screens ----------
const screens = {
  harbour() {
    const h = new Date().getHours(), part = h < 5 ? "evening" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening", last = me.entries[0], w = draft(), d = w && touched(w) ? w : null, old = trying ? [] : older();
    page("harbour", `<div class="home"><a href="index.html">Swing Sailor</a><span>${themer}<a href="#settings">Settings</a></span></div>
      <h1>Good ${part}${me.name ? `,<br>${esc(me.name)}` : ""}.</h1><p class="sub">The sea changes. Understanding helps you navigate it.</p>
      <div class="boatbox">${boat()}</div>
      ${d ? `<a class="btn" href="#reflect/${d.step}">Continue your reflection</a><p class="mid"><button class="link" data-do="drop">Leave it and start again</button></p>` : `<a class="btn" href="#reflect">Begin reflection</a>`}
      ${old.length ? `<div class="card gap"><b>This browser has ${many(old.length)} from before accounts.</b><p class="means">They aren't in your account yet.</p><div class="acts"><button class="link" data-do="adopt">Add them to my account</button><button class="link danger" data-do="forget">Delete them</button></div></div>` : ""}
      ${last ? `<h2>Last reflection</h2>${card(last)}` : ""}${help}`);
  },
  compass() {
    const n = me.entries.length;
    if (!n) return page("compass", empty("Your Compass", "Every voyage begins with a single entry. As you reflect over time, your Compass will gradually become clearer."));
    const score = Object.fromEntries(AXES.map((a) => [a, 0]));
    for (const e of me.entries) for (const a of new Set(e.meanings.flatMap(axesOf))) score[a]++;
    const max = Math.max(3, ...Object.values(score)), R = 128, faint = n < 3, ps = patterns();
    const pt = (i, r) => { const t = (i / 8) * 2 * Math.PI - Math.PI / 2; return [200 + r * Math.cos(t), 200 + r * Math.sin(t)]; };
    const svg = `<svg class="compass" viewBox="-70 20 540 360" role="group" aria-label="Compass"><g class="rings" ${faint ? 'stroke-dasharray="3 7"' : ""}><circle cx="200" cy="200" r="${R}"/><circle cx="200" cy="200" r="${R / 2}" opacity=".6"/></g>
      ${AXES.map((a, i) => { const [x, y] = pt(i, (R * score[a]) / max), [lx, ly] = pt(i, R + 20), dx = lx - 200;
        const t = `<text class="${score[a] ? "on" : ""}" x="${lx}" y="${ly + 7}" text-anchor="${Math.abs(dx) < 5 ? "middle" : dx > 0 ? "start" : "end"}">${a}</text>`;
        return score[a] ? `<a href="${link("axis", a)}" aria-label="${a}, ${many(score[a])}"><g ${faint ? 'opacity=".5"' : ""}><path class="ray" d="M200 200L${x} ${y}"/><circle class="tip" cx="${x}" cy="${y}" r="7"/></g>${t}</a>` : t; }).join("")}
      <circle class="hub" cx="200" cy="200" r="4"/></svg>`;
    page("compass", `<h1>Your Compass</h1><p class="sub">Where the meanings in ${many(n)} have pointed so far. Choose a direction to see what's behind it.</p>${svg}
      ${faint ? `<p class="sub">It's still faint. It becomes clearer as you reflect over time.</p>` : ""}
      ${ps.length ? `<h2>Patterns that may be worth noticing</h2>${ps.map(patternCard).join("")}` : faint || me.aside.length ? "" : `<p class="sub">No meaning has repeated yet. When one does, it will appear here.</p>`}
      ${me.aside.length ? `<h2>Set aside</h2>${me.aside.map((m) => `<div class="setaside"><span>“${esc(m)}”</span><button class="link" data-do="unaside" data-m="${esc(m)}">Bring back<span class="sr"> ${esc(m)}</span></button></div>`).join("")}` : ""}`);
  },
  voyage(arg) {
    if (!me.entries.length) return page("voyage", empty("Your Voyage", "Your reflections will gather here, one after another."));
    const cut = arg.indexOf("/"), kind = cut < 0 ? "" : arg.slice(0, cut), v = cut < 0 ? "" : arg.slice(cut + 1);
    const has = { meaning: (e) => e.meanings.includes(v), helped: (e) => e.helped.includes(v), axis: (e) => e.meanings.some((m) => axesOf(m).includes(v)) }[kind];
    const about = kind === "axis" ? `Your Compass points here when you choose ${Object.keys(MEANINGS).filter((m) => MEANINGS[m].includes(v)).map((m) => `“${esc(m)}”`).join(", ").replace(/, (?=[^,]*$)/, " or ")}.` : kind === "helped" ? "You recorded that this helped." : "";
    const back = !fromTab && voyageAt ? voyageAt : 0;
    page("voyage", `<h1>${has ? (kind === "meaning" ? `“${esc(v)}”` : esc(v)) : "Your Voyage"}</h1>${about ? `<p class="sub">${about}</p>` : ""}
      ${has ? `<p class="sub"><a class="link" href="#voyage">See your whole Voyage</a></p>` : me.entries.length > 5 ? `<label class="sr" for="find">Search your reflections</label><input type="search" id="find" placeholder="Search your reflections" value="${esc(search)}">` : ""}<div id="list"></div>`);
    const draw = () => {
      const q = has ? "" : search.trim().toLowerCase();
      const es = me.entries.filter((e) => (has ? has(e) : !q || [e.text, ...e.emotions, ...e.meanings, ...e.helped].some((t) => t.toLowerCase().includes(q))));
      let month = "";
      document.getElementById("list").innerHTML = `<p class="small count1" role="status">${es.length ? many(es.length) : "Nothing matches that."}</p><ol class="line">${es.slice(0, shown).map((e) => {
        const m = new Date(e.at).toLocaleDateString("en-GB", { month: "long", year: "numeric" }), head = m === month ? "" : `<h2>${m}</h2>`; month = m;
        return `<li>${head}${card(e)}</li>`; }).join("")}</ol>${es.length > shown ? `<button class="btn quiet" id="more">Show earlier reflections</button>` : ""}`;
      const more = document.getElementById("more");
      if (more) more.onclick = () => { const at = shown; shown += 40; draw(); view.querySelectorAll(".line .card")[at]?.focus({ preventScroll: true }); };
    };
    draw();
    const find = document.getElementById("find");
    if (find) find.oninput = () => { search = find.value; shown = 40; draw(); };
    scrollTo(0, back);
  },
  anchor() {
    const a = tally(me.entries, "helped", [NOTHING, ELSE]);
    if (!a.length) return page("anchor", empty("Your Anchors", "When you record something that helped, you'll be able to find it here again."));
    page("anchor", `<h1>Your Anchors</h1><p class="sub">Things you've recorded as helpful. They're memories from your own reflections, not recommendations.</p><div class="gap">
      ${a.map(([h, n]) => `<a class="card" href="${link("helped", h)}"><b>${esc(h)}</b><span class="means clamp">Helped after ${many(n, "experience")}, most recently: ${esc(me.entries.find((e) => e.helped.includes(h)).text)}</span></a>`).join("")}</div>`);
  },
  horizon() {
    const n = me.entries.length;
    if (n < 3) return page("horizon", empty("Looking towards the Horizon", `The longer view appears after three reflections.${n ? ` You have ${n} so far.` : ""}`));
    const em = tally(me.entries, "emotions", [ELSE]).slice(0, 6), mean = tally(me.entries, "meanings", [ELSE]).slice(0, 5);
    const ef = EFFECTS.map((k) => [k, me.entries.filter((e) => (e.effects[k] ?? 0) >= 3).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
    const bars = (rows) => rows.map(([k, c]) => `<div class="count"><span>${esc(k)}</span><i style="--w:${(c / rows[0][1]) * 100}%"></i><span>${c} of ${n}</span></div>`).join("");
    page("horizon", `<h1>Looking towards the Horizon</h1><p class="sub">Across ${many(n)}, since ${date(me.entries[n - 1].at)}.</p>
      ${em.length ? `<h2>Emotions you've recorded</h2>${bars(em)}` : ""}${mean.length ? `<h2>What gave experiences their meaning</h2>${bars(mean)}` : ""}
      ${ef.length ? `<h2>What was affected moderately or more</h2>${bars(ef)}` : ""}<p class="sub gap">What do you notice?</p>`);
  },
  entry(id) {
    const e = me.entries.find((x) => x.id === id);
    if (!e) return swap("voyage");
    const row = (t, v) => (v ? `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>` : "");
    page("voyage", `<a class="link" href="#voyage" data-back>Your Voyage</a><h1 class="gap">${date(e.at)}</h1><p class="written">${esc(e.text)}</p>
      <dl class="det">${row("Emotions", e.emotions.join(", "))}${row("How it affected you", EFFECTS.filter((k) => e.effects[k]).map((k) => `${k}: ${LEVELS[e.effects[k] - 1].toLowerCase()}`).join("; "))}${row("What gave it meaning", e.meanings.join("; "))}${row("What helped", e.helped.join(", "))}</dl>
      ${trying ? "" : `<div class="row"><button class="link" data-do="edit" data-id="${e.id}">Edit this reflection</button><button class="link danger" data-do="remove" data-id="${e.id}">Delete this reflection</button></div>`}`);
  },
  settings() {
    if (trying) return swap("harbour");
    const c = window.theme.choice;
    page("harbour", `<a class="link" href="#harbour">Harbour</a><h1 class="gap">Settings</h1>
      <h2><label for="nm">Your first name</label></h2><form id="nameform" class="inline"><input type="text" id="nm" maxlength="40" value="${esc(me.name)}" autocomplete="given-name"><button class="btn quiet">Save</button></form>
      <h2 id="th">Appearance</h2><div class="picks c3" role="radiogroup" aria-labelledby="th">${[["light", "Light"], ["dark", "Dark"], ["system", "Match device"]].map(([v, l]) => `<label class="pick"><input type="radio" name="theme" value="${v}" ${v === c ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
      <h2>Your account</h2><p class="sub wrap">Signed in as ${esc(user.email ?? "")}.</p><div class="row"><button class="link" data-do="out">Sign out</button><button class="link" data-do="outall">Sign out on every device</button></div>
      <h2>Your reflections</h2><p class="sub">They're saved to your account, so they're here on any device you sign in on. <a class="link" href="privacy.html">How your privacy works</a></p>
      <div class="row"><button class="link" data-do="export">Download a copy</button><button class="link" data-do="import">Add from a copy</button><button class="link danger" data-do="wipe">Delete my account</button></div>
      <h2>Support</h2><p class="sub">Swing Sailor isn't therapy or a crisis service, and nobody watches what you write here.</p>${help}`);
    document.getElementById("nameform").onsubmit = (ev) => { ev.preventDefault(); const name = document.getElementById("nm").value.trim();
      busy(ev.submitter, "Saving…", async () => { await cloud.saveProfile({ ...me, name }); me.name = name; }).then((ok) => ok && say("Your name is saved.")); };
    view.querySelectorAll("[name=theme]").forEach((r) => (r.onchange = () => window.theme.set(r.value)));
  },
};

// ---------- A reflection in progress ----------
const QUESTIONS = 5;
const draftKey = () => `${DRAFT}-${user?.id}`;
function draft() {
  if (trying || !user) return null;
  try { const d = JSON.parse(sessionStorage.getItem(draftKey())); return d?.id && Array.isArray(d.emotions) ? d : null; } catch { return null; }
}
const keep = (d) => store(draftKey(), d);
const begin = (e) => ({ id: e?.id ?? newId(), at: e?.at ?? null, text: e?.text ?? "", emotions: [...(e?.emotions ?? [])], effects: { ...e?.effects }, meanings: [...(e?.meanings ?? [])], helped: [...(e?.helped ?? [])], step: 1, editing: !!e });
const touched = (d) => d.editing || d.text.trim() || d.emotions.length;
let saved = null;     // the reflection just saved, for its one confirmation screen

const head = (label, back, close) => `<div class="top"><button class="link" data-act="back">${back}</button><span class="small">${label}</span><button class="link" data-act="leave">${close}</button></div>`;
/** One question. A question with "Something else" gives it an optional box for their own words. */
function step(n) {
  const d = draft();
  if (!d) return swap("harbour");
  const first = n > 1 && !d.text.trim() ? 1 : n > 2 && !d.emotions.length ? 2 : n > 4 && !d.meanings.length ? 4 : n;
  if (first !== n) return swap(`reflect/${first}`);
  d.step = n; keep(d);
  const choices = (key, list, max, open) => {
    const listed = open ? [...list.filter((x) => x !== ELSE), ELSE] : list, mine = d[key].filter((x) => !listed.includes(x));
    const boxes = [...mine, ...listed].map((x) => `<label class="pick"><input type="checkbox" value="${esc(x)}" ${d[key].includes(x) ? "checked" : ""}><span>${esc(x)}</span></label>`).join("");
    return { max, key, open, html: `<fieldset aria-labelledby="q" aria-describedby="lim"><div class="picks ${key === "meanings" ? "c1" : ""}">${boxes}</div></fieldset>
      ${open ? `<div class="other" hidden><label for="else">In your own words, if you'd like</label><input type="text" id="else" maxlength="60" autocomplete="off"></div>` : ""}<p class="limit" id="lim" role="status"></p>` };
  };
  const s = [
    { q: "What happened?", hint: "You don't need to explain it perfectly.", html: `<textarea id="text" maxlength="2000" aria-labelledby="q" placeholder="Describe one specific experience.">${esc(d.text)}</textarea><p class="limit" id="lim" role="status"></p>`, ok: () => !!d.text.trim() },
    { q: "Which emotions were part of this?", hint: "Choose at least one, and up to four. Mixed feelings belong here too.", ...choices("emotions", EMOTIONS, 4, true), ok: () => d.emotions.length > 0 },
    { q: "How did this affect you?", hint: "Answer only the ones that fit. You can leave any of them blank.", html: EFFECTS.map((k, i) => `<div class="scale"><b id="s${i}">${k}</b><button class="link" data-clear="${k}" ${d.effects[k] ? "" : "hidden"}>Clear<span class="sr"> ${k}</span></button><span class="val">${d.effects[k] ? LEVELS[d.effects[k] - 1] : ""}</span><div class="seg" role="radiogroup" aria-labelledby="s${i}">${LEVELS.map((l, j) => `<label><input type="radio" name="s${i}" data-k="${k}" value="${j + 1}" aria-label="${l}" ${d.effects[k] === j + 1 ? "checked" : ""}><span>${j + 1}</span></label>`).join("")}</div><small>${LEVELS[0]}</small><small>${LEVELS[LEVELS.length - 1]}</small></div>`).join(""), ok: () => true },
    { q: "What gave this experience its meaning?", hint: "Choose at least one, and up to three.", ...choices("meanings", [...Object.keys(MEANINGS), ELSE], 3, true), ok: () => d.meanings.length > 0 },
    { q: "What helped, even slightly?", hint: "Choose any that apply, or none.", ...choices("helped", HELPED, 20, true), ok: () => true },
  ][n - 1];
  show(`${head(d.editing ? `Editing, ${n} of ${QUESTIONS}` : `Question ${n} of ${QUESTIONS}`, "Back", d.editing ? "Cancel" : "Close")}<div class="bar"><i style="width:${(n / QUESTIONS) * 100}%"></i></div>
    <h1 id="q">${s.q}</h1><p class="sub">${s.hint}</p>${s.html}<div class="foot"><button class="btn" data-act="next">${n === QUESTIONS ? (d.editing ? "Save changes" : "Save reflection") : "Continue"}</button></div>`, { flow: true });
  const next = view.querySelector("[data-act=next]"), lim = document.getElementById("lim");
  const sync = () => { keep(d); next.disabled = !s.ok(); };
  const area = document.getElementById("text");
  if (area) {
    const fit = () => { area.style.height = "auto"; area.style.height = `${area.scrollHeight + 2}px`; const left = 2000 - area.value.length; lim.textContent = left <= 200 ? `${left} characters left` : ""; };
    area.oninput = () => { d.text = area.value; fit(); sync(); }; fit(); area.focus({ preventScroll: true });
  }
  if (s.key) {
    const other = view.querySelector(".other"), box = document.getElementById("else"), all = [...view.querySelectorAll("fieldset input")], elseBox = all.find((b) => b.value === ELSE);
    let own1 = null; // what they typed in place of "Something else"
    const collect = () => { d[s.key] = all.filter((b) => b.checked).map((b) => (b === elseBox && own1 ? own1 : b.value)).filter((v, i, a) => a.indexOf(v) === i); };
    const limits = () => {
      const full = all.filter((b) => b.checked).length >= s.max;
      all.forEach((b) => (b.disabled = full && !b.checked));
      lim.textContent = full ? `That's ${["", "one", "two", "three", "four"][s.max] ?? s.max}. Untick one to choose another.` : "";
      if (other) other.hidden = !elseBox.checked;
    };
    all.forEach((b) => (b.onchange = () => {
      if (b.checked && s.key === "helped") all.forEach((x) => { if (x !== b && (x.value === NOTHING || b.value === NOTHING)) x.checked = false; });
      limits(); collect(); sync();
      if (b === elseBox && b.checked) box.focus();
    }));
    if (box) box.oninput = () => { own1 = box.value.trim() || null; collect(); sync(); };
    limits();
  }
  view.querySelectorAll("[data-k]").forEach((r) => (r.onchange = () => { d.effects[r.dataset.k] = +r.value; const w = r.closest(".scale"); w.querySelector(".val").textContent = LEVELS[r.value - 1]; w.querySelector("[data-clear]").hidden = false; sync(); }));
  view.querySelectorAll("[data-clear]").forEach((b) => (b.onclick = () => { delete d.effects[b.dataset.clear]; const w = b.closest(".scale"); w.querySelectorAll("input").forEach((i) => (i.checked = false)); w.querySelector(".val").textContent = ""; b.hidden = true; w.querySelector("input").focus(); sync(); }));
  let sending = false;
  view.onclick = async (ev) => {
    const act = ev.target.closest("[data-act]")?.dataset.act;
    if (!act || ev.detail > 1 || sending) return;
    if (act === "back") return n > 1 ? swap(`reflect/${n - 1}`) : leave(d);
    if (act === "leave") return leave(d);
    if (n < QUESTIONS) return go(`reflect/${n + 1}`);
    sending = true;
    const e = clean({ ...d, at: d.at ?? new Date().toISOString() });
    const ok = await busy(next, "Saving…", () => cloud.saveEntries([e]));
    sending = false;
    if (!ok) return;
    me.entries = sorted([e, ...me.entries.filter((x) => x.id !== e.id)]);
    store(draftKey(), null);
    if (d.editing) { swap(`entry/${e.id}`); return say("Your changes are saved."); }
    saved = e; swap("saved");
  };
}
async function leave(d) {
  if (touched(d)) {
    const ok = await ask(d.editing ? { title: "Leave without saving?", body: "Your changes won't be kept. The original reflection stays as it was.", yes: "Leave", no: "Keep editing" }
      : { title: "Leave this reflection?", body: "You can come back to it from Harbour until you close this tab.", yes: "Leave for now", no: "Keep going" });
    if (!ok) return;
  }
  if (d.editing || !touched(d)) store(draftKey(), null);
  swap(d.editing ? `entry/${d.id}` : "harbour");
}
function savedPage() {
  if (!saved) return swap("harbour");
  const p = patterns().find((x) => saved.meanings.includes(x.meaning)), n = me.entries.length; saved = null;
  page("harbour", `<h1>Your reflection is saved.</h1>${p ? `<p class="sub">You've described this more than once.</p>${patternCard(p)}` : `<p class="sub">${n === 1 ? "This is the first entry of your voyage." : "Your Compass now includes this experience."}</p>`}<div class="boatbox">${boat()}</div><a class="btn" href="#compass">See your Compass</a><p class="mid"><a class="link" href="#harbour">Return to Harbour</a></p>${help}`);
}

// ---------- Before the journal: loading, signing in, welcome ----------
function signIn() {
  const said = notice; notice = "";
  show(`<div class="home"><a href="index.html">Swing Sailor</a>${themer}</div><div class="foot gate">${boat()}<h1>Your voyage starts here.</h1><p class="sub">Sign in to open your journal. Your reflections are saved to your account, so they're here on any device you use.</p>
    ${said ? `<p class="sub said" role="alert">${esc(said)}</p>` : ""}
    <button class="btn" data-act="google">Continue with Google</button><p class="small">By continuing, you confirm you're 13 or older and have read <a class="link" href="privacy.html">how your privacy works</a>.</p><p class="mid"><a class="link" href="#example">Look around with example reflections</a></p></div>`, { flow: true });
  view.onclick = async (ev) => { const b = ev.target.closest("[data-act=google]"); if (b && !(await busy(b, "Opening Google…", cloud.google))) say("Google sign-in didn't open. Check your connection and try again."); };
}
function failed(e) {
  console.error(e);
  show(`<div class="foot gate">${boat()}<h1>Your journal didn't open.</h1><p class="sub">${why(e)} Nothing in it has been changed.</p><button class="btn" data-act="again">Try again</button><p class="mid"><button class="link" data-act="out">Sign out</button></p></div>`, { flow: true });
  view.onclick = async (ev) => { const a = ev.target.closest("[data-act]")?.dataset.act; if (a === "again") start(); if (a === "out") signOut("local"); };
}
function welcome(i, google) {
  const meet = [["Every emotion is a wave.<br>Every reflection is a voyage.", "Swing Sailor helps you turn experiences into understanding."], ["This is a place to reflect.", "You describe an experience and say what it meant. Over time, your own answers show what tends to matter to you."],
    ["You decide what it means.", "Patterns only repeat back what you've recorded. If one doesn't feel right, set it aside. Swing Sailor isn't therapy or a crisis service."]][i];
  show(meet ? `<div class="foot gate">${boat()}<h1>${meet[0]}</h1><p class="sub">${meet[1]}</p><button class="btn" data-act="on">Continue</button><div class="dots">${[0, 1, 2, 3].map((k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div></div>`
    : `<form class="foot gate"><h1><label for="nm">What should we call you?</label></h1><p class="sub">Only you see this in your journal. You can leave it blank.</p><input type="text" id="nm" maxlength="40" value="${esc(google)}" autocomplete="given-name"><label class="tick"><input type="checkbox" required><span>I'm 13 or older, and old enough where I live to have my own account.</span></label><button class="btn">Open my journal</button></form>`, { flow: true });
  view.onclick = (ev) => { if (ev.target.closest("[data-act=on]") && ev.detail < 2) welcome(i + 1, google); };
  const form = view.querySelector("form");
  if (form) form.onsubmit = async (ev) => { ev.preventDefault(); const name = document.getElementById("nm").value.trim();
    if (await busy(ev.submitter, "Opening…", () => cloud.saveProfile({ name, aside: [] }))) { me = { name, aside: [], entries: [] }; swap("harbour"); } };
}

// ---------- Moving around ----------
let routed = "";
function route() {
  view.onclick = null; hush();
  let h; try { h = decodeURIComponent(location.hash.slice(1)); } catch { h = ""; }
  if (h === "example" && !user) { trying = true; me = { name: "", aside: [], entries: sorted(EXAMPLE().entries.map(clean)) }; h = "harbour"; }
  if (!me) return user ? null : signIn();
  const cut = h.indexOf("/"), name = cut < 0 ? h : h.slice(0, cut), arg = cut < 0 ? "" : h.slice(cut + 1);
  if (name !== "entry" && name !== "voyage") voyageAt = 0, shown = 40;
  routed = h;
  if (name === "reflect") {
    if (trying) { trying = false; me = null; notice = "Sign in to begin your own reflection."; history.replaceState(null, "", "app.html"); return signIn(); }
    if (arg) return step(Math.min(QUESTIONS, Math.max(1, parseInt(arg, 10) || 1)));
    const d = draft(); if (!d || d.editing) keep(begin()); return swap(`reflect/${draft().step}`);
  }
  if (name === "saved") return savedPage();
  if (own(screens, name)) return screens[name](arg);
  swap("harbour");
}
addEventListener("hashchange", route);
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("a[href^='#']"); if (!a) return;
  fromTab = !!a.closest("nav");
  if (routed.startsWith("voyage") && a.hash.startsWith("#entry/")) voyageAt = scrollY;
}, true);

let leaving = false;
async function signOut(scope, said = "") {
  leaving = true; setTimeout(() => (leaving = false), 3000);
  try { await cloud.signOut(scope); } catch (e) { console.error(e); if (scope === "global") return say("Signing out everywhere didn't work. Please try again."); }
  closed(said);
}
function closed(said) {
  if (user) store(draftKey(), null);
  const open = document.getElementById("ask"); if (open.open) open.close("no");
  user = me = null; trying = false; notice = said; search = ""; saved = null;
  history.replaceState(null, "", "app.html"); route();
}
const toFile = () => { const a = Object.assign(document.createElement("a"), { download: `swing-sailor-${new Date().toISOString().slice(0, 10)}.json`, href: URL.createObjectURL(new Blob([JSON.stringify({ name: me.name, aside: me.aside, entries: me.entries }, null, 2)], { type: "application/json" })) }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
async function addAll(es) {
  const have = new Set(me.entries.map((e) => e.id)), fresh = [...new Map(es.filter((e) => !have.has(e.id)).map((e) => [e.id, e])).values()];
  if (fresh.length) await cloud.saveEntries(fresh);
  me.entries = sorted([...fresh, ...me.entries]); return fresh.length;
}
const actions = {
  own() { trying = false; me = null; history.replaceState(null, "", "app.html"); route(); },
  drop() { store(draftKey(), null); go("reflect"); },
  async aside(b) { const m = b.dataset.m, was = me.aside; if (trying) { me.aside = [...was, m]; } else if (!(await busy(b, "Setting aside…", () => cloud.saveProfile({ ...me, aside: [...was, m] })))) return; me.aside = [...was, m];
    if (routed === "saved") swap("compass"); else route(); say("Set aside. Your reflections haven't changed.", "Undo", () => actions.unaside({ dataset: { m } })); },
  async unaside(b) { const aside = me.aside.filter((x) => x !== b.dataset.m); if (!trying && !(await busy(b.isConnected ? b : null, "Bringing back…", () => cloud.saveProfile({ ...me, aside })))) return; me.aside = aside; route(); },
  edit(b) { keep(begin(me.entries.find((e) => e.id === b.dataset.id))); go("reflect/1"); },
  async remove(b) { const id = b.dataset.id;
    if (!(await ask({ title: "Delete this reflection?", body: "It will be removed from your account for good.", yes: "Delete", no: "Keep it", danger: true }))) return;
    if (await busy(b, "Deleting…", () => cloud.removeEntry(id))) { me.entries = me.entries.filter((e) => e.id !== id); swap("voyage"); say("The reflection is deleted."); } },
  async adopt(b) { let n = 0; if (await busy(b, "Adding…", async () => { n = await addAll(older()); })) { localStorage.removeItem(OLD); route(); say(`${many(n)} added to your account.`); } },
  async forget() { if (await ask({ title: "Delete the older reflections?", body: "They're only in this browser, so this can't be undone.", yes: "Delete", no: "Keep them", danger: true })) { localStorage.removeItem(OLD); route(); } },
  export: toFile,
  import(b) { const f = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" });
    f.onchange = async () => {
      let raw; try { raw = JSON.parse(await f.files[0].text())?.entries; } catch {}
      if (!Array.isArray(raw)) return say("That file isn't a Swing Sailor copy. Nothing was changed.");
      const good = raw.map(clean).filter(Boolean), bad = raw.length - good.length; let n = 0;
      if (await busy(b, "Adding…", async () => { n = await addAll(good); })) say(`${many(n)} added.${good.length - n ? ` ${good.length - n} were already here.` : ""}${bad ? ` ${bad} couldn't be read.` : ""}`);
    }; f.click(); },
  out: () => signOut("local"),
  outall: () => signOut("global"),
  async wipe(b) {
    if (!(await ask({ title: "Delete your account?", body: `This removes your account and ${me.entries.length ? `all ${many(me.entries.length)}` : "everything in it"}. It can't be undone. You may want to download a copy first.`, yes: "Delete my account", no: "Keep it", danger: true, word: "delete" }))) return;
    if (await busy(b, "Deleting…", cloud.deleteAccount)) { try { localStorage.removeItem(OLD); } catch {} await signOut("local", "Your account and everything in it have been deleted."); } },
};
document.addEventListener("click", (ev) => { const b = ev.target.closest("[data-do]"); if (b && ev.detail < 2) actions[b.dataset.do](b); });

// ---------- Opening ----------
async function start(problem) {
  show(`<div class="foot gate">${boat()}<p class="sub" role="status">Opening your journal…</p></div>`, { flow: true });
  try {
    const s = await cloud.session();
    if (!s) { user = me = null; if (problem) notice = problem; return route(); }
    user = s.user; const { profile, entries } = await cloud.load(user.id); loadedAt = Date.now();
    if (!profile) { const m = user.user_metadata ?? {}; return welcome(0, String(m.given_name ?? m.name?.split(" ")[0] ?? "").slice(0, 40)); }
    me = { name: profile.name ?? "", aside: profile.aside ?? [], entries: sorted(entries.map(clean).filter(Boolean)) };
    route();
  } catch (e) { failed(e); }
}
cloud.sb.auth.onAuthStateChange((what, s) => setTimeout(() => {
  if (what === "SIGNED_OUT" && user && !leaving) closed("You've been signed out.");
  else if (s && user && s.user.id !== user.id) location.reload();
  else if (what === "SIGNED_IN" && !user && !trying && me === null && view.querySelector("[data-act=google]")) start();
}));
// Coming back to the tab picks up what was written on another device.
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !me || trying || Date.now() - loadedAt < 30000 || /^(reflect|settings|saved)/.test(routed) || document.querySelector("dialog[open]")) return;
  loadedAt = Date.now();
  try { const id = user.id, { profile, entries } = await cloud.load(id); if (!me || user?.id !== id || !profile) return;
    const next = sorted(entries.map(clean).filter(Boolean)), changed = JSON.stringify([next, profile.aside]) !== JSON.stringify([me.entries, me.aside]);
    me.entries = next; me.aside = profile.aside ?? []; me.name = profile.name ?? ""; if (changed && !/^(reflect|settings|saved)/.test(routed) && document.activeElement?.id !== "find") { const y = scrollY; route(); scrollTo(0, y); } } catch {}
});
start(await cloud.finishSignIn());
