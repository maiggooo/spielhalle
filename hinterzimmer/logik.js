// Laufkundschaft: Spiellogik ohne Oberfläche (läuft auch in Node für die Balance-Simulation).
// Gäste laufen auf Teppich vom Eingang zum Ausgang. Neben dem Teppich stehen Maschinen, die ihnen Geld abnehmen.

const MAXW = 18;                                   // Zellen-Index = y * MAXW + x
const ROOMS = [[8, 6], [8, 8], [10, 8], [12, 9], [14, 11], [16, 12]];
const DOORS = [{ in: 1, out: 5 }, { in: 9, out: 13 }];   // Spalten an der oberen Wand
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];      // 0 rechts, 1 runter, 2 links, 3 hoch

// who: n = normal, o = Rentner, h = High Roller, c = Falschspieler
const B = {
  slot:  { n: 'Automat',       w: 1, h: 1, seats: 1, t: 3,   stake: 4,  cost: 20,    g: 1.2,  who: 'noc' },
  bar:   { n: 'Bar',           w: 2, h: 1, seats: 3, t: 3,   cost: 120,   g: 1.6 },
  roul:  { n: 'Roulette',      w: 2, h: 2, seats: 4, t: 5,   stake: 9,  cost: 350,   g: 1.45, who: 'nhc' },
  atm:   { n: 'Geldautomat',   w: 1, h: 1, seats: 1, t: 1.5, cost: 1500,  g: 2.2 },
  boss:  { n: 'Türsteher',     w: 1, h: 1, seats: 0, t: 0,   cost: 2500,  g: 1.8 },
  bj:    { n: 'Blackjack',     w: 2, h: 2, seats: 3, t: 3.5, stake: 14, cost: 6000,  g: 1.5,  who: 'nhc' },
  show:  { n: 'Showbühne',     w: 3, h: 2, seats: 8, t: 9,   cost: 40000, g: 3 },
  poker: { n: 'Pokertisch',    w: 2, h: 2, seats: 6, t: 8,   stake: 40, cost: 150000, g: 1.55, who: 'nhc' },
};
const KINDS = Object.keys(B);

const UP = {
  flyer: { n: 'Flyer verteilen',        d: () => 'Mehr Gäste: +20 %',             c: 60,    g: 2.3, max: 12 },
  geld:  { n: 'Bessere Gegend',         d: () => 'Gäste bringen 50 % mehr Geld mit', c: 200, g: 2.4 },
  eins:  { n: 'Höhere Einsätze',        d: () => 'Jedes Spiel kostet 50 % mehr',   c: 90,    g: 2.4 },
  tempo: { n: 'Frisch gesaugt',         d: () => 'Gäste laufen 12 % schneller',    c: 250,   g: 3,   max: 9 },
  raum:  { n: 'Wand einreißen',         d: () => { const [w, h] = ROOMS[S.raum + 1] || []; return w ? `Raum wächst auf ${w} × ${h} Felder` : ''; }, cost: () => [400, 6e3, 8e4, 1.2e6, 2.5e7][S.raum], max: 5 },
  hand:  { n: 'Flinke Finger',          d: () => 'Jede Runde ist 10 % schneller vorbei', c: 700, g: 3, max: 10 },
  bus:   { n: 'Reisebus',               d: () => 'Mehr Rentner: wollen nur Automaten, langweilen sich nie', c: 1200, g: 7, max: 3 },
  laune: { n: 'Freundlicher Empfang',   d: () => 'Gäste kommen mit +1 Laune',      c: 2000,  g: 9,   max: 5 },
  karte: { n: 'Zweite EC-Karte',        d: () => 'Jeder Gast hebt einmal öfter ab', c: 15000, g: 30, max: 3 },
  mix:   { n: 'Doppelte Drinks',        d: () => 'Die Bar hebt die Laune um 1 mehr', c: 9000, g: 14, max: 3 },
  limo:  { n: 'Limousinenservice',      d: () => 'Mehr High Roller: zehnmal so viel Geld, spielen nur an Tischen', c: 20000, g: 8, max: 4 },
  tuer:  { n: 'Zweite Tür',             d: () => 'Eigener Ein- und Ausgang rechts, doppelt so viele Gäste', c: 5e6, g: 1, max: 1, req: () => S.raum >= 4 },
};
const PERK = {
  start: { n: 'Schwarzgeld',      d: l => `Start mit ${fmt(startCap(l + 1))} Chips`, c: 1, g: 2, max: 8 },
  trupp: { n: 'Bautrupp',         d: () => 'Baut deinen Bauplan von allein wieder auf', c: 2, g: 1, max: 1 },
  gross: { n: 'Großhandel',       d: () => 'Alle Gebäude 10 % billiger', c: 2, g: 1.8, max: 5 },
  mund:  { n: 'Mundpropaganda',   d: () => '15 % mehr Gäste', c: 3, g: 2, max: 4 },
  safe:  { n: 'Nachtschicht',     d: () => 'Volle statt halbe Einnahmen, während du weg bist', c: 3, g: 1, max: 1 },
  vip:   { n: 'Stammtisch',       d: () => 'High Roller bringen 50 % mehr Geld mit', c: 5, g: 2.2, max: 5 },
};

const START_BELT = () => { const b = {}, put = (x, y, d) => b[y * MAXW + x] = d;
  put(1, 0, 1); put(1, 1, 1); put(1, 2, 1); put(1, 3, 0); put(2, 3, 0); put(3, 3, 0); put(4, 3, 0); put(5, 3, 3); put(5, 2, 3); put(5, 1, 3); put(5, 0, 3); return b; };
const freshState = () => ({
  chips: 30, run: 0, up: {}, raum: 0, belt: START_BELT(), b: [{ k: 'slot', x: 0, y: 1 }], plan: [],
  ruf: 0, rufAll: 0, perk: {}, goal: 0, cps: 0,
  stats: { guests: 0, earned: 0, caught: 0, stolen: 0, runs: 0, wins: 0, bestCps: 0, bestOut: 0, broke: 0, hrBroke: 0, born: Date.now() },
  sound: true, last: Date.now(), v: 1,
});
let S = freshState();
// Laufzeitdaten, werden nicht gespeichert
let R;
const freshRuntime = () => ({ t: 0, tick: 0, guests: [], occ: [], ent: [], ret: [], src: [], belt: [], mach: [], adj: [], spawn: [0, 0], jam: [0, 0], cheat: 70, ev: [], out: [], sec: [], secAcc: 0, secT: 0, id: 0 });

// ———— Zahlen ————
const SUF = ['', 'Tsd.', 'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quadr.', 'Quadrd.', 'Quint.', 'Quintd.'];
function fmt(n) {
  if (n < 0) return '−' + fmt(-n);
  if (n < 1000) return n < 10 && n % 1 > .05 ? n.toFixed(1).replace('.', ',') : Math.floor(n + 1e-6).toLocaleString('de-DE');
  let e = Math.floor(Math.log10(n) / 3 + 1e-9);
  if (e >= SUF.length) return n.toExponential(2).replace('.', ',').replace('e+', 'e');
  const v = n / 10 ** (e * 3);
  return v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0).replace('.', ',') + ' ' + SUF[e];
}
const up = k => k === 'raum' ? S.raum : S.up[k] || 0, perk = k => S.perk[k] || 0;
const startCap = l => l ? 100 * 6 ** l : 30;
const doors = () => up('tuer') ? DOORS : DOORS.slice(0, 1);
const rate = () => .3 * 1.2 ** up('flyer') * 1.15 ** perk('mund');
const speed = () => 1.15 * 1.12 ** up('tempo');
const wallet = t => 30 * 1.5 ** up('geld') * (t === 'o' ? .8 : t === 'h' ? 10 * 1.5 ** perk('vip') : 1);
const stake = (k, t) => (B[k].stake || 0) * 1.5 ** up('eins') * (t === 'h' ? 5 : 1);
const moodMax = t => (t === 'o' ? 10 : t === 'h' ? 4 : 5) + up('laune');
const playTime = (k, t) => B[k].t * .9 ** up('hand') * (t === 'o' && k === 'slot' ? 1.6 : 1);
const bonus = () => 1 + .1 * S.rufAll;
const count = k => S.b.reduce((n, m) => n + (m.k === k), 0);
const cost = (k, n = count(k)) => Math.ceil(B[k].cost * B[k].g ** n * .9 ** perk('gross'));
const upCost = k => UP[k].cost ? UP[k].cost() : Math.ceil(UP[k].c * UP[k].g ** up(k));
const upOpen = k => (!UP[k].max || up(k) < UP[k].max) && (!UP[k].req || UP[k].req());
const perkCost = k => Math.ceil(PERK[k].c * PERK[k].g ** perk(k));
// Alles auf Rot: Ruf wächst langsamer als die Einnahmen, deshalb lohnt sich jeder Durchlauf bis zu einem Punkt und nicht ewig
const RUF_AT = 1e7;
const rufGain = () => Math.floor(3 * (S.run / RUF_AT) ** .3 * (S.run >= RUF_AT));

function earn(v) { v *= bonus(); S.chips += v; S.run += v; S.stats.earned += v; R.secAcc += v; return v; }

// ———— Grundriss ————
const room = () => ROOMS[S.raum];
const inRoom = (x, y) => x >= 0 && y >= 0 && x < room()[0] && y < room()[1];
const cx = c => c % MAXW, cy = c => Math.floor(c / MAXW), idx = (x, y) => y * MAXW + x;
const isIn = c => doors().some(d => c === d.in), isOut = c => doors().some(d => c === d.out);
function rebuild() {
  R.belt = []; R.mach = []; R.adj = [];
  for (const c in S.belt) if (inRoom(cx(+c), cy(+c))) R.belt[c] = S.belt[c];
  for (const m of S.b) {
    m.in ||= []; m.got ||= 0; m.busy ||= 0;
    if (m.k === 'boss') { R.mach[idx(m.x, m.y)] = m; continue; }
    const { w, h } = B[m.k], add = (x, y) => { const c = idx(x, y); if (inRoom(x, y) && R.belt[c] !== undefined && !(R.adj[c] ||= []).includes(m)) R.adj[c].push(m); };
    for (let i = 0; i < w; i++) { add(m.x + i, m.y - 1); add(m.x + i, m.y + h); for (let j = 0; j < h; j++) R.mach[idx(m.x + i, m.y + j)] = m; }
    for (let j = 0; j < h; j++) { add(m.x - 1, m.y + j); add(m.x + w, m.y + j); }
    // Wer drin sitzt, steigt an einem Teppich aus, der noch daneben liegt
    for (const g of m.in) if (!R.adj[g.c]?.includes(m)) { const c = R.adj.findIndex(a => a?.includes(m)); g.c = c; }
  }
  for (const g of R.guests) if (!g.m && R.belt[g.c] === undefined) kick(g);
  for (const g of R.guests) if (!g.m && R.belt[g.c] !== undefined) g.turn = turnOf(g, g.c);
}
function kick(g) { R.guests.splice(R.guests.indexOf(g), 1); if (R.occ[g.c] === g) R.occ[g.c] = null; if (g.m) g.m.in.splice(g.m.in.indexOf(g), 1); }
function canPlace(k, x, y, ignore) {
  const { w, h } = B[k], c = idx(x, y);
  if (k === 'boss') return inRoom(x, y) && R.belt[c] !== undefined && (!R.mach[c] || R.mach[c] === ignore);
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const c = idx(x + i, y + j);
    if (!inRoom(x + i, y + j) || R.belt[c] !== undefined || (R.mach[c] && R.mach[c] !== ignore) || isIn(c) || isOut(c)) return false;
  }
  return true;
}
function build(k, x, y, opt) {
  if (!canPlace(k, x, y) || S.chips < cost(k)) return null;
  S.chips -= cost(k);
  const m = { k, x, y, ...(k === 'boss' ? { rule: 'leer', side: 1 } : {}), ...opt };
  S.b.push(m);
  // Geister vom alten Bauplan, die jetzt im Weg wären, verschwinden
  S.plan = S.plan.filter(p => !overlap(p, m));
  rebuild();
  if (k === 'boss' && !opt && !bossWorks(m)) { m.side = -1; if (!bossWorks(m)) m.side = 1; rebuild(); }   // gleich zur Seite mit Teppich
  return m;
}
const overlap = (a, b) => (a.k === 'boss') === (b.k === 'boss') && a.x < b.x + B[b.k].w && b.x < a.x + B[a.k].w && a.y < b.y + B[b.k].h && b.y < a.y + B[a.k].h;
function sell(m) {
  S.chips += cost(m.k, count(m.k) - 1);   // voller Preis zurück: Umbauen kostet nichts
  for (const g of [...m.in]) kick(g);
  S.b.splice(S.b.indexOf(m), 1); rebuild();
}
function move(m, x, y) { if (!canPlace(m.k, x, y, m)) return false; m.x = x; m.y = y; S.plan = S.plan.filter(p => !overlap(p, m)); rebuild(); return true; }
// Teppich von Zelle a nach Zelle b ziehen (Nachbarn). b bekommt eine vorläufige Richtung.
function lay(a, b) {
  const d = [0, 1, 2, 3].find(i => cx(a) + DX[i] === cx(b) && cy(a) + DY[i] === cy(b));
  if (d === undefined || !free(a) || !free(b)) return false;
  S.belt[a] = d;
  if (R.belt[b] === undefined) S.belt[b] = isOut(b) ? 3 : d;
  else if (S.belt[b] === (d + 2) % 4) S.belt[b] = d;   // kein Frontalzusammenstoß
  S.plan = S.plan.filter(p => p.k === 'boss' || ![a, b].some(c => overlap(p, { k: 'slot', x: cx(c), y: cy(c) })));
  rebuild(); return true;
}
const free = c => inRoom(cx(c), cy(c)) && (!R.mach[c] || R.mach[c].k === 'boss');
function dot(c) { if (!free(c)) return false; S.belt[c] = R.belt[c] === undefined ? (isOut(c) ? 3 : isIn(c) ? 1 : 0) : (S.belt[c] + 1) % 4; rebuild(); return true; }
function erase(c) {
  const m = R.mach[c]; if (m) { sell(m); return true; }
  if (R.belt[c] !== undefined) { delete S.belt[c]; rebuild(); return true; }
  const p = S.plan.find(p => overlap(p, { k: p.k === 'boss' ? 'boss' : 'slot', x: cx(c), y: cy(c) }));
  if (p) { S.plan.splice(S.plan.indexOf(p), 1); return true; }
  return false;
}
function buildPlan() {   // baut vom Bauplan, was bezahlbar ist, billigstes zuerst
  let n = 0;
  for (;;) {
    const p = S.plan.filter(p => canPlace(p.k, p.x, p.y)).sort((a, b) => cost(a.k) - cost(b.k))[0];
    if (!p || S.chips < cost(p.k)) return n;
    S.plan.splice(S.plan.indexOf(p), 1); const { k, x, y, ...opt } = p; build(k, x, y, opt); n++;
  }
}
function buyUp(k) {
  const c = upCost(k); if (!upOpen(k) || S.chips < c) return false;
  S.chips -= c; if (k === 'raum') S.raum++; else S.up[k] = up(k) + 1;
  rebuild(); return true;
}
function buyPerk(k) {
  const c = perkCost(k); if (perk(k) >= PERK[k].max || S.ruf < c) return false;
  S.ruf -= c; S.perk[k] = perk(k) + 1; return true;
}

// ———— Türsteher ————
const RULES = {
  leer:  ['Pleite oder lustlos', g => g.money < 1 || g.mood <= 0],
  geld:  ['Pleite',              g => g.money < 1],
  lust:  ['Schlecht gelaunt',    g => g.mood <= 2 && g.money >= 1],
  voll:  ['Will noch spielen',   g => g.money >= 1 && g.mood > 0],
  o:     ['Rentner',             g => g.type === 'o'],
  h:     ['High Roller',         g => g.type === 'h'],
  halb:  ['Jeder Zweite',        (g, m) => (m.flip = !m.flip)],
};
function turnOf(g, c) { const m = R.mach[c]; return m?.k === 'boss' && RULES[m.rule][1](g, m) ? m.side : 0; }
function nextCell(g) {
  const c = g.c, d = R.belt[c];
  if (g.turn) {
    const t = (d + g.turn + 4) % 4, x = cx(c) + DX[t], y = cy(c) + DY[t], n = idx(x, y);
    if (inRoom(x, y) && R.belt[n] !== undefined && R.belt[n] !== (t + 2) % 4) return n;
    if (t === 3 && isOut(c)) return -1;
  }
  if (d === 3 && isOut(c)) return -1;
  const x = cx(c) + DX[d], y = cy(c) + DY[d], n = idx(x, y);
  return inRoom(x, y) && R.belt[n] !== undefined && R.belt[n] !== (d + 2) % 4 ? n : null;
}

// ———— Gäste ————
function newGuest(door) {
  let type = 'n'; const r = Math.random();
  if (R.cheat <= 0) { type = 'c'; R.cheat = 70 + Math.random() * 60; }
  else if (r < .06 * up('limo')) type = 'h';
  else if (r < .06 * up('limo') + .15 * up('bus')) type = 'o';
  const w = wallet(type);
  return { id: ++R.id, type, look: Math.floor(Math.random() * 6), money: w, wallet: w, paid: 0, mood: moodMax(type), max: moodMax(type), drinks: 0, atm: 0, show: false, last: '', p: 0, c: door.in, fx: door.in, fy: -.7, m: null, wait: 0, idle: 0, fresh: true, turn: 0 };
}
// Alles besetzt, aber jemand ist fertig und will genau hier zurück auf den Teppich: Platztausch
const swapFor = (m, c) => m.in.find(o => o.done && o.c === c);
function wants(g, m) {
  const b = B[m.k];
  if ((m.in.length >= b.seats && !swapFor(m, g.c)) || g.lastM === m) return 0;
  if (g.type === 'c') return b.stake ? 100 : 0;
  if (m.k === 'atm') return g.money < 1 && g.mood > 0 && g.atm <= up('karte') ? 1000 : 0;
  if (g.money < 1) return 0;
  if (m.k === 'bar') return g.drinks < 2 && g.mood <= g.max - 3 ? (g.mood <= 1 ? 500 : 90) : 0;
  if (m.k === 'show') return !g.show && g.mood <= 2 ? 600 : 0;
  return g.mood > 0 && b.who.includes(g.type) ? (g.last === m.k && g.type !== 'o' ? 1 : 100) + b.stake / 100 : 0;
}
function sit(g) {
  if (!g.fresh) return false;
  let best = null, s = 0;
  for (const m of R.adj[g.c] || []) { const w = wants(g, m); if (w > s) { s = w; best = m; } }
  if (!best) return false;
  g.m = best; g.t = g.t0 = playTime(best.k, g.type); g.done = false; g.sat = R.t; g.idle = 0;
  const out = best.in.length >= B[best.k].seats && swapFor(best, g.c);
  if (R.occ[g.c] === g) R.occ[g.c] = null;
  if (out) standUp(out);
  const used = best.in.map(o => o.seat); g.seat = 0; while (used.includes(g.seat)) g.seat++;
  best.in.push(g);
  return true;
}
function standUp(g) {
  const m = g.m; m.in.splice(m.in.indexOf(g), 1); g.m = null; g.back = m;
  R.occ[g.c] = g; R.ent[g.c] = 'r'; g.p = 0; g.wait = 0; g.fresh = false; g.turn = turnOf(g, g.c);
}
function settle(g) {
  const m = g.m, k = m.k, mid = { x: m.x + B[k].w / 2, y: m.y + B[k].h / 2 }, ev = (type, v) => R.ev.push({ type, v, ...mid, g, m });
  g.done = true; g.lastM = m;
  if (g.type === 'c') { const v = Math.min(S.chips, stake(k) * 6 * bonus()); S.chips -= v; S.stats.stolen += v; g.mood--; if (v >= 1) ev('steal', v); return; }
  if (k === 'atm') { g.atm++; g.money += wallet(g.type); const v = earn(wallet(g.type) * .05); m.got += v; ev('atm', v); }
  else if (k === 'bar') { const v = Math.min(g.money, 2 * 1.5 ** up('eins')); g.money -= v; g.paid += v; g.drinks++; g.mood = Math.min(g.max, g.mood + 3 + up('mix')); g.last = k; const e = earn(v); m.got += e; ev('drink', e); }
  else if (k === 'show') { const v = Math.min(g.money, 6 * 1.5 ** up('eins')); g.money -= v; g.paid += v; g.show = true; g.mood = g.max; g.last = k; const e = earn(v); m.got += e; ev('show', e); }
  else {
    const s = Math.min(g.money, stake(k, g.type)), bored = g.last === k && g.type !== 'o';
    if (Math.random() < .07) { g.money += s; g.mood = Math.min(g.max, g.mood + 1); ev('win', s); }
    else { g.money -= s; g.paid += s; g.mood = Math.max(0, g.mood - (bored ? 2 : 1)); const e = earn(s); m.got += e; ev('pay', e); }
    if (g.money < 1) g.money = 0;
    g.last = k;
  }
}
function leave(g) {
  R.guests.splice(R.guests.indexOf(g), 1); R.occ[g.c] = null;
  if (g.type === 'c') return;
  const why = g.money < 1 ? 'broke' : g.mood <= 0 ? 'bored' : 'missed';
  S.stats.guests++; if (why === 'broke') { S.stats.broke++; if (g.type === 'h') S.stats.hrBroke++; }
  R.out.push([g.paid / g.wallet, why]); if (R.out.length > 40) R.out.shift();
  R.ev.push({ type: 'leave', why, v: g.money, x: cx(g.c) + .5, y: .5, g });
}
// Anteil des mitgebrachten Geldes, der hier bleibt (mit Geldautomat auch über 100 %)
const yieldAvg = () => R.out.length ? R.out.reduce((a, o) => a + o[0], 0) / R.out.length : 0;
const why = k => R.out.length ? R.out.filter(o => o[1] === k).length / R.out.length : 0;
function annoy(g) { g.idle = 0; if (g.mood > 0 && g.type !== 'c') { g.mood--; R.ev.push({ type: 'angry', x: cx(g.c) + .5, y: cy(g.c) + .5, g }); } }
function catchCheat(g) {
  if (g.type !== 'c') return 0;
  const v = Math.max(20, S.cps * 25); S.chips += v; S.run += v; S.stats.earned += v; S.stats.caught++;
  R.ev.push({ type: 'caught', v, x: cx(g.c) + .5, y: cy(g.c) + .5, g }); kick(g); return v;
}

// Reißverschluss: Wer vom Tisch zurückkommt und wer von der Seite einbiegt, ist abwechselnd dran
function mustYield(c, n) {
  if (R.ret[n] > 0 && R.ent[n] === 'b') return true;
  if (R.src[n] !== c) return false;
  for (let i = 0; i < 4; i++) {
    const x = cx(n) + DX[i], y = cy(n) + DY[i], q = idx(x, y), w = inRoom(x, y) && q !== c && R.occ[q];
    if (w && w.p >= 1 && w.wait > .15 && nextCell(w) === n) return true;
  }
  return false;
}
// Voller Kreis: Niemand hat Platz, aber alle können gemeinsam einen Schritt weiter
function inRing(g) {
  for (let o = g, i = 0; i < 250; i++) { const n = nextCell(o); o = n >= 0 && n !== null ? R.occ[n] : null; if (!o || o.p < 1) return false; if (o === g) return true; }
  return false;
}
// Ein Gast gibt sein Feld frei? Rückgabe true, wenn das Feld danach leer ist.
// Ketten lösen sich rekursiv auf, ein voller Kreis dreht sich gemeinsam weiter.
function step(g) {
  if (g.tk === R.tick) return g.res === undefined ? true : g.res;
  g.tk = R.tick; g.res = undefined;
  return g.res = tryStep(g);
}
function tryStep(g) {
  if (g.p < 1) return false;
  if (sit(g)) return !R.occ[g.c];   // nach einem Platztausch steht schon der Nächste da
  const c = g.c, n = nextCell(g);
  if (n === null) return false;
  if (n === -1) { leave(g); return true; }
  // Vorfahrt zuerst klären, denn sobald Vorderleute nachrücken, darf dieser Gast nicht mehr stehen bleiben
  if (mustYield(c, n) && !inRing(g)) return false;
  const o = R.occ[n];
  if (o) { const ring = o.tk === R.tick && o.res === undefined; if (!step(o) || (R.occ[n] && !(ring && R.occ[n] === o))) return false; }
  if (R.occ[c] === g) R.occ[c] = null;
  R.occ[n] = g; R.ent[n] = 'b'; R.src[n] = c;
  g.fx = cx(c); g.fy = cy(c); g.c = n; g.p = Math.max(0, g.p - 1); g.wait = 0; g.fresh = true; g.back = null;
  if (++g.idle >= 14) annoy(g);   // läuft nur rum: So lösen sich auch überfüllte Schleifen wieder auf
  g.turn = turnOf(g, n);
  return true;
}
function tick(dt) {
  R.t += dt; R.tick++;
  const v = speed();
  // Eingang
  if (S.stats.guests > 80) R.cheat -= dt;
  doors().forEach((d, i) => {
    R.spawn[i] = Math.min(1.5, (R.spawn[i] || 0) + rate() * dt);
    const ok = R.belt[d.in] !== undefined && !R.occ[d.in];
    if (R.spawn[i] >= 1 && ok) { R.spawn[i] -= 1; R.jam[i] = 0; const g = newGuest(d); R.guests.push(g); R.occ[d.in] = g; R.ent[d.in] = 'b'; g.turn = turnOf(g, d.in); }
    else if (R.spawn[i] >= 1) R.jam[i] = (R.jam[i] || 0) + dt;
  });
  // Maschinen
  R.ret = [];
  for (const m of S.b) for (const g of [...m.in]) {
    m.busy += dt / B[m.k].seats; g.t -= dt;
    if (g.t > 0) continue;
    if (!g.done) settle(g);
    if (g.c < 0 || R.belt[g.c] === undefined) { if (g.t < -3) kick(g); continue; }
    if (R.occ[g.c]) { R.ret[g.c] = (R.ret[g.c] || 0) + 1; continue; }
    standUp(g);
  }
  // Teppich
  for (const g of R.guests) if (!g.m && g.p < 1) g.p += v * dt;
  for (const g of [...R.guests]) {
    if (g.m) continue;
    if (g.type === 'c' && R.mach[g.c]?.k === 'boss' && g.p >= .5) { R.ev.push({ type: 'thrown', x: cx(g.c) + .5, y: cy(g.c) + .5, g }); kick(g); continue; }
    if (g.p >= 1 && !step(g) && !g.m) {
      g.p = 1; g.wait += dt;
      if (g.wait > (g.type === 'h' ? 3 : 7)) { g.wait = .2; annoy(g); }
    }
  }
  // Einnahmen pro Sekunde über die letzten 30 s
  if ((R.secT += dt) >= 1) { R.secT -= 1; R.sec.push(R.secAcc); R.secAcc = 0; if (R.sec.length > 30) R.sec.shift(); S.cps = R.sec.reduce((a, b) => a + b, 0) / R.sec.length; if (R.sec.length > 20) S.stats.bestCps = Math.max(S.stats.bestCps, S.cps); }
  if (R.out.length >= 20) S.stats.bestOut = Math.max(S.stats.bestOut, yieldAvg());
  if (perk('trupp') && S.plan.length && R.tick % 20 === 0) buildPlan();
}

// ———— Ziele ————
const has = k => count(k) > 0;
const GOALS = [
  ['Stell einen zweiten Automaten an den Teppich', () => count('slot') >= 2, 15],
  ['Nimm 25 Gäste aus', () => S.stats.guests >= 25, 60],
  ['Eröffne eine Bar', () => has('bar'), 80],
  ['Stell einen Roulettetisch auf', () => has('roul'), 150],
  ['Ausbeute 50 %', () => R.out.length >= 15 && yieldAvg() >= .5, 300],
  ['Reiß eine Wand ein', () => S.raum >= 1, 400],
  ['Erwisch einen Falschspieler, den im Trenchcoat', () => S.stats.caught >= 1, 800],
  ['Stell einen Geldautomaten auf', () => has('atm'), 1000],
  ['Verdiene 50 pro Sekunde', () => R.sec.length > 15 && S.cps >= 50, 2500],
  ['Ausbeute 100 %', () => R.out.length >= 15 && yieldAvg() >= 1, 4000],
  ['Stell einen Türsteher auf eine Kreuzung', () => S.b.some(m => m.k === 'boss' && bossWorks(m)), 5000],
  ['Eröffne einen Blackjacktisch', () => has('bj'), 8000],
  ['Verdiene 500 pro Sekunde', () => R.sec.length > 15 && S.cps >= 500, 25000],
  ['Nimm einen High Roller komplett aus', () => S.stats.hrBroke >= 1, 50000],
  ['Hol dir eine Showbühne', () => has('show'), 60000],
  ['Eröffne einen Pokertisch', () => has('poker'), 200000],
  ['Verdiene 10 Tsd. pro Sekunde', () => R.sec.length > 15 && S.cps >= 1e4, 1e6],
  ['Setz alles auf Rot', () => S.stats.runs >= 1, 0],
  ['Ausbeute 150 %', () => R.out.length >= 15 && yieldAvg() >= 1.5, 5e6],
  ['Öffne die zweite Tür', () => up('tuer') > 0, 2e7],
  ['Verdiene 1 Mio. pro Sekunde', () => S.cps >= 1e6, 1e8],
];
function bossWorks(m) { const c = idx(m.x, m.y), t = (S.belt[c] + m.side + 4) % 4, x = cx(c) + DX[t], y = cy(c) + DY[t]; return inRoom(x, y) && R.belt[idx(x, y)] !== undefined && R.belt[idx(x, y)] !== (t + 2) % 4; }
function checkGoal() {
  const g = GOALS[S.goal]; if (!g || !g[1]()) return null;
  S.goal++; S.chips += g[2]; S.run += g[2]; S.stats.earned += g[2]; return g;
}

// ———— Alles auf Rot ————
const WHEEL_RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
function allIn(pick) {   // pick: 'r' oder 's'. Danach ist das Casino weg, Räume und Bauplan bleiben.
  const num = Math.floor(Math.random() * 37), col = num === 0 ? 'g' : WHEEL_RED.includes(num) ? 'r' : 's';
  const base = rufGain(), gain = base * (col === 'g' ? 5 : col === pick ? 2 : 1);
  S.ruf += gain; S.rufAll += gain; S.stats.runs++; if (col === pick || col === 'g') S.stats.wins++;
  S.plan = [...S.b.map(({ k, x, y, rule, side }) => k === 'boss' ? { k, x, y, rule, side } : { k, x, y }), ...S.plan];
  S.b = []; S.up = up('tuer') ? { tuer: 1 } : {}; S.run = 0; S.cps = 0; S.chips = startCap(perk('start'));
  R = freshRuntime(); rebuild();
  return { num, col, gain, base, won: col === pick || col === 'g' };
}
const serialize = () => JSON.stringify({ ...S, last: Date.now(), b: S.b.map(({ k, x, y, rule, side, got, busy }) => ({ k, x, y, rule, side, got, busy })) });
function load(d) {
  const f = freshState(); S = Object.assign(f, d, { stats: Object.assign(f.stats, d.stats) });
  S.b = (S.b || []).filter(m => B[m.k]); S.plan = (S.plan || []).filter(m => B[m.k]); S.raum = Math.min(S.raum | 0, ROOMS.length - 1);
  R = freshRuntime(); rebuild();
}
R = freshRuntime(); rebuild();
