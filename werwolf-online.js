// Werwölfe online: jeder spielt am eigenen Handy. Mit Erzähler (Standard, für alle an einem Tisch) ruft der Gastgeber
// nachts eine Rolle nach der anderen auf und spielt selbst nicht mit. Ohne Erzähler handeln alle gleichzeitig.
// Der ganze Spielstand liegt in room.state. Jede Aktion läuft als Firebase-Transaktion,
// und wer die letzte nötige Aktion macht, schaltet die Phase gleich mit weiter (advance).
// ponytail: Die Rollen stehen offen im Raumzustand, wie die Handkarten bei Wizard.
// Wer in den Entwicklertools schnüffelt, kann schummeln; unter Freunden reicht das.
// Braucht aus werwolf.html: $, $$, ROLE_INFO, shuffle, switchScreen, applyPhaseTheme.
(() => {
const MIN = 4;
const SPECIALS = ["seherin", "hexe", "jaeger", "maedchen", "amor"];
const DEFAULTS = { wolves: 1, roles: { seherin: true, hexe: true, jaeger: true, maedchen: false, amor: true }, mayor: false, reveal: true, narrator: true };
const CAUSE = { wolf: "wurde von den Werwölfen gerissen", gift: "wurde von der Hexe vergiftet", liebe: "ist vor Liebeskummer gestorben", dorf: "wurde vom Dorf gehängt", jaeger: "wurde vom Jäger erschossen" };

const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sess = {
  get() { try { return JSON.parse(sessionStorage.getItem("ww-online")); } catch { return null; } },
  set(v) { try { sessionStorage.setItem("ww-online", JSON.stringify(v)); } catch {} },
  del() { try { sessionStorage.removeItem("ww-online"); } catch {} }
};

let mp = null, room = null, lastHTML = "", wasNight = null, lastMoment = "";
// Was nur auf diesem Handy gilt und ein Neuzeichnen überleben muss
const ui = { flipped: {}, amor: [], heal: false, poison: null, peek: false, cover: false };

/* ================= FIREBASE ERST BEI BEDARF LADEN ================= */
// Firebase lädt erst, wenn jemand einen Online-Raum öffnet (so steht es auch in der Datenschutzerklärung).
const loadJS = src => new Promise((ok, err) => { const el = document.createElement("script"); el.src = src; el.onload = ok; el.onerror = err; document.head.append(el); });
async function getMp() {
  if (mp) return mp;
  if (typeof Multiplayer === "undefined") {
    for (const f of ["app", "database", "auth"]) await loadJS(`https://www.gstatic.com/firebasejs/10.12.2/firebase-${f}-compat.js`);
    await loadJS("qr.js?v=2");
    await loadJS("multiplayer.js");
  }
  return mp ||= Multiplayer.create("werwolf", { maxPlayers: 18 });
}
const me = () => mp?.me;
const roomLink = () => location.origin + location.pathname + "?r=" + mp.code;

/* ================= SPIELREGELN (laufen in Transaktionen) ================= */
function norm(s) {
  s.settings ||= structuredClone(DEFAULTS);
  s.settings.roles ||= {};
  for (const k of ["names", "role", "alive", "ready", "votes", "potions"]) s[k] ||= {};
  for (const k of ["order", "news", "queue", "log", "visions"]) s[k] ||= [];
  s.n ||= {}; s.n.wolf ||= {}; s.n.sus ||= {};
  return s;
}
const nm = (s, id) => s.names?.[id] || room?.players?.[id]?.name || "?";
const alive = s => s.order.filter(id => s.alive[id]);
const holders = (s, r) => alive(s).filter(id => s.role[id] === r);
const log = (s, t) => s.log.push(t);

function deal(s, ids, narrator = null) {
  const st = s.settings, n = ids.length;
  const wolves = Math.max(1, Math.min(st.wolves, Math.floor((n - 1) / 2)));
  const specials = shuffle(SPECIALS.filter(r => st.roles[r])).slice(0, n - wolves);
  const roles = shuffle([...Array(wolves).fill("werwolf"), ...specials, ...Array(n - wolves - specials.length).fill("dorfbewohner")]);
  Object.assign(s, {
    phase: "roles", narrator, order: ids, names: Object.fromEntries(ids.map(id => [id, room.players[id].name])),
    role: {}, alive: {}, ready: {}, votes: {}, n: {}, news: [], queue: [], log: [], visions: [],
    potions: { heal: true, poison: true }, mayor: null, mayorDone: false, lovers: null, lastVotes: null, susTop: null, winner: null, day: 1
  });
  ids.forEach((id, i) => { s.role[id] = roles[i]; s.alive[id] = true; });
}

function startNight(s) { s.phase = "night"; s.n = { step: 1, i: 0, awake: false, wolf: {}, sus: {} }; s.votes = {}; }

/* ----- Mit Erzähler: s.n.i zählt durch die Aufrufe der Nacht, s.n.awake: die Rolle ist gerade wach ----- */
const CALLS = {
  amor: ["<em>Amor</em>", "Amor erwacht und verliebt zwei Spieler.", "Amor schläft wieder ein."],
  liebe: ["Die <em>Verliebten</em>", "Die Verliebten erwachen und schauen sich an. Auf ihrem Handy steht, in wen sie verliebt sind.", "Die Verliebten schlafen wieder ein."],
  werwolf: ["Die <em>Werwölfe</em>", "Die Werwölfe erwachen, erkennen sich und suchen sich ein Opfer.", "Die Werwölfe schlafen wieder ein."],
  seherin: ["Die <em>Seherin</em>", "Die Seherin erwacht und durchschaut einen Spieler.", "Die Seherin schläft wieder ein."],
  hexe: ["Die <em>Hexe</em>", "Die Hexe erwacht. Sie sieht das Opfer und kann heilen oder vergiften.", "Die Hexe schläft wieder ein."]
};
// Bleiben Rollen beim Tod geheim, werden auch tote aufgerufen, sonst verrät die Stille sie
const calls = s => ["amor", "liebe", "werwolf", "seherin", "hexe"].filter(c => {
  if (c === "amor" || c === "liebe") return s.day === 1 && s.order.some(id => s.role[id] === "amor");
  return s.order.some(id => s.role[id] === c && (s.alive[id] || !s.settings.reveal));
});
const called = s => s.n.awake ? calls(s)[s.n.i] : null;
// Darf diese Rolle gerade handeln? Ohne Erzähler: Hexe in Schritt 2, alle anderen in Schritt 1
const turn = (s, role) => s.phase === "night" && (s.narrator ? called(s) === role : s.n.step === (role === "hexe" ? 2 : 1));
function callDone(s, c, present) {
  if (c === "liebe" || !holders(s, c).length) return true;
  if (c === "werwolf") return wolfTarget(s, present) !== undefined;
  if (c === "amor") return !!s.n.amorDone;
  if (c === "seherin") return !!s.n.see;
  return !!s.n.hexeDone || !(s.potions.heal || s.potions.poison);
}
// Der Erzähler drückt weiter: aufwecken, einschlafen lassen, am Ende wird es Morgen
function nextCall(s, present) {
  const c = calls(s)[s.n.i];
  if (!c) return resolveNight(s);
  if (!s.n.awake) { s.n.awake = true; return; }
  if (c === "werwolf") s.n.target = wolfTarget(s, present, true) || null;
  s.n.awake = false;
  s.n.i += c === "amor" && !s.n.amor ? 2 : 1; // niemand verliebt: Aufruf der Verliebten entfällt
}
// Wer weiterschalten darf: der Erzähler, ist er weg oder gibt es keinen, der Gastgeber
const boss = (r, s) => s.narrator && r.players?.[s.narrator] ? s.narrator : Multiplayer.hostOf(r);
const moment = s => [s.phase, s.day, s.n.i, s.n.awake].join("-");
function startDay(s) { s.phase = "day"; s.votes = {}; }

// Opfer der Wölfe, sobald sich alle (anwesenden) lebenden Wölfe auf dasselbe Ziel geeinigt haben
function wolfTarget(s, present, force) {
  const ws = holders(s, "werwolf").filter(id => !force || present.has(id));
  if (!ws.length) return force ? "" : undefined;
  const picks = ws.map(id => s.n.wolf[id]);
  return picks.every(p => p && p === picks[0]) ? picks[0] : undefined;
}

// Schaltet weiter, wenn alle Nötigen gehandelt haben. force: Abwesende gelten als fertig.
function advance(s, present, force = false) {
  const gone = id => force && !present.has(id);
  if (s.phase === "roles") {
    if (s.order.every(id => s.ready[id] || gone(id))) startNight(s);
  } else if (s.phase === "night") {
    if (s.narrator) return; // hier schaltet nur der Erzähler weiter
    if (s.n.step === 1) {
      const target = wolfTarget(s, present, force);
      const seer = holders(s, "seherin")[0], amor = holders(s, "amor")[0];
      if (target === undefined) return;
      if (seer && !s.n.seeDone && !gone(seer)) return;
      if (s.day === 1 && amor && !s.n.amorDone && !gone(amor)) return;
      s.n.target = target || null;
      s.n.step = 2;
    }
    const hexe = holders(s, "hexe")[0];
    if (hexe && (s.potions.heal || s.potions.poison) && !s.n.hexeDone && !gone(hexe)) return;
    resolveNight(s);
  } else if (s.phase === "news") {
    // Jäger oder Bürgermeister nicht mehr da: ihr Zug fällt aus
    while (s.queue.length && gone(s.queue[0].id)) {
      const q = s.queue.shift();
      if (q.t === "jaeger") log(s, `Der Jäger ${nm(s, q.id)} kommt nicht mehr zum Schuss.`);
      else { s.mayor = null; log(s, "Das Amt des Bürgermeisters bleibt frei."); }
    }
    settle(s);
  } else if (s.phase === "mayor" || s.phase === "day") {
    if (!alive(s).every(id => s.votes[id] || gone(id))) return;
    s.phase === "mayor" ? electMayor(s) : lynch(s);
  }
}

function kill(s, id, cause) {
  if (!s.alive[id]) return;
  s.alive[id] = false;
  s.news.push({ id, cause });
  log(s, `${nm(s, id)} ${CAUSE[cause]}.`);
  if (s.role[id] === "jaeger") s.queue.push({ t: "jaeger", id });
  if (s.mayor === id) s.queue.push({ t: "nachfolge", id });
  const partner = s.lovers?.includes(id) && s.lovers.find(x => x !== id);
  if (partner) kill(s, partner, "liebe");
}

function winnerOf(s) {
  const a = alive(s), w = a.filter(id => s.role[id] === "werwolf").length;
  return !w ? "dorf" : w >= a.length - w ? "wolf" : null;
}
// Erst wenn Jäger und Bürgermeister-Nachfolge erledigt sind, steht fest, ob jemand gewonnen hat
function settle(s) {
  if (!alive(s).length) s.queue = [];   // alle tot: niemand mehr zum Erschießen oder Nachfolgen
  if (s.queue.length) return;
  const w = winnerOf(s);
  if (w) { s.winner = w; s.phase = "end"; }
}

function tally(s, votes, weight = () => 1) {
  const t = {};
  for (const [v, x] of Object.entries(votes)) if (s.alive[v]) t[x] = (t[x] || 0) + weight(v);
  const max = Math.max(0, ...Object.values(t));
  return { t, best: Object.keys(t).filter(k => t[k] === max) };
}

function resolveNight(s) {
  const n = s.n, d = s.day, dead = [];
  log(s, `— Nacht ${d} —`);
  if (n.amor) { s.lovers = n.amor; log(s, `Amor verliebt ${nm(s, n.amor[0])} und ${nm(s, n.amor[1])}.`); }
  if (n.see) log(s, `Die Seherin durchschaut ${nm(s, n.see)}: ${ROLE_INFO[s.role[n.see]].label}.`);
  if (n.target) log(s, `Die Werwölfe wählen ${nm(s, n.target)}.`);
  if (n.target && n.heal) log(s, `Die Hexe rettet ${nm(s, n.target)} mit dem Heiltrank.`);
  else if (n.target) dead.push([n.target, "wolf"]);
  if (n.poison) { log(s, `Die Hexe vergiftet ${nm(s, n.poison)}.`); if (!dead.some(x => x[0] === n.poison)) dead.push([n.poison, "gift"]); }
  const sus = tally(s, n.sus);
  s.susTop = sus.best.length === 1 ? { id: sus.best[0], k: sus.t[sus.best[0]] } : null;
  Object.assign(s, { phase: "news", after: "day", news: [], queue: [], lastVotes: null });
  dead.forEach(([id, c]) => kill(s, id, c));
  settle(s);
}

function electMayor(s) {
  const { best } = tally(s, s.votes);
  const id = best[Math.floor(Math.random() * best.length)];
  if (id) { s.mayor = id; log(s, `${nm(s, id)} wird Bürgermeister.`); }
  s.mayorDone = true;
  s.lastVotes = s.votes;
  startDay(s);
}

function lynch(s) {
  const { best } = tally(s, s.votes, v => v === s.mayor ? 2 : 1);
  Object.assign(s, { phase: "news", after: "night", news: [], queue: [], lastVotes: s.votes, susTop: null });
  log(s, `— Tag ${s.day} —`);
  if (best.length === 1 && best[0] !== "-") kill(s, best[0], "dorf");
  else log(s, "Das Dorf hängt niemanden.");
  settle(s);
}

function proceed(s) {
  if (s.phase !== "news" || s.queue.length) return false;
  if (s.after === "night") { s.day++; startNight(s); }
  else if (s.settings.mayor && !s.mayorDone && !s.mayor) { s.phase = "mayor"; s.votes = {}; }
  else startDay(s);
}

/* ================= AKTIONEN ================= */
function act(fn, force = false) {
  const present = new Set(Object.keys(room?.players || {}));
  return mp.transaction("state", s => {
    if (!s) return s;
    norm(s);
    if (fn(s) === false) return;
    advance(s, present, force);
    return s;
  });
}
const mine = (s, role) => s.alive[me()] && s.role[me()] === role;

const ACTIONS = {
  ready: () => { ui.flipped.role = false; return act(s => { if (s.phase !== "roles") return false; s.ready[me()] = true; }); }, // Karte gleich zudecken
  // at: Stand beim Tippen, ein Doppeltipp überspringt so keine Rolle
  next: at => act(s => {
    if (s.phase !== "night" || !s.narrator || boss(room, s) !== me() || moment(s) !== at) return false;
    nextCall(s, new Set(Object.keys(room.players || {})));
  }),
  cover: () => { ui.cover = !ui.cover; render(room); },
  wolf: id => act(s => { if (!turn(s, "werwolf") || !mine(s, "werwolf") || !s.alive[id] || s.role[id] === "werwolf") return false; s.n.wolf[me()] = id; }),
  see: id => act(s => {
    if (!turn(s, "seherin") || !mine(s, "seherin") || s.n.see) return false;
    s.n.see = id; s.visions.push({ day: s.day, id, role: s.role[id] });
  }),
  seeDone: () => act(s => { if (s.phase !== "night" || !s.n.see) return false; s.n.seeDone = true; }),
  amorPick: id => {
    ui.amor = ui.amor.includes(id) ? ui.amor.filter(x => x !== id) : [...ui.amor, id].slice(-2);
    render(room);
  },
  amorDone: () => act(s => {
    if (!turn(s, "amor") || s.day !== 1 || !mine(s, "amor") || s.n.amorDone || ui.amor.length !== 2) return false;
    s.n.amor = ui.amor.slice(); s.n.amorDone = true;
  }),
  sus: id => act(s => { if (s.phase !== "night" || s.narrator || !s.alive[me()]) return false; s.n.sus[me()] = id; }),
  heal: () => { ui.heal = !ui.heal; render(room); },
  poison: id => { ui.poison = ui.poison === id ? null : id; render(room); },
  hexeDone: () => act(s => {
    if (!turn(s, "hexe") || !mine(s, "hexe") || s.n.hexeDone) return false;
    if (ui.heal && s.potions.heal && s.n.target) { s.n.heal = true; s.potions.heal = false; }
    if (ui.poison && s.potions.poison && s.alive[ui.poison]) { s.n.poison = ui.poison; s.potions.poison = false; }
    s.n.hexeDone = true;
  }),
  vote: id => act(s => { if ((s.phase !== "day" && s.phase !== "mayor") || !s.alive[me()]) return false; s.votes[me()] = id; }),
  shoot: id => act(s => {
    const q = s.queue[0];
    if (s.phase !== "news" || q?.t !== "jaeger" || q.id !== me()) return false;
    s.queue.shift();
    if (id !== "-" && s.alive[id]) kill(s, id, "jaeger"); else log(s, `Der Jäger ${nm(s, me())} schießt daneben.`);
    settle(s);
  }),
  successor: id => act(s => {
    const q = s.queue[0];
    if (s.phase !== "news" || q?.t !== "nachfolge" || q.id !== me() || !s.alive[id]) return false;
    s.queue.shift(); s.mayor = id; log(s, `${nm(s, id)} wird neuer Bürgermeister.`);
    settle(s);
  }),
  proceed: () => act(proceed),
  skip: () => act(() => {}, true),
  again: () => act(s => { if (s.phase !== "end") return false; s.phase = "lobby"; }),
  start: () => act(s => {
    if (s.phase !== "lobby") return false;
    const ids = Object.entries(room.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0)).map(([id]) => id);
    const gm = s.settings.narrator ? me() : null, players = ids.filter(id => id !== gm);
    if (players.length < MIN) return false;
    deal(s, players, gm);
    Object.assign(ui, { flipped: {}, amor: [], heal: false, poison: null });
  }),
  wolves: k => act(s => { if (s.phase !== "lobby") return false; s.settings.wolves = +k; }),
  role: r => act(s => { if (s.phase !== "lobby") return false; s.settings.roles[r] = !s.settings.roles[r]; }),
  toggle: k => act(s => { if (s.phase !== "lobby") return false; s.settings[k] = !s.settings[k]; }),
  peek: () => { ui.peek = !ui.peek; render(room); },
  flip: k => {
    const el = $("#onl .flip-card"), b = $("#onl .o-flip");
    ui.flipped[k] = el.classList.toggle("revealed");
    if (b) b.textContent = flipLabel(k);
  },
  share: async () => {
    const url = roomLink();
    try {
      if (navigator.share) await navigator.share({ title: "Werwölfe", text: `Spiel Werwölfe mit uns! Raumcode: ${mp.code}`, url });
      else { await navigator.clipboard.writeText(url); toast("Link kopiert"); }
    } catch {}
  },
  leave: () => {
    if (room?.state?.phase && !["lobby", "end"].includes(room.state.phase) && !confirm("Wirklich gehen? Ohne dich kann die Runde hängen bleiben.")) return;
    leave();
  }
};
function toast(t) { const el = $("#onlToast"); el.textContent = t; setTimeout(() => el.textContent = "", 1800); }

/* ================= ANZEIGE ================= */
const BACK = `<div class="card-face card-back"><div class="back-label">Streng geheim</div><div class="moon"></div>
  <svg class="wolf-icon" viewBox="0 0 200 160" aria-hidden="true"><path d="M100 150 C95 120 80 118 78 95 C76 78 70 60 78 45 C70 40 66 28 70 15 C78 22 82 30 88 26 C92 18 98 12 100 4 C102 12 108 18 112 26 C118 30 122 22 130 15 C134 28 130 40 122 45 C130 60 124 78 122 95 C120 118 105 120 100 150 Z" fill="currentColor"/></svg>
  <div class="back-title">Werwölfe</div><div class="tap-hint">Tippen zum Aufdecken</div></div>`;
const team = r => r === "werwolf" ? "Team Werwölfe" : "Team Dorf";
function front(role, eyebrow, extra = "") {
  const i = ROLE_INFO[role];
  return `<div class="card-face card-front" style="--role-color:${i.color}"><div class="cf-eyebrow">${esc(eyebrow)}</div>${i.icon}
    <div class="cf-role">${i.label}</div><div class="cf-divider"></div><div class="cf-team">${team(role)}</div>${extra}</div>`;
}
const flip = (k, face) => `<div class="flip-card${ui.flipped[k] ? " revealed" : ""}" data-act="flip" data-id="${k}" role="button" aria-label="Karte umdrehen"><div class="flip-inner">${BACK}${face}</div></div>`;
const flipLabel = k => ui.flipped[k] ? "🙈 Karte zudecken" : "👁 Karte aufdecken";
const flipBtn = k => btn("flip", flipLabel(k), "ghost o-flip", k);
const box = (phase, title, desc = "") => `<div class="narr-box"><div class="narr-phase">${phase}</div><div class="narr-title">${title}</div>${desc ? `<div class="narr-desc">${desc}</div>` : ""}</div>`;
const btn = (a, label, cls = "accent", id = "", off = false) => `<button class="btn ${cls}" data-act="${a}"${id !== "" ? ` data-id="${esc(id)}"` : ""}${off ? " disabled" : ""}>${label}</button>`;
const wait = t => `<p class="o-wait">${t}</p>`;

function grid(s, ids, a, { sel, marks = {}, multi = [] } = {}) {
  return `<div class="player-grid">${ids.map(id => `<button class="player-choice${sel === id || multi.includes(id) ? " selected" : ""}" data-act="${a}" data-id="${id}">
    ${esc(nm(s, id))}${s.mayor === id ? '<span class="mark">★</span>' : ""}${marks[id] ? `<small class="o-marks">${marks[id]}</small>` : ""}</button>`).join("")}</div>`;
}
function roleRows(s, ids) {
  return `<div class="reveal-list">${ids.map(id => `<div class="reveal-row${s.role[id] === "werwolf" ? " wolf" : ""}">
    <span class="who">${esc(nm(s, id))}${s.mayor === id ? " ★" : ""}${id === me() ? " (du)" : ""}</span>
    <span class="what">${ROLE_INFO[s.role[id]].label}${s.alive[id] ? "" : " · tot"}</span></div>`).join("")}</div>`;
}

function meBar(s) {
  const id = me(), r = s.role[id];
  if (id === s.narrator) return `<div class="o-me"><span>🎙 Du bist der Erzähler</span>
    <button class="chip${ui.peek ? " active" : ""}" data-act="peek">${ui.peek ? "🙈 Zudecken" : "👁 Alle Rollen"}</button></div>${ui.peek ? roleRows(s, s.order) : ""}`;
  if (!r) return "";
  const lover = s.lovers?.includes(id) && s.lovers.find(x => x !== id);
  const mates = r === "werwolf" ? s.order.filter(x => x !== id && s.role[x] === "werwolf").map(x => esc(nm(s, x))).join(", ") : "";
  return `<div class="o-me">
    <span>${esc(nm(s, id))}${s.alive[id] ? "" : " · 👻 tot"}${s.mayor === id ? " · ★ Bürgermeister" : ""}</span>
    <button class="chip${ui.peek ? " active" : ""}" data-act="peek">${ui.peek ? "🙈 Zudecken" : "👁 Meine Rolle"}</button></div>
    ${ui.peek ? box("Deine Rolle", ROLE_INFO[r].label, [mates && `Mit dir: ${mates}`, lover && `❤ Verliebt in ${esc(nm(s, lover))}`].filter(Boolean).join("<br>")) : ""}`;
}

// Tote schauen zu und sehen alle Rollen
const ghost = s => box("Geistermodus", "Du bist <em>tot</em>.", "Du darfst alle Rollen ansehen. Bitte nichts verraten.")
  + `<div class="narr-actions">${btn("cover", ui.cover ? "🙈 Zudecken" : "👁 Alle Rollen ansehen", "ghost")}</div>` + (ui.cover ? roleRows(s, s.order) : "");

// Tarnaufgabe für alle, die nachts nichts zu tun haben: Von außen sieht dann jeder gleich beschäftigt aus.
function susGrid(s) {
  return `<div class="section-title">Wen verdächtigst du?</div>
    <p class="o-hint">Alle tippen nachts, damit niemand auffällt. Am Morgen zeigt das Dorf, wen die meisten im Verdacht haben.</p>
    ${grid(s, alive(s).filter(x => x !== me()), "sus", { sel: s.n.sus[me()] })}`;
}

function renderLobby(r, s) {
  const host = Multiplayer.hostOf(r) === me();
  const ps = Object.entries(r.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  const st = s.settings, n = ps.length - (st.narrator ? 1 : 0), hostId = Multiplayer.hostOf(r);
  const chip = (a, id, on, label) => `<button class="chip accent${on ? " active" : ""}" data-act="${a}" data-id="${id}"${host ? "" : " disabled"}>${label}</button>`;
  return `<div class="hero" style="border-bottom:none"><div class="eyebrow">Raumcode</div><div class="o-code">${r.code}</div>${qrBild(roomLink())}
      <div class="lede">Mit der Handykamera scannen. Oder Werwölfe am eigenen Handy öffnen und den Code eingeben.</div></div>
    <div style="display:flex;justify-content:center">${btn("share", "Einladung teilen", "ghost")}</div>
    <div class="section-title">Im Dorf <span class="count-badge" style="margin-left:auto">${n} Spieler${st.narrator ? " + Erzähler" : ""}</span></div>
    <div class="players">${ps.map(([id, p], i) => `<div class="player-item"><span class="num">${i + 1}</span><span class="name">${esc(p.name)}</span>
      <small>${id === hostId ? (st.narrator ? "Erzähler" : "Gastgeber") : ""}${id === me() ? (id === hostId ? " · du" : "du") : ""}</small></div>`).join("")}</div>
    <div class="section-title">Einstellungen</div>
    <div class="setting"><div class="setting-label">Erzähler<span class="hint">${st.narrator
      ? "Ihr sitzt zusammen: Der Gastgeber spielt nicht mit, liest vor und weckt nachts eine Rolle nach der anderen."
      : "Alle spielen mit. Nachts tippen alle gleichzeitig, gut aus der Ferne."}</span></div>
      <div class="setting-controls">${chip("toggle", "narrator", st.narrator, st.narrator ? "Mit Erzähler" : "Ohne Erzähler")}</div></div>
    <div class="setting"><div class="setting-label">Werwölfe<span class="hint">Empfehlung: ca. 1 Wolf pro 4 Spieler</span></div>
      <div class="setting-controls">${[1, 2, 3].map(k => chip("wolves", k, st.wolves === k, k)).join("")}</div></div>
    <div class="setting"><div class="setting-label">Sonderrollen<span class="hint">${st.narrator ? "Lunsenmädchen darf heimlich blinzeln, wenn die Wölfe wach sind" : "Lunsenmädchen sieht online, wen die Wölfe gerade wählen"}</span></div>
      <div class="setting-controls">${SPECIALS.map(x => chip("role", x, st.roles[x], ROLE_INFO[x].label)).join("")}</div></div>
    <div class="setting"><div class="setting-label">Regeln</div><div class="setting-controls">
      ${chip("toggle", "mayor", st.mayor, "Bürgermeister")}${chip("toggle", "reveal", st.reveal, "Rollen bei Tod zeigen")}</div></div>
    <div style="margin-top:22px">${host ? btn("start", "Rollen verteilen", "accent big block", "", n < MIN) : ""}</div>
    ${wait(n < MIN ? `Noch ${MIN - n} Spieler nötig.` : host ? "" : "Warte, bis der Gastgeber startet …")}`;
}

function renderRoles(s) {
  const id = me(), r = s.role[id];
  if (id === s.narrator) return box("Rollen", "Alle schauen ihre <em>Karte</em> an.", "Sobald alle bereit sind, beginnt die Nacht.")
    + `<div class="reveal-list">${s.order.map(x => `<div class="reveal-row"><span class="who">${esc(nm(s, x))}</span><span class="what">${s.ready[x] ? "bereit" : "schaut noch"}</span></div>`).join("")}</div>`;
  if (!r) return box("Rollen", "Die Runde <em>läuft</em> schon.", "Du schaust zu. In der nächsten Runde spielst du mit.");
  const mates = r === "werwolf" ? s.order.filter(x => x !== id && s.role[x] === "werwolf").map(x => nm(s, x)) : [];
  const done = s.order.filter(x => s.ready[x]).length;
  return `<div class="card-stage">
      <div class="hand-msg"><div>Deine Rolle</div><div class="player-name">${esc(nm(s, id))}</div></div>
      ${flip("role", front(r, "Deine Rolle", `<div class="cf-desc">${ROLE_INFO[r].desc}</div>${mates.length ? `<div class="cf-mates">Mit dir: ${mates.map(esc).join(", ")}</div>` : ""}`))}
      <div class="card-instr">Halte das Handy so, dass nur du es siehst.</div>
      ${flipBtn("role")}
      ${s.ready[id] ? wait(`Bereit · ${done}/${s.order.length}`) : btn("ready", "Gesehen, bereit")}
    </div>`;
}

// Was der Erzähler nachts sieht. Springt ein Mitspieler für ihn ein, stehen hier keine Geheimnisse (full = false)
function renderNarrator(r, s, full) {
  const c = calls(s)[s.n.i], n = s.n, who = c && holders(s, c), names = ids => ids.map(x => `<b>${esc(nm(s, x))}</b>`).join(", ");
  const go = (label, cls = "accent primary-action") => `<div class="narr-actions">${btn("next", label, cls, moment(s))}</div>`;
  if (!c) return box(`Nacht ${s.day}`, "Es wird <em>hell</em>.", "„Das ganze Dorf öffnet die Augen.“") + go("☀ Das Dorf erwacht");
  const [title, wake, sleep] = CALLS[c];
  if (!n.awake) return box(`Nacht ${s.day}`, title, `„${n.i ? "" : "Das Dorf schläft ein, alle schließen die Augen. "}${wake}“`) + go("🔔 Aufwecken");
  const done = callDone(s, c, new Set(Object.keys(r.players || {})));
  const picks = [...new Set(Object.values(n.wolf))];
  const info = !full ? "" : c === "liebe" ? `Verliebt: ${names(n.amor || [])}`
    : !who.length ? "Die Rolle ist schon tot. Ruf sie trotzdem auf und warte kurz, damit es keiner merkt."
    : `Wach: ${names(who)}` + (c === "werwolf" && picks.length ? `<br>${done ? "Opfer" : "Noch uneinig"}: ${names(picks)}`
      : c === "seherin" && n.see ? `<br>Durchschaut ${names([n.see])}: ${ROLE_INFO[s.role[n.see]].label}`
      : c === "amor" && n.amor ? `<br>Verliebt: ${names(n.amor)}`
      : c === "hexe" ? `<br>Opfer der Wölfe: ${n.target ? names([n.target]) : "niemand"}${n.heal ? "<br>Sie heilt." : ""}${n.poison ? `<br>Sie vergiftet ${names([n.poison])}.` : ""}` : "");
  return box(`Nacht ${s.day} · wach`, title, `„${wake}“`) + (info ? `<p class="o-hint" style="text-align:center">${info}</p>` : "")
    + (done ? go(`😴 ${sleep}`) : wait("Wählt noch …") + go("Ohne Auswahl weiter", "ghost"));
}

function renderNight(s) {
  const id = me(), r = s.role[id], n = s.n, d = s.day;
  if (id === s.narrator) return "";
  if (!r) return box(`Nacht ${d}`, "Das Dorf <em>schläft</em>.");
  if (!s.alive[id]) return ghost(s);
  const inLove = called(s) === "liebe" && n.amor?.includes(id);
  // Mit Erzähler sehen alle Schlafenden genau dasselbe, egal welche Rolle sie haben
  if (s.narrator && called(s) !== r && !inLove) return box(`Nacht ${d}`, "Augen <em>zu</em>.", "Handy vor dich legen und warten, bis der Erzähler dich aufruft.");
  const head = s.narrator ? box(`Nacht ${d}`, "Du bist <em>wach</em>.", "Leise tippen, dann Augen wieder zu, wenn der Erzähler es sagt.") : box(`Nacht ${d}`, "Das Dorf <em>schläft</em>.", n.step === 1 ? "Wer nachts eine Aufgabe hat, erledigt sie jetzt heimlich." : "Gleich wird es hell …");
  let mineHTML = "";
  if (inLove) {
    mineHTML = `<div class="narr-box o-peek"><div class="narr-phase">❤ Verliebt</div><div class="narr-desc">Du bist verliebt in <b>${esc(nm(s, n.amor.find(x => x !== id)))}</b>. Stirbt einer, stirbt auch der andere.</div></div>`;
  } else if (turn(s, r) && r === "werwolf") {
    const picks = {};
    holders(s, "werwolf").forEach(w => { const t = n.wolf[w]; if (t) picks[t] = (picks[t] ? picks[t] + ", " : "") + esc(nm(s, w)); });
    mineHTML = `<div class="section-title">Wen reißt das Rudel?</div><p class="o-hint">Alle Wölfe müssen dasselbe Opfer wählen.</p>
      ${grid(s, alive(s).filter(x => s.role[x] !== "werwolf"), "wolf", { sel: n.wolf[id], marks: picks })}`;
  } else if (turn(s, r) && r === "seherin" && !n.seeDone) {
    mineHTML = n.see
      ? `<div class="card-stage">${flip("see" + d, front(s.role[n.see], nm(s, n.see)))}<div class="card-instr">Tippe auf die Karte.</div>${flipBtn("see" + d)}${s.narrator ? "" : btn("seeDone", "Weiter schlafen")}</div>`
      : `<div class="section-title">Wen durchschaust du?</div>${grid(s, alive(s).filter(x => x !== id), "see")}`;
  } else if (turn(s, r) && r === "amor" && d === 1 && !n.amorDone) {
    mineHTML = `<div class="section-title">Wen verliebst du? (${ui.amor.length}/2)</div><p class="o-hint">Du darfst dich selbst wählen. Stirbt einer, stirbt auch der andere.</p>
      ${grid(s, alive(s), "amorPick", { multi: ui.amor })}<div class="narr-actions">${btn("amorDone", "Verlieben", "accent", "", ui.amor.length !== 2)}</div>`;
  } else if (turn(s, r) && r === "hexe" && !n.hexeDone && (s.potions.heal || s.potions.poison)) {
    const dying = n.target && !ui.heal ? n.target : null;
    mineHTML = `<div class="section-title">Deine Tränke</div>
      <p class="o-hint">${n.target ? `Die Wölfe haben <b>${esc(nm(s, n.target))}</b> gewählt.` : "Die Wölfe haben heute niemanden gewählt."}</p>
      ${s.potions.heal && n.target ? `<div class="narr-actions"><button class="btn ${ui.heal ? "accent" : "ghost"}" data-act="heal">${ui.heal ? "✓ Wird geheilt" : `${esc(nm(s, n.target))} heilen`}</button></div>` : ""}
      ${s.potions.poison ? `<div class="section-title">Gifttrank${ui.poison ? `: ${esc(nm(s, ui.poison))}` : ""}</div>${grid(s, alive(s).filter(x => x !== id && x !== dying), "poison", { sel: ui.poison })}` : ""}
      <p class="o-hint">Heiltrank ${s.potions.heal ? "1/1" : "0/1"} · Gifttrank ${s.potions.poison ? "1/1" : "0/1"}</p>
      <div class="narr-actions">${btn("hexeDone", "Fertig")}</div>`;
  } else if (n.step === 1 && r === "maedchen") {
    const ts = [...new Set(Object.values(n.wolf))].map(t => esc(nm(s, t)));
    mineHTML = `<div class="narr-box o-peek"><div class="narr-phase">Du lunst</div><div class="narr-desc">${ts.length ? `Die Wölfe schauen gerade auf: <b>${ts.join(", ")}</b>` : "Die Wölfe sind noch unentschlossen …"}</div></div>`;
  }
  if (r === "seherin" && s.visions.length) mineHTML += `<div class="section-title">Deine Visionen</div><div class="reveal-list">${s.visions.map(v => `<div class="reveal-row"><span class="who">${esc(nm(s, v.id))}</span><span class="what">Nacht ${v.day} · ${ROLE_INFO[v.role].label}</span></div>`).join("")}</div>`;
  if (s.narrator) return head + (mineHTML
    ? (ui.cover ? "" : mineHTML) + `<div class="narr-actions">${btn("cover", ui.cover ? "👁 Wieder aufdecken" : "🙈 Zudecken", "ghost")}</div>`
    : wait("Fertig. Du kannst die Augen schließen."));
  return head + mineHTML + susGrid(s);
}

function renderNews(r, s) {
  const id = me(), host = boss(r, s) === id, q = s.queue[0];
  const morning = s.after === "day";
  let h = box(morning ? `Morgen · Tag ${s.day}` : `Abend · Tag ${s.day}`,
    s.news.length ? (morning ? "Das Dorf <em>erwacht</em> und trauert." : "Das Urteil ist <em>gefallen</em>.") : (morning ? "Alle haben die Nacht <em>überlebt</em>." : "Heute stirbt <em>niemand</em>."));
  h += s.news.map(({ id: d, cause }) => s.settings.reveal
    ? `<div class="o-death" style="--role-color:${ROLE_INFO[s.role[d]].color}"><div class="survivor-icon">${ROLE_INFO[s.role[d]].icon}</div><div><b>${esc(nm(s, d))}</b> war <b>${ROLE_INFO[s.role[d]].label}</b><small>${CAUSE[cause]}</small></div></div>`
    : `<div class="o-death"><div><b>${esc(nm(s, d))}</b><small>${CAUSE[cause]} · Rolle bleibt geheim</small></div></div>`).join("");
  if (s.lastVotes) h += `<div class="section-title">Wer hat wen gewählt</div><div class="reveal-list">${Object.entries(s.lastVotes).map(([v, t]) =>
    `<div class="reveal-row"><span class="who">${esc(nm(s, v))}${v === s.mayor ? " ★" : ""}</span><span class="what">${t === "-" ? "niemanden" : esc(nm(s, t))}</span></div>`).join("")}</div>`;
  if (s.susTop) h += `<p class="o-hint">Verdacht der Nacht: <b>${esc(nm(s, s.susTop.id))}</b> (${s.susTop.k} ${s.susTop.k === 1 ? "Stimme" : "Stimmen"})</p>`;
  if (q?.t === "jaeger") h += q.id === id
    ? `<div class="section-title">Du bist Jäger. Wen nimmst du mit?</div>${grid(s, alive(s), "shoot")}<div class="narr-actions">${btn("shoot", "Daneben schießen", "ghost", "-")}</div>`
    : wait(`Der Jäger ${esc(nm(s, q.id))} legt an …`);
  else if (q?.t === "nachfolge") h += q.id === id
    ? `<div class="section-title">Wer wird dein Nachfolger als Bürgermeister?</div>${grid(s, alive(s), "successor")}`
    : wait(`${esc(nm(s, q.id))} bestimmt den neuen Bürgermeister …`);
  else h += host ? `<div class="narr-actions">${btn("proceed", morning ? (s.settings.mayor && !s.mayorDone ? "Zur Bürgermeisterwahl" : "Der Tag beginnt") : "Die Nacht bricht herein", "accent primary-action")}</div>` : wait(`Der ${s.narrator ? "Erzähler" : "Gastgeber"} macht gleich weiter …`);
  return h;
}

function renderVote(s) {
  const id = me(), mayor = s.phase === "mayor";
  const voted = alive(s).filter(x => s.votes[x]).length, total = alive(s).length;
  const h = mayor
    ? box("Nach der ersten Nacht", "Wer wird <em>Bürgermeister</em>?", "Seine Stimme zählt bei jeder Abstimmung doppelt.")
    : box(`Tag ${s.day}`, "Wer ist <em>verdächtig</em>?", `Diskutiert, dann stimmt jeder ab.${s.mayor ? ` Die Stimme von ${esc(nm(s, s.mayor))} ★ zählt doppelt.` : ""} Bei Gleichstand stirbt niemand.`);
  if (!s.role[id]) return h + wait(`${voted}/${total} haben abgestimmt.`);
  if (!s.alive[id]) return h + wait(`${voted}/${total} haben abgestimmt.`) + ghost(s);
  const ids = mayor ? alive(s) : alive(s).filter(x => x !== id);
  return h + grid(s, ids, "vote", { sel: s.votes[id] })
    + (mayor ? "" : `<div class="narr-actions"><button class="btn ${s.votes[id] === "-" ? "accent" : "ghost"}" data-act="vote" data-id="-">Niemanden hängen</button></div>`)
    + wait(`${voted}/${total} haben abgestimmt. Du kannst deine Stimme ändern, bis alle fertig sind.`);
}

function renderEnd(r, s) {
  const host = Multiplayer.hostOf(r) === me();
  const won = s.role[me()] && ((s.winner === "wolf") === (s.role[me()] === "werwolf"));
  return `<div class="hero" style="border-bottom:none"><div class="eyebrow">${s.role[me()] ? (won ? "Gewonnen!" : "Verloren") : "Spiel beendet"}</div>
      <h1 class="fx-shine">${s.winner === "dorf" ? "Das Dorf gewinnt" : "Die Werwölfe gewinnen"}</h1>
      <div class="lede">${s.winner === "dorf" ? "Alle Werwölfe wurden gefunden." : "Die Wölfe haben das Dorf überwältigt."}</div></div>
    ${s.news.length ? renderNewsDeaths(s) : ""}
    <div class="reveal-card"><h3>Alle <em>Rollen</em></h3>${roleRows(s, s.order)}</div>
    <div class="reveal-card"><h3>Die <em>Chronik</em></h3><ul class="o-log">${s.log.map(t => t.startsWith("—") ? `<li class="h">${esc(t.replace(/—/g, "").trim())}</li>` : `<li>${esc(t)}</li>`).join("")}</ul></div>
    <div class="narr-actions">${host ? btn("again", "Neue Runde (gleicher Raum)") : wait("Der Gastgeber kann eine neue Runde starten.")}</div>`;
}
const renderNewsDeaths = s => `<p class="o-hint">Zuletzt gestorben: ${s.news.map(x => `<b>${esc(nm(s, x.id))}</b> (${CAUSE[x.cause]})`).join(", ")}</p>`;

// Gastgeber darf weitermachen, wenn nur noch Abwesende fehlen (z. B. Handy gesperrt)
function stuck(r, s) {
  const present = new Set(Object.keys(r.players || {}));
  if (!s.order.some(id => !present.has(id))) return false;
  const c = structuredClone(s);
  advance(c, present, true);
  return JSON.stringify(c) !== JSON.stringify(s);
}

function render(r) {
  if (!r) return;
  room = r;
  const s = norm(structuredClone(r.state || { phase: "lobby" }));
  const night = s.phase === "night";
  if (night !== wasNight) { applyPhaseTheme(night); wasNight = night; }
  const inGame = s.phase !== "lobby", lead = boss(r, s) === me();
  // Neuer Abschnitt: alles Aufgedeckte wieder zudecken
  if (moment(s) !== lastMoment) { lastMoment = moment(s); Object.assign(ui, { peek: false, cover: false }); }
  let h = s.phase === "lobby" ? renderLobby(r, s)
    : (s.phase !== "end" ? meBar(s) : "") + (
      s.phase === "roles" ? renderRoles(s)
      : night ? renderNight(s) + (s.narrator && lead ? (me() === s.narrator ? "" : '<div class="section-title">Der Erzähler ist weg, du springst ein</div>') + renderNarrator(r, s, me() === s.narrator) : "")
      : s.phase === "news" ? renderNews(r, s)
      : s.phase === "end" ? renderEnd(r, s)
      : renderVote(s));
  if (inGame && s.phase !== "end" && lead && stuck(r, s))
    h += `<div class="narr-actions">${btn("skip", "Ohne die Abwesenden weiter", "ghost")}</div>`;
  h += `<div class="o-foot"><span>Raum ${r.code}</span>${btn("leave", "Raum verlassen", "ghost")}</div><div class="o-toast" id="onlToast"></div>`;
  if (h === lastHTML) return;
  lastHTML = h;
  $("#onl").innerHTML = h;
  $("#phaseIndicator").textContent = { lobby: "Lobby", roles: "Rollen", night: `Nacht ${s.day}`, news: `Tag ${s.day}`, mayor: "Wahl", day: `Tag ${s.day}`, end: "Ende" }[s.phase] || "";
  if (s.phase === "lobby") Object.assign(ui, { flipped: {}, amor: [], heal: false, poison: null, peek: false, cover: false });
  if (s.phase === "end") window.fx?.burst();
  if (inGame) stayAwake();
}

// Bildschirm anlassen: nachts liegt das Handy da, und ein gesperrtes fliegt aus dem Raum
let wake = null;
async function stayAwake() {
  if (wake || document.hidden) return;
  try { wake = await navigator.wakeLock?.request("screen"); wake?.addEventListener("release", () => { wake = null; }); } catch {}
}
document.addEventListener("visibilitychange", () => { if (room?.state && room.state.phase !== "lobby") stayAwake(); });

$("#onl").addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  ACTIONS[el.dataset.act]?.(el.dataset.id, el);
});

/* ================= RAUM BETRETEN / VERLASSEN ================= */
function myName() {
  const n = $("#oName").value.trim();
  if (!n) { $("#oErr").textContent = "Bitte zuerst einen Namen eingeben."; $("#oName").focus(); return null; }
  try { localStorage.setItem("ww-name", n); } catch {}
  return n;
}
async function enter(m) {
  sess.set({ code: m.code, name: m.name || "" });
  history.replaceState(null, "", "?r=" + m.code);
  lastHTML = ""; wasNight = null;
  switchScreen("screen-online");
  m.onChange(r => r ? render(r) : (leave(), $("#oErr").textContent = "Der Raum wurde geschlossen."));
}
async function create() {
  const name = myName(); if (!name) return;
  $("#oCreate").disabled = true;
  try { const m = await getMp(); await m.host(name, { phase: "lobby", settings: DEFAULTS }); await enter(Object.assign(m, { name })); }
  catch (e) { $("#oErr").textContent = "Raum konnte nicht erstellt werden. Internet da?"; console.error(e); }
  $("#oCreate").disabled = false;
}
async function join(code, name = myName()) {
  if (!name) return;
  if (String(code).trim().length < 5) { $("#oErr").textContent = "Code prüfen."; return; }
  $("#oJoin").disabled = true;
  try { const m = await getMp(); await m.join(code, name); await enter(Object.assign(m, { name })); }
  catch (e) { $("#oErr").textContent = e.message || "Beitritt fehlgeschlagen."; sess.del(); }
  $("#oJoin").disabled = false;
}
async function leave() {
  sess.del();
  history.replaceState(null, "", location.pathname);
  room = null; lastHTML = "";
  await mp?.leave();
  applyPhaseTheme(false);
  $("#phaseIndicator").textContent = "";
  switchScreen("screen-ostart");
}

$("#goOnline").addEventListener("click", () => switchScreen("screen-ostart"));
$("#goLocal").addEventListener("click", () => switchScreen("screen-setup"));
$("#oCreate").addEventListener("click", create);
$("#oJoin").addEventListener("click", () => join($("#oCode").value));
$("#oCode").addEventListener("input", e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
$("#oCode").addEventListener("keydown", e => { if (e.key === "Enter") join(e.target.value); });
try { $("#oName").value = localStorage.getItem("ww-name") || ""; } catch {}

// Neu laden: zurück in denselben Raum. Einladungslink ?r=CODE: Code schon eintragen.
const saved = sess.get(), code = new URLSearchParams(location.search).get("r");
if (saved?.code && saved.name) { switchScreen("screen-ostart"); join(saved.code, saved.name); }
else if (code) { switchScreen("screen-ostart"); $("#oCode").value = code.toUpperCase(); }
})();
