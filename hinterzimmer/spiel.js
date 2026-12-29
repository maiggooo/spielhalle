// Laufkundschaft: Zeichnen, Bauen, Bedienen. Die Regeln stehen in logik.js, die Bilder baut assets.py.
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pct = x => Math.round(x * 100) + ' %';

// ———— Spielstand ————
// Neue Felder immer in freshState() mit Startwert anlegen, nie umbenennen: Alte Stände werden damit aufgefüllt.
const SAVE = 'laufkundschaft';
let away = 0;
try {
  const raw = localStorage.getItem(SAVE);
  if (raw) { load(JSON.parse(raw)); away = Date.now() - S.last; }
} catch (e) {
  // Unlesbarer Stand: zur Sicherheit aufheben statt überschreiben
  try { localStorage.setItem(SAVE + '-kaputt-' + Date.now(), localStorage.getItem(SAVE)); } catch {}
  S = freshState(); R = freshRuntime(); rebuild();
}
let frozen = false;   // nach dem Löschen nicht noch mal speichern
const save = () => { if (!frozen) try { localStorage.setItem(SAVE, serialize()); } catch {} };
setInterval(save, 5000); addEventListener('pagehide', save);
function whileAway(ms) {
  const v = S.cps * Math.min(ms / 1000, 8 * 3600) * (perk('safe') ? 1 : .5);
  if (ms < 60e3 || v < 1) return;
  S.chips += v; S.run += v; S.stats.earned += v; toast(`Während du weg warst: +${fmt(v)} Chips`, 5000);
}

// ———— Ton ————
let ac;
function tone(f, d = .08, type = 'triangle', vol = .05, when = 0) {
  if (!S.sound) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch {}
}
const seq = (fs, gap, d, type, vol) => fs.forEach((f, i) => tone(f, d, type, vol, i * gap));
const sfx = {
  lay: () => tone(190, .05, 'sine', .07), del: () => tone(120, .09, 'square', .03), no: () => tone(150, .12, 'sawtooth', .03),
  build: () => { tone(98, .12, 'square', .05); tone(660, .1, 'triangle', .05, .06); tone(990, .16, 'triangle', .04, .12); },
  buy: () => seq([660, 880], .07, .12), goal: () => seq([523, 659, 784, 1047], .09, .22), caught: () => seq([880, 740, 988, 1319], .07, .16, 'square', .035),
  tick: () => tone(1100, .02, 'square', .025), win: () => seq([392, 523, 659, 784, 1047], .12, .35), lose: () => seq([300, 240, 190, 140, 90], .18, .35, 'sawtooth', .04),
};
const showSound = () => $('sound').textContent = S.sound ? 'Ton: an' : 'Ton: aus';
$('sound').onclick = () => { S.sound = !S.sound; showSound(); save(); };
function toast(msg, ms = 2800) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms); }

// ———— Maße ————
const PX = 128, KY = Math.sin(55 * Math.PI / 180), KZ = Math.cos(55 * Math.PI / 180);   // wie in assets.py
const ML = .38, MT = 1.12, MB = .45;   // Rand um den Raum in Feldern: Seitenwand, Rückwand, vorne
const cv = $('cv'), ctx = cv.getContext('2d'), frame = $('frame');
let T = 60, dpr = 1, stat = document.createElement('canvas'), dirty = true;
const sx = x => (x + ML) * T, sy = y => MT * T + y * T * KY;
function fit() {
  const pc = matchMedia('(min-width: 900px)').matches, [w, h] = room(), hall = document.querySelector('.hall');
  const aw = hall.clientWidth - 10, ah = pc ? hall.clientHeight - 14 : 1e9;
  T = Math.max(pc ? 24 : 38, Math.min(aw / (w + 2 * ML), ah / (h * KY + MT + MB), 118));
  dpr = Math.min(devicePixelRatio || 1, 2);
  const W = (w + 2 * ML) * T, H = (h * KY + MT + MB) * T;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  dirty = true; small = {};
}
addEventListener('resize', fit);

// ———— Bilder ————
const atlas = new Image(); atlas.src = 'hinterzimmer/atlas.webp';
let small = {};   // auf Feldgröße vorverkleinert: schärfer und schneller als jedes Mal aus dem Atlas zu skalieren
function sprite(n) {
  if (small[n]) return small[n];
  const [x, y, w, h, ax, ay] = ATLAS[n], k = T * dpr / PX; let src = atlas, a = [x, y, w, h], cw = w, ch = h;
  while (cw * .5 > w * k * 1.05) {   // stufenweise halbieren gegen Flimmern
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw / 2)); c.height = Math.max(1, Math.round(ch / 2));
    c.getContext('2d').drawImage(src, ...a, 0, 0, c.width, c.height); src = c; cw = c.width; ch = c.height; a = [0, 0, cw, ch];
  }
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, ...a, 0, 0, c.width, c.height);
  return small[n] = { c, ax: ax * k / dpr, ay: ay * k / dpr, w: c.width / dpr, h: c.height / dpr };
}
function put(g, n, x, y, lift = 0) { const s = sprite(n); g.drawImage(s.c, sx(x) - s.ax, sy(y) - s.ay - lift * T * KZ, s.w, s.h); }
// Figur mit Fußpunkt (x, y)
const putGuest = (g, n, x, y, lift) => put(g, n, x - .25, y - .15, lift);
// Rouletterad: runde Scheibe, wird beim Zeichnen gedreht und flach gedrückt
const ROT = .595;
let rotorSmall = null, rotorT = 0;
function rotor(g, x, y, a) {
  if (rotorT !== T * dpr) {
    const [ax, ay, w, h] = ATLAS.rotor; rotorT = T * dpr; let c = atlas, r = [ax, ay, w, h];
    for (let s = w; ;) { const to = Math.max(Math.round(ROT * rotorT * 1.2), Math.round(s / 2)), n = document.createElement('canvas'); n.width = n.height = to; const q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, ...r, 0, 0, to, to); c = n; r = [0, 0, to, to]; if (to >= s / 2 && to <= ROT * rotorT * 1.21 || to >= s) break; s = to; }
    rotorSmall = c;
  }
  g.save(); g.translate(sx(x), sy(y) - .575 * T * KZ); g.scale(1, KY); g.rotate(a); const d = ROT * T; g.drawImage(rotorSmall, -d / 2, -d / 2, d, d); g.restore();
}
const glowImg = {};
function glow(g, x, y, r, col, a) {
  const c = glowImg[col] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'transparent'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); return c; })();
  g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.drawImage(c, sx(x) - r * T, sy(y) - r * T * KY, 2 * r * T, 2 * r * T * KY); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
const GLOW = { slot: ['#ff5a46', 1.1], bar: ['#ffae4a', 1.7], roul: ['#ffd98a', 1.7], bj: ['#8fb8ff', 1.6], poker: ['#ffb27a', 1.7], atm: ['#5fd8ff', 1], show: ['#ff6fc0', 2.4] };
const weave = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), d = q.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const x = i % 64, y = i >> 6, v = ((x + y) % 4 < 2 ? 18 : -18) + (Math.random() - .5) * 50; d.data.set(v > 0 ? [255, 190, 170, v] : [40, 0, 0, -v * 1.6], i * 4); } q.putImageData(d, 0, 0); return c; })();

// Unbewegtes (Boden, Wände, Teppich) nur neu malen, wenn umgebaut wurde
let dead = [];
function drawStatic() {
  dirty = false; stat.width = cv.width; stat.height = cv.height;
  const g = stat.getContext('2d'), [w, h] = room(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = 'high';
  // Seitenwände und Rand
  const L = sx(-.22), Rr = sx(w + .22), top = sy(0) - 1.7 * T * KZ, bot = sy(h) + .2 * T;
  g.fillStyle = '#050b08'; g.fillRect(0, 0, cv.width, cv.height);
  // Boden: 4×4 Marmorplatten wiederholt
  const [fx, fy, fw, fh] = ATLAS.floor;
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const nx = Math.min(4, w - x), ny = Math.min(4, h - y); g.drawImage(atlas, fx, fy, fw * nx / 4, fh * ny / 4, sx(x), sy(y), nx * T + .5, ny * T * KY + .5); }
  // Lichtinseln
  for (const m of S.b) if (GLOW[m.k]) glow(g, m.x + B[m.k].w / 2, m.y + B[m.k].h / 2 + .15, GLOW[m.k][1], GLOW[m.k][0], .2);
  drawBelts(g);
  // Rückwand
  for (let x = 0; x < w; x++) { const d = doors().some(d => d.in === x) ? 2 : doors().some(d => d.out === x) ? 3 : x % 3 === 0 ? 1 : 0; put(g, 'wall' + d, x, 0); if (d === 1) glow(g, x + .5, -.9, 1.1, '#ffcf80', .3); }
  for (const d of doors()) { glow(g, d.in + .5, .25, 1.2, '#ffd25a', .28); glow(g, d.out + .5, .25, 1.2, '#4dff9a', .2); }
  const wood = (x, y, W, H, v) => { const gr = v ? g.createLinearGradient(x, 0, x + W, 0) : g.createLinearGradient(0, y, 0, y + H); gr.addColorStop(0, '#8A4F28'); gr.addColorStop(.5, '#5B2D14'); gr.addColorStop(1, '#2C1208'); g.fillStyle = gr; g.fillRect(x, y, W, H); };
  wood(L, top, sx(0) - L, bot - top, 1); wood(sx(w), top, Rr - sx(w), bot - top, 1); wood(L, sy(h), Rr - L, bot - sy(h));
  g.strokeStyle = '#E8B83A'; g.lineWidth = Math.max(1.5, .035 * T); g.strokeRect(sx(0) - 1, sy(0) - 1.7 * T * KZ, w * T + 2, sy(h) - top + 1);
  // Schatten entlang der Wände, macht den Raum tief
  const sh = (x, y, W, H, x2, y2) => { const gr = g.createLinearGradient(x, y, x2, y2); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(Math.min(x, x2), Math.min(y, y2), W, H); };
  sh(sx(0), sy(0), w * T, .5 * T, sx(0), sy(0) + .5 * T); sh(sx(0), sy(0), .6 * T, h * T * KY, sx(0) + .6 * T, sy(0)); sh(sx(w), sy(0), .4 * T, h * T * KY, sx(w) - .4 * T, sy(0));
}
function drawBelts(g) {
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const q = c.getContext('2d');
  q.setTransform(dpr, 0, 0, dpr, 0, 0); q.lineCap = 'round'; q.lineJoin = 'round';
  dead = [];
  const path = () => {
    q.beginPath();
    R.belt.forEach((d, i) => {
      const x = cx(i) + .5, y = cy(i) + .5, n = nextCell({ c: i, turn: 0 }), P = (x, y) => [x * T, y * T];
      q.moveTo(...P(x, y));
      if (n === -1) q.lineTo(...P(x, -.6)); else if (n !== null) q.lineTo(...P(cx(n) + .5, cy(n) + .5)); else q.lineTo(...P(x + .01, y));
      if (isIn(i)) { q.moveTo(...P(x, -.6)); q.lineTo(...P(x, y)); }
      const m = R.mach[i]; if (m?.k === 'boss') { const t = (d + m.side + 4) % 4, nx = cx(i) + DX[t], ny = cy(i) + DY[t], o = idx(nx, ny); if (inRoom(nx, ny) && R.belt[o] !== undefined && R.belt[o] !== (t + 2) % 4) { q.moveTo(...P(x, y)); q.lineTo(...P(nx + .5, ny + .5)); } }
    });
  };
  R.belt.forEach((d, i) => { if (nextCell({ c: i, turn: 0 }) === null) dead.push(i); });
  q.save(); q.translate(sx(0), sy(0)); q.scale(1, KY);
  for (const [lw, col, dy] of [[.80, 'rgba(0,0,0,.45)', .05], [.76, '#8A6312', 0], [.73, '#F2CB62', 0], [.66, '#6A0C18', 0], [.62, '#A51B2D', 0], [.40, '#B4213476', 0]]) { q.save(); q.translate(0, dy * T); path(); q.lineWidth = lw * T; q.strokeStyle = col; q.stroke(); q.restore(); }
  q.restore();
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = q.createPattern(weave, 'repeat'); q.fillRect(0, 0, c.width, c.height);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(0, sy(0) * dpr, c.width, c.height); g.clip(); g.drawImage(c, 0, 0); g.restore();
}

// ———— Jedes Bild ————
const gone = [];  // Gäste, die gerade durch die Ausgangstür verschwinden
const fly = [];   // aufsteigende Texte
function say(text, x, y, col = '#FFD86B', size = .27, life = 1.1) { if (fly.length < 70) fly.push({ text, x, y, col, size, life, t: 0 }); }
function events(dt) {
  for (const e of R.ev) {
    const m = e.m;
    if (['pay', 'drink', 'atm', 'show'].includes(e.type)) m.pop = (m.pop || 0) + e.v;
    if (e.type === 'win') { say('Gewinnt!', e.x, e.y - .9, '#9CF0C0', .22); }
    if (e.type === 'steal') { say('−' + fmt(e.v), e.x, e.y - .9, '#FF6B6B', .32, 1.6); e.g.hot = true; }
    if (e.type === 'angry' && !e.g.hush) { e.g.hush = 1; say('…', e.x, e.y - .8, '#FF9AC8', .4); }
    if (e.type === 'thrown') { say('Raus!', e.x, e.y - .9, '#FFD86B', .3, 1.4); }
    if (e.type === 'leave') { gone.push({ g: e.g, x: e.x, t: 0 }); if (e.why === 'broke') say('pleite', e.x + .1, .5, '#FFD86B', .22, .9); else if (e.v >= 1) say('hat noch ' + fmt(e.v), e.x + .2, .5, e.why === 'bored' ? '#FF9AC8' : '#C9D6D0', .22, 1.1); }
  }
  R.ev.length = 0;
  for (const m of S.b) { m.popT = (m.popT || 0) - dt; if (m.pop > 0 && m.popT <= 0) { say('+' + fmt(m.pop), m.x + B[m.k].w / 2, m.y + B[m.k].h / 2 - .75, '#FFD86B', .25); m.pop = 0; m.popT = .7; } if (B[m.k].seats) m.load = (m.load ?? .5) + (m.in.length / B[m.k].seats - (m.load ?? .5)) * dt / 15; }
}
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
function seatOf(m, i) { const s = SEATS[m.k][i % SEATS[m.k].length]; return { x: m.x + B[m.k].w / 2 + s[0], y: m.y + B[m.k].h / 2 + s[1], d: s[2] }; }
// Wo steht ein Gast gerade? Laufen: vom letzten zum nächsten Punkt. Sitzen: kurz zum Hocker rüber, dann bleiben.
function pose(g) {
  const tx = cx(g.c) + .5, ty = cy(g.c) + .5;
  if (g.m) { const s = seatOf(g.m, g.seat), k = ease((R.t - g.sat) / .35); return { x: tx + (s.x - tx) * k, y: ty + (s.y - ty) * k, d: s.d, walk: k < 1, lift: .13 * k, sit: k >= 1 }; }
  const f = g.back ? seatOf(g.back, g.seat) : { x: g.fx + .5, y: g.fy + .5 }, k = Math.min(1, g.p), x = f.x + (tx - f.x) * k, y = f.y + (ty - f.y) * k;
  if (k < 1) { const a = tx - f.x, b = ty - f.y; g.dir = Math.abs(a) > Math.abs(b) ? (a > 0 ? 'e' : 'w') : b > 0 ? 's' : 'n'; }
  return { x, y, d: g.dir || 's', walk: k < 1 && g.wait === 0, lift: 0 };
}
function drawGuest(g, p, time) {
  if (p.y < .4) ctx.globalAlpha = Math.max(0, (p.y + .15) / .55);   // Türen: aus dem Dunkeln auftauchen und darin verschwinden
  const n = g.type === 'n' ? 'n' + g.look : g.type, X = sx(p.x), Y = sy(p.y);
  if (!p.sit) {
    ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); ctx.ellipse(X + .04 * T, Y + .01 * T, .17 * T, .10 * T, 0, 0, 7); ctx.fill();
    // Ring am Boden: links Geld (gold), rechts Laune (rosa)
    const r = .25 * T, arc = (from, frac, col, dir) => { ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(X, Y, r, r * KY, 0, from, from + dir * 2.7, dir < 0); ctx.stroke(); if (frac > 0) { ctx.strokeStyle = col; ctx.beginPath(); ctx.ellipse(X, Y, r, r * KY, 0, from, from + dir * 2.7 * Math.min(1, frac), dir < 0); ctx.stroke(); } };
    ctx.lineWidth = Math.max(1.6, .055 * T);
    if (g.type === 'c') { ctx.strokeStyle = `rgba(255,70,70,${g.hot ? .6 + .4 * Math.sin(time * 8) : .35})`; ctx.beginPath(); ctx.ellipse(X, Y, r, r * KY, 0, 0, 7); ctx.stroke(); }
    else { arc(Math.PI / 2 + .2, g.money / g.wallet, '#FFCB45', 1); arc(Math.PI / 2 - .2, g.mood / g.max, '#FF6FAE', -1); }
  }
  const w = p.walk && !calm ? [0, 1, 0, 2][Math.floor(time * 7 * Math.min(1.8, .7 + speed() / 3) + g.id) % 4] : 0, bob = p.walk && w === 0 ? .02 : 0;
  if (p.d === 'w') { const s = sprite(`${n}_e${w}`), ox = s.ax + .25 * T; ctx.save(); ctx.translate(X, 0); ctx.scale(-1, 1); ctx.drawImage(s.c, -ox, sy(p.y - .15) - s.ay - (p.lift + bob) * T * KZ, s.w, s.h); ctx.restore(); }
  else putGuest(ctx, `${n}_${p.d}${w}`, p.x, p.y, p.lift + bob);
  ctx.globalAlpha = 1;
}
let sel = null, tool = null, ptr = null, spin = 0;
function draw(time, dt) {
  if (dirty) drawStatic();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(stat, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = 'high';
  // Laufrichtung: Winkel wandern über den Teppich
  const sp = calm ? .5 : (time * speed() * .55) % 1, strong = tool && (tool.k === 'belt' || tool.k === 'boss');
  ctx.lineWidth = Math.max(1.4, .05 * T); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  R.belt.forEach((_, i) => {
    const n = nextCell({ c: i, turn: 0 }); if (n === null) return;
    const x = cx(i) + .5, y = cy(i) + .5, nx = n === -1 ? x : cx(n) + .5, ny = n === -1 ? y - 1 : cy(n) + .5, dx = nx - x, dy = ny - y, px = x + dx * sp, py = y + dy * sp; if (py < .15) return;
    chevron(px, py, dx, dy, `rgba(255,214,120,${(strong ? .95 : .42) * Math.sin(Math.PI * sp)})`);
  });
  for (const m of S.b) if (m.k === 'boss') { const c = idx(m.x, m.y), t = (R.belt[c] + m.side + 4) % 4; if (R.belt[c] === undefined) continue; chevron(m.x + .5 + DX[t] * .4, m.y + .5 + DY[t] * .4, DX[t], DY[t], bossWorks(m) ? '#7CF5B0' : '#FF6B6B', 1.35); }
  if (tool) drawTool();
  // Alles Stehende nach Tiefe sortiert
  const items = [];
  for (const m of S.b) items.push([m.k === 'boss' ? m.y + .34 : m.y + B[m.k].h / 2 - .05, 0, m]);
  for (const g of R.guests) { const p = pose(g); g.sx = p.x; g.sy = p.y; items.push([p.y, 1, g, p]); }
  for (let i = gone.length - 1; i >= 0; i--) { const o = gone[i]; o.t += dt * speed(); if (o.t > .65) gone.splice(i, 1); else { const y = .5 - o.t; items.push([y, 1, o.g, { x: o.x, y, d: 'n', walk: true, lift: 0 }]); } }
  for (const p of S.plan) if (inRoom(p.x, p.y)) items.push([p.y + B[p.k].h / 2 - .05, 2, p]);
  items.sort((a, b) => a[0] - b[0]);
  spin += dt;
  for (const [, kind, o, p] of items) {
    if (kind === 1) { drawGuest(o, p, time); continue; }
    if (kind === 2) { ctx.globalAlpha = .36 + .08 * Math.sin(time * 3); put(ctx, o.k + '0', o.x, o.y); ctx.globalAlpha = 1; label(fmt(cost(o.k)), o.x + B[o.k].w / 2, o.y + B[o.k].h / 2, S.chips >= cost(o.k) ? '#FFD86B' : '#C9BDB0', .22); continue; }
    if (tool?.move === o) ctx.globalAlpha = .35;
    const busy = o.in.length, f = o.k === 'slot' ? (busy ? Math.floor(time * 9 + o.x) % 3 : Math.floor(time * .8 + o.x * .37 + o.y * .7) % 2 * 2) : o.k === 'show' ? Math.floor(time * (busy ? 4 : 1.2)) % 3 : o.k === 'atm' ? Math.floor(time * (busy ? 6 : 1)) % 2 : 0;
    put(ctx, o.k + (calm ? 0 : f), o.x, o.y);
    if (o.k === 'roul') { o.a = (o.a || 0) + dt * (busy ? 3.2 : .5); rotor(ctx, o.x + .58, o.y + .98, o.a); if (busy && !calm) { const a = -time * 5 - o.x, r = .285; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx(o.x + .58 + r * Math.cos(a)), sy(o.y + .98 + r * Math.sin(a)) - .60 * T * KZ, Math.max(1.2, .028 * T), 0, 7); ctx.fill(); } }
    if (busy && GLOW[o.k] && !calm) glow(ctx, o.x + B[o.k].w / 2, o.y + B[o.k].h / 2 - .4, GLOW[o.k][1] * .8, GLOW[o.k][0], .13 + .06 * Math.sin(time * 9 + o.x * 2));
    ctx.globalAlpha = 1;
  }
  if (sel) mark(sel);
  // Sackgassen und Stau
  for (const i of dead) { const g = R.occ[i], hot = g && g.wait > .8; if (hot || tool?.k === 'belt') { const r = (.2 + .05 * Math.sin(time * 6)) * T, X = sx(cx(i) + .5), Y = sy(cy(i) + .5) - (hot ? .95 * T : 0); ctx.fillStyle = '#E02B3C'; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); text('!', X, Y + r * .1, '#fff', .3); } }
  doors().forEach((d, i) => { if (R.jam[i] > 2.5) label('Stau', d.in + .5, .55 + .04 * Math.sin(time * 6), '#FF8A8A', .28); });
  for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt; if (f.t > f.life) { fly.splice(i, 1); continue; } const k = f.t / f.life; ctx.globalAlpha = Math.min(1, (1 - k) * 2.2); text(f.text, sx(f.x), sy(f.y) - (.15 + .55 * ease(k)) * T, f.col, f.size); ctx.globalAlpha = 1; }
}
function chevron(x, y, dx, dy, col, k = 1) { const a = .11 * k, X = v => sx(x + v[0]), Y = v => sy(y + v[1]), p = [[-dx * a - dy * a * 1.3, -dy * a - dx * a * 1.3], [dx * a * .5, dy * a * .5], [-dx * a + dy * a * 1.3, -dy * a + dx * a * 1.3]]; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X(p[0]), Y(p[0])); ctx.lineTo(X(p[1]), Y(p[1])); ctx.lineTo(X(p[2]), Y(p[2])); ctx.stroke(); }
function text(s, X, Y, col, size) { ctx.font = `700 ${Math.max(11, size * T)}px Outfit, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = Math.max(3, .07 * T); ctx.strokeStyle = 'rgba(10,4,5,.85)'; const w = ctx.measureText(s).width / 2 + 4, x = Math.max(w, Math.min(cv.width / dpr - w, X)); ctx.strokeText(s, x, Y); ctx.fillStyle = col; ctx.fillText(s, x, Y); }
const label = (s, x, y, col, size) => text(s, sx(x), sy(y), col, size);
function cellBox(x, y, w, h, fill, stroke) { ctx.beginPath(); ctx.roundRect(sx(x) + 2, sy(y) + 2, w * T - 4, h * T * KY - 4, .12 * T); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke(); } }
function mark(o) { if (o.type) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx(o.sx), sy(o.sy), .33 * T, .33 * T * KY, 0, 0, 7); ctx.stroke(); } else cellBox(o.x, o.y, B[o.k].w, B[o.k].h, null, '#fff'); }
function drawTool() {
  const [w, h] = room(), k = tool.move ? tool.move.k : tool.k;
  ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= w; x++) { ctx.moveTo(sx(x), sy(0)); ctx.lineTo(sx(x), sy(h)); } for (let y = 0; y <= h; y++) { ctx.moveTo(sx(0), sy(y)); ctx.lineTo(sx(w), sy(y)); } ctx.stroke();
  if (B[k] && k !== 'boss') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = idx(x, y); if (R.belt[c] === undefined && !R.mach[c] && !isIn(c) && !isOut(c) && [0, 1, 2, 3].some(d => inRoom(x + DX[d], y + DY[d]) && R.belt[idx(x + DX[d], y + DY[d])] !== undefined)) cellBox(x, y, 1, 1, 'rgba(124,245,176,.15)'); }
  if (!ptr) return;
  if (B[k]) {
    const a = anchor(k, ptr), ok = canPlace(k, a.x, a.y, tool.move) && (tool.move || S.chips >= cost(k));
    cellBox(a.x, a.y, B[k].w, B[k].h, ok ? 'rgba(124,245,176,.35)' : 'rgba(255,70,70,.38)', ok ? '#7CF5B0' : '#FF6B6B');
    ctx.globalAlpha = .75; put(ctx, k + '0', a.x, a.y); ctx.globalAlpha = 1;
  } else { const x = Math.floor(ptr.x), y = Math.floor(ptr.y); if (inRoom(x, y)) cellBox(x, y, 1, 1, tool.k === 'del' ? 'rgba(255,70,70,.35)' : 'rgba(255,216,107,.3)', tool.k === 'del' ? '#FF6B6B' : '#FFD86B'); }
}
function anchor(k, p) { const { w, h } = B[k], [W, H] = room(); return { x: Math.max(0, Math.min(W - w, Math.round(p.x - w / 2))), y: Math.max(0, Math.min(H - h, Math.round(p.y - h / 2))) }; }

// ———— Bedienen ————
function at(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / T - ML, y: ((e.clientY - r.top) / T - MT) / KY }; }
const TALL = { slot: .5, bar: .6, atm: .55, show: .7, roul: .3, bj: .2, poker: 0, boss: .4 };   // so weit ragt das Bild nach oben über die Grundfläche
const cheatAt = p => R.guests.find(g => g.type === 'c' && Math.abs(g.sx - p.x) < .45 && p.y < g.sy + .35 && p.y > g.sy - 1.0);
const guestAt = p => R.guests.filter(g => Math.abs(g.sx - p.x) < .26 && p.y < g.sy + .12 && p.y > g.sy - .75).sort((a, b) => b.sy - a.sy)[0];
const machAt = p => S.b.filter(m => p.x >= m.x && p.x < m.x + B[m.k].w && p.y < m.y + B[m.k].h && p.y >= m.y - TALL[m.k]).sort((a, b) => (b.k === 'boss') - (a.k === 'boss') || b.y + B[b.k].h - a.y - B[a.k].h)[0];
const ghostAt = p => S.plan.filter(m => inRoom(m.x, m.y) && p.x >= m.x && p.x < m.x + B[m.k].w && p.y >= m.y && p.y < m.y + B[m.k].h)[0];
let drag = null;
const cellAt = p => inRoom(Math.floor(p.x), Math.floor(p.y)) ? idx(Math.floor(p.x), Math.floor(p.y)) : -1;
function changed() { dirty = true; ui(true); }
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  const p = ptr = at(e), c = cellAt(p);
  if (e.button === 2) { if (tool) setTool(null); else { const m = machAt(p); if (m ? (sell(m), true) : c >= 0 && erase(c)) { select(null); sfx.del(); changed(); } } return; }
  const ch = cheatAt(p); if (ch && tool?.k !== 'del') { caught(ch); return; }
  if (!tool) {
    const g = guestAt(p), m = machAt(p), gh = !m && ghostAt(p);
    if (m) drag = { m, p, id: e.pointerId, go: false };
    if (gh && !g) { if (S.chips >= cost(gh.k) && canPlace(gh.k, gh.x, gh.y)) { S.plan.splice(S.plan.indexOf(gh), 1); const { k, x, y, ...o } = gh; build(k, x, y, o); sfx.build(); changed(); } else { sfx.no(); toast(canPlace(gh.k, gh.x, gh.y) ? `Kostet ${fmt(cost(gh.k))} Chips` : 'Hier steht etwas im Weg'); } return; }
    select(g && !(m && m.k !== 'boss' && p.y > m.y) ? g : m || g || null); return;
  }
  cv.setPointerCapture(e.pointerId);
  if (tool.move) { const a = anchor(tool.move.k, p); if (move(tool.move, a.x, a.y)) { const m = tool.move; sfx.build(); setTool(null); select(m); changed(); } else sfx.no(); return; }
  if (tool.k === 'belt') { if (c < 0) return; drag = { belt: c, moved: false, was: R.belt[c] !== undefined }; if (!drag.was) { if (dot(c)) { sfx.lay(); changed(); } else sfx.no(); } return; }
  if (tool.k === 'del') { drag = { del: true }; if (c >= 0 && erase(c)) { sfx.del(); changed(); } return; }
  const a = anchor(tool.k, p), m = build(tool.k, a.x, a.y);
  if (m) { sfx.build(); burstAt(m); if (tool.k === 'boss') { setTool(null); select(m); } changed(); }
  else { sfx.no(); toast(S.chips < cost(tool.k) ? `Kostet ${fmt(cost(tool.k))} Chips` : tool.k === 'boss' ? 'Der Türsteher steht auf dem Teppich' : 'Hier ist kein Platz'); }
});
addEventListener('pointermove', e => {
  if (e.target !== cv && !drag) { ptr = null; return; }
  const p = at(e); ptr = p; const c = cellAt(p);
  if (drag?.m && !drag.go && e.pointerType === 'mouse' && Math.hypot(p.x - drag.p.x, p.y - drag.p.y) > .35) { drag.go = true; select(null); setTool({ move: drag.m }); }
  if (drag?.belt >= 0 && c >= 0 && c !== drag.belt) {   // auch schnelle Bewegungen Feld für Feld nachziehen
    let ok = false;
    for (let i = 0; i < 40 && drag.belt !== c; i++) { const a = drag.belt, dx = cx(c) - cx(a), dy = cy(c) - cy(a), b = Math.abs(dx) >= Math.abs(dy) ? a + Math.sign(dx) : a + MAXW * Math.sign(dy); if (!lay(a, b)) { if (!free(b)) drag.belt = -1; break; } drag.belt = b; drag.moved = ok = true; }
    if (ok) { sfx.lay(); changed(); }
  }
  if (drag?.del && c >= 0 && erase(c)) { sfx.del(); changed(); }
  if (e.pointerType === 'mouse') cv.style.cursor = tool ? 'crosshair' : cheatAt(p) || machAt(p) || guestAt(p) || ghostAt(p) ? 'pointer' : 'default';
});
addEventListener('pointerup', e => {
  if (drag?.go) { const a = anchor(drag.m.k, at(e)); if (move(drag.m, a.x, a.y)) sfx.build(); else sfx.no(); setTool(null); changed(); }
  else if (drag?.belt >= 0 && !drag.moved && drag.was && dot(drag.belt)) { sfx.lay(); changed(); }   // Tippen dreht den Teppich
  drag = null; if (e.pointerType !== 'mouse') ptr = null;
});
addEventListener('pointercancel', () => { if (drag?.go) setTool(null); drag = null; ptr = null; });
function caught(g) { const v = catchCheat(g); if (sel === g) select(null); say('Erwischt! +' + fmt(v), g.sx, g.sy - .8, '#FFD86B', .34, 1.8); sfx.caught(); navigator.vibrate?.(40); }
function burstAt(m) { for (let i = 0; i < 3; i++) say('✦', m.x + Math.random() * B[m.k].w, m.y + Math.random() * B[m.k].h - .4, '#FFE9A3', .3, .6 + Math.random() * .4); }
function setTool(t) { tool = t && tool && !t.move && tool.k === t.k ? null : t; cv.style.touchAction = tool ? 'none' : 'pan-x pan-y'; if (tool) select(null); for (const b of $('tools').children) { const on = !!tool && b.dataset.k === tool.k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
addEventListener('keydown', e => {
  if (e.target.closest('input, select') || !$('modal').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') { if (tool) setTool(null); else select(null); }
  else if (k === 't') setTool({ k: 'belt' }); else if (k === 'x') setTool({ k: 'del' });
  else if (+k >= 1 && +k <= KINDS.length && unlocked(KINDS[k - 1])) setTool({ k: KINDS[k - 1] });
  else if ((k === 'delete' || k === 'backspace') && sel?.k) { sell(sel); select(null); sfx.del(); changed(); }
});

// ———— Auswahl-Fenster ————
const TYPE = { n: 'Gast', o: 'Rentner', h: 'High Roller', c: 'Falschspieler' };
const ABOUT = { bar: () => `Laune +${3 + up('mix')}, höchstens 2 Drinks pro Gast`, atm: () => 'Gibt Pleitegästen neues Geld, solange sie Laune haben', show: () => 'Laune wieder ganz voll, einmal pro Gast', boss: () => 'Schickt diese Gäste um die Ecke. Wirft Falschspieler raus' };
function select(o) {
  sel = o; const el = $('info'); el.hidden = !o; if (!o) return;
  el.classList.toggle('top', (o.type ? o.sy : o.y + 1) > room()[1] * .55);
  const btn = (id, t, c = '') => `<button class="btn ${c}" data-a="${id}">${t}</button>`;
  if (o.type) el.innerHTML = `<div><h2>${TYPE[o.type]}</h2><p data-live></p></div>`;
  else el.innerHTML = `<div><h2>${B[o.k].n}</h2><p>${ABOUT[o.k] ? ABOUT[o.k]() : `Einsatz <b>${fmt(stake(o.k))}</b> · ${fmtS(playTime(o.k))} pro Runde`}</p>${o.k === 'boss' ? '' : '<p data-live></p>'}</div>
    ${o.k === 'boss' ? `<select id="rule" aria-label="Wen aussortieren?">${Object.entries(RULES).map(([k, r]) => `<option value="${k}" ${k === o.rule ? 'selected' : ''}>${r[0]}</option>`).join('')}</select>` : ''}
    <div class="acts">${o.k === 'boss' ? btn('side', 'Umleiten nach ' + '→↓←↑'[(R.belt[idx(o.x, o.y)] + o.side + 4) % 4]) : ''}${btn('move', 'Verschieben')}${btn('sell', `Verkaufen +${fmt(cost(o.k, count(o.k) - 1))}`)}</div>`;
  el.insertAdjacentHTML('beforeend', '<button class="close" data-a="x" aria-label="Schließen">×</button>');
  live();
}
const fmtS = s => (s < 10 ? s.toFixed(1) : Math.round(s)).toString().replace('.', ',') + ' s';
function live() {
  if (!sel) return;
  if (sel.type ? !R.guests.includes(sel) : !S.b.includes(sel)) return select(null);
  const l = $('info').querySelector('[data-live]'); if (!l) return;
  l.innerHTML = sel.type === 'c' ? 'Spielt mit gezinkten Karten. Antippen!' : sel.type ? `Geld <b>${fmt(sel.money)}</b> von ${fmt(sel.wallet)} · Laune <b>${sel.mood}</b> von ${sel.max} · bezahlt <b>${fmt(sel.paid)}</b>` : `${R.adj.some(a => a?.includes(sel)) ? `Ausgelastet <b>${pct(sel.load ?? 0)}</b>` : '<b style="color:#FF8A8A">Kein Teppich daneben</b>'} · verdient <b>${fmt(sel.got)}</b>`;
}
$('info').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a, m = sel; if (!a) return;
  if (a === 'x') select(null);
  if (a === 'move') { setTool({ move: m }); toast('Tipp auf den neuen Platz', 1800); }
  if (a === 'sell') { sell(m); select(null); sfx.del(); changed(); }
  if (a === 'side') { m.side = -m.side; rebuild(); select(m); changed(); }
});
$('info').addEventListener('change', e => { if (e.target.id === 'rule') { sel.rule = e.target.value; rebuild(); } });

// ———— Bauleiste ————
// Neues taucht auf, sobald es in Reichweite ist
const unlocked = k => k === 'slot' || has(k) || S.stats.earned >= B[k].cost * .3 || S.plan.some(p => p.k === k);
let toolSig = '';
function thumb(c, n) {
  const [x, y, w, h] = ATLAS[n], g = c.getContext('2d'), k = Math.min(c.width / w, c.height / h) * 1.12; g.imageSmoothingQuality = 'high'; g.drawImage(atlas, x, y, w, h, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k);
}
function toolbar() {
  const open = KINDS.filter(unlocked), sig = open.join() + S.plan.some(p => inRoom(p.x, p.y)); if (sig === toolSig) return; toolSig = sig;
  const el = $('tools'); el.innerHTML = '';
  const add = (k, name, price, paint, title) => { const b = document.createElement('button'); b.className = 'tool'; b.dataset.k = k; b.title = title; b.innerHTML = `<canvas width="174" height="138"></canvas><span>${name}</span><b>${price}</b>`; paint(b.firstChild); b.onclick = () => k === 'plan' ? (buildPlan() ? (sfx.build(), changed()) : (sfx.no(), toast('Dafür reichen die Chips noch nicht'))) : setTool({ k }); el.append(b); };
  add('belt', 'Teppich', 'gratis', c => { const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; for (const [w, col] of [[58, '#8A6312'], [52, '#F2CB62'], [42, '#A51B2D']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(36, 104); g.lineTo(100, 104); g.lineTo(100, 36); g.lineTo(140, 36); g.stroke(); } g.lineWidth = 6; g.strokeStyle = '#FFD86B'; g.beginPath(); g.moveTo(90, 76); g.lineTo(100, 64); g.lineTo(110, 76); g.stroke(); }, 'Teppich ziehen, Antippen dreht (T)');
  add('del', 'Abriss', 'Geld zurück', c => { const g = c.getContext('2d'); g.lineCap = 'round'; g.lineWidth = 20; for (const [o, col] of [[5, '#2A0508'], [0, '#FF6B6B']]) { g.strokeStyle = col; g.beginPath(); g.moveTo(55, 37 + o); g.lineTo(119, 101 + o); g.moveTo(119, 37 + o); g.lineTo(55, 101 + o); g.stroke(); } }, 'Abreißen, voller Preis zurück (X)');
  if (S.plan.some(p => inRoom(p.x, p.y))) add('plan', 'Bauplan', 'aufbauen', c => { c.getContext('2d').globalAlpha = .55; thumb(c, 'roul0'); }, 'Alles Bezahlbare vom alten Grundriss bauen');
  for (const k of open) add(k, B[k].n, '', c => thumb(c, k + '0'), `${B[k].n} (${KINDS.indexOf(k) + 1})`);
  if (tool) for (const b of el.children) b.classList.toggle('on', b.dataset.k === tool.k);
}

// ———— Seitenleiste ————
let tab = 'up', rows = [], panelSig = '';
$('tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; tab = b.dataset.t; for (const x of $('tabs').children) x.classList.toggle('on', x === b); panelSig = ''; ui(true); };
function row(box, name, desc, price, can, buy) {
  const b = document.createElement('button'); b.className = 'row'; b.innerHTML = '<span><strong></strong><small></small></span><em></em>'; const [s, em] = b.children;
  b.onclick = () => { if (buy()) { sfx.buy(); panelSig = ''; save(); changed(); } };
  rows.push(() => { const p = price(); if (s.firstChild.textContent !== name()) s.firstChild.textContent = name(); if (s.lastChild.textContent !== desc()) s.lastChild.textContent = desc(); if (em.textContent !== p) em.textContent = p; const d = !can(); if (b.disabled !== d) b.disabled = d; }); box.append(b);
}
function panel() {
  const p = $('panel'), sig = tab + JSON.stringify([S.up, S.raum, S.perk, S.stats.runs]) + (tab === 'up' ? Object.keys(UP).filter(seen).join() : '') + (tab === 'ruf' ? rufGain() > 0 : '');
  if (sig !== panelSig) {
    panelSig = sig; rows = []; const y = p.scrollTop; p.innerHTML = '';
    if (tab === 'up') Object.keys(UP).filter(k => upOpen(k) && seen(k)).sort((a, b) => upCost(a) - upCost(b)).forEach(k => row(p, () => UP[k].n + (k !== 'tuer' && k !== 'raum' && up(k) ? ' ' + (up(k) + 1) : ''), () => UP[k].d(), () => fmt(upCost(k)), () => S.chips >= upCost(k), () => { if (!buyUp(k)) return false; if (k === 'raum' || k === 'tuer') fit(); return true; }));
    if (tab === 'ruf') {
      p.insertAdjacentHTML('beforeend', `<p class="note">Setz dein ganzes Casino auf eine Farbe. Danach ist alles weg außer Räumen, Teppich und Bauplan. Dafür bekommst du <b>Ruf</b>: Jeder Punkt bringt für immer <b>+10 % Einnahmen</b>. Bei einem Treffer gibt es doppelt so viel.</p><p class="note" id="rufNow"></p><button class="mbtn" id="allin">ALLES SETZEN</button>`);
      $('allin').onclick = askAllIn;
      rows.push(() => { const g = rufGain(); $('allin').disabled = !g; $('rufNow').innerHTML = g ? `Jetzt: <b>${g} Ruf</b>, bei Treffer <b>${2 * g}</b>` : `Ab ${fmt(RUF_AT)} verdienten Chips. Bisher <b>${fmt(S.run)}</b>`; });
      if (S.rufAll) { p.insertAdjacentHTML('beforeend', '<p class="note" id="rufHave"></p>'); rows.push(() => $('rufHave').innerHTML = `Zum Ausgeben: <b>${S.ruf} Ruf</b>. Der Bonus von +${S.rufAll * 10} % bleibt trotzdem.`);
        for (const k in PERK) row(p, () => PERK[k].n + (PERK[k].max > 1 ? ` ${perk(k)}/${PERK[k].max}` : ''), () => PERK[k].d(perk(k)), () => perk(k) >= PERK[k].max ? 'hast du' : perkCost(k) + ' Ruf', () => perk(k) < PERK[k].max && S.ruf >= perkCost(k), () => buyPerk(k)); }
    }
    if (tab === 'stat') {
      const t = document.createElement('table'); t.className = 'stats'; p.append(t);
      const L = [['Gäste', () => fmt(S.stats.guests)], ['Davon pleite gegangen', () => fmt(S.stats.broke)], ['Gerade im Casino', () => R.guests.length], ['Beste Ausbeute', () => pct(S.stats.bestOut)], ['Meiste Chips pro Sekunde', () => fmt(S.stats.bestCps)], ['Falschspieler erwischt', () => fmt(S.stats.caught)], ['Von Falschspielern geklaut', () => fmt(S.stats.stolen)], ['Insgesamt verdient', () => fmt(S.stats.earned)], ['Alles auf eine Farbe gesetzt', () => S.stats.runs + '×'], ['Davon getroffen', () => S.stats.wins + '×'], ['Ruf insgesamt', () => S.rufAll]];
      for (const [n, f] of L) { const r = t.insertRow(); r.insertCell().textContent = n; const c = r.insertCell(); rows.push(() => c.textContent = f()); }
      const d = document.createElement('button'); d.className = 'danger'; d.textContent = 'Spielstand löschen'; d.onclick = () => { if (confirm('Wirklich alles löschen? Das lässt sich nicht rückgängig machen.')) { frozen = true; localStorage.removeItem(SAVE); location.reload(); } }; p.append(d);
    }
    p.scrollTop = y;
  }
  rows.forEach(f => f());
}
const seen = k => up(k) > 0 || S.stats.earned >= (UP[k].cost ? UP[k].cost() : UP[k].c) * .3;
let goalSig = -1, goalHold = 0;
function ui(now) {
  $('chips').textContent = fmt(S.chips); $('cps').textContent = fmt(S.cps); $('out').textContent = R.out.length ? pct(yieldAvg()) : '–';
  for (const [k, id] of [['broke', 'Broke'], ['bored', 'Bored'], ['missed', 'Missed']]) { $('d' + id).style.width = why(k) * 100 + '%'; $('k' + id).textContent = R.out.length ? pct(why(k)) : ''; }
  if (goalSig !== S.goal && performance.now() > goalHold) { goalSig = S.goal; const g = GOALS[S.goal]; $('goal').innerHTML = g ? `<span>${g[0]}</span><b>${g[2] ? '+' + fmt(g[2]) : ''}</b>` : '<span>Alle Ziele geschafft. Jetzt zählt nur noch der Ruf.</span>'; }
  toolbar(); for (const b of $('tools').children) { const k = b.dataset.k; if (!B[k]) continue; const c = fmt(cost(k)), e = b.lastChild; if (e.textContent !== c) e.textContent = c; b.classList.toggle('poor', S.chips < cost(k)); }
  panel(); live();
}

// ———— Alles auf Rot ————
const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];   // Reihenfolge wie WHEEL in assets.py
function askAllIn() {
  const g = rufGain(); if (!g) return; select(null); setTool(null);
  const m = $('modal'); m.hidden = false;
  m.innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="Alles setzen"><h2 class="display">Alles auf …</h2><div class="wheel"><canvas width="640" height="640"></canvas><i class="ball"></i></div>
    <div id="bet"><p class="note">Treffer: <b>${2 * g} Ruf</b> · Daneben: <b>${g} Ruf</b> · Bei Null: <b>${5 * g} Ruf</b></p><div class="pick"><button class="mbtn" data-p="r" style="--c:#C42538">ROT</button><button class="mbtn" data-p="s" style="--c:#1c1c22">SCHWARZ</button></div><button class="btn x" data-p="">Doch nicht</button></div></div>`;
  const c = m.querySelector('canvas').getContext('2d'), [ax, ay, w, h] = ATLAS.rotor, ball = m.querySelector('.ball'); let a = 0, going = false, raf;
  const paint = () => { c.clearRect(0, 0, 640, 640); c.save(); c.translate(320, 320); c.rotate(a); c.imageSmoothingQuality = 'high'; c.drawImage(atlas, ax, ay, w, h, -320, -320, 640, 640); c.restore(); };
  const idle = () => { if (going) return; a += .004; paint(); raf = requestAnimationFrame(idle); }; idle();
  m.onclick = e => {
    const p = e.target.closest('[data-p]')?.dataset.p; if (p === undefined || going) return;
    going = true; cancelAnimationFrame(raf);
    if (!p) { m.hidden = true; return; }
    m.classList.add('dark');   // dahinter steht das Ergebnis schon in den Anzeigen
    m.querySelector('#bet').innerHTML = `<p class="note">Alles auf <b>${p === 'r' ? 'Rot' : 'Schwarz'}</b> …</p>`;
    const res = allIn(p); save(); fit(); changed();
    // Fächer i liegt im Bild bei Winkel -(i + .5) * 360/37 (Blender dreht gegen den Uhrzeigersinn)
    const pocket = -(ORDER.indexOf(res.num) + .5) * 2 * Math.PI / 37, t0 = performance.now(), D = calm ? 600 : 6500, a0 = a, a1 = a0 + 5, end = a1 + pocket - 2 * Math.PI * 9; let last = 0;
    ball.style.opacity = 1;
    (function run(now) {
      const t = Math.min(1, (now - t0) / D), k = 1 - (1 - t) ** 2.6; a = a0 + (a1 - a0) * k; paint();
      const b = end + 2 * Math.PI * 9 * (1 - k) * 1, r = t < .72 ? 46.5 : 46.5 - (46.5 - 31) * ease((t - .72) / .2) + (t < .95 ? Math.abs(Math.sin(t * 90)) * 1.6 * (1 - ease((t - .72) / .23)) : 0);
      const ang = t < 1 ? b : a1 + pocket; ball.style.left = 50 + r * Math.cos(ang) + '%'; ball.style.top = 50 + r * Math.sin(ang) + '%';
      const s = Math.floor(b / .5); if (s !== last && t < .96) { last = s; sfx.tick(); }
      if (t < 1) return requestAnimationFrame(run);
      const name = { r: 'Rot', s: 'Schwarz', g: 'Null' }[res.col]; res.won ? sfx.win() : sfx.lose(); if (res.won) window.fx?.burst('coins', 1.5);
      m.querySelector('h2').textContent = `${res.num} ${name === 'Null' ? '' : name}`.trim();
      m.querySelector('#bet').innerHTML = `<p class="note" style="font-size:17px">${res.won ? 'Getroffen!' : 'Daneben.'} <b>+${res.gain} Ruf</b><br>Alle Einnahmen jetzt <b>+${S.rufAll * 10} %</b>.</p><button class="mbtn" style="--c:#1F8A55">NEU ANFANGEN</button>`;
      const go = m.querySelector('.mbtn'); go.focus(); go.onclick = () => { m.hidden = true; m.classList.remove('dark'); tab = 'ruf'; $('tabs').children[1].click(); };
    })(t0);
  };
}

// ———— Takt ————
let prev = 0, acc = 0, uiT = 0, hidden = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(5, Math.max(0, (now - prev) / 1000 || 0));   // auch bei gedrosseltem Tab in Echtzeit bleiben
  prev = now; acc += dt;
  while (acc >= .05) { tick(.05); acc -= .05; }
  const g = checkGoal(); if (g) { sfx.goal(); goalHold = now + 2200; $('goal').innerHTML = `<span>Geschafft: ${g[0]}</span><b>${g[2] ? '+' + fmt(g[2]) : ''}</b>`; $('goal').classList.remove('done'); void $('goal').offsetWidth; $('goal').classList.add('done'); window.fx?.burst('confetti', .35); }
  if (perk('trupp') && S.b.length !== loop.n) { loop.n = S.b.length; dirty = true; }
  events(dt); draw(now / 1000, dt);
  if ((uiT += dt) > .2) { uiT = 0; ui(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = Date.now(); save(); } else if (hidden) { whileAway(Date.now() - hidden); hidden = 0; prev = performance.now(); } });
function start() { showSound(); fit(); setTool(null); ui(true); if (away) whileAway(away); requestAnimationFrame(loop); }
atlas.onerror = () => $('goal').innerHTML = '<span>Die Bilder konnten nicht geladen werden. Lade die Seite neu.</span>';
if (atlas.complete && atlas.naturalWidth) start(); else atlas.onload = start;
document.fonts?.ready.then(() => dirty = true);
