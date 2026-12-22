// Lügner: Anzeige, Animationen und Online-Raum. Regeln: luegner-regeln.js, Zeichnungen: luegner-art.js.
// Der Spielstand liegt in room.state. Jede Änderung zählt s.seq hoch, jedes Handy spielt die Stände der Reihe nach ab (present).
(() => {
const R = REGELN, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const sess = {
  get() { try { return JSON.parse(sessionStorage.getItem("lg-room")); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem("lg-room", JSON.stringify(v)) : sessionStorage.removeItem("lg-room"); } catch {} }
};
document.body.insertAdjacentHTML("afterbegin", ART.DEFS);
$("#shelf").innerHTML = ART.shelf();
$("#swing").insertAdjacentHTML("beforeend", ART.LAMP);

/* ================= BEWEGUNG ================= */
// Seite im Hintergrund oder mehrere Stände im Rückstand: nichts vorspielen, sondern aufholen
let backlog = 0;
const fast = () => document.hidden || backlog > 2;
const sleep = ms => new Promise(r => setTimeout(r, fast() ? 0 : ms));
// Wartet per Uhr statt auf .finished, sonst hängt alles, wenn der Browser die Animation im Hintergrund anhält
function go(el, frames, opt = {}) {
  if (!el) return Promise.resolve();
  const o = { duration: 400, delay: 0, fill: "both", easing: "cubic-bezier(.2,.9,.25,1)", ...opt };
  const total = o.duration + o.delay;
  if (calm || fast()) Object.assign(o, { duration: 1, delay: 0 });
  el.animate(frames, o);
  return sleep(total);
}
const POP = "cubic-bezier(.3,1.6,.5,1)", IN = "cubic-bezier(.6,0,.9,.4)";
const shake = (n = 12, ms = 420) => { if (!calm) document.body.animate(Array.from({ length: 9 }, (_, i) => { const k = n * (1 - i / 8); return { transform: `translate(${(Math.random() - .5) * 2 * k}px, ${(Math.random() - .5) * 2 * k}px)` }; }), { duration: ms }); };
const flash = (c, a = .8, ms = 500) => { const f = $("#flash"); f.style.background = c; f.animate([{ opacity: calm ? 0 : a }, { opacity: 0 }], { duration: ms, easing: "ease-out" }); };
const buzz = p => navigator.vibrate?.(p);
const swingHard = () => { if (!calm) $("#swing").animate([0, 9, -7, 5, -3, 1, 0].map(d => ({ transform: `rotate(${d}deg)` })), { duration: 3200, easing: "ease-in-out" }); };

/* ================= TON (aus, bis man ihn einschaltet) ================= */
let ac = null, loud = false;
const tone = (f, t, { type = "sine", to = f, vol = .2, at = 0 } = {}) => {
  if (!loud || fast()) return;
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t);
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(.0001, s + t);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + t);
};
const noise = (t, { f = 2000, q = .8, vol = .25, at = 0, type = "bandpass" } = {}) => {
  if (!loud || fast()) return;
  const n = ac.sampleRate * t, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), s = ac.currentTime + at;
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = b; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol;
  src.connect(fl).connect(g).connect(ac.destination); src.start(s);
};
const snd = {
  card: () => noise(.09, { f: 3200, vol: .22 }), tap: () => tone(620, .05, { vol: .06 }),
  slam: () => { tone(120, .7, { to: 32, vol: .6 }); noise(.5, { f: 700, vol: .5 }); tone(233, .6, { type: "sawtooth", to: 220, vol: .12 }); tone(247, .6, { type: "sawtooth", to: 233, vol: .12 }); },
  flip: () => noise(.12, { f: 1800, vol: .3 }), good: () => [523, 659, 784].forEach((f, i) => tone(f, .5, { at: i * .09, vol: .14, type: "triangle" })),
  bad: () => [220, 208, 155].forEach((f, i) => tone(f, .5, { at: i * .13, vol: .16, type: "sawtooth" })),
  heart: () => { tone(62, .16, { to: 38, vol: .7 }); tone(54, .2, { to: 34, vol: .55, at: .19 }); },
  gulp: () => [0, .2, .4].forEach(at => tone(190, .13, { to: 90, vol: .25, at })), clink: () => { tone(2100, .5, { vol: .12 }); tone(3170, .4, { vol: .08 }); },
  smash: () => { noise(.6, { f: 5200, vol: .55, type: "highpass" }); [2400, 3300, 4100, 2900].forEach((f, i) => tone(f, .35, { at: i * .05, vol: .1 })); tone(80, .8, { to: 28, vol: .6 }); },
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .7, { at: i * .12, vol: .16, type: "triangle" }))
};
const ICON = {
  leave: '<path d="M15 5l-7 7 7 7"/>', rules: '<path d="M9 9a3 3 0 1 1 4.5 2.600c-1 .6-1.5 1.2-1.5 2.400M12 18v.01"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  on: '<path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>', off: '<path d="M4 10v4h4l5 4V6l-5 4zM17 10l4 4M21 10l-4 4"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.500a4.5 4.5 0 0 0 7 0M9 9.500v.01M15 9.500v.01"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
function icons() {
  $$("[data-leave]").forEach(b => b.innerHTML = icon("leave")); $$(".ico[data-rules]").forEach(b => b.innerHTML = icon("rules")); $$(".ico[data-close]").forEach(b => b.innerHTML = icon("close"));
  $$("[data-sound]").forEach(b => { b.innerHTML = icon(loud ? "on" : "off"); b.setAttribute("aria-pressed", loud); });
}

/* ================= FUNKEN, SPLITTER, STAUB ================= */
const cv = $("#sparks"), cx = cv.getContext("2d"), dv = $("#dust"), dx = dv.getContext("2d");
let parts = [], ticking = false, motes = [];
const size = () => { for (const c of [cv, dv]) { const k = c === cv ? Math.min(devicePixelRatio, 2) : 1; c.width = innerWidth * k; c.height = innerHeight * k; } };
function sparks(x, y, { n = 60, colors = ["#FFD36B", "#FF9A3C", "#fff"], speed = 12, up = 4, kind = "spark", s = 3 } = {}) {
  if (calm || fast()) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, v = speed * (.25 + Math.random() * .75);
    parts.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, r: a, vr: (Math.random() - .5) * .4, life: 1, d: .009 + Math.random() * .016, c: colors[i % colors.length], s: s * (.5 + Math.random()), p: Array.from({ length: 3 }, () => .5 + Math.random()) });
  }
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
}
function tick() {
  const k = Math.min(devicePixelRatio, 2);
  cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => (p.life -= p.d) > 0);
  for (const p of parts) {
    p.vy += p.kind === "spark" ? .16 : .42; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    cx.globalAlpha = Math.min(1, p.life * 2);
    if (p.kind === "spark") { cx.strokeStyle = p.c; cx.lineWidth = p.s; cx.lineCap = "round"; cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); cx.stroke(); }
    else { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.beginPath(); cx.moveTo(0, -p.s * p.p[0]); cx.lineTo(p.s * p.p[1], p.s * .7); cx.lineTo(-p.s * p.p[2], p.s * .5); cx.closePath(); cx.fill(); cx.strokeStyle = "rgba(255,255,255,.7)"; cx.lineWidth = .8; cx.stroke(); cx.restore(); }
  }
  cx.globalAlpha = 1;
  if (parts.length) requestAnimationFrame(tick); else { ticking = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
}
function dust() {
  setTimeout(() => requestAnimationFrame(dust), 45); // gut 20 Bilder pro Sekunde genügen für Staub
  if (document.hidden || $(".scene.on")) return;
  dx.clearRect(0, 0, dv.width, dv.height);
  for (const m of motes) {
    m.t += .012 * m.v; const x = (m.x + Math.sin(m.t * 2 + m.p) * .03) * dv.width, y = ((m.y - m.t * .05) % 1 + 1) % 1, near = 1 - Math.min(1, Math.abs(x / dv.width - .5) / (.12 + y * .5));
    dx.fillStyle = `rgba(255,220,160,${.55 * near * m.v})`; dx.beginPath(); dx.arc(x, y * dv.height, m.r, 0, 6.3); dx.fill();
  }
}

/* ================= FIREBASE ERST BEI BEDARF LADEN ================= */
// Firebase lädt erst, wenn jemand einen Raum öffnet oder betritt (so steht es auch in der Datenschutzerklärung).
let mp = null, room = null, shown = null, chain = Promise.resolve(), seen = -1, seenAt = 0, busy = false;
const loadJS = src => new Promise((ok, err) => { const el = document.createElement("script"); el.src = src; el.onload = ok; el.onerror = err; document.head.append(el); });
async function getMp() {
  if (mp) return mp;
  if (!window.firebase) for (const f of ["app", "database", "auth"]) await loadJS(`https://www.gstatic.com/firebasejs/10.12.2/firebase-${f}-compat.js`);
  if (typeof Multiplayer === "undefined") await loadJS("multiplayer.js");
  return mp ||= Multiplayer.create("luegner", { maxPlayers: R.MAX });
}
const me = () => mp?.me, state = () => R.norm(structuredClone(room?.state || { phase: "lobby" }));
const people = () => Object.entries(room?.players || {}).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const boss = () => Multiplayer.hostOf(room) === me();
const nm = (s, id) => s.names[id] || room?.players?.[id]?.name || "?";
const who = (s, id) => id === me() ? "Du" : esc(nm(s, id));
// Ohne lokale Vorschau speichern: Sonst sähe man bei zwei gleichzeitigen Zügen kurz einen Stand, den es nie gab
const act = fn => mp?.ref()?.child("state").transaction(s => {
  if (!s) return s;
  R.norm(s);
  if (fn(s) === false) return;
  s.seq = (s.seq || 0) + 1;
  return s;
}, undefined, false).catch(e => { console.error(e); toast("Keine Verbindung"); });

/* ================= START ================= */
let pickI = Math.max(0, ART.MASKS.findIndex(m => m.k === store.get("lg-mask")));
if (!store.get("lg-mask")) pickI = Math.floor(Math.random() * ART.MASKS.length);
$("#reel").innerHTML = ART.MASKS.map(m => `<div class="m" style="--c:${m.c}">${ART.mask(m.k)}</div>`).join("");
function spin(d = 0) {
  const n = ART.MASKS.length; pickI = (pickI + d + n) % n;
  $$("#reel .m").forEach((el, i) => {
    let o = (i - pickI + n) % n; if (o > n / 2) o -= n;
    el.dataset.d = o;
    el.style.transform = `translateX(-50%) translateX(${o * 58}%) scale(${o ? .72 - Math.abs(o) * .06 : 1}) rotateY(${o * -18}deg)`;
    el.style.opacity = Math.abs(o) > 2 ? 0 : 1; el.style.zIndex = 5 - Math.abs(o);
  });
  $("#maskName").textContent = ART.MASKS[pickI].n;
  if (d) { store.set("lg-mask", ART.MASKS[pickI].k); snd.card(); buzz(8); }
}
$("#prevMask").onclick = () => spin(-1); $("#nextMask").onclick = () => spin(1);
let sx = null;
$("#reel").addEventListener("pointerdown", e => { sx = e.clientX; });
addEventListener("pointerup", e => { if (sx === null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 30) spin(d < 0 ? 1 : -1); });

function myName() {
  const n = $("#name").value.trim();
  if (!n) { $("#err").textContent = "Gib zuerst deinen Namen ein."; $("#name").focus(); return null; }
  store.set("ww-name", n); $("#err").textContent = "";
  return n;
}
const lock = on => { $("#open").disabled = $("#join").disabled = on; };
async function enter(name, code) {
  lock(true);
  try {
    const m = await getMp();
    room = null; // die Gäste, die schon da sind, damit niemand dieselbe Maske bekommt
    if (code) room = await m.join(code, name); else await m.host(name, { phase: "lobby", settings: { limit: 60 }, seq: 1 });
    sess.set({ code: m.code, name }); history.replaceState(null, "", "?r=" + m.code);
    seen = -1; shown = null; chain = Promise.resolve(); backlog = 0; emoAt.clear();
    await m.setMine({ mask: freeMask(ART.MASKS[pickI].k) });
    fresh = true; m.onChange(onRoom);
    awake();
  } catch (e) {
    console.error(e); sess.set(null);
    $("#err").textContent = /nicht gefunden|voll/.test(e.message) ? e.message + "." : "Das hat nicht geklappt. Hast du Internet?";
  }
  lock(false);
}
function freeMask(want) {
  const taken = new Set(people().filter(([id]) => id !== me()).map(([, p]) => p.data?.mask)), i = ART.MASKS.findIndex(m => m.k === want);
  for (let k = 0; k < ART.MASKS.length; k++) { const m = ART.MASKS[(i + k) % ART.MASKS.length].k; if (!taken.has(m)) return m; }
  return want;
}
async function leave(msg = "") {
  sess.set(null); history.replaceState(null, "", location.pathname); document.body.classList.remove("invited");
  clearTimeout(timer); const m = mp, s = room && state();
  if (s && m) await act(x => R.quit(x, m.me));
  room = null; shown = null; closeScenes(); view("start"); $("#err").textContent = msg;
  await m?.leave();
}
$("#open").onclick = () => { const n = myName(); if (n) enter(n); };
$("#enter").onsubmit = e => {
  e.preventDefault(); if ($("#join").disabled) return;
  const c = $("#code").value; if (!c && !document.body.classList.contains("invited")) { $("#code").focus(); return; }
  const n = myName(); if (!n) return;
  if (c.length < 5) { $("#err").textContent = "Der Code hat 5 Zeichen."; return; }
  enter(n, c);
};
$("#code").oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); };

/* ================= RAUM ================= */
const emoAt = new Map();
let fresh = true;
function onRoom(r) {
  if (!r) { leave("Die Bar wurde geschlossen."); return; }
  const first = fresh; fresh = false; room = r;
  const s = state(), ps = people(), mine = r.players?.[me()]?.data?.mask;
  // Zwei kamen im selben Moment mit derselben Maske: Der Spätere wechselt
  if (s.phase === "lobby" && mine && ps.slice(0, ps.findIndex(p => p[0] === me())).some(p => p[1].data?.mask === mine)) mp.setMine({ mask: freeMask(mine) });
  for (const [id, p] of people()) { const e = p.data?.emote; if (e && emoAt.get(id) !== e.t) { emoAt.set(id, e.t); if (!first) emote(id, e.k); } }
  if ((s.seq || 0) !== seen) {
    seen = s.seq || 0; seenAt = Date.now(); backlog++; lockTurn();
    chain = chain.then(() => { if (room) return present(s); }).catch(console.error).finally(() => { backlog--; if (!backlog && room) refresh(shown || s); });
  } else if (!backlog && shown) refresh(shown);
  arm(s);
}

// Zeitlimit und automatisches Weiter. Der Gastgeber schaltet, fällt er aus, springen die anderen gestaffelt ein.
let timer = 0;
const WAIT = { deal: 5200, turn: 1800, reveal: 8200, live: 7600, dead: 8600 };
function budget(s) {
  if (s.phase === "play") {
    const grace = s.last ? WAIT.turn : WAIT.deal;
    return !room.players?.[s.turn] ? grace + 7000 : s.settings.limit ? grace + s.settings.limit * 1000 : null;
  }
  if (s.phase === "reveal") return WAIT.reveal + (room.players?.[s.call.drinker] ? 30000 : 3000);
  if (s.phase === "drunk") return s.drink.dead ? WAIT.dead : WAIT.live;
  return null;
}
function arm(s) {
  clearTimeout(timer);
  const ms = budget(s); if (ms === null) return;
  const ids = people().map(p => p[0]), host = Multiplayer.hostOf(room), rank = [host, ...ids.filter(id => id !== host)].indexOf(me());
  timer = setTimeout(() => act(x => x.seq === s.seq ? R.auto(x) : false), Math.max(0, ms + rank * 2500 - (Date.now() - seenAt)));
}

/* ================= STÄNDE DER REIHE NACH ZEIGEN ================= */
function view(v) { if (document.body.dataset.view !== v) { document.body.dataset.view = v; scrollTo(0, 0); } }
function closeScenes() { for (const k of ["#cine", "#drink", "#end"]) { const el = $(k); el.classList.remove("on"); el.innerHTML = ""; el.getAnimations().forEach(a => a.cancel()); } }
function scene(k, html) { const el = $(k); el.getAnimations().forEach(a => a.cancel()); el.innerHTML = html; el.classList.add("on"); el.scrollTop = 0; return el; }

async function present(s) {
  const p = shown; shown = s; busy = true;
  try {
    if (s.phase === "lobby") { closeScenes(); view("lobby"); return; }
    const inGame = p && p.phase !== "lobby" && p.order.join() === s.order.join();
    if (!inGame) { closeScenes(); view("game"); seats(s); }
    if (p && inGame) for (const id of s.order) if (p.alive[id] && !s.alive[id] && s.drink?.id !== id) toast(`${nm(s, id)} ist gegangen`);
    if (!inGame || s.round !== p.round) await newRound(s, !p && s.last);
    else if (s.last && s.last.n !== p.last?.n) await played(s);
    if (s.phase === "reveal") { if (p) await accuse(s); await askGlass(s); }
    if (s.phase === "drunk" && p?.phase !== "drunk") { if (!$("#drink").classList.contains("on")) await askGlass(s); await drinkUp(s); }
    if (s.phase === "end") finale(s);
  } finally { busy = false; }
}
const lockTurn = () => { $("#lay").disabled = $("#lie").disabled = true; };

/* ----- Aufstellung ----- */
let G = { pos: {} };
function layout() {
  const W = innerWidth, H = innerHeight, s = shown?.order?.length ? shown : null;
  const others = s ? around(s) : [], n = others.length;
  const cw = Math.min(W * .215, H * .135, 132), ch = cw * 1.42;
  const handY = H - 104 - ch, meY = handY - 66, sayY = meY - 44;
  const sw = Math.min(n > 5 ? 58 : 84, W * .2, H * .115) * (W > 800 ? 1.5 : 1), sh = sw * 1.45 + 30;
  const top = 54 + sh * .5, room = sayY - 14 - top;
  const rx = Math.min(W * .45, 480), ry = Math.max(60, Math.min(rx * (n > 4 && W < 800 ? .95 : .7), room * .47)), cy = Math.min(sayY - 14 - ry * 1.19, top + ry * 1.5);
  const wide = W > 800, st = $("#game").style; // breit: Sorte links, Stapel rechts
  for (const [k, v] of Object.entries({ "--cx": W / 2, "--cy": cy, "--rx": rx, "--ry": ry, "--sw": sw, "--sayY": sayY, "--meY": meY, "--handY": handY, "--mx": wide ? rx * -.3 : 0, "--my": wide ? ry * .06 : ry * -.2 })) st.setProperty(k, v + "px");
  G = { W, H, cx: W / 2, cy, rx, ry, sw, cw, handY, pw: Math.max(34, Math.min(rx * .24, ry * (wide ? .66 : .48), 84)), px: wide ? W / 2 + rx * .3 : W / 2, py: cy + ry * (wide ? .08 : .46), pos: {} };
  G.pos[me()] = { x: W / 2, y: handY + ch * .4 };
  const spread = n < 2 ? 0 : Math.min(216, 62 + n * 24);
  others.forEach((id, i) => {
    const a = (n < 2 ? 0 : -spread / 2 + spread * i / (n - 1)) * Math.PI / 180;
    const x = Math.max(sw * .62, Math.min(W - sw * .62, W / 2 + Math.sin(a) * rx * 1.02)), y = Math.max(top, cy - Math.cos(a) * ry * 1.16);
    G.pos[id] = { x, y };
    const el = seat(id); if (el) { el.style.transform = `translate(${x}px, ${y - sh * .56}px)`; el.style.zIndex = Math.round(y); el.style.setProperty("--lx", Math.sin(a) * -4 + "px"); el.style.setProperty("--ly", "2px"); }
  });
  $("#hand").style.setProperty("--w", cw + "px"); fan();
}
const around = s => { const i = s.order.indexOf(me()); return i < 0 ? s.order : [...s.order.slice(i + 1), ...s.order.slice(0, i)]; };
const seat = id => document.getElementById("seat-" + id);
const minis = (s, id) => `<div class="mini" aria-label="${R.left(s, id)} Gläser übrig">${Array.from({ length: R.GLASSES }, (_, i) => `<i${s.used[id].includes(i) ? ' class="x"' : ""}></i>`).join("")}</div>`;
const RING = '<svg class="ring" viewBox="-54 -54 108 108" aria-hidden="true"><circle class="bg" r="50"/><circle class="fg" r="50" pathLength="100"/></svg>';
function seats(s) {
  $("#seats").innerHTML = around(s).map(id => `<div class="seat" id="seat-${esc(id)}" style="--c:${ART.byKey[s.mask[id]]?.c}">${RING}<div class="m">${ART.mask(s.mask[id])}</div><div class="cnt"></div><div class="plate"><b>${esc(nm(s, id))}</b><div class="gl"></div></div></div>`).join("");
  $("#pile").innerHTML = ""; $("#hand").innerHTML = ""; layout();
}

/* ----- Alles Ruhige auf den aktuellen Stand bringen ----- */
let ringKey = "";
function refresh(s) {
  if (!room || busy) return;
  if (s.phase === "lobby") return lobby(s);
  const my = me(), turn = s.phase === "play" ? s.turn : null;
  $("#roundNo").textContent = "Runde " + s.round;
  for (const id of around(s)) {
    const el = seat(id); if (!el) continue;
    el.classList.toggle("turn", turn === id); el.classList.toggle("dead", !s.alive[id]); el.classList.toggle("gone", !room.players?.[id]);
    el.querySelector(".gl").innerHTML = minis(s, id); const c = el.querySelector(".cnt"); c.textContent = s.hands[id].length; c.classList.toggle("zero", !s.hands[id].length);
  }
  meBar(s); medal(s.table);
  const mine = turn === my, must = mine && R.mustCall(s), alive = s.alive[my];
  $("#hand").classList.toggle("off", !mine || must);
  $("#acts").classList.toggle("off", !mine);
  if (!mine) $$("#hand .sel").forEach(c => c.classList.remove("sel"));
  buttons(s);
  const l = s.last, said = l && `${who(s, l.by)} ${l.by === my ? "sagst" : "sagt"}: <b>${l.cards.length} ${ART.NAMES[s.table][l.cards.length > 1 ? 1 : 0]}</b>`;
  $("#say").innerHTML = s.phase !== "play" ? "" : must ? `${said}. Nur du hast noch Karten, du musst zweifeln.`
    : mine ? (l ? `${said}. Stimmt das?` : `Du fängst an. Leg 1 bis 3 Karten als <b>${ART.NAMES[s.table][1]}</b>.`)
    : !s.order.includes(my) ? "Du schaust zu und spielst beim nächsten Mal mit." : !alive ? `Du bist raus. ${esc(nm(s, turn))} ist dran.`
    : !s.hands[my].length ? `Keine Karten mehr, du bist sicher. ${esc(nm(s, turn))} ist dran.` : `${esc(nm(s, turn))} ist dran.`;
  // Zeitring am Sitz oder Zündschnur über den Knöpfen
  const key = s.seq + "|" + !!room.players?.[s.turn];
  if (turn && key !== ringKey) {
    ringKey = key;
    const all = budget(s), rest = all === null ? null : Math.max(0, all - (Date.now() - seenAt));
    const el = mine ? $(".fuse i") : seat(turn)?.querySelector(".fg"); $(".fuse").style.visibility = rest === null ? "hidden" : "";
    el?.getAnimations().forEach(a => a.cancel());
    if (rest !== null && el) el.animate(mine ? [{ transform: `scaleX(${rest / all})` }, { transform: "scaleX(0)" }] : [{ strokeDashoffset: 100 - 100 * rest / all }, { strokeDashoffset: 100 }], { duration: rest, fill: "both" });
    if (mine) { buzz([30, 60, 30]); snd.clink(); }
  }
}
function meBar(s) {
  const my = me(), el = $("#me"); if (!s.order.includes(my)) { el.innerHTML = ""; return; }
  const h = `<div class="m">${ART.mask(s.mask[my])}</div><span class="nm">${esc(nm(s, my))}</span>${minis(s, my)}<button class="ico smile" id="smile" aria-label="Reaktion senden">${icon("smile")}</button>`;
  if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
  el.classList.toggle("dead", !s.alive[my]);
}
function medal(t) { const el = $("#medal"); if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = ART.emblem(t) + `<b>${ART.NAMES[t][1]}</b>`; } }
function buttons(s) {
  const live = !busy && !backlog && s.seq === seen && s.phase === "play" && s.turn === me(), n = $$("#hand .sel").length;
  $("#lay").disabled = !live || !n || R.mustCall(s); $("#lie").disabled = !live || !s.last;
  $("#lay").textContent = n > 1 ? `${n} legen` : "Legen";
}

/* ----- Handkarten ----- */
function fan() {
  const c = $$("#hand .card"), n = c.length, step = Math.min(G.cw * .8, (G.W - G.cw - 34) / Math.max(1, n - 1));
  c.forEach((el, i) => { const k = i - (n - 1) / 2; el.style.setProperty("--x", k * step + "px"); el.style.setProperty("--y", k * k * G.cw * .035 + "px"); el.style.setProperty("--r", k * 4.5 + "deg"); });
}
function hand(cards) {
  $("#hand").innerHTML = cards.map(c => ART.card(c)).join("");
  $$("#hand .card").forEach(el => { el.tabIndex = 0; el.setAttribute("role", "button"); el.setAttribute("aria-label", ART.NAMES[el.dataset.c][0]); }); fan();
}
function toggle(el) {
  if (!shown || shown.turn !== me() || shown.phase !== "play" || R.mustCall(shown)) return;
  if (!el.classList.contains("sel") && $$("#hand .sel").length >= 3) { toast("Höchstens 3 Karten"); return; }
  el.classList.toggle("sel"); el.setAttribute("aria-pressed", el.classList.contains("sel")); snd.tap(); buzz(8); buttons(shown);
}
$("#hand").addEventListener("click", e => { const c = e.target.closest(".card"); if (c) toggle(c); });
$("#hand").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const c = e.target.closest(".card"); if (c) toggle(c); } });
$("#lay").onclick = () => { const seq = shown.seq, idx = $$("#hand .card").flatMap((c, i) => c.classList.contains("sel") ? [i] : []); lockTurn(); act(s => s.seq === seq ? R.play(s, me(), idx) : false); };
$("#lie").onclick = () => { const seq = shown.seq; lockTurn(); buzz(60); act(s => s.seq === seq ? R.call(s, me()) : false); };

/* ----- Fliegende Karten ----- */
const flat = (x, y, r) => `translate(${x - G.pw / 2}px, ${y - G.pw * .71}px) scaleY(.64) rotate(${r}deg)`;
const spot = () => { const a = Math.random() * 6.3, d = Math.sqrt(Math.random()); return [G.px + Math.cos(a) * d * G.rx * .22, G.py + Math.sin(a) * d * G.ry * .15, Math.random() * 360]; };
function pileCard() { $("#pile").insertAdjacentHTML("beforeend", ART.card()); const el = $("#pile").lastElementChild; el.style.setProperty("--w", G.pw + "px"); return el; }
function toPile(from, i = 0) {
  const el = pileCard(), [x, y, r] = spot(), mx = (from.x + x) / 2, my = Math.min(from.y, y) - G.ry * .5;
  setTimeout(snd.card, fast() ? 0 : i * 110 + 60);
  return go(el, [{ transform: `translate(${from.x - G.pw / 2}px, ${from.y - G.pw * .71}px) scale(${from.s || .6}) rotate(${r - 200}deg)`, opacity: from.s ? 1 : 0 }, { transform: `translate(${mx - G.pw / 2}px, ${my - G.pw * .71}px) scale(1.25, 1) rotate(${r - 80}deg)`, opacity: 1, offset: .5 }, { transform: flat(x, y, r) }], { duration: 560, delay: i * 110, easing: "cubic-bezier(.3,.5,.3,1)" });
}
async function newRound(s, late) {
  ringKey = ""; $("#say").innerHTML = ""; $("#emos").classList.remove("on"); $("#acts").classList.add("off"); $$(".bubble, .banner").forEach(b => b.remove()); $$(".seat").forEach(x => x.classList.remove("turn"));
  const open = $(".scene.on"); if (open) { await go(open, [{ opacity: 1 }, { opacity: 0 }], { duration: 350 }); closeScenes(); }
  layout();
  for (const id of s.order) { const el = seat(id); el?.classList.toggle("dead", !s.alive[id]); if (el) { el.querySelector(".gl").innerHTML = minis(s, id); el.querySelector(".cnt").classList.add("zero"); } }
  meBar(s);
  const old = $$("#pile .card"); old.forEach(c => go(c, [{}, { transform: `translate(${G.cx}px, ${-G.ry}px) scale(.4) rotate(500deg)`, opacity: 0 }], { duration: 420, easing: IN })); if (old.length) await sleep(300);
  $("#pile").innerHTML = ""; hand(s.hands[me()] || []);
  if (late) { // mitten in der Runde dazugekommen: Tisch einfach hinstellen
    for (let i = 0; i < s.pile; i++) pileCard().style.transform = flat(...spot());
    $$("#hand .card").forEach(c => c.classList.add("open")); medal(s.table); return;
  }
  // Was wird gespielt? Groß zeigen, dann sinkt es in den Filz
  const m = $("#medal"); m.style.visibility = "hidden"; medal(s.table);
  $("#game").insertAdjacentHTML("beforeend", `<div class="banner">${ART.emblem(s.table)}<b>${ART.NAMES[s.table][1]}</b></div>`); const b = $(".banner"), mid = "translate(-50%, -50%) ";
  const dealing = dealOut(s);
  go(b, [{ transform: mid + "scale(.1) rotate(-30deg)", opacity: 0 }, { transform: mid + "scale(1) rotate(0)", opacity: 1 }], { duration: 620, delay: 500, easing: POP });
  await sleep(1900); sparks(G.cx, G.cy, { n: 40, up: 2, speed: 9 });
  await go(b, [{ transform: mid + "scale(1)", opacity: 1 }, { transform: mid + "scale(.34, .27)", opacity: .2 }], { duration: 380, easing: IN });
  b.remove(); m.style.visibility = ""; go(m, [{ filter: "brightness(3)" }, { filter: "none" }], { duration: 600 });
  await dealing;
}
async function dealOut(s) {
  const ids = R.alive(s), step = Math.min(60, 1100 / (ids.length * 5)), mine = $$("#hand .card"); let k = 0;
  mine.forEach((el, i) => { const t = (i * ids.length + ids.indexOf(me())) * step; go(el, [{ transform: `translate(0px, ${G.cy - G.handY}px) scale(.35) rotate(-160deg)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(${el.style.getPropertyValue("--x")}, ${el.style.getPropertyValue("--y")}) rotate(${el.style.getPropertyValue("--r")})`, opacity: 1 }], { duration: 480, delay: t }).then(() => el.getAnimations().forEach(a => a.cancel())); });
  for (let r = 0; r < 5; r++) for (const id of ids) {
    const d = k++ * step; setTimeout(snd.card, fast() ? 0 : d); if (id === me()) continue;
    const el = pileCard(), p = G.pos[id];
    go(el, [{ transform: flat(G.cx, G.cy, 0), opacity: 1 }, { transform: `translate(${p.x - G.pw / 2}px, ${p.y - G.pw * .3}px) scale(.42) rotate(${200 + r * 40}deg)`, opacity: 1, offset: .9 }, { transform: `translate(${p.x - G.pw / 2}px, ${p.y - G.pw * .3}px) scale(.3)`, opacity: 0 }], { duration: 420, delay: d }).then(() => { el.remove(); const c = seat(id)?.querySelector(".cnt"); if (c) { c.textContent = r + 1; c.classList.remove("zero"); } });
  }
  await sleep(k * step + 520);
  mine.forEach((el, i) => setTimeout(() => { el.classList.add("open"); snd.flip(); }, fast() ? 0 : i * 90));
  await sleep(mine.length * 90 + 350);
}
function bubble(host, html) {
  $$(".bubble").forEach(b => b.remove()); if (!host) return;
  host.insertAdjacentHTML("beforeend", `<div class="bubble">${html}</div>`); const b = host.lastElementChild;
  go(b, [{ transform: "translateX(-50%) scale(.2) translateY(30px)", opacity: 0 }, { transform: "translateX(-50%)", opacity: 1 }], { duration: 380, easing: POP });
}
async function played(s) {
  const { by, cards } = s.last, el = seat(by); $("#acts").classList.add("off"); $("#say").innerHTML = "";
  let from = G.pos[by] || { x: G.cx, y: G.cy };
  const jobs = [];
  if (by === me()) {
    // genau die angetippten Karten fliegen lassen, sonst (Zeit abgelaufen) passende
    cards.forEach((c, i) => {
      const h = $(`#hand .card.sel[data-c="${c}"]`) || $(`#hand .card[data-c="${c}"]`); if (!h) return;
      const r = h.getBoundingClientRect(); h.remove(); jobs.push(toPile({ x: r.left + r.width / 2, y: r.top + r.height / 2, s: G.cw / G.pw }, i));
    });
    $$("#hand .sel").forEach(c => c.classList.remove("sel")); fan(); buzz(20);
  } else {
    el?.classList.add("turn"); go(el?.querySelector(".m"), [{ transform: "scale(1.14)" }, { transform: "scale(1.2) translateY(8%)", offset: .4 }, { transform: "scale(1.14)" }], { duration: 480 }).then(() => el?.querySelector(".m").getAnimations().forEach(a => a.effect?.getComputedTiming().progress === 1 && a.cancel()));
    cards.forEach((_, i) => jobs.push(toPile(from, i)));
    const c = el?.querySelector(".cnt"); if (c) { c.textContent = s.hands[by].length; c.classList.toggle("zero", !s.hands[by].length); }
    bubble(el, `${cards.length}${ART.emblem(s.table)}`);
  }
  await Promise.all(jobs); if (by === me()) $$(".bubble").forEach(b => b.remove());
  el?.classList.remove("turn");
}

/* ----- LÜGE! ----- */
async function accuse(s) {
  const { by, who: liar, lie, drinker } = s.call, cards = s.last.cards, pl = ART.NAMES[s.table][cards.length > 1 ? 1 : 0];
  $("#acts").classList.add("off"); $("#emos").classList.remove("on"); $$(".bubble").forEach(b => b.remove());
  bubble(seat(by), "Lüge!"); await sleep(320);
  const c = scene("#cine", `<div class="rays"></div><div class="slam" aria-label="Lüge!">LÜGE!</div>
    <div class="duel"><div>${ART.mask(s.mask[by])}<b>${esc(nm(s, by))}</b><small>zweifelt</small></div><div>${ART.mask(s.mask[liar])}<b>${esc(nm(s, liar))}</b><small>hat gelegt</small></div></div>
    <p class="claim">Behauptet: <b>${cards.length} ${pl}</b></p><div class="show">${cards.map(x => ART.card(x)).join("")}</div><div class="verdict"></div>`);
  const rest = [".duel", ".claim", ".show"].map(q => c.querySelector(q)); rest.forEach(x => x.style.opacity = 0);
  // 1. Einschlag
  const w = c.querySelector(".slam"); snd.slam(); swingHard();
  go(c, [{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
  await go(w, [{ transform: "scale(5) rotate(-9deg)", opacity: 0, filter: "blur(14px)" }, { transform: "scale(.92) rotate(-4deg)", opacity: 1, filter: "blur(0px)", offset: .75 }, { transform: "scale(1) rotate(-4deg)", opacity: 1, filter: "blur(0px)" }], { duration: 330, easing: "ease-in" });
  shake(20, 520); flash("#FF2036", .75); buzz([90, 40, 120]); sparks(innerWidth / 2, innerHeight / 2, { n: 130, colors: ["#FF2A3D", "#FF8A5A", "#fff"], speed: 20 });
  await sleep(900);
  go(w, [{ transform: "scale(1) rotate(-4deg)", opacity: 1 }, { transform: "scale(1.5) rotate(-4deg)", opacity: 0 }], { duration: 300, easing: IN });
  // 2. Die beiden sehen sich an, die Karten kommen
  rest.forEach(x => x.style.opacity = ""); const [a, b] = c.querySelectorAll(".duel > div");
  a.style.setProperty("--lx", "5px"); b.style.setProperty("--lx", "-5px");
  go(a, [{ transform: "translateX(-120%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: POP }); go(b, [{ transform: "translateX(120%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: POP });
  go(rest[1], [{ opacity: 0 }, { opacity: 1 }], { delay: 250 });
  const cs = [...c.querySelectorAll(".show .card")];
  await Promise.all(cs.map((x, i) => go(x, [{ transform: `translateY(60vh) rotate(${40 - i * 40}deg) scale(.5)`, opacity: 0 }, { transform: `rotate(${(i - (cs.length - 1) / 2) * 5}deg)`, opacity: 1 }], { duration: 520, delay: 200 + i * 120, easing: POP })));
  await sleep(250);
  // 3. Umdrehen, eine nach der anderen
  for (const [i, x] of cs.entries()) {
    const bad = R.isLie(s, [cards[i]]); snd.heart(); buzz(30); await sleep(330);
    x.classList.add("open"); snd.flip(); await sleep(420);
    x.classList.add(bad ? "bad" : "good"); const r = x.getBoundingClientRect();
    if (bad) { shake(9, 260); buzz(80); } sparks(r.left + r.width / 2, r.top + r.height / 2, { n: 34, speed: 9, colors: bad ? ["#FF2A3D", "#FF9A7A"] : ["#B6F24A", "#F4FFC4"] });
    await sleep(170);
  }
  // 4. Urteil
  const v = c.querySelector(".verdict"); v.classList.add(lie ? "lie" : "ok");
  v.innerHTML = `<h2>${lie ? "Gelogen!" : "Die Wahrheit!"}</h2><p>${drinker === me() ? "Du musst trinken" : esc(nm(s, drinker)) + " muss trinken"}</p>`;
  lie ? snd.bad() : snd.good(); flash(lie ? "#FF2036" : "#B6F24A", .35);
  go(drinker === by ? a : b, [{ transform: "none" }, { transform: "scale(1.12) rotate(-5deg)", offset: .3 }, { transform: "scale(1.12) rotate(5deg)", offset: .6 }, { transform: "scale(1.06)" }], { duration: 600 }); go(drinker === by ? b : a, [{ filter: "none", opacity: 1 }, { filter: "brightness(.35)", opacity: .7 }], { duration: 600 });
  await go(v, [{ transform: "scale(2.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 360, easing: POP });
  await sleep(1500);
}

/* ----- Glas wählen ----- */
async function askGlass(s) {
  const id = s.call.drinker, mine = id === me() && s.phase === "reveal", used = s.used[id].filter(i => s.phase === "reveal" || i !== s.drink.glass), n = R.GLASSES - used.length;
  const d = scene("#drink", `<div class="drinker">${ART.mask(s.mask[id])}</div>
    <div class="ask"><h2>${mine ? "Wähl ein Glas" : `${esc(nm(s, id))} wählt ein Glas`}</h2><p>${n > 1 ? `Eins von ${n} haut ${mine ? "dich" : "um"}${mine ? " um" : ""}` : "Das letzte Glas haut sicher um"}</p></div>
    <div class="counter"></div><div class="shots${mine ? " mine" : ""}">${Array.from({ length: R.GLASSES }, (_, i) => `<button data-g="${i}" style="--i:${i}" class="${used.includes(i) ? "x" : ""}" ${mine && !used.includes(i) ? "" : "disabled"} aria-label="Glas ${i + 1}">${ART.glass()}</button>`).join("")}</div><div class="hush"></div>`);
  d.querySelector(".drinker").style.setProperty("--ly", "5px");
  go(d, [{ opacity: 0 }, { opacity: 1 }], { duration: 380 }).then(() => { $("#cine").classList.remove("on"); $("#cine").innerHTML = ""; });
  go(d.querySelector(".drinker"), [{ transform: "translateY(30%) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 600 });
  if (mine) buzz([40, 80, 40]);
  await Promise.all([...d.querySelectorAll(".shots button")].map((b, i) => go(b.firstElementChild, [{ translate: "0 -50vh", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 420, delay: 150 + i * 80, easing: "cubic-bezier(.3,.9,.4,1.15)" }).then(snd.clink)));
}
$("#drink").addEventListener("click", e => {
  const b = e.target.closest(".shots.mine button:not(.x):not(:disabled)"); if (!b) return;
  $$("#drink .shots button").forEach(x => x.disabled = true); $("#drink .shots").classList.remove("mine"); buzz(30); snd.clink();
  act(s => R.pick(s, me(), +b.dataset.g));
});

/* ----- Trinken: Stille, dann die Auflösung ----- */
async function drinkUp(s) {
  const { id, glass, dead } = s.drink, d = $("#drink"), my = id === me(), b = d.querySelector(`[data-g="${glass}"]`), host = d.querySelector(".drinker"), ask = d.querySelector(".ask"), hush = d.querySelector(".hush");
  if (!b) return;
  const r = b.getBoundingClientRect(); b.style.visibility = "hidden"; d.querySelector(".shots").classList.add("done"); d.querySelector(".shots").classList.remove("mine");
  d.insertAdjacentHTML("beforeend", `<div class="hero-glass">${ART.glass()}</div>`); const g = d.lastElementChild, w = g.offsetWidth, H = innerHeight;
  const sc = r.width / w, x0 = r.left + r.width / 2 - innerWidth / 2, y0 = r.top + r.height / 2 - H / 2 - w * .65;
  go(ask, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 });
  await go(g, [{ transform: `translate(${x0}px, ${y0}px) scale(${sc})` }, { transform: `translate(0, -4vh) scale(1)` }], { duration: 620 });
  // Herzschlag
  for (let i = 0; i < 3; i++) { snd.heart(); if (my) buzz([45, 90, 45]); go(d, [{ scale: 1 }, { scale: 1.035, offset: .25 }, { scale: 1.01, offset: .5 }, { scale: 1.025, offset: .65 }, { scale: 1 }], { duration: 560 }); go(hush, [{ opacity: i * .2 }, { opacity: (i + 1) * .2 }], { duration: 560 }); await sleep(600 - i * 40); }
  // Runter damit
  const lq = g.querySelector(".liquid"); snd.gulp();
  go(host, [{ transform: "none" }, { transform: "rotate(-9deg) translateY(-2%)" }], { duration: 420 });
  go(lq, [{ transform: "none" }, { transform: "rotate(48deg) translate(20px, 14px)", offset: .45 }, { transform: "rotate(70deg) translate(60px, 100px)" }], { duration: 900, easing: "ease-in" });
  await go(g, [{ transform: "translate(0, -4vh)" }, { transform: "translate(11vmin, -23vh) rotate(-64deg) scale(.8)", offset: .55 }, { transform: "translate(11vmin, -24vh) rotate(-84deg) scale(.8)" }], { duration: 950 });
  // Stille
  go(hush, [{ opacity: .6 }, { opacity: 1 }], { duration: 250 }); go(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
  await sleep(1050);
  hush.getAnimations().forEach(a => a.cancel()); const box = host.getBoundingClientRect(), mx = box.left + box.width / 2, my2 = box.top + box.height / 2;
  const left = R.left(s, id), say = (cls, h, p) => { d.insertAdjacentHTML("beforeend", `<div class="result ${cls}"><h2>${h}</h2><p>${p}</p></div>`); return go(d.lastElementChild, [{ transform: "scale(2.6)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 380, easing: POP }); };
  if (dead) {
    snd.smash(); shake(26, 760); flash("#FF2036", .95, 800); buzz([200, 60, 300]);
    sparks(mx, my2, { n: 90, kind: "shard", s: 15, speed: 17, colors: ["#D9F2FF", "#E9D6A8", ART.byKey[s.mask[id]].c, "#3A0610"] }); sparks(mx, my2, { n: 70, speed: 18, colors: ["#FF2A3D", "#fff", "#FF9A5A"] });
    const m = host.innerHTML; host.innerHTML = `<div style="height:100%;aspect-ratio:200/290"></div>` + ["polygon(-20% -20%, 54% -20%, 43% 14%, 59% 30%, 42% 48%, 57% 66%, 44% 84%, 52% 120%, -20% 120%)", "polygon(54% -20%, 120% -20%, 120% 120%, 52% 120%, 44% 84%, 57% 66%, 42% 48%, 59% 30%, 43% 14%)"].map(p => `<div class="half" style="clip-path:${p}">${m}</div>`).join("");
    const [l, q] = host.querySelectorAll(".half"), fall = k => [{ transform: "none" }, { transform: `translateX(${k * 7}%) rotate(${k * 5}deg)`, offset: .22 }, { transform: `translateX(${k * 11}%) rotate(${k * 8}deg)`, offset: .45 }, { transform: `translate(${k * 60}%, 130vh) rotate(${k * 75}deg)` }];
    go(l, fall(-1), { duration: 2100, easing: "ease-in" }); go(q, fall(1), { duration: 2100, delay: 120, easing: "ease-in" });
    if (my && !calm) d.animate([{ filter: "blur(0)" }, { filter: "blur(9px) hue-rotate(40deg)", offset: .3 }, { filter: "blur(3px)", offset: .6 }, { filter: "blur(0)" }], { duration: 2400 });
    await say("dead", "Umgekippt!", my ? "Du bist raus" : `${esc(nm(s, id))} ist raus`);
    await sleep(2200);
  } else {
    snd.good(); flash("#B6F24A", .4, 700); buzz([30, 50, 30]); sparks(mx, my2, { n: 80, speed: 14, colors: ["#B6F24A", "#F4FFC4", "#5ED04A"] });
    go(host, [{ transform: "rotate(-9deg) scale(1)" }, { transform: "rotate(6deg) scale(1.16)", offset: .35 }, { transform: "rotate(-3deg) scale(1.05)", offset: .65 }, { transform: "none" }], { duration: 900 });
    await say("live", "Steht noch!", `Beim nächsten Mal ${left > 1 ? `haut eins von ${left} um` : "kippt das letzte Glas alles"}`);
    await sleep(1700);
  }
}

/* ----- Ende ----- */
function finale(s) {
  const w = s.winner, my = me(), top = (f, min = 1) => { const id = [...s.order].sort((a, b) => f(b) - f(a))[0]; return id && f(id) >= min ? [id, f(id)] : null; }, pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const list = [["Größter Lügner", top(id => s.stats[id].lies), n => pl(n, "Lüge", "Lügen")], ["Beste Spürnase", top(id => s.stats[id].good), n => `${n} erwischt`], ["Meiste Fehlalarme", top(id => s.stats[id].bad), n => `${n} daneben`], ["Trinkfest", top(id => s.used[id].length - (s.alive[id] ? 0 : 1)), n => `${pl(n, "Glas", "Gläser")} überlebt`]].filter(a => a[1]);
  const e = scene("#end", `<div class="rays"></div>${w ? `<div class="champ">${ART.emblem("K")}${ART.mask(s.mask[w])}</div>` : ""}<h2>${w ? (w === my ? "Du gewinnst!" : esc(nm(s, w))) : "Alle weg"}</h2><p>${w ? (w === my ? "Alle anderen sind umgekippt" : "steht noch") : ""}</p>
    <div class="awards">${list.map(([t, [id, n], f]) => `<div class="award">${ART.mask(s.mask[id])}<div><b>${t}</b>${esc(nm(s, id))}</div><em>${f(n)}</em></div>`).join("")}</div><div class="base" id="endFoot"></div>`);
  snd.win(); buzz([60, 60, 60, 60, 200]); flash("#FFD98A", .8, 900); endFoot();
  go(e.querySelector(".champ .mask"), [{ transform: "translateY(60%) scale(.5)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 800, easing: POP });
  go(e.querySelector(".champ .emblem"), [{ transform: "translateY(-70vh) rotate(-50deg)", opacity: 0 }, { transform: "rotate(-7deg)", opacity: 1 }], { duration: 700, delay: 700, easing: "cubic-bezier(.4,.1,.5,1.25)" }).then(() => { sparks(innerWidth / 2, innerHeight * .2, { n: 90 }); if (!fast()) window.fx?.burst(); });
  [...e.querySelectorAll("h2, h2 + p, .award, .base")].forEach((x, i) => go(x, [{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 480, delay: 500 + i * 130 }));
}
function endFoot() { const f = $("#endFoot"); if (f) { const h = boss() ? '<button class="cta" id="again">Noch eine Runde</button>' : `${esc(people().find(([id]) => id === Multiplayer.hostOf(room))?.[1].name)} kann neu starten`; if (f.dataset.h !== h) { f.dataset.h = h; f.innerHTML = h; } } }
$("#end").addEventListener("click", e => { if (e.target.closest("#again")) act(s => { if (s.phase !== "end") return false; s.phase = "lobby"; }); });

/* ================= LOBBY ================= */
const link = () => location.origin + location.pathname + "?r=" + mp.code;
let codeShown = "", sat = new Set();
function lobby(s) {
  const ps = people(), host = Multiplayer.hostOf(room), hb = host === me();
  if (codeShown !== mp.code) {
    codeShown = mp.code; sat = new Set();
    const m = qr(link()), n = m.length, u = 168 / n, path = m.flatMap((row, y) => row.flatMap((on, x) => on ? [`M${x} ${y}h1v1h-1z`] : [])).join("");
    $("#coaster").setAttribute("aria-label", "QR-Code zum Beitreten, Raum " + mp.code);
    $("#coaster").innerHTML = `<svg viewBox="0 0 320 320"><defs><path id="ringPath" d="M160 160m-133 0a133 133 0 1 1 266 0a133 133 0 1 1 -266 0"/></defs><circle cx="160" cy="160" r="158" fill="#D9C08E"/><circle cx="160" cy="158" r="156" fill="#FFF6E2"/><circle cx="160" cy="158" r="149" fill="none" stroke="#7A1022" stroke-width="3"/><circle cx="160" cy="158" r="123" fill="none" stroke="#7A1022" stroke-width="1.5"/>
      <text fill="#7A1022" font-family="Limelight, serif" font-size="19" dy="6"><textPath href="#ringPath" textLength="826" lengthAdjust="spacing">SCANNEN UND MITSPIELEN ✦ RAUM ${mp.code} ✦ SCANNEN UND MITSPIELEN ✦ RAUM ${mp.code} ✦ </textPath></text>
      <path transform="translate(76 74) scale(${u})" d="${path}" fill="#1D0508" shape-rendering="crispEdges"/></svg>`;
    $("#lobbyCode").innerHTML = [...mp.code].map(c => `<b>${c}</b>`).join(""); $("#lobbyCode").setAttribute("aria-label", "Raumcode " + mp.code);
    go($("#coaster"), [{ transform: "translateY(-70vh) rotate(-200deg)" }, { transform: "rotate(-5deg)" }], { duration: 900, easing: "cubic-bezier(.3,.9,.4,1.08)" }).then(() => { snd.clink(); buzz(20); });
    $$("#lobbyCode b").forEach((b, i) => go(b, [{ transform: "rotateX(90deg) translateY(20px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: 500 + i * 80, easing: POP }));
  }
  const h = Array.from({ length: ps.length < 4 && innerWidth < 900 ? 4 : R.MAX }, (_, i) => {
    const [id, p] = ps[i] || []; if (!id) return `<div class="stool free"><svg class="ghost" viewBox="0 -30 200 290" aria-hidden="true"><path d="M100 44C140 44 159 74 156 110C153 150 130 188 100 194C70 188 47 150 44 110C41 74 60 44 100 44ZM2 262C6 214 40 200 70 190L100 214L130 190C160 200 194 214 198 262Z"/></svg><span>frei</span></div>`;
    const mine = id === me(), in_ = (id === host ? `<div class="host" title="Gastgeber">${ART.emblem("K")}</div>` : "") + ART.mask(p.data?.mask) + `<span>${esc(p.name)}</span>`;
    return mine ? `<button class="stool mine" data-id="${esc(id)}" id="swap" aria-label="Maske wechseln">${in_}<i class="swap" aria-hidden="true" style="font-style:normal">&#8635;</i></button>` : `<div class="stool" data-id="${esc(id)}">${in_}</div>`;
  }).join("");
  const st = $("#stools"); if (st.dataset.h !== h) {
    st.dataset.h = h; st.innerHTML = h;
    const now = new Set(ps.map(p => p[0])); $$("#stools [data-id]").forEach(el => { if (!sat.has(el.dataset.id)) { go(el, [{ transform: "translateY(60px) scale(.4)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 560, easing: POP }); snd.clink(); } }); sat = now;
  }
  const o = `<span>Bedenkzeit</span>${[[30, "30 s"], [60, "60 s"], [0, "ohne"]].map(([v, t]) => `<button data-limit="${v}" class="${s.settings.limit === v ? "on" : ""}" aria-pressed="${s.settings.limit === v}" ${hb ? "" : "disabled"}>${t}</button>`).join("")}`;
  if ($("#opts").dataset.h !== o) { $("#opts").dataset.h = o; $("#opts").innerHTML = o; }
  const f = hb ? `<button class="cta" id="start-game" ${ps.length < R.MIN ? "disabled" : ""}>${ps.length < R.MIN ? "Noch einer fehlt" : "Karten austeilen"}</button>` : `${esc(room.players[host]?.name)} teilt gleich aus`;
  if ($("#lobbyFoot").dataset.h !== f) { $("#lobbyFoot").dataset.h = f; $("#lobbyFoot").innerHTML = f; }
}
$("#lobby").addEventListener("click", e => {
  const l = e.target.closest("[data-limit]"); if (l) act(s => { if (s.phase !== "lobby") return false; s.settings.limit = +l.dataset.limit; });
  if (e.target.closest("#swap")) { const i = ART.MASKS.findIndex(m => m.k === room.players[me()]?.data?.mask), k = freeMask(ART.MASKS[(i + 1) % ART.MASKS.length].k); store.set("lg-mask", k); mp.setMine({ mask: k }); snd.card(); }
  if (e.target.closest("#start-game")) {
    const taken = new Set(), ps = people().slice(0, R.MAX).map(([id, p]) => { let k = p.data?.mask; if (!ART.byKey[k] || taken.has(k)) k = ART.MASKS.find(m => !taken.has(m.k)).k; taken.add(k); return { id, name: p.name, mask: k }; });
    act(s => R.start(s, ps));
  }
});
$("#share").onclick = async () => {
  try { if (navigator.share) await navigator.share({ title: "Lügner", text: `Spiel Lügner mit uns! Raumcode: ${mp.code}`, url: link() }); else { await navigator.clipboard.writeText(link()); toast("Link kopiert"); } } catch {}
};

/* ================= REAKTIONEN, KLEINKRAM ================= */
const EMO = ["😂", "🤥", "👀", "😱", "🙄", "🍻"];
$("#emos").innerHTML = EMO.map((e, i) => `<button data-e="${i}" aria-label="Reaktion ${e}">${e}</button>`).join("");
$("#game").addEventListener("click", e => {
  const b = e.target.closest("[data-e]"), on = e.target.closest("#smile");
  if (b) mp.setMine({ emote: { k: +b.dataset.e, t: Date.now() } });
  $("#emos").classList.toggle("on", !!on && !$("#emos").classList.contains("on"));
});
function emote(id, k) {
  const host = $("#drink.on .drinker") && shown?.call?.drinker === id ? $("#drink .drinker") : id === me() ? $("#me") : seat(id); if (!host || !EMO[k]) return;
  host.insertAdjacentHTML("beforeend", `<div class="emo">${EMO[k]}</div>`); const el = host.lastElementChild, x = "translateX(-50%) ";
  go(el, [{ transform: x + "translateY(20px) scale(.2)", opacity: 0 }, { transform: x + "translateY(-10px) scale(1.3) rotate(-8deg)", opacity: 1, offset: .15 }, { transform: x + "translateY(-26px) scale(1.1) rotate(7deg)", opacity: 1, offset: .7 }, { transform: x + "translateY(-80px) scale(.9)", opacity: 0 }], { duration: 2300, easing: "ease-out" }).then(() => el.remove()); snd.tap();
}
let tt = 0; function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 2200); }

$("#ruleList").innerHTML = [
  [ART.emblem("R"), "Lügen", "Jede Runde ist eine Sorte dran, zum Beispiel Rosen. Leg reihum 1 bis 3 Karten verdeckt hin und behaupte, es sind Rosen. Joker zählen immer."],
  [ART.mask("pest"), "Zweifeln", "Glaubst du dem Spieler vor dir nicht, tippe auf Lüge! Dann wird aufgedeckt."],
  [ART.glass(), "Trinken", "Gelogen? Dann trinkt der Lügner. War alles wahr, trinkt der Zweifler. Eins der 6 Gläser haut um. Leere Gläser bleiben leer, es wird also immer enger."],
  [ART.emblem("K"), "Gewinnen", "Wer als Letzter noch steht, gewinnt. Bist du deine Karten los, bist du für die Runde sicher."]
].map(([p, b, t]) => `<li><div class="pic">${p}</div><div><b>${b}</b>${t}</div></li>`).join("");
document.addEventListener("click", e => {
  if (e.target.closest("[data-rules]")) $("#rules").showModal();
  if (e.target.closest("[data-close]") || e.target.id === "rules") $("#rules").close();
  if (e.target.closest("[data-sound]")) { loud = !loud; if (loud) { ac ||= new (window.AudioContext || webkitAudioContext)(); ac.resume(); snd.clink(); } icons(); }
  if (e.target.closest("[data-leave]")) { const s = shown; if (!s || s.phase === "lobby" || s.phase === "end" || !s.alive[me()] || confirm("Wirklich gehen? Du bist dann raus.")) leave(); }
});

// Bildschirm anlassen: Ein gesperrtes Handy fliegt aus dem Raum
let wake = null;
async function awake() { if (wake || document.hidden) return; try { wake = await navigator.wakeLock?.request("screen"); wake?.addEventListener("release", () => { wake = null; }); } catch {} }
document.addEventListener("visibilitychange", () => { if (room) awake(); });
addEventListener("resize", () => { size(); if (shown && shown.phase !== "lobby") layout(); });

icons(); size(); spin();
if (!calm) { motes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), t: Math.random() * 9, p: Math.random() * 6, r: .6 + Math.random() * 1.5, v: .3 + Math.random() * .7 })); dust(); }
$("#name").value = store.get("ww-name") || "";
// Neu laden: zurück an denselben Tisch. Über QR-Code oder Link: Code steht schon da.
const saved = sess.get(), inv = (new URLSearchParams(location.search).get("r") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
if (saved?.code && saved.name && (!inv || inv === saved.code)) enter(saved.name, saved.code);
else if (inv) { $("#code").value = inv; document.body.classList.add("invited"); }
})();
