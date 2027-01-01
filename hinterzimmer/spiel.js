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
  S.chips += v; S.run += v; S.stats.earned += v;
  toast(`Während du weg warst: +${fmt(v)} Chips`, 5000);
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

// ———— Kamera ————
const PX = 128, KY = Math.sin(55 * Math.PI / 180), KZ = Math.cos(55 * Math.PI / 180);   // wie in assets.py
const cv = $('cv'), ctx = cv.getContext('2d'), frame = $('frame'), pc = matchMedia('(min-width: 900px)');
let T = 60, VW = 0, VH = 0, dpr = 1, stat = document.createElement('canvas'), dirty = true, zooming = 0;   // T: Pixel pro Feld
const cam = { x: OX + 4, y: 3 };
const sx = x => (x - cam.x) * T + VW / 2, sy = y => (y - cam.y) * T * KY + VH / 2;
const seen4 = (x, y, r = 1) => { const X = sx(x), Y = sy(y); return X > -r * T && Y > -r * T && X < VW + r * T && Y < VH + r * T; };
function fit() {
  VW = frame.clientWidth; VH = frame.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; small = {}; dirty = true;
}
function bounds() { let a = 99, b = 99, c = 0, d = 0; for (const p in S.land) { const [x, y] = landXY(+p); a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + PW); d = Math.max(d, y + PH); } return [a, b, c, d]; }
function home() { const [a, b, c, d] = bounds(); T = Math.max(VW < 600 ? 30 : 20, Math.min(110, VW / (c - a + 2.6), VH / ((d - b) * KY + 2.7))); cam.x = (a + c) / 2; cam.y = (b + d) / 2 - .1; small = {}; dirty = true; }
function pan(dx, dy) { const [a, b, c, d] = bounds(); cam.x = Math.max(a - 3, Math.min(c + 3, cam.x - dx / T)); cam.y = Math.max(b - 3, Math.min(d + 3, cam.y - dy / T / KY)); dirty = true; }
function zoom(f, X = VW / 2, Y = VH / 2) {   // der Punkt unter dem Zeiger bleibt stehen
  const x = (X - VW / 2) / T + cam.x, y = (Y - VH / 2) / T / KY + cam.y; T = Math.max(20, Math.min(130, T * f));
  cam.x = x - (X - VW / 2) / T; cam.y = y - (Y - VH / 2) / T / KY; zooming = performance.now(); pan(0, 0);
}
new ResizeObserver(() => { const first = !VW; fit(); if (first) home(); }).observe(frame);
$('zoomIn').onclick = () => zoom(1.3); $('zoomOut').onclick = () => zoom(1 / 1.3); $('zoomHome').onclick = home;

// ———— Bilder ————
const atlas = new Image(); atlas.src = 'hinterzimmer/atlas.webp';
let small = {};   // auf Feldgröße vorverkleinert: schärfer und schneller als jedes Mal aus dem Atlas zu skalieren
function sprite(n) {
  const real = T * dpr / PX, k = zooming ? 1.3 ** Math.ceil(Math.log(real) / Math.log(1.3)) : real, key = n + '@' + k.toFixed(4), f = T / PX;   // beim Zoomen nur grobe Stufen
  const [x, y, w, h, ax, ay] = ATLAS[n];
  let c = small[key];
  if (!c) {
    let src = atlas, a = [x, y, w, h], cw = w, ch = h;
    while (cw * .5 > w * k * 1.05) {   // stufenweise halbieren gegen Flimmern
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(cw / 2)); c.height = Math.max(1, Math.round(ch / 2));
      c.getContext('2d').drawImage(src, ...a, 0, 0, c.width, c.height); src = c; cw = c.width; ch = c.height; a = [0, 0, cw, ch];
    }
    c = small[key] = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, ...a, 0, 0, c.width, c.height);
  }
  return { c, ax: ax * f, ay: ay * f, w: w * f, h: h * f };
}
function put(g, n, x, y, lift = 0) { const s = sprite(n); g.drawImage(s.c, sx(x) - s.ax, sy(y) - s.ay - lift * T * KZ, s.w, s.h); }
// Ware mit Mittelpunkt (x, y)
function putItem(g, k, x, y, lift = 0, q = 1) { const s = sprite(k === 'krone' ? k : 'i_' + k); g.drawImage(s.c, sx(x) - (s.ax + .18 * T) * q, sy(y) - (s.ay + .18 * T * KY) * q - lift * T * KZ, s.w * q, s.h * q); }
// Figur mit Fußpunkt (x, y)
const putGuest = (g, n, x, y, lift) => put(g, n, x - .25, y - .15, lift);
const ICON = {};
function icons() { for (const k in ITEM) { const c = document.createElement('canvas'), [x, y, w, h] = ATLAS['i_' + k], s = Math.max(w, h); c.width = c.height = s; c.getContext('2d').drawImage(atlas, x, y, w, h, (s - w) / 2, (s - h) / 2, w, h); ICON[k] = c.toDataURL(); } }
const ic = k => `<img class="ic" src="${ICON[k]}" alt="${ITEM[k].n}" title="${ITEM[k].n}">`;
// Rouletterad: runde Scheibe, wird beim Zeichnen gedreht und flach gedrückt
const ROT = .595;
let rotorSmall = null, rotorT = 0;
function rotor(g, x, y, a) {
  if (!rotorSmall || Math.abs(rotorT / (T * dpr) - 1) > .3) {
    const [ax, ay, w, h] = ATLAS.rotor; rotorT = T * dpr; let c = atlas, r = [ax, ay, w, h];
    for (let s = w; ;) { const to = Math.min(w, Math.max(Math.round(ROT * rotorT * 1.3), Math.round(s / 2))), n = document.createElement('canvas'); n.width = n.height = to; const q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(c, ...r, 0, 0, to, to); c = n; r = [0, 0, to, to]; if (to >= s / 2 && to <= ROT * rotorT * 1.31 || to >= s) break; s = to; }
    rotorSmall = c;
  }
  g.save(); g.translate(sx(x), sy(y) - .575 * T * KZ); g.scale(1, KY); g.rotate(a); const d = ROT * T; g.drawImage(rotorSmall, -d / 2, -d / 2, d, d); g.restore();
}
const glowImg = {};
function glow(g, x, y, r, col, a) {
  const c = glowImg[col] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'transparent'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); return c; })();
  g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.drawImage(c, sx(x) - r * T, sy(y) - r * T * KY, 2 * r * T, 2 * r * T * KY); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
const GLOW = { slot: ['#ff5a46', 1.1], bar: ['#ffae4a', 1.7], roul: ['#ffd98a', 1.7], bj: ['#8fb8ff', 1.6], poker: ['#ffb27a', 1.7], atm: ['#5fd8ff', 1], show: ['#ff6fc0', 2.4], kasse: ['#ffd98a', 1.4], club: ['#8fb8ff', 1.4], vip: ['#c58bff', 1.9],
  praege: ['#ff9a3a', 1.6], mixer: ['#ffb07a', 1.5], presse: ['#ff8a7a', 1.2], druck: ['#8fe0b8', 1.2], pack: ['#c58bff', 2] };
const weave = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), d = q.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const x = i % 64, y = i >> 6, v = ((x + y) % 4 < 2 ? 18 : -18) + (Math.random() - .5) * 50; d.data.set(v > 0 ? [255, 190, 170, v] : [40, 0, 0, -v * 1.6], i * 4); } q.putImageData(d, 0, 0); return c; })();

// ———— Unbewegtes: Boden, Wände, Bänder, Teppich. Nur neu malen, wenn umgebaut oder verschoben wurde ————
let dead = [];
const layer = document.createElement('canvas');
function drawStatic() {
  dirty = false; if (stat.width !== cv.width || stat.height !== cv.height) { stat.width = layer.width = cv.width; stat.height = layer.height = cv.height; }
  const g = stat.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingQuality = 'high'; g.fillStyle = '#050b08'; g.fillRect(0, 0, VW, VH);
  const lands = LAND.map((_, p) => p).filter(p => { const [x, y] = landXY(p); return sx(x + PW + 1) > 0 && sx(x - 1) < VW && sy(y + PH + 1) > 0 && sy(y - 2) < VH; }), mine = lands.filter(p => S.land[p]);
  const spots = p => (LAND[p].n || []).map(([i, x, y]) => { const [ox, oy] = landXY(p); return [i, ox + x, oy + y]; });
  for (const p of lands) if (landNear(p)) {   // käuflich: Umriss und was drin ist
    const [x, y] = landXY(p); g.fillStyle = 'rgba(255,240,200,.035)'; g.fillRect(sx(x), sy(y), PW * T, PH * T * KY); g.strokeStyle = 'rgba(232,184,58,.35)'; g.lineWidth = 1.5; g.setLineDash([8, 7]); g.strokeRect(sx(x) + 4, sy(y) + 4, PW * T - 8, PH * T * KY - 8); g.setLineDash([]);
    g.globalAlpha = .45; for (const [, a, b] of spots(p)) put(g, 'node0', a, b); g.globalAlpha = 1;
  }
  for (const p of mine) {
    const [X, Y] = landXY(p), [fx, fy, fw, fh] = ATLAS[Y ? 'parkett' : 'floor'];
    for (let y = 0; y < PH; y += 4) for (let x = 0; x < PW; x += 4) { const ny = Math.min(4, PH - y); g.drawImage(atlas, fx, fy, fw, fh * ny / 4, sx(X + x), sy(Y + y), 4 * T + .6, ny * T * KY + .6); }
  }
  for (const m of S.b) if (GLOW[m.k] && seen4(m.x, m.y, 4)) glow(g, m.x + B[m.k].w / 2, m.y + B[m.k].h / 2 + .15, GLOW[m.k][1], GLOW[m.k][0], .2);
  for (const c in NODE) if (R.own[c] && !R.mach[c]) put(g, 'node0', cx(c), cy(c));
  drawBands(g); drawBelts(g);
  // Wände stehen nur da, wo dahinter nichts mehr gehört
  const wood = (x, y, W, H, v) => { const gr = v ? g.createLinearGradient(x, 0, x + W, 0) : g.createLinearGradient(0, y, 0, y + H); gr.addColorStop(0, '#8A4F28'); gr.addColorStop(.5, '#5B2D14'); gr.addColorStop(1, '#2C1208'); g.fillStyle = gr; g.fillRect(x, y, W, H); };
  const shade = (x, y, W, H, x2, y2) => { const gr = g.createLinearGradient(x, y, x2, y2); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(Math.min(x, x2), Math.min(y, y2), W, H); };
  const gold = (x1, y1, x2, y2) => { g.strokeStyle = '#E8B83A'; g.lineWidth = Math.max(1.5, .035 * T); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  for (const p of mine) {
    const [X, Y] = landXY(p), col = p % PC, up_ = S.land[p - PC], left = col && S.land[p - 1], right = col < PC - 1 && S.land[p + 1], down = S.land[p + PC];
    const y0 = sy(Y), y1 = sy(Y + PH), top = up_ ? y0 : y0 - 1.7 * T * KZ, W = PW * T, H = PH * T * KY, t = .22 * T;
    if (!up_) {
      for (let x = 0; x < PW; x++) { const c = idx(X + x, Y), d = isIn(c) ? 2 : isOut(c) ? 3 : x % 4 === 3 ? 1 : 0; put(g, 'wall' + d, X + x, Y); if (d === 1) glow(g, X + x + .5, Y - .9, 1.1, '#ffcf80', .3); if (d > 1) glow(g, X + x + .5, Y + .25, 1.2, d === 2 ? '#ffd25a' : '#4dff9a', .24); }
      shade(sx(X), y0, W, .5 * T, sx(X), y0 + .5 * T); gold(sx(X), top, sx(X) + W, top);
    }
    if (!left) { shade(sx(X), top, .6 * T, y1 - top, sx(X) + .6 * T, top); wood(sx(X) - t, top, t, y1 - top + (down ? 0 : t), 1); gold(sx(X), top, sx(X), y1); }
    if (!right) { shade(sx(X) + W, y0, .4 * T, H, sx(X) + W - .4 * T, y0); wood(sx(X) + W, top, t, y1 - top + (down ? 0 : t), 1); gold(sx(X) + W, top, sx(X) + W, y1); }
    if (!down) { wood(sx(X), y1, W, t); gold(sx(X), y1, sx(X) + W, y1); }
  }
}
const mid = c => [cx(c) + .5, cy(c) + .5];
// Förderbänder: Gummi zwischen Messingschienen. Bei Kreuzungen liegt das waagerechte Band als Brücke oben
function drawBands(g) {
  // Woher kommt die Ware auf jedem Feld? Die Laufpfeile folgen damit auch den Kurven
  for (const l of R.order) l.from = undefined;
  for (const l of R.order) if (l.to && (l.to.from === undefined || l.d === l.to.d)) l.to.from = l.d;
  for (const m of S.b) for (const o of m.outs) if (o.l) o.l.from ??= o.d;
  const P = (x, y) => [sx(x), sy(y) / KY], run = (ls, bridge) => {
    g.save(); g.scale(1, KY); g.lineCap = bridge ? 'butt' : 'round'; g.lineJoin = 'round';
    for (const [w, col, dy] of [[.66, 'rgba(0,0,0,.5)', .07], [.60, '#6E4C12', .02], [.60, '#D9A93A', 0], [.50, '#0E0F13', 0], [.44, '#23262E', 0]]) {
      g.beginPath();
      for (const l of ls) {
        const [x, y] = mid(l.c), a = DX[l.d], b = DY[l.d];
        if (bridge) { g.moveTo(...P(x - a * .52, y - b * .52 + dy)); g.lineTo(...P(x + a * .52, y + b * .52 + dy)); continue; }
        g.moveTo(...P(x, y + dy)); const n = l.to ? mid(l.to.c) : [x + a * (l.m ? .5 : .18), y + b * (l.m ? .5 : .18)]; g.lineTo(...P(n[0], n[1] + dy));
      }
      for (const m of bridge ? [] : S.b) for (const o of m.outs) if (o.l && ls.includes(o.l)) { const [x, y] = mid(o.l.c); g.moveTo(...P(x - DX[o.d] * .5, y - DY[o.d] * .5 + dy)); g.lineTo(...P(x, y + dy)); }
      g.lineWidth = w * T; g.strokeStyle = col; g.stroke();
    }
    g.restore();
  };
  const vis = R.order.filter(l => seen4(cx(l.c), cy(l.c), 2)), x4 = l => S.band[l.c] > 3;
  run(vis); const br = vis.filter(l => x4(l) && !(l.d & 1)); if (br.length) run(br, true);
}
function drawBelts(g) {
  const q = layer.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, layer.width, layer.height);
  q.setTransform(dpr, 0, 0, dpr, 0, 0); q.lineCap = 'round'; q.lineJoin = 'round'; dead = [];
  const P = (x, y) => [sx(x), sy(y) / KY], path = dy => {
    q.beginPath();
    R.belt.forEach((d, i) => {
      const [x, y] = mid(i), n = nextCell({ c: i, turn: 0 });
      q.moveTo(...P(x, y + dy));
      if (n === -1) q.lineTo(...P(x, y - 1.1 + dy)); else if (n !== null) { const [a, b] = mid(n); q.lineTo(...P(a, b + dy)); } else q.lineTo(...P(x + .01, y + dy));
      if (isIn(i)) { q.moveTo(...P(x, y - 1.1 + dy)); q.lineTo(...P(x, y + dy)); }
      const m = R.mach[i]; if (m?.k === 'boss' && bossWorks(m)) { const t = (d + m.side + 4) % 4; q.moveTo(...P(x, y + dy)); q.lineTo(...P(x + DX[t], y + DY[t] + dy)); }
    });
  };
  R.belt.forEach((d, i) => { if (nextCell({ c: i, turn: 0 }) === null) dead.push(i); });
  q.save(); q.scale(1, KY);
  for (const [lw, col, dy] of [[.80, 'rgba(0,0,0,.45)', .05], [.76, '#8A6312', 0], [.73, '#F2CB62', 0], [.66, '#6A0C18', 0], [.62, '#A51B2D', 0], [.40, '#B4213476', 0]]) { path(dy); q.lineWidth = lw * T; q.strokeStyle = col; q.stroke(); }
  q.restore();
  const ox = Math.round(sx(0) * dpr) % 64, oy = Math.round(sy(0) * dpr) % 64;
  q.setTransform(1, 0, 0, 1, ox, oy); q.globalCompositeOperation = 'source-atop'; q.fillStyle = q.createPattern(weave, 'repeat'); q.fillRect(-ox, -oy, layer.width, layer.height);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(0, sy(0) * dpr, layer.width, layer.height * 2); g.clip(); g.drawImage(layer, 0, 0); g.restore();
}

// ———— Jedes Bild ————
const gone = [];  // Gäste, die gerade durch die Ausgangstür verschwinden
const fly = [];   // aufsteigende Texte
function say(text, x, y, col = '#FFD86B', size = .27, life = 1.1) { if (fly.length < 70 && seen4(x, y)) fly.push({ text, x, y, col, size, life, t: 0 }); }
function events(dt) {
  for (const e of R.ev) {
    const m = e.m;
    if (['pay', 'drink', 'atm', 'show'].includes(e.type)) m.pop = (m.pop || 0) + e.v;
    if (e.type === 'rank') say(RANK[e.v], e.x, e.y - .7, ['', '#FF9C9C', '#FFD86B', '#E3B7FF'][e.v], .2 + .03 * e.v, .9);
    if (e.type === 'win') say('Gewinnt!', e.x, e.y - .9, '#9CF0C0', .22);
    if (e.type === 'steal') { say('−' + fmt(e.v), e.x, e.y - .9, '#FF6B6B', .32, 1.6); e.g.hot = true; }
    if (e.type === 'angry' && !e.g.hush) { e.g.hush = 1; say('…', e.x, e.y - .8, '#FF9AC8', .4); }
    if (e.type === 'thrown') say('Raus!', e.x, e.y - .9, '#FFD86B', .3, 1.4);
    if (e.type === 'leave') { gone.push({ g: e.g, x: e.x, t: 0 }); if (e.why === 'broke') say('pleite', e.x + .1, .5, '#FFD86B', .22, .9); else if (e.v >= 1) say('hat noch ' + fmt(e.v), e.x + .2, .5, e.why === 'bored' ? '#FF9AC8' : '#C9D6D0', .22, 1.1); }
  }
  R.ev.length = 0;
  for (const m of S.b) {
    const b = B[m.k]; m.popT = (m.popT || 0) - dt; if (m.pop > 0 && m.popT <= 0) { say('+' + fmt(m.pop), m.x + b.w / 2, m.y + b.h / 2 - .75, '#FFD86B', .25); m.pop = 0; m.popT = .7; }
    if (b.seats) m.load = (m.load ?? .5) + (m.in.length / b.seats - (m.load ?? .5)) * dt / 15;
    // Was fehlt? Erst nach ein paar Sekunden melden, sonst blinkt alles
    const miss = b.r ? (m.st === 'fehlt' ? m.miss : m.st === 'voll' && !m.outs.length ? '*' : null) : b.use ? lacks(m) : null;
    m.need = miss || null; m.needT = miss ? (m.needT || 0) + dt : 0;
  }
}
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const STAND = { kasse: 1, club: 1, vip: 1, atm: 0 };
function seatOf(m, i) { const s = SEATS[m.k][i % SEATS[m.k].length]; return { x: m.x + B[m.k].w / 2 + s[0], y: m.y + B[m.k].h / 2 + s[1], d: s[2] }; }
// Wo steht ein Gast gerade? Laufen: vom letzten zum nächsten Punkt. Sitzen: kurz zum Hocker rüber, dann bleiben.
function pose(g) {
  const tx = cx(g.c) + .5, ty = cy(g.c) + .5;
  if (g.m) { const s = seatOf(g.m, g.seat), k = ease((R.t - g.sat) / .35), up_ = STAND[g.m.k]; return { x: tx + (s.x - tx) * k, y: ty + (s.y - ty) * k, d: s.d, walk: k < 1, lift: (up_ ? .03 : .13) * k, sit: k >= 1 }; }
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
  // Rang: VIPs tragen eine Krone, die anderen ihre Jetons über dem Kopf
  if (g.rank && T > 26) g.rank === 3 ? putItem(ctx, 'krone', p.x, p.y, p.lift + bob + (g.type === 'h' ? .98 : .74), .95) : putItem(ctx, g.rank === 2 ? 'gjeton' : 'jeton', p.x, p.y, p.lift + bob + (g.type === 'h' ? 1.12 : .95), .5);
  ctx.globalAlpha = 1;
}
let sel = null, tool = null, ptr = null, spin = 0, group = 'saal';
const FAST = { mixer: 7, presse: 0, praege: 3, druck: 6 };
function draw(time, dt) {
  if (zooming && performance.now() - zooming > 180) { zooming = 0; small = {}; dirty = true; }
  if (dirty) drawStatic();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(stat, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = 'high'; ctx.lineCap = ctx.lineJoin = 'round';
  // Laufrichtung: Winkel wandern über Bänder und Teppich
  const flow = v => calm ? .5 : (time * v * .5) % 1, bandOn = tool && (tool.k === 'band' || tool.k === 'split'), beltOn = tool && (tool.k === 'belt' || tool.k === 'boss');
  { const sp = calm ? .5 : (time * beltSpeed()) % 1; ctx.beginPath();
    for (const l of R.order) { if (!seen4(cx(l.c), cy(l.c)) || (R.belt[l.c] !== undefined && !bandOn)) continue; const [x, y] = mid(l.c), w = sp < .5 ? l.from : l.d; if (w === undefined) continue; chevron(x + DX[w] * (sp - .5), y + DY[w] * (sp - .5), DX[w], DY[w], .75); }
    ctx.lineWidth = Math.max(1.2, .04 * T); ctx.strokeStyle = bandOn ? '#FFD86B' : 'rgba(255,216,107,.3)'; ctx.stroke(); }
  // Waren. Unter dem Teppich sieht man sie nicht
  for (const l of R.order) if (l.q.length && seen4(cx(l.c), cy(l.c))) {
    const [x, y] = mid(l.c), under = R.belt[l.c] !== undefined, up_ = S.band[l.c] > 3 && !(l.d & 1) ? .1 : .03;
    for (let j = 0; j < l.q.length; j++) { const o = l.q[l.d === 1 ? l.q.length - 1 - j : j], a = o.p - .5; if (under && Math.abs(a) < .4) continue; const d = a < 0 ? o.f : l.d; putItem(ctx, o.k, x + DX[d] * a, y + DY[d] * a, up_, .92); }
  }
  { const sp = flow(speed() * 1.1);
    ctx.beginPath(); R.belt.forEach((_, i) => { if (!seen4(cx(i), cy(i))) return; const n = nextCell({ c: i, turn: 0 }); if (n === null) return; const [x, y] = mid(i), [a, b] = n === -1 ? [x, y - 1] : mid(n), py = y + (b - y) * sp; if (py > .15) chevron(x + (a - x) * sp, py, a - x, b - y); });
    ctx.lineWidth = Math.max(1.4, .05 * T); ctx.strokeStyle = `rgba(255,214,120,${(beltOn ? .95 : .42) * Math.sin(Math.PI * sp)})`; ctx.stroke(); }
  for (const m of S.b) if (m.k === 'boss') { const c = idx(m.x, m.y), t = (R.belt[c] + m.side + 4) % 4; if (R.belt[c] === undefined) continue; ctx.beginPath(); chevron(m.x + .5 + DX[t] * .4, m.y + .5 + DY[t] * .4, DX[t], DY[t], 1.35); ctx.strokeStyle = bossWorks(m) ? '#7CF5B0' : '#FF6B6B'; ctx.stroke(); }
  // Grundstücke zum Kaufen und freie Luken
  LAND.forEach((l, p) => {
    const [x, y] = landXY(p); if (!seen4(x + PW / 2, y + PH / 2, 6)) return;
    if (landNear(p)) {
      for (const [i, a, b] of l.n || []) { ctx.globalAlpha = .9; putItem(ctx, i, x + a + .5, y + b + .5, .05); ctx.globalAlpha = 1; }
      const can = S.chips >= landCost(); if (sel?.land === p || ptr?.land === p) cellBox(x, y, PW, PH, 'rgba(255,216,107,.07)', can ? '#FFD86B' : '#8C8170');
      // Preisschild bleibt im Bild, auch wenn nur der Rand des Grundstücks zu sehen ist
      const into = (v, half, lo, len, pad) => Math.max(lo + pad, Math.min(lo + len - pad, Math.max(v - half + pad, Math.min(v + half - pad, lo + len / 2)))), tag = (can ? '＋ ' : '') + fmt(landCost()), pad = (tag.length * Math.max(11, .3 * T) * .3 + 8) / T, lx = into(cam.x, VW / 2 / T, x, PW, pad), ly = into(cam.y, VH / 2 / T / KY, y, PH, .4);
      if (Math.min(cam.x + VW / 2 / T, x + PW) - Math.max(cam.x - VW / 2 / T, x) > 2 * pad) label(tag, lx, ly, can ? '#FFD86B' : '#A79C8C', .3); if (l.door && Math.abs(lx - x - PW / 2) < 1) label('eigener Eingang', lx, ly + .6, can ? '#fff' : '#A79C8C', .24);
    }
  });
  for (const c in NODE) if (R.own[c] && !R.mach[c]) { const a = cx(c), b = cy(c); if (tool?.k === 'lift') cellBox(a, b, 1, 1, `rgba(124,245,176,${.25 + .15 * Math.sin(time * 5)})`, '#7CF5B0'); putItem(ctx, NODE[c].i, a + .5, b + .55, .08 + (calm ? 0 : .05 * Math.sin(time * 2.4 + a))); }
  if (tool) drawTool();
  // Alles Stehende nach Tiefe sortiert
  const items = [];
  for (const m of S.b) if (seen4(m.x, m.y, 4)) items.push([m.k === 'boss' ? m.y + .34 : m.y + B[m.k].h / 2 - .05, 0, m]);
  for (const g of R.guests) { const p = pose(g); g.sx = p.x; g.sy = p.y; if (seen4(p.x, p.y)) items.push([p.y, 1, g, p]); }
  for (let i = gone.length - 1; i >= 0; i--) { const o = gone[i]; o.t += dt * speed(); if (o.t > .65) gone.splice(i, 1); else { const y = .5 - o.t; items.push([y, 1, o.g, { x: o.x, y, d: 'n', walk: true, lift: 0 }]); } }
  for (const p of S.plan) if (inRoom(p.x, p.y) && seen4(p.x, p.y, 4)) items.push([p.y + B[p.k].h / 2 - .05, 2, p]);
  items.sort((a, b) => a[0] - b[0]); spin += dt;
  for (const [, kind, o, p] of items) {
    if (kind === 1) { drawGuest(o, p, time); continue; }
    if (kind === 2) { ctx.globalAlpha = .36 + .08 * Math.sin(time * 3); put(ctx, o.k + '0', o.x, o.y); ctx.globalAlpha = 1; label(fmt(cost(o.k)), o.x + B[o.k].w / 2, o.y + B[o.k].h / 2, S.chips >= cost(o.k) ? '#FFD86B' : '#C9BDB0', .22); continue; }
    if (tool?.move === o) ctx.globalAlpha = .35;
    const busy = o.in.length, f = calm ? 0 : o.k === 'slot' ? (busy ? Math.floor(time * 9 + o.x) % 3 : Math.floor(time * .8 + o.x * .37 + o.y * .7) % 2 * 2) : o.k === 'show' ? Math.floor(time * (busy ? 4 : 1.2)) % 3 : o.k === 'atm' ? Math.floor(time * (busy ? 6 : 1)) % 2
      : o.k === 'presse' ? (o.run && o.p > .55 && o.p < .85 ? 1 : 0) : FAST[o.k] && o.run ? Math.floor(time * FAST[o.k] + o.x) % 2 : 0;
    put(ctx, o.k + f, o.x, o.y);
    if (o.k === 'lift') putItem(ctx, makes(o), o.x + .5, o.y + .5, .2 + (o.run && !calm ? .06 * Math.sin(o.p * Math.PI) : 0), 1.05);
    if (o.k === 'split' && o.f) { putItem(ctx, o.f, o.x + .5, o.y + .5, .2, .8); ctx.beginPath(); chevron(o.x + .5 + DX[o.side] * .36, o.y + .5 + DY[o.side] * .36, DX[o.side], DY[o.side], 1.2); ctx.strokeStyle = '#7CF5B0'; ctx.lineWidth = .07 * T; ctx.stroke(); }
    if (o.k === 'roul') { o.a = (o.a || 0) + dt * (busy ? 3.2 : .5); rotor(ctx, o.x + .58, o.y + .98, o.a); if (busy && !calm) { const a = -time * 5 - o.x, r = .285; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx(o.x + .58 + r * Math.cos(a)), sy(o.y + .98 + r * Math.sin(a)) - .60 * T * KZ, Math.max(1.2, .028 * T), 0, 7); ctx.fill(); } }
    if ((busy || o.run) && GLOW[o.k] && !calm) glow(ctx, o.x + B[o.k].w / 2, o.y + B[o.k].h / 2 - .4, GLOW[o.k][1] * .8, GLOW[o.k][0], .11 + .05 * Math.sin(time * 7 + o.x * 2));
    ctx.globalAlpha = 1;
  }
  if (sel) mark(sel);
  for (const m of S.b) if (m.needT > 3 && seen4(m.x, m.y)) bubble(m, time);
  // Sackgassen, Stau und falsche Ware
  const alarm = (X, Y) => { const r = (.2 + .05 * Math.sin(time * 6)) * T; ctx.fillStyle = '#E02B3C'; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); text('!', X, Y + r * .1, '#fff', .3); };
  for (const i of dead) { const g = R.occ[i], hot = g && g.wait > .8; if (hot || beltOn) alarm(sx(cx(i) + .5), sy(cy(i) + .5) - (hot ? .95 * T : 0)); }
  for (const l of R.order) if (wrong(l)) alarm(sx(cx(l.c) + .5), sy(cy(l.c) + .5) - .3 * T);
  for (const d of R.doors) if (R.jam[d.p] > 2.5) label('Stau', cx(d.in) + .5, .55 + .04 * Math.sin(time * 6), '#FF8A8A', .28);
  for (let i = fly.length - 1; i >= 0; i--) { const f = fly[i]; f.t += dt; if (f.t > f.life) { fly.splice(i, 1); continue; } const k = f.t / f.life; ctx.globalAlpha = Math.min(1, (1 - k) * 2.2); text(f.text, sx(f.x), sy(f.y) - (.15 + .55 * ease(k)) * T, f.col, f.size); ctx.globalAlpha = 1; }
}
// Blase über einem Gebäude: rot = diese Ware fehlt, gelb = Ware kommt nicht weg
function bubble(m, time) {
  const b = B[m.k], full = m.need === '*', x = m.x + b.w / 2, y = m.y, r = Math.max(9, .24 * T), X = sx(x), Y = sy(y) - .35 * T + (calm ? 0 : 1.5 * Math.sin(time * 3 + m.x));
  ctx.fillStyle = 'rgba(20,8,10,.92)'; ctx.strokeStyle = full ? '#FFC93C' : '#FF5A64'; ctx.lineWidth = Math.max(1.8, .05 * T); ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill(); ctx.stroke();
  const s = sprite('i_' + (full ? makes(m) : m.need)), q = r * 1.45 / Math.max(s.w, s.h); ctx.drawImage(s.c, X - s.w * q / 2, Y - s.h * q / 2, s.w * q, s.h * q);
  if (!full) { ctx.beginPath(); ctx.moveTo(X - r * .7, Y + r * .7); ctx.lineTo(X + r * .7, Y - r * .7); ctx.stroke(); }
}
// Hängt einen Winkel an den aktuellen Pfad
function chevron(x, y, dx, dy, k = 1) { const a = .11 * k, X = v => sx(x + v[0]), Y = v => sy(y + v[1]), p = [[-dx * a - dy * a * 1.3, -dy * a - dx * a * 1.3], [dx * a * .5, dy * a * .5], [-dx * a + dy * a * 1.3, -dy * a + dx * a * 1.3]]; ctx.moveTo(X(p[0]), Y(p[0])); ctx.lineTo(X(p[1]), Y(p[1])); ctx.lineTo(X(p[2]), Y(p[2])); }
function text(s, X, Y, col, size) { ctx.font = `700 ${Math.max(11, size * T)}px Outfit, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = Math.max(3, .07 * T); ctx.strokeStyle = 'rgba(10,4,5,.85)'; ctx.strokeText(s, X, Y); ctx.fillStyle = col; ctx.fillText(s, X, Y); }
const label = (s, x, y, col, size) => text(s, sx(x), sy(y), col, size);
function cellBox(x, y, w, h, fill, stroke) { ctx.beginPath(); ctx.roundRect(sx(x) + 2, sy(y) + 2, w * T - 4, h * T * KY - 4, .12 * T); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke(); } }
function mark(o) {
  if (o.type) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx(o.sx), sy(o.sy), .33 * T, .33 * T * KY, 0, 0, 7); ctx.stroke(); }
  else if (o.k) cellBox(o.x, o.y, B[o.k].w, B[o.k].h, null, '#fff');
  else if (o.node !== undefined) cellBox(cx(o.node), cy(o.node), 1, 1, null, '#fff');
  else if (o.door !== undefined) cellBox(doorX(o), -1.15, 1, 2.15, null, '#fff');
  else if (o.band !== undefined) for (const l of o.line) cellBox(cx(l.c), cy(l.c), 1, 1, 'rgba(255,255,255,.12)');
}
function drawTool() {
  const k = tool.move ? tool.move.k : tool.k, a = Math.max(0, Math.floor(cam.x - VW / 2 / T)), b = Math.min(MAXW, Math.ceil(cam.x + VW / 2 / T)), c = Math.max(0, Math.floor(cam.y - VH / 2 / T / KY)), d = Math.min(MAXH, Math.ceil(cam.y + VH / 2 / T / KY));
  ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let y = c; y < d; y++) for (let x = a; x < b; x++) if (inRoom(x, y)) ctx.rect(sx(x), sy(y), T, T * KY);
  ctx.stroke();
  if (B[k]?.seats) for (let y = c; y < d; y++) for (let x = a; x < b; x++) if (canPlace('slot', x, y) && [0, 1, 2, 3].some(e => inRoom(x + DX[e], y + DY[e]) && R.belt[idx(x + DX[e], y + DY[e])] !== undefined)) cellBox(x, y, 1, 1, 'rgba(124,245,176,.15)');
  if (!ptr) return;
  if (tool.move?.door !== undefined) {
    const x = Math.floor(ptr.x), ok = canDoor(tool.move.door, tool.move.side, x); if (x < 0 || x >= MAXW) return;
    ctx.globalAlpha = .75; if (ok) put(ctx, tool.move.side === 'in' ? 'wall2' : 'wall3', x, 0); ctx.globalAlpha = 1;
    return cellBox(x, 0, 1, 1, ok ? 'rgba(124,245,176,.35)' : 'rgba(255,70,70,.38)', ok ? '#7CF5B0' : '#FF6B6B');
  }
  if (B[k]) {
    const a = anchor(k, ptr), ok = canPlace(k, a.x, a.y, tool.move) && (tool.move || S.chips >= cost(k));
    cellBox(a.x, a.y, B[k].w, B[k].h, ok ? 'rgba(124,245,176,.35)' : 'rgba(255,70,70,.38)', ok ? '#7CF5B0' : '#FF6B6B');
    ctx.globalAlpha = .75; if (tool.move?.luke) { put(ctx, 'node0', a.x, a.y); putItem(ctx, tool.move.i, a.x + .5, a.y + .55, .08); } else put(ctx, k + '0', a.x, a.y); ctx.globalAlpha = 1;
  } else { const x = Math.floor(ptr.x), y = Math.floor(ptr.y); if (inRoom(x, y)) cellBox(x, y, 1, 1, tool.k === 'del' ? 'rgba(255,70,70,.35)' : 'rgba(255,216,107,.3)', tool.k === 'del' ? '#FF6B6B' : '#FFD86B'); }
}
function anchor(k, p) { const { w, h } = B[k]; return { x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2) }; }

// ———— Bedienen ————
const TALL = { slot: .5, bar: .6, atm: .55, show: .7, roul: .3, bj: .2, poker: 0, boss: .4, kasse: .5, club: .5, vip: .6, presse: .4, mixer: .3, druck: .3, praege: .35, pack: .3, split: 0, lift: .15 };   // so weit ragt das Bild nach oben über die Grundfläche
function at(e) { const r = cv.getBoundingClientRect(), p = { X: e.clientX - r.left, Y: e.clientY - r.top }; p.x = (p.X - VW / 2) / T + cam.x; p.y = (p.Y - VH / 2) / T / KY + cam.y; const l = landAt(Math.floor(p.x), Math.floor(p.y)); p.land = l >= 0 && landNear(l) ? l : -1; return p; }
const cheatAt = p => R.guests.find(g => g.type === 'c' && Math.abs(g.sx - p.x) < .45 && p.y < g.sy + .35 && p.y > g.sy - 1.0);
const guestAt = p => R.guests.filter(g => Math.abs(g.sx - p.x) < .26 && p.y < g.sy + .12 && p.y > g.sy - .75).sort((a, b) => b.sy - a.sy)[0];
const machAt = p => S.b.filter(m => p.x >= m.x && p.x < m.x + B[m.k].w && p.y < m.y + B[m.k].h && p.y >= m.y - TALL[m.k]).sort((a, b) => (b.k === 'boss') - (a.k === 'boss') || b.y + B[b.k].h - a.y - B[a.k].h)[0];
const ghostAt = p => S.plan.filter(m => inRoom(m.x, m.y) && p.x >= m.x && p.x < m.x + B[m.k].w && p.y >= m.y && p.y < m.y + B[m.k].h)[0];
const cellAt = p => inRoom(Math.floor(p.x), Math.floor(p.y)) ? idx(Math.floor(p.x), Math.floor(p.y)) : -1;
const doorX = o => R.doors.find(d => d.p === o.door)[o.side];
const doorAt = p => { if (p.y >= 0 || p.y < -1.15) return; const x = Math.floor(p.x); for (const d of R.doors) for (const side of ['in', 'out']) if (d[side] === x) return { door: d.p, side }; };
const luke = c => ({ k: 'lift', luke: 1, i: NODE[c].i, x: cx(c), y: cy(c) });   // leere Lieferluke zum Verschieben
const lukeAt = p => { const c = cellAt(p); return c >= 0 && NODE[c] && !R.mach[c] ? luke(c) : undefined; };
// Gebäude, leere Luke oder Tür an die Zeigerposition setzen
function moveTo(o, p) { if (o.door !== undefined) return moveDoor(o.door, o.side, Math.floor(p.x)); const a = anchor(o.k, p); return move(o, a.x, a.y); }
function changed() { dirty = true; ui(true); }
// Zug über den Boden: Feld für Feld nachziehen, auch bei schnellen Bewegungen
function pull(c) {
  const band = drag.line === 'band'; let ok = false;
  for (let i = 0; i < 60 && drag.c >= 0 && drag.c !== c; i++) {
    const a = drag.c, dx = cx(c) - cx(a), dy = cy(c) - cy(a), b = Math.abs(dx) >= Math.abs(dy) ? a + Math.sign(dx) : a + MAXW * Math.sign(dy);
    if (band && solid(a) && solid(b) && !drag.moved) { drag.c = b; continue; }   // noch in der Maschine, aus der gezogen wird
    if (!(band ? layBand(a, b, drag.pd) : lay(a, b))) { if (!free(b)) drag.c = -1; break; }
    drag.pd = dirTo(a, b); drag.c = band && solid(b) ? -1 : b; drag.moved = ok = true;
  }
  if (ok) { sfx.lay(); changed(); }
}
function placeAt(p) {
  if (tool.move) { const m = tool.move; if (moveTo(m, p)) { sfx.build(); setTool(null); select(m.luke ? { node: idx(m.x, m.y) } : m); changed(); } else sfx.no(); return; }
  const k = tool.k, a = anchor(k, p), m = build(k, a.x, a.y);
  if (m) { sfx.build(); burstAt(m); if (k === 'boss') { setTool(null); select(m); } changed(); }
  else { sfx.no(); toast(S.chips < cost(k) ? `Kostet ${fmt(cost(k))} Chips` : k === 'boss' ? 'Der Türsteher steht auf dem Teppich' : k === 'lift' ? 'Der Lastenaufzug gehört auf eine Lieferluke' : 'Hier ist kein Platz'); }
}
function tap(p) {   // Antippen ohne Werkzeug
  const c = cellAt(p), g = guestAt(p), m = machAt(p), gh = !m && ghostAt(p), door = !m && doorAt(p);
  if (door) return select(door);
  if (gh && !g) { if (S.chips >= cost(gh.k) && canPlace(gh.k, gh.x, gh.y)) { S.plan.splice(S.plan.indexOf(gh), 1); const { k, x, y, ...o } = gh; build(k, x, y, o); sfx.build(); changed(); } else { sfx.no(); toast(canPlace(gh.k, gh.x, gh.y) ? `Kostet ${fmt(cost(gh.k))} Chips` : 'Hier steht etwas im Weg'); } return; }
  if (g && !(m && (m.k === 'boss' || p.y > m.y))) return select(g);
  if (m || g) return select(m || g);
  if (p.land >= 0) return select({ land: p.land });
  if (c >= 0 && NODE[c] && !R.mach[c]) return select({ node: c });
  if (c >= 0 && S.band[c] !== undefined) return select({ band: c, line: bandLine(c) });
  select(null);
}
let drag = null; const fingers = new Map(); let pinch = null;
const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a.X - b.X, a.Y - b.Y), X: (a.X + b.X) / 2, Y: (a.Y + b.Y) / 2 }; };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  const p = ptr = at(e), c = cellAt(p), touch = e.pointerType !== 'mouse'; cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, p);
  if (fingers.size === 2) { drag = null; pinch = spread(); return; }
  if (fingers.size > 2) return;
  if (e.button === 1 || e.button === 2) { drag = { pan: p, right: e.button === 2, c }; e.preventDefault(); return; }
  const ch = cheatAt(p); if (ch && tool?.k !== 'del') { caught(ch); return; }
  if (!tool) { const m = !touch && (machAt(p) || doorAt(p) || lukeAt(p)); drag = m ? { m, p } : { pan: p }; drag.tap = p; return; }
  if (tool.k === 'belt' || tool.k === 'band') {   // Ab Maschine oder Band wird es immer ein Förderband, ab Teppich immer Teppich
    const band = S.band[c] !== undefined || !!B[R.mach[c]?.k]?.back, belt = R.belt[c] !== undefined, line = band === belt ? tool.k : band ? 'band' : 'belt';   // an Kreuzungen gilt das gewählte Werkzeug
    if (line !== tool.k) { setGroup(line === 'band' ? 'werk' : 'saal'); setTool({ k: line }); }
    drag = { line: tool.k, c, c0: c, was: c >= 0 && (tool.k === 'band' ? S.band[c] : R.belt[c]) !== undefined }; return;
  }
  if (tool.k === 'del') { drag = { del: true }; if (c >= 0 && erase(c, group === 'werk')) { sfx.del(); changed(); } return; }
  if (touch) drag = { place: true }; else placeAt(p);   // am Handy erst beim Loslassen, dann kann man noch zielen
});
addEventListener('pointermove', e => {
  if (e.target !== cv && !drag && !pinch) { ptr = null; return; }
  const p = at(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
  if (pinch && fingers.size >= 2) { const n = spread(); pan(n.X - pinch.X, n.Y - pinch.Y); zoom(n.d / Math.max(1, pinch.d), n.X, n.Y); pinch = n; ptr = null; return; }
  ptr = p; const c = cellAt(p);
  if (drag?.pan) { const q = drag.pan, dx = p.X - q.X, dy = p.Y - q.Y; if (drag.go || Math.hypot(dx, dy) > 6) { drag.go = true; pan(dx, dy); drag.pan = at(e); } return; }
  if (drag?.m && !drag.go && Math.hypot(p.x - drag.p.x, p.y - drag.p.y) > .35) { drag.go = true; select(null); setTool({ move: drag.m }); }
  if (drag?.line && c >= 0) pull(c);
  if (drag?.del && c >= 0 && erase(c, group === 'werk')) { sfx.del(); changed(); }
  if (e.pointerType === 'mouse') cv.style.cursor = tool ? 'crosshair' : cheatAt(p) || machAt(p) || doorAt(p) || guestAt(p) || ghostAt(p) || p.land >= 0 || S.band[c] !== undefined || NODE[c] && c >= 0 ? 'pointer' : 'grab';
});
addEventListener('pointerup', e => {
  if (!fingers.delete(e.pointerId)) return;
  if (pinch) { if (!fingers.size) pinch = null; ptr = null; return; }
  const p = at(e), d = drag; drag = null;
  if (d?.m && d.go) { if (moveTo(d.m, p)) sfx.build(); else sfx.no(); setTool(null); changed(); }
  else if (d?.right && !d.go) { if (tool) setTool(null); else { const m = machAt(p); if (m ? (sell(m), true) : d.c >= 0 && erase(d.c, group === 'werk')) { select(null); sfx.del(); changed(); } } }
  else if (d?.tap && !d.go) tap(d.tap);
  else if (d?.line && !d.moved && d.c0 >= 0) { if (d.line === 'band' ? dotBand(d.c0) : dot(d.c0)) { sfx.lay(); changed(); } else sfx.no(); }   // Tippen legt ein Feld oder dreht es
  else if (d?.place && tool) placeAt(p);
  if (e.pointerType !== 'mouse') ptr = null;
});
addEventListener('pointercancel', e => { fingers.delete(e.pointerId); if (!fingers.size) pinch = null; if (drag?.go && drag.m) setTool(null); drag = null; ptr = null; });
cv.addEventListener('wheel', e => {   // Mausrad zoomt, zwei Finger auf dem Trackpad schieben
  e.preventDefault(); const p = at(e), wheel = e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Math.abs(e.wheelDeltaY || 0) % 120 === 0;
  if (e.ctrlKey || wheel || e.deltaMode) zoom(Math.exp(-(e.deltaMode ? e.deltaY * 30 : e.deltaY) * (e.ctrlKey && !wheel ? .01 : .0016)), p.X, p.Y); else pan(-e.deltaX, -e.deltaY);
}, { passive: false });
function caught(g) { const v = catchCheat(g); if (sel === g) select(null); say('Erwischt! +' + fmt(v), g.sx, g.sy - .8, '#FFD86B', .34, 1.8); sfx.caught(); navigator.vibrate?.(40); }
function burstAt(m) { for (let i = 0; i < 3; i++) say('✦', m.x + Math.random() * B[m.k].w, m.y + Math.random() * B[m.k].h - .4, '#FFE9A3', .3, .6 + Math.random() * .4); }
function setTool(t) {
  tool = t && tool && !t.move && tool.k === t.k ? null : t; if (tool) select(null);
  for (const b of $('tools').querySelectorAll('.tool')) { const on = !!tool && b.dataset.k === tool.k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  const h = $('hint'), k = tool?.move ? tool.move.k : tool?.k; h.hidden = !tool; if (!tool) return;
  h.innerHTML = tool.move?.door !== undefined ? `<b>${DOOR[tool.move.side]}</b> Such eine Stelle an der oberen Wand` : tool.move?.luke ? `<b>Lieferluke</b> Such ein freies Feld` : B[k] ? `<b>${B[k].n}</b> ${about(k)}` : { belt: '<b>Teppich</b> Ziehen legt den Weg für die Gäste', band: '<b>Förderband</b> Zieh von Gebäude zu Gebäude', del: '<b>Abriss</b> Du bekommst alles zurück' }[k];
}
$('tools').addEventListener('wheel', e => { if (!e.deltaX) e.currentTarget.scrollLeft += e.deltaY; }, { passive: true });
function setGroup(g) { group = g; toolSig = ''; if (tool && !tool.move) setTool(null); toolbar(); }
const held = new Set();
addEventListener('keyup', e => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
addEventListener('keydown', e => {
  if (e.target.closest('input, select') || !$('modal').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (/^(arrow(up|down|left|right)|[wasd])$/.test(k)) { held.add(k); if (k[0] === 'a' && k[1]) e.preventDefault(); }
  else if (k === 'escape') { if (tool) setTool(null); else select(null); }
  else if (k === 't' && S.ms.roul) { if (group !== 'saal') setGroup('saal'); setTool({ k: 'belt' }); } else if (k === 'b' && unlocked('presse')) { if (group !== 'werk') setGroup('werk'); setTool({ k: 'band' }); } else if (k === 'x' && S.ms.roul) setTool({ k: 'del' });
  else if (k === 'e' && unlocked('presse')) setGroup(group === 'werk' ? 'saal' : 'werk'); else if (k === 'h') home(); else if (k === '+') zoom(1.2); else if (k === '-') zoom(1 / 1.2);
  else if (k === 'q' && ptr) { const m = machAt(ptr); if (m) { setGroup(B[m.k].back ? 'werk' : 'saal'); setTool({ k: m.k }); } }
  else if (+k >= 1 && shown()[k - 1]) setTool({ k: shown()[k - 1] });
  else if (k === 'u' && sel?.k) act('lv');
  else if ((k === 'delete' || k === 'backspace') && sel?.k) act('sell');
});

// ———— Auswahl-Fenster ————
const TYPE = { n: 'Gast', o: 'Rentner', h: 'High Roller', c: 'Falschspieler' };
const perM = n => fmt(n) + '/min';
const recipe = (r, o) => `${ic(Object.keys(r.i)[0])} → ${ic(o)}`;
function about(k, m) {
  const b = B[k], use = Object.keys(b.use || {}).map(ic).join('');
  if (b.to) return `Macht aus ${RANK[b.to - 1] === 'Laufkunde' ? 'Laufkunden' : RANK[b.to - 1] === 'Stammgast' ? 'Stammgästen' : RANK[b.to - 1] + 'n'} und ${use} <b>${RANK[b.to] === 'Stammgast' ? 'Stammgäste' : RANK[b.to] === 'VIP' ? 'VIPs' : RANK[b.to]}</b> mit ${RANKX}-mal so viel Geld`;
  if (b.r) return k === 'lift' ? (m ? `Bringt ${ic(makes(m))} <b>${perM(perMin(m))}</b>` : 'Holt Rohstoffe aus einer Lieferluke') : `${recipe(b.r, b.r.o)} <b>${perM(perMin(m || { k }))}</b>`;
  return { bar: () => `${use} hebt die Laune um 3, höchstens zweimal pro Gast`, atm: () => 'Gibt Pleitegästen neues Geld, solange sie Laune haben', show: () => 'Laune wieder ganz voll, einmal pro Gast', boss: () => 'Schickt diese Gäste um die Ecke. Wirft Falschspieler raus',
    split: () => 'Verteilt reihum auf alle Bänder und Nachbarn oder sortiert eine Ware aus' }[k]?.()
    || `Bringt <b>${fmt(stake(k) * lvMul(k))}</b> pro Runde · ${fmtS(playTime(m || { k }))}${use ? ` · braucht ${use}` : ''}`;
}
const DOOR = { in: 'Eingang', out: 'Ausgang' };
const ARROW = '→↓←↑';
function select(o) {
  sel = o; const el = $('info'); el.hidden = !o; if (!o) return;
  const btn = (id, t, c = '') => `<button class="btn ${c}" data-a="${id}">${t}</button>`, box = (h, p, acts = '', extra = '') => `<div><h2>${h}</h2><p>${p}</p><p data-live></p></div>${extra}${acts ? `<div class="acts">${acts}</div>` : ''}`;
  if (o.type) el.innerHTML = box(o.type === 'n' ? RANK[o.rank] : TYPE[o.type] + (o.rank ? ', ' + RANK[o.rank] : ''), '');
  else if (o.land !== undefined) { const l = LAND[o.land]; el.innerHTML = box('Grundstück', [l.door ? 'Eigener Ein- und Ausgang, hier kommen neue Gäste rein' : '', ...(l.n || []).map(([i, , , r]) => `Luke mit ${ic(i)} ${ITEM[i].n}, <b>${perM(40 * r)}</b>`)].filter(Boolean).join(' · '), btn('land', `Kaufen für ${fmt(landCost())}`)); }
  else if (o.node !== undefined) { const n = NODE[o.node]; el.innerHTML = box(`Lieferluke: ${ITEM[n.i].n}`, `Mit Lastenaufzug <b>${perM(40 * n.r)}</b>`, btn('lift', `Lastenaufzug bauen für ${fmt(cost('lift'))}`) + btn('move', 'Verschieben')); }
  else if (o.door !== undefined) el.innerHTML = box(DOOR[o.side], o.side === 'in' ? 'Hier kommen neue Gäste rein' : 'Hier gehen die Gäste raus', btn('move', 'Verschieben'));
  else if (o.band !== undefined) el.innerHTML = box('Förderband', '', btn('clear', 'Leeren') + btn('bandDel', 'Abreißen'));
  else el.innerHTML = box(B[o.k].n + (lv(o.k) ? ` <span class="lv">Stufe ${lv(o.k)}</span>` : ''), about(o.k, o),
    (o.k === 'boss' ? btn('side', 'Umleiten nach ' + ARROW[(R.belt[idx(o.x, o.y)] + o.side + 4) % 4]) : '') + (o.k === 'split' && o.f ? btn('side', `${ITEM[o.f].n} nach ${ARROW[o.side]}`) : '') + (canLv(o.k) ? btn('lv', `Stufe ${lv(o.k) + 1} für ${fmt(lvCost(o.k))}`) : '') + btn('move', 'Verschieben') + btn('sell', `Verkaufen +${fmt(worth(o))}`),
    o.k === 'boss' ? `<select id="rule" aria-label="Wen aussortieren?">${Object.entries(RULES).map(([k, r]) => `<option value="${k}" ${k === o.rule ? 'selected' : ''}>${r[0]}</option>`).join('')}</select>`
      : o.k === 'split' ? `<select id="filter" aria-label="Was aussortieren?"><option value="">Reihum verteilen</option>${Object.entries(ITEM).map(([k, i]) => `<option value="${k}" ${k === o.f ? 'selected' : ''}>${i.n} aussortieren</option>`).join('')}</select>` : '');
  el.insertAdjacentHTML('beforeend', '<button class="close" data-a="x" aria-label="Schließen">×</button>');
  // Fenster dorthin, wo es das Ausgewählte nicht verdeckt
  const y = o.type ? o.sy : o.k ? o.y + B[o.k].h / 2 : o.land !== undefined ? landXY(o.land)[1] + PH / 2 : o.door !== undefined ? 0 : cy(o.node ?? o.band); el.classList.toggle('top', sy(y) > VH * .55);
  liveSig = ''; live();
}
const fmtS = s => (s < 10 ? s.toFixed(1) : Math.round(s)).toString().replace('.', ',') + ' s';
let liveSig = '';
function live() {
  if (!sel) return;
  if (sel.type ? !R.guests.includes(sel) : sel.k ? !S.b.includes(sel) : sel.land !== undefined ? S.land[sel.land] : sel.node !== undefined ? R.mach[sel.node] || !NODE[sel.node] : sel.door !== undefined ? false : S.band[sel.band] === undefined) return select(null);
  const l = $('info').querySelector('[data-live]'), b = B[sel.k], bad = t => `<b class="bad">${t}</b>`; let h = '';
  if (sel.type === 'c') h = 'Spielt mit gezinkten Karten. Antippen!';
  else if (sel.type) h = `Geld <b>${fmt(sel.money)}</b> von ${fmt(sel.wallet)} · Laune <b>${sel.mood}</b> von ${sel.max} · bezahlt <b>${fmt(sel.paid)}</b>`;
  else if (sel.band !== undefined) { sel.line = bandLine(sel.band); const q = {}; for (const x of sel.line) for (const i of x.q) q[i.k] = (q[i.k] || 0) + 1; h = `Schafft <b>${perM(beltCap())}</b> · drauf: ${Object.keys(q).map(ic).join(' ') || 'nichts'}`; }
  else if (b?.r) h = `${sel.st === 'an' || (sel.eff || 0) > .9 ? 'Läuft' : sel.st === 'voll' ? bad(sel.outs.length ? 'Band ist voll' : 'Kein Band führt weg') : bad(`${ITEM[sel.miss]?.n || 'Ware'} fehlt`)} · ausgelastet <b>${pct(sel.eff || 0)}</b>`;
  else if (b && b.seats) { const lack = lacks(sel); h = `${!R.adj.some(a => a?.includes(sel)) ? bad('Kein Teppich daneben') : lack ? bad(`${ITEM[lack].n} fehlen`) : `Ausgelastet <b>${pct(sel.load ?? 0)}</b>`} · ${b.to ? `veredelt <b>${fmt(sel.got)}</b>` : `verdient <b>${fmt(sel.got)}</b>`}`; }
  if (h !== liveSig) l.innerHTML = liveSig = h;
  for (const [a, c] of [['lv', () => lvCost(sel.k)], ['land', landCost], ['lift', () => cost('lift')]]) { const e = $('info').querySelector(`[data-a=${a}]`); if (e) e.classList.toggle('poor', S.chips < c()); }
}
function act(a) {
  const m = sel;
  if (a === 'x') select(null);
  if (a === 'move') { setTool({ move: m.node !== undefined ? luke(m.node) : m }); toast('Tipp auf den neuen Platz', 1800); }
  if (a === 'sell') { sell(m); select(null); sfx.del(); changed(); }
  if (a === 'side') { m.side = m.k === 'split' ? (m.side + 1) % 4 : -m.side; rebuild(); select(m); changed(); }
  if (a === 'lv') { if (levelUp(m.k)) { sfx.buy(); burstAt(m); select(m); changed(); } else sfx.no(); }
  if (a === 'land') { if (buyLand(m.land)) { sfx.goal(); window.fx?.burst('confetti', .25); select(null); changed(); if (landCount() < 6) home(); } else { sfx.no(); toast(`Kostet ${fmt(landCost())} Chips`); } }
  if (a === 'lift') { if (build('lift', cx(m.node), cy(m.node))) { sfx.build(); select(R.mach[m.node]); changed(); } else { sfx.no(); toast(`Kostet ${fmt(cost('lift'))} Chips`); } }
  if (a === 'clear') { for (const l of m.line) l.q.length = 0; sfx.del(); }
  if (a === 'bandDel') { for (const l of m.line) { delete S.band[l.c]; delete S.tap[l.c]; } rebuild(); select(null); sfx.del(); changed(); }
}
$('info').addEventListener('click', e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) act(a); });
$('info').addEventListener('change', e => { if (e.target.id === 'rule') { sel.rule = e.target.value; rebuild(); } if (e.target.id === 'filter') { sel.f = e.target.value; select(sel); changed(); } });

// ———— Bauleiste ————
const shown = () => KINDS.filter(k => k !== 'lift' && !!B[k].back === (group === 'werk') && unlocked(k));   // Lastenaufzug: direkt an der Luke bauen
let toolSig = '';
function thumb(c, n) {
  const [x, y, w, h] = ATLAS[n], g = c.getContext('2d'), k = Math.min(c.width / w, c.height / h) * 1.12; g.imageSmoothingQuality = 'high'; g.drawImage(atlas, x, y, w, h, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k);
}
function strip(c, cols, arrow) { const g = c.getContext('2d'); g.lineCap = g.lineJoin = 'round'; for (const [w, col] of cols) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(36, 104); g.lineTo(100, 104); g.lineTo(100, 36); g.lineTo(140, 36); g.stroke(); } g.lineWidth = 6; g.strokeStyle = arrow; g.beginPath(); g.moveTo(90, 76); g.lineTo(100, 64); g.lineTo(110, 76); g.stroke(); }
function toolbar() {
  const open = shown(), ghosts = S.plan.some(p => inRoom(p.x, p.y)), sig = group + open.join() + !!S.ms.roul + ghosts + unlocked('presse'); if (sig === toolSig) return; toolSig = sig;
  const el = $('tools'); el.innerHTML = '';
  if (unlocked('presse')) { const d = document.createElement('div'); d.className = 'groups'; for (const [g, n] of [['saal', 'Saal'], ['werk', 'Werkstatt']]) { const b = document.createElement('button'); b.textContent = n; b.className = g === group ? 'on' : ''; b.title = 'Umschalten (E)'; b.onclick = () => setGroup(g); d.append(b); } el.append(d); }
  const add = (k, name, price, paint, title) => { const b = document.createElement('button'); b.className = 'tool'; b.dataset.k = k; b.title = title; b.innerHTML = `<canvas width="174" height="138"></canvas><span>${name}</span><b>${price}</b>`; paint(b.firstChild); b.onclick = () => k === 'plan' ? (buildPlan() ? (sfx.build(), changed()) : (sfx.no(), toast('Dafür reichen die Chips noch nicht'))) : setTool({ k }); el.append(b); };
  if (!S.ms.roul); else if (group === 'saal') add('belt', 'Teppich', 'gratis', c => strip(c, [[58, '#8A6312'], [52, '#F2CB62'], [42, '#A51B2D']], '#FFD86B'), 'Teppich ziehen, Antippen dreht (T)');
  else add('band', 'Förderband', 'gratis', c => { strip(c, [[56, '#6E4C12'], [50, '#D9A93A'], [38, '#17191F']], '#FFD86B'); }, 'Förderband von Gebäude zu Gebäude ziehen (B)');
  if (S.ms.roul) add('del', 'Abriss', 'Geld zurück', c => { const g = c.getContext('2d'); g.lineCap = 'round'; g.lineWidth = 20; for (const [o, col] of [[5, '#2A0508'], [0, '#FF6B6B']]) { g.strokeStyle = col; g.beginPath(); g.moveTo(55, 37 + o); g.lineTo(119, 101 + o); g.moveTo(119, 37 + o); g.lineTo(55, 101 + o); g.stroke(); } }, 'Abreißen, voller Preis zurück (X)');
  if (ghosts) add('plan', 'Bauplan', 'aufbauen', c => { c.getContext('2d').globalAlpha = .55; thumb(c, 'roul0'); }, 'Alles Bezahlbare vom alten Grundriss bauen');
  open.forEach((k, i) => add(k, B[k].n, '', c => thumb(c, k + '0'), B[k].n + (i < 9 ? ` (${i + 1})` : '')));
  if (tool) for (const b of el.querySelectorAll('.tool')) b.classList.toggle('on', b.dataset.k === tool.k);
}

// ———— Seitenleiste ————
let tab = 'up', rows = [], panelSig = '';
function openTab(t) { tab = t; for (const x of $('tabs').children) x.classList.toggle('on', x.dataset.t === t); panelSig = ''; ui(true); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) openTab(b.dataset.t); };
// Kaufzeile. Gedrückt halten kauft weiter
let hold = 0;
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => { clearInterval(hold); hold = 0; });
function row(box, name, desc, price, can, buy, cls = '') {
  const b = document.createElement('button'); b.className = 'row ' + cls; b.innerHTML = '<span><strong></strong><small></small></span><em></em>'; const [s, em] = b.children, was = ['', '', ''];
  const go = () => { if (!b.isConnected || !can() || !buy()) return false; sfx.buy(); changed(); return true; };
  b.onclick = () => { if (go.held) go.held = false; else if (go()) save(); };
  b.onpointerdown = e => { go.held = false; clearInterval(hold); if (e.button) return; const t0 = performance.now(); hold = setInterval(() => { if (performance.now() - t0 > 450) { go.held = true; go(); } }, 110); };
  b.onpointerleave = b.oncontextmenu = e => { clearInterval(hold); hold = 0; if (e.type === 'contextmenu') e.preventDefault(); };
  rows.push(() => { [name(), desc(), price()].forEach((t, i) => { if (was[i] !== t) { was[i] = t; [s.firstChild, s.lastChild, em][i].innerHTML = t; } }); const d = !can(); if (b.disabled !== d) b.disabled = d; }); box.append(b); return b;
}
const times = n => '×' + (n < 10 ? n.toFixed(1).replace('.', ',') : fmt(n));
function lvText(k) {
  const n = lv(k), b = B[k]; if (b.back) return `Tempo ${times(lvMul(k))}`;
  if (b.to) return `${['', 'Spieler', 'Stammgäste', 'VIPs'][b.to]} zahlen ${times(lvMul(k))}`;
  return `Einnahmen ${times(lvMul(k))}<u style="--p:${n % LVBIG * 100 / LVBIG}%"></u>`;
}
const tabOn = { up: () => true, wa: () => !!S.ms.jeton, ruf: () => S.run > RUF_AT / 10 || S.stats.runs > 0, stat: () => S.stats.guests >= 50 };
function panel() {
  const p = $('panel'), next = msNext(), own = KINDS.filter(k => count(k) && !['boss', 'split'].includes(k)), ups = Object.keys(UP).filter(k => upOpen(k) && seen(k));
  const sig = tab + (tab === 'up' ? [next, own, ups] : tab === 'ruf' ? JSON.stringify([S.perk, S.stats.runs]) : tab === 'wa' ? Object.keys(S.stats.made) : '');
  if (sig !== panelSig && !hold) {   // beim Gedrückthalten nicht unter dem Finger umbauen
    panelSig = sig; rows = []; const y = p.scrollTop; p.innerHTML = '';
    if (tab === 'up') {
      if (next) { const m = MS[next], b = row(p, () => m.n, () => m.d, () => fmt(m.c), () => S.chips >= m.c, () => { if (!buyMs(next)) return false; sfx.goal(); window.fx?.burst('confetti', .25); toast(`Neu: ${m.give.map(k => B[k].n).join(', ')}`, 3500); return true; }, 'next'); b.insertAdjacentHTML('afterbegin', `<canvas width="116" height="92"></canvas>`); thumb(b.firstChild, m.give[m.give.length - 1] + '0'); rows.push(() => b.style.setProperty('--p', Math.min(100, S.chips / m.c * 100) + '%')); }
      for (const k of own) row(p, () => B[k].n + (lv(k) ? ` <i>Stufe ${lv(k)}</i>` : ''), () => lvText(k), () => canLv(k) ? fmt(lvCost(k)) : 'fertig', () => canLv(k) && S.chips >= lvCost(k), () => levelUp(k));
      for (const k of ups) row(p, () => UP[k].n + (up(k) ? ` <i>Stufe ${up(k)}</i>` : ''), () => UP[k].d(), () => fmt(upCost(k)), () => S.chips >= upCost(k), () => buyUp(k), 'haus');
    }
    if (tab === 'wa') {
      const list = Object.keys(ITEM).filter(i => S.stats.made[i]);
      if (!list.length) p.insertAdjacentHTML('beforeend', '<p class="note">Noch keine Waren.</p>');
      else {
        const t = document.createElement('table'); t.className = 'stats goods'; t.innerHTML = '<tr><th>Pro Minute</th><th>fertig</th><th>verbraucht</th></tr>'; p.append(t);
        for (const i of list) { const r = t.insertRow(); r.insertCell().innerHTML = `${ic(i)} ${ITEM[i].n}`; const c = [r.insertCell(), r.insertCell()]; rows.push(() => { const q = R.rate[i] || { made: 0, used: 0 }; c[0].textContent = fmt(Math.round(q.made)); c[1].textContent = fmt(Math.round(q.used)); }); }
        p.insertAdjacentHTML('beforeend', '<p class="note dim" id="bandInfo"></p>'); rows.push(() => $('bandInfo').textContent = `Ein Förderband schafft ${fmt(beltCap())} pro Minute.`);
      }
    }
    if (tab === 'ruf') {
      p.insertAdjacentHTML('beforeend', `<p class="note">Setz dein ganzes Casino auf eine Farbe. Danach ist alles weg außer Grundstücken, Freischaltungen, Teppich, Bändern und Bauplan. Dafür bekommst du <b>Ruf</b>: Jeder Punkt bringt für immer <b>+10 % Einnahmen</b>. Bei einem Treffer gibt es doppelt so viel.</p><p class="note" id="rufNow"></p><button class="mbtn" id="allin">ALLES SETZEN</button>`);
      $('allin').onclick = askAllIn;
      rows.push(() => { const g = rufGain(); $('allin').disabled = !g; $('rufNow').innerHTML = g ? `Jetzt: <b>${g} Ruf</b>, bei Treffer <b>${2 * g}</b>` : `Ab ${fmt(RUF_AT)} verdienten Chips. Bisher <b>${fmt(S.run)}</b>`; });
      if (S.rufAll) { p.insertAdjacentHTML('beforeend', '<p class="note" id="rufHave"></p>'); rows.push(() => $('rufHave').innerHTML = `Zum Ausgeben: <b>${S.ruf} Ruf</b>. Der Bonus von +${S.rufAll * 10} % bleibt trotzdem.`);
        for (const k in PERK) row(p, () => PERK[k].n + (PERK[k].max > 1 ? ` ${perk(k)}/${PERK[k].max}` : ''), () => PERK[k].d(perk(k)), () => perk(k) >= PERK[k].max ? 'hast du' : perkCost(k) + ' Ruf', () => perk(k) < PERK[k].max && S.ruf >= perkCost(k), () => buyPerk(k)); }
    }
    if (tab === 'stat') {
      const t = document.createElement('table'); t.className = 'stats'; p.append(t);
      const L = [['Gäste', () => fmt(S.stats.guests)], ['Zu Spielern gemacht', () => fmt(S.stats.rank[1])], ['Zu Stammgästen gemacht', () => fmt(S.stats.rank[2])], ['Zu VIPs gemacht', () => fmt(S.stats.rank[3])], ['Gerade im Casino', () => R.guests.length], ['Grundstücke', () => `${landCount()} von ${LAND.length}`], ['Meiste Chips pro Sekunde', () => fmt(S.stats.bestCps)], ['Falschspieler erwischt', () => fmt(S.stats.caught)], ['Insgesamt verdient', () => fmt(S.stats.earned)], ['Alles auf eine Farbe gesetzt', () => S.stats.runs + '×'], ['Ruf insgesamt', () => S.rufAll]];
      for (const [n, f] of L) { const r = t.insertRow(); r.insertCell().textContent = n; const c = r.insertCell(); rows.push(() => c.textContent = f()); }
      const d = document.createElement('button'); d.className = 'danger'; d.textContent = 'Spielstand löschen'; d.onclick = () => { if (confirm('Wirklich alles löschen? Das lässt sich nicht rückgängig machen.')) { frozen = true; localStorage.removeItem(SAVE); location.reload(); } }; p.append(d);
    }
    p.scrollTop = y;
  }
  rows.forEach(f => f());
}
const seen = k => up(k) > 0 || S.stats.earned >= UP[k].c * .3;
let goalSig = -1, goalHold = 0;
const prize = g => g[3] ? `+${g[3]} Ruf` : g[2] ? '+' + fmt(g[2]) : '';
function ui(now) {
  $('chips').textContent = fmt(S.chips); $('cps').textContent = fmt(S.cps); $('out').textContent = R.out.length ? pct(yieldAvg()) : '–';
  for (const [k, id] of [['broke', 'Broke'], ['bored', 'Bored'], ['missed', 'Missed']]) { $('d' + id).style.width = why(k) * 100 + '%'; $('k' + id).textContent = R.out.length ? pct(why(k)) : ''; }
  if (goalSig !== S.goal && performance.now() > goalHold) { goalSig = S.goal; const g = GOALS[S.goal]; $('goal').innerHTML = g ? `<span>${g[0]}</span><b>${prize(g)}</b>` : '<span>Alle Ziele geschafft. Jetzt zählt nur noch der Ruf.</span>'; }
  toolbar(); for (const b of $('tools').querySelectorAll('.tool')) { const k = b.dataset.k; if (!B[k]) continue; const c = fmt(cost(k)), e = b.lastChild; if (e.textContent !== c) e.textContent = c; b.classList.toggle('poor', S.chips < cost(k)); }
  // Punkt am Reiter, wenn man sich dort etwas leisten kann
  const nx = msNext(), can = { up: tab !== 'up' && nx && S.chips >= MS[nx].c, ruf: rufGain() > 0 && !S.stats.runs };
  for (const x of $('tabs').children) { x.classList.toggle('dot', !!can[x.dataset.t]); x.hidden = !tabOn[x.dataset.t](); }
  // Anzeigen tauchen erst auf, wenn man mit ihnen etwas anfangen kann
  $('tabs').hidden = !S.ms.jeton && S.stats.guests < 50; $('zoom').hidden = !S.ms.jeton; $('outBox').hidden = $('diag').hidden = !S.ms.bar;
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
    const res = allIn(p); save(); changed();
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
      const go = m.querySelector('.mbtn'); go.focus(); go.onclick = () => { m.hidden = true; m.classList.remove('dark'); openTab('ruf'); };
    })(t0);
  };
}

// ———— Takt ————
let prev = 0, acc = 0, uiT = 0, hidden = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(5, Math.max(0, (now - prev) / 1000 || 0));   // auch bei gedrosseltem Tab in Echtzeit bleiben
  prev = now;
  acc += dt;
  while (acc >= .05) { tick(.05); acc -= .05; }
  const g = checkGoal();
  if (g) { sfx.goal(); goalHold = now + 2200; $('goal').innerHTML = `<span>Geschafft: ${g[0]}</span><b>${prize(g)}</b>`; $('goal').classList.remove('done'); void $('goal').offsetWidth; $('goal').classList.add('done'); window.fx?.burst('confetti', .35); }
  if (perk('trupp') && S.b.length !== loop.n) { loop.n = S.b.length; dirty = true; }
  if (held.size) { const h = (...k) => k.some(x => held.has(x)), v = 700 * Math.min(dt, .1); pan(v * (h('a', 'arrowleft') - h('d', 'arrowright')), v * (h('w', 'arrowup') - h('s', 'arrowdown'))); }
  events(dt); draw(now / 1000, dt);
  if ((uiT += dt) > .2) { uiT = 0; ui(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { hidden = Date.now(); save(); } else if (hidden) { whileAway(Date.now() - hidden); hidden = 0; prev = performance.now(); } });
function start() { icons(); showSound(); setTool(null); openTab('up'); fit(); home(); if (away) whileAway(away); prev = performance.now(); requestAnimationFrame(loop); }
atlas.onerror = () => $('goal').innerHTML = '<span>Die Bilder konnten nicht geladen werden. Lade die Seite neu.</span>';
if (atlas.complete && atlas.naturalWidth) start(); else atlas.onload = start;
document.fonts?.ready.then(() => dirty = true);
