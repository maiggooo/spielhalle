// Laufkundschaft: Spiellogik ohne Oberfläche (läuft auch in Node für die Balance-Simulation).
// Vorne laufen Gäste über Teppich an Tischen vorbei. Hinten machen Maschinen aus Rohstoffen Waren,
// Förderbänder bringen sie nach vorne. Mit Waren werden Gäste veredelt: Laufkunde, Spieler, Stammgast, VIP.

const PW = 8, PH = 6, PC = 5, PR = 4;              // Grundstück 8 × 6 Felder, Welt 5 × 4 Grundstücke
const MAXW = PW * PC, MAXH = PH * PR;              // Zellen-Index = y * MAXW + x
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];      // 0 rechts, 1 runter, 2 links, 3 hoch

// Waren. Jede Kette ist gerade: ein Rohstoff, eine Maschine, ein Tresen. Nur VIP-Pakete brauchen zwei Maschinen
const ITEM = {
  kunst:  { n: 'Kunststoff', raw: 1 }, jeton:  { n: 'Jetons' },
  obst:   { n: 'Zitronen',   raw: 1 }, drink:  { n: 'Drinks' },
  papier: { n: 'Papier',     raw: 1 }, karte:  { n: 'Karten' },
  gold:   { n: 'Altgold',    raw: 1 }, gjeton: { n: 'Goldjetons' }, paket: { n: 'VIP-Pakete' },
};
// Grundstücke, Zeile für Zeile. n: Lieferluken [Ware, x, y, Ergiebigkeit], door: eigener Ein- und Ausgang
const LAND = [
  { door: 1 },                                      { n: [['obst', 1, 4, 1]] },                         { door: 1 },                 { n: [['papier', 6, 4, 1]] },                  { door: 1 },
  { n: [['kunst', 2, 2, 2], ['papier', 5, 4, 2]] }, { n: [['papier', 3, 3, 1]] },                       { n: [['kunst', 1, 4, 1]] }, { n: [['obst', 6, 4, 1]] },                    { n: [['obst', 2, 3, 2], ['kunst', 5, 3, 2]] },
  { n: [['gold', 3, 3, 2]] },                       { n: [['kunst', 2, 3, 2], ['obst', 6, 3, 2]] },     { n: [['gold', 3, 4, 1]] },  { n: [['papier', 3, 3, 2], ['obst', 6, 2, 2]] }, { n: [['gold', 4, 3, 2]] },
  { n: [['kunst', 2, 3, 3], ['gold', 5, 3, 3]] },   { n: [['obst', 2, 3, 3], ['papier', 5, 3, 3]] },    { n: [['gold', 2, 3, 3], ['gold', 5, 3, 3]] }, { n: [['papier', 2, 3, 3], ['kunst', 5, 3, 3]] }, { n: [['obst', 2, 3, 3], ['papier', 5, 3, 3]] },
];
const HOME = 2;

// Gebäude. who: n = normal, o = Rentner, h = High Roller, c = Falschspieler. to: macht Gäste zu diesem Rang
// use: Ware pro Bedienung. r: Rezept { i: Zutat, o: Ergebnis, t: Sekunden }
const B = {
  slot:   { n: 'Automat',       w: 1, h: 1, seats: 1, t: 3,   stake: 4,  cost: 20,    g: 1.2,  who: 'noc' },
  roul:   { n: 'Roulette',      w: 2, h: 2, seats: 4, t: 5,   stake: 9,  cost: 120,   g: 1.4,  who: 'nhc' },
  kasse:  { n: 'Kasse',         w: 2, h: 1, seats: 2, t: 1.6, to: 1, use: { jeton: 1 },  cost: 200, g: 1.8 },
  bar:    { n: 'Bar',           w: 2, h: 1, seats: 3, t: 3,   use: { drink: 1 }, cost: 1500,   g: 1.6 },
  bj:     { n: 'Blackjack',     w: 2, h: 2, seats: 3, t: 3.5, stake: 16, use: { karte: 1 }, cost: 15000, g: 1.45, who: 'nhc' },
  boss:   { n: 'Türsteher',     w: 1, h: 1, seats: 0, t: 0,   cost: 50000, g: 1.6 },
  atm:    { n: 'Geldautomat',   w: 1, h: 1, seats: 1, t: 1.5, cost: 2e5, g: 2.2 },
  club:   { n: 'Clubtresen',    w: 2, h: 1, seats: 2, t: 2,   to: 2, use: { gjeton: 1 }, cost: 1e6, g: 2 },
  poker:  { n: 'Pokertisch',    w: 2, h: 2, seats: 6, t: 8,   stake: 22, cost: 8e6, g: 1.5,  who: 'nhc' },
  show:   { n: 'Showbühne',     w: 3, h: 2, seats: 8, t: 9,   cost: 3e7,   g: 3 },
  vip:    { n: 'VIP-Empfang',   w: 2, h: 2, seats: 2, t: 2.5, to: 3, use: { paket: 1 },  cost: 2e8, g: 2.2 },

  lift:   { n: 'Lastenaufzug',  w: 1, h: 1, back: 1, cost: 60,    g: 1.6,  r: { i: {}, t: 1.5 } },
  presse: { n: 'Jetonpresse',   w: 2, h: 1, back: 1, cost: 150,   g: 1.45, r: { i: { kunst: 1 }, o: 'jeton', t: 2.5 } },
  mixer:  { n: 'Mixer',         w: 2, h: 2, back: 1, cost: 1500,  g: 1.45, r: { i: { obst: 1 }, o: 'drink', t: 2.5 } },
  druck:  { n: 'Druckerei',     w: 2, h: 1, back: 1, cost: 10000,  g: 1.45, r: { i: { papier: 1 }, o: 'karte', t: 2.5 } },
  praege: { n: 'Goldpresse',    w: 2, h: 2, back: 1, cost: 8e5,   g: 1.45, r: { i: { gold: 1 }, o: 'gjeton', t: 3 } },
  pack:   { n: 'Packtisch',     w: 3, h: 2, back: 1, cost: 1e8,   g: 1.5,  r: { i: { gjeton: 1 }, o: 'paket', t: 4 } },
  split:  { n: 'Weiche',        w: 1, h: 1, back: 1, cost: 5000,  g: 1.12 },
};
const KINDS = Object.keys(B);
const RANK = ['Laufkunde', 'Spieler', 'Stammgast', 'VIP'], RANKX = 4;   // jede Stufe: viermal so viel Geld und Einsatz

// Freischaltungen, streng der Reihe nach. Zu sehen ist immer nur die nächste
const MS = {
  roul:  { n: 'Roulette',       c: 100,   d: 'Höhere Einsätze als am Automaten', give: ['roul'] },
  jeton: { n: 'Eigene Jetons',  c: 400,   d: 'Mach aus Kunststoff Jetons. Wer an der Kasse welche holt, wird zum Spieler und lässt viermal so viel hier', give: ['lift', 'presse', 'kasse'] },
  bar:   { n: 'Bar',            c: 6000,  d: 'Drinks aus Zitronen heben die Laune, dann spielen Gäste länger', give: ['mixer', 'bar'] },
  karten:{ n: 'Blackjack',      c: 8e4,   d: 'Braucht Karten aus Papier, dafür hohe Einsätze', give: ['druck', 'bj'] },
  boss:  { n: 'Türsteher',      c: 4e5, d: 'Schickt Gäste um die Ecke und wirft Falschspieler raus', give: ['boss'] },
  atm:   { n: 'Geldautomat',    c: 1.5e6,   d: 'Pleitegäste holen sich neues Geld', give: ['atm'] },
  club:  { n: 'Goldjetons',     c: 8e6, d: 'Mach aus Altgold Goldjetons und aus Spielern Stammgäste, noch mal viermal so viel Geld', give: ['praege', 'club'] },
  poker: { n: 'Poker',          c: 6e7,   d: 'Der höchste Einsatz im Haus', give: ['poker'] },
  show:  { n: 'Showbühne',      c: 2e8,   d: 'Macht acht Gäste auf einmal wieder munter', give: ['show'] },
  split: { n: 'Weiche',         c: 4e8,   d: 'Verteilt ein Band auf mehrere', give: ['split'] },
  vip:   { n: 'VIP-Programm',   c: 1.2e9,   d: 'Pack Goldjetons in VIP-Pakete und mach aus Stammgästen VIPs', give: ['pack', 'vip'] },
};

// Ausbau fürs ganze Haus. req: erst nach dieser Freischaltung
const UP = {
  flyer: { n: 'Flyer verteilen',      d: () => 'Mehr Gäste: +20 %',                  c: 60,   g: 2.3, max: 12 },
  geld:  { n: 'Bessere Gegend',       d: () => 'Gäste bringen 50 % mehr Geld mit',   c: 200,  g: 3.5 },
  tempo: { n: 'Frisch gesaugt',       d: () => 'Gäste laufen 12 % schneller',        c: 400,  g: 3,   max: 9, req: 'roul' },
  laune: { n: 'Freundlicher Empfang', d: () => 'Gäste kommen mit +1 Laune',          c: 5000, g: 7,   max: 5, req: 'bar' },
  band:  { n: 'Schnellere Bänder',    d: () => 'Förderbänder laufen 25 % schneller', c: 8000, g: 3.4, max: 8, req: 'bar' },
  limo:  { n: 'Limousinenservice',    d: () => 'Mehr High Roller, die bringen zehnmal so viel Geld mit', c: 1e5, g: 8, max: 4, req: 'karten' },
  edel:  { n: 'Goldene Türklinken',   d: () => 'Alle Einnahmen +25 %',               c: 5e6,  g: 5, req: 'club' },
  gala:  { n: 'Galaabend',            d: () => 'Alle Einnahmen +60 %',               c: 2e9,  g: 20, req: 'vip' },
};
const PERK = {
  start: { n: 'Schwarzgeld',      d: l => `Start mit ${fmt(startCap(l + 1))} Chips`, c: 1, g: 2, max: 8 },
  trupp: { n: 'Bautrupp',         d: () => 'Baut deinen Bauplan von allein wieder auf', c: 2, g: 1, max: 1 },
  gross: { n: 'Großhandel',       d: () => 'Alle Gebäude 10 % billiger', c: 2, g: 1.8, max: 5 },
  mund:  { n: 'Mundpropaganda',   d: () => '15 % mehr Gäste', c: 3, g: 2, max: 4 },
  safe:  { n: 'Nachtschicht',     d: () => 'Volle statt halbe Einnahmen, während du weg bist', c: 3, g: 1, max: 1 },
  akkord:{ n: 'Akkordarbeit',     d: () => 'Maschinen und Lastenaufzüge 15 % schneller', c: 4, g: 2, max: 5 },
  vip:   { n: 'Stammtisch',       d: () => 'High Roller bringen 50 % mehr Geld mit', c: 5, g: 2.2, max: 5 },
};

const OX = HOME * PW;   // linke Kante vom Startgrundstück
const START_BELT = () => { const b = {}, put = (x, y, d) => b[y * MAXW + x + OX] = d;
  put(1, 0, 1); put(1, 1, 1); put(1, 2, 1); put(1, 3, 0); put(2, 3, 0); put(3, 3, 0); put(4, 3, 0); put(5, 3, 3); put(5, 2, 3); put(5, 1, 3); put(5, 0, 3); return b; };
const freshState = () => ({
  chips: 30, run: 0, up: {}, land: { [HOME]: 1 }, ms: {}, lv: {}, belt: START_BELT(), band: {}, tap: {}, node: {}, door: {}, b: [{ k: 'slot', x: OX, y: 1 }], plan: [],
  ruf: 0, rufAll: 0, perk: {}, goal: 0, cps: 0,
  stats: { guests: 0, earned: 0, caught: 0, stolen: 0, runs: 0, wins: 0, bestCps: 0, bestOut: 0, broke: 0, hrBroke: 0, rank: [0, 0, 0, 0], made: {}, born: Date.now() },
  sound: true, last: Date.now(), v: 3,
});
let S = freshState();
// Laufzeitdaten, werden nicht gespeichert
let R;
const freshRuntime = () => ({ t: 0, tick: 0, guests: [], occ: [], ent: [], ret: [], src: [], belt: [], mach: [], adj: [], own: [], doors: [], lanes: {}, order: [], spawn: {}, jam: {}, cheat: 70, ev: [], out: [], sec: [], secAcc: 0, secT: 0, id: 0, cnt: {}, rate: {} });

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
const up = k => S.up[k] || 0, perk = k => S.perk[k] || 0;
const startCap = l => l ? 100 * 6 ** l : 30;
const rate = () => .3 * 1.2 ** up('flyer') * 1.15 ** perk('mund');
const speed = () => 1.15 * 1.12 ** up('tempo');
const wallet = t => 30 * 1.5 ** up('geld') * (t === 'o' ? .8 : t === 'h' ? 2.5 * 1.5 ** perk('vip') : 1);   // High Roller kommen als Spieler, also noch mal × RANKX
const stake = (k, t, rank = 0) => (B[k].stake || 0) * 1.5 ** up('geld') * (t === 'h' ? 2 : 1) * RANKX ** rank;
const moodMax = t => (t === 'o' ? 10 : t === 'h' ? 4 : 5) + up('laune');
// Stufen gelten für alle Gebäude einer Art. Tische: mehr Einnahmen, alle 10 Stufen doppelt. Tresen, die Gäste veredeln: mehr Einnahmen. Hinten: mehr Tempo
// ponytail: Preise steigen bewusst schneller als die Wirkung aller Ausbauten zusammen, sonst läuft das Spiel in wenigen Minuten ins Unendliche
const LVBIG = 10, LVBACK = 20, lv = k => S.lv[k] || 0;
const lvMul = (k, n = lv(k)) => B[k].back ? 1 + .15 * n : (1 + (B[k].to ? .15 : .1) * n) * (B[k].to ? 1 : 2 ** Math.floor(n / LVBIG));
const lvCost = (k, n = lv(k)) => Math.ceil(B[k].cost * (B[k].back ? 1.8 : B[k].to ? 1.6 : 1.45) ** n * .9 ** perk('gross'));
const canLv = k => !['boss', 'split'].includes(k) && !(B[k].back && lv(k) >= LVBACK);
const playTime = (m, t) => B[m.k].t * (t === 'o' && m.k === 'slot' ? 1.6 : 1);
const bonus = () => (1 + .1 * S.rufAll) * 1.25 ** up('edel') * 1.6 ** up('gala');
const count = k => S.b.reduce((n, m) => n + (m.k === k), 0);
const cost = (k, n = count(k)) => Math.ceil(B[k].cost * B[k].g ** n * .9 ** perk('gross'));
const upCost = k => Math.ceil(UP[k].c * UP[k].g ** up(k));
const upOpen = k => (!UP[k].max || up(k) < UP[k].max) && (!UP[k].req || S.ms[UP[k].req]);
const perkCost = k => Math.ceil(PERK[k].c * PERK[k].g ** perk(k));
// Alles auf Rot: Ruf wächst langsamer als die Einnahmen, deshalb lohnt sich jeder Durchlauf bis zu einem Punkt und nicht ewig
const RUF_AT = 2e9;
const rufGain = () => Math.floor(3 * (S.run / RUF_AT) ** .25 * (S.run >= RUF_AT));

function earn(v) { v *= bonus(); S.chips += v; S.run += v; S.stats.earned += v; R.secAcc += v; return v; }

// ———— Freischaltungen ————
const UNLOCK = {}; for (const k in MS) for (const b of MS[k].give) UNLOCK[b] = k;
const unlocked = k => !UNLOCK[k] || !!S.ms[UNLOCK[k]];
const msNext = () => Object.keys(MS).find(k => !S.ms[k]);
function buyMs(k) { if (!MS[k] || k !== msNext() || S.chips < MS[k].c) return false; S.chips -= MS[k].c; S.ms[k] = 1; return true; }
function tally(i, n, side) { const c = R.cnt[i] ||= { made: 0, used: 0 }; c[side] += n; const t = S.stats[side] ||= {}; t[i] = (t[i] || 0) + n; }

// ———— Grundstücke und Grundriss ————
const cx = c => c % MAXW, cy = c => Math.floor(c / MAXW), idx = (x, y) => y * MAXW + x;
const landAt = (x, y) => x < 0 || y < 0 || x >= MAXW || y >= MAXH ? -1 : Math.floor(y / PH) * PC + Math.floor(x / PW);
const landXY = p => [p % PC * PW, Math.floor(p / PC) * PH];
const landCount = () => Object.keys(S.land).length;
const landCost = () => Math.ceil(300 * 3.1 ** (landCount() - 1));
const landNear = p => !!S.ms.jeton && !S.land[p] && ((p % PC > 0 && S.land[p - 1]) || (p % PC < PC - 1 && S.land[p + 1]) || S.land[p - PC] || S.land[p + PC]);
function buyLand(p) { if (!landNear(p) || S.chips < landCost()) return false; S.chips -= landCost(); S.land[p] = 1; rebuild(); return true; }
// Lieferluken nach aktueller Zelle. id: ursprüngliche Zelle, S.node merkt sich verschobene Luken
const NODE = {};
function rebuildNodes() {
  for (const c in NODE) delete NODE[c];
  LAND.forEach((l, p) => { const [ox, oy] = landXY(p); for (const [i, x, y, r] of l.n || []) { const id = idx(ox + x, oy + y); NODE[S.node[id] ?? id] = { i, r, id }; } });
}

const inRoom = (x, y) => x >= 0 && y >= 0 && x < MAXW && y < MAXH && !!R.own[idx(x, y)];
const isIn = c => R.doors.some(d => c === d.in), isOut = c => R.doors.some(d => c === d.out);
const solid = c => R.mach[c] && R.mach[c].k !== 'boss';
function rebuild() {
  R.belt = []; R.mach = []; R.adj = []; R.own = []; rebuildNodes();
  for (let c = 0; c < MAXW * MAXH; c++) R.own[c] = !!S.land[landAt(cx(c), cy(c))];
  R.doors = LAND.flatMap((l, p) => l.door && S.land[p] ? [{ p, in: p % PC * PW + 1, out: p % PC * PW + 5, ...S.door[p] }] : []);
  for (const c in S.belt) if (R.own[c]) R.belt[c] = S.belt[c];
  for (const m of S.b) {
    m.in ||= []; m.got ||= 0; m.inv ||= {}; m.o ||= 0; m.p ||= 0; m.outs = [];
    if (m.k === 'boss') { R.mach[idx(m.x, m.y)] = m; continue; }
    const { w, h, seats } = B[m.k], add = (x, y) => { const c = idx(x, y); if (inRoom(x, y) && R.belt[c] !== undefined && !(R.adj[c] ||= []).includes(m)) R.adj[c].push(m); };
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) R.mach[idx(m.x + i, m.y + j)] = m;
    if (!seats) continue;
    for (let i = 0; i < w; i++) { add(m.x + i, m.y - 1); add(m.x + i, m.y + h); }
    for (let j = 0; j < h; j++) { add(m.x - 1, m.y + j); add(m.x + w, m.y + j); }
    // Wer drin sitzt, steigt an einem Teppich aus, der noch daneben liegt
    for (const g of m.in) if (!R.adj[g.c]?.includes(m)) { const c = R.adj.findIndex(a => a?.includes(m)); g.c = c; }
  }
  rebuildBands();
  for (const g of [...R.guests]) if (!g.m && R.belt[g.c] === undefined) kick(g);
  for (const g of R.guests) if (!g.m && R.belt[g.c] !== undefined) g.turn = turnOf(g, g.c);
}
function kick(g) { R.guests.splice(R.guests.indexOf(g), 1); if (R.occ[g.c] === g) R.occ[g.c] = null; if (g.m) g.m.in.splice(g.m.in.indexOf(g), 1); }
function canPlace(k, x, y, ignore) {
  const { w, h } = B[k], c = idx(x, y);
  if (k === 'boss') return inRoom(x, y) && R.belt[c] !== undefined && (!R.mach[c] || R.mach[c] === ignore);
  // Neue Aufzüge nur auf Luken. Beim Verschieben darf die Luke mit, aber nicht auf eine andere Luke
  if (k === 'lift' && (NODE[c] ? ignore?.luke && (ignore.x !== x || ignore.y !== y) : !ignore)) return false;
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const c = idx(x + i, y + j);
    if (!inRoom(x + i, y + j) || R.belt[c] !== undefined || (R.mach[c] && R.mach[c] !== ignore) || isIn(c) || isOut(c)) return false;
    if (k !== 'lift' && NODE[c]) return false;
    if (k !== 'split' && S.band[c] !== undefined) return false;
  }
  return true;
}
function build(k, x, y, opt) {
  if (!unlocked(k) || !canPlace(k, x, y) || S.chips < cost(k)) return null;
  S.chips -= cost(k);
  const m = { k, x, y, ...(k === 'boss' ? { rule: 'leer', side: 1 } : k === 'split' ? { f: '', side: 0 } : {}), ...opt };
  if (k === 'split') delete S.band[idx(x, y)];
  S.b.push(m);
  S.plan = S.plan.filter(p => !overlap(p, m));   // Geister vom alten Bauplan, die jetzt im Weg wären, verschwinden
  rebuild();
  if (k === 'boss' && !opt && !bossWorks(m)) { m.side = -1; if (!bossWorks(m)) m.side = 1; rebuild(); }   // gleich zur Seite mit Teppich
  return m;
}
const overlap = (a, b) => (a.k === 'boss') === (b.k === 'boss') && a.x < b.x + B[b.k].w && b.x < a.x + B[a.k].w && a.y < b.y + B[b.k].h && b.y < a.y + B[a.k].h;
const worth = m => cost(m.k, count(m.k) - 1);
function sell(m) {
  S.chips += worth(m);   // voller Preis zurück: Umbauen kostet nichts
  for (const g of [...m.in]) kick(g);
  S.b.splice(S.b.indexOf(m), 1); rebuild();
}
// m ist ein Gebäude oder eine leere Luke { k: 'lift', luke: 1, x, y }. Ein Aufzug nimmt seine Luke mit, außer er zieht auf eine andere um
function move(m, x, y) {
  if (!canPlace(m.k, x, y, m)) return false;
  if (x === m.x && y === m.y) return true;
  const from = idx(m.x, m.y), luke = m.k === 'lift' && !NODE[idx(x, y)];
  if (luke) S.node[NODE[from].id] = idx(x, y);
  m.x = x;
  m.y = y; if (m.k === 'split') delete S.band[idx(x, y)];
  S.plan = S.plan.filter(p => !overlap(p, m));
  if (luke) for (const p of S.plan) if (p.k === 'lift' && idx(p.x, p.y) === from) { p.x = x; p.y = y; }
  rebuild(); return true;
}
function levelUp(k) { if (!canLv(k) || S.chips < lvCost(k)) return false; S.chips -= lvCost(k); S.lv[k] = lv(k) + 1; return true; }
const dirTo = (a, b) => { const d = [0, 1, 2, 3].find(i => cx(a) + DX[i] === cx(b) && cy(a) + DY[i] === cy(b)); return d === undefined ? -1 : d; };
const free = c => inRoom(cx(c), cy(c)) && !solid(c);
const clearPlan = cs => S.plan = S.plan.filter(p => p.k === 'boss' || !cs.some(c => overlap(p, { k: 'slot', x: cx(c), y: cy(c) })));
// Teppich von Zelle a nach Zelle b ziehen (Nachbarn). b bekommt eine vorläufige Richtung.
function lay(a, b) {
  const d = dirTo(a, b);
  if (d < 0 || !free(a) || !free(b)) return false;
  S.belt[a] = d;
  if (R.belt[b] === undefined) S.belt[b] = isOut(b) ? 3 : d;
  else if (S.belt[b] === (d + 2) % 4) S.belt[b] = d;   // kein Frontalzusammenstoß
  clearPlan([a, b]); rebuild(); return true;
}
function dot(c) { if (!free(c)) return false; S.belt[c] = R.belt[c] === undefined ? (isOut(c) ? 3 : isIn(c) ? 1 : 0) : (S.belt[c] + 1) % 4; rebuild(); return true; }

// ———— Türen ————
// Ein- und Ausgänge liegen in der obersten Reihe, ihr Feld ist also zugleich die x-Koordinate
const canDoor = (p, side, x) => inRoom(x, 0) && !solid(x) && !NODE[x] && !R.doors.some(d => (d.in === x && (d.p !== p || side !== 'in')) || (d.out === x && (d.p !== p || side !== 'out')));
function moveDoor(p, side, x) {
  const d = R.doors.find(d => d.p === p); if (!d || !canDoor(p, side, x)) return false;
  const old = d[side], s = Math.sign(x - old); if (!s) return true;
  const inward = side === 'in', had = S.belt[x] !== undefined, feeds = c => [0, 1, 2, 3].filter(e => { const n = ahead(c, (e + 2) % 4); return n >= 0 && R.belt[n] === e; });   // Laufrichtungen, aus denen Teppich auf c führt
  const along = s > 0 ? 0 : 2, back = 2 - along; let c = old;
  // Gerades Stück an der Wand, das nur zur alten Tür gehört hat, einrollen
  while (c !== x && R.belt[c] !== undefined) {
    const f = feeds(c);
    if (inward ? R.belt[c] !== along || f.length : f.length !== 1 || f[0] !== back) break;
    delete S.belt[c]; delete R.belt[c]; c += s;
  }
  (S.door[p] ||= { in: d.in, out: d.out })[side] = x;
  // Neue Tür an der Wand entlang mit dem Teppich verbinden, wenn der Weg frei ist
  if (!had || !inward) {
    const way = []; for (let i = c + s; i !== x + s && c !== x; i += s) way.push(i);
    const open = R.belt[c] !== undefined && way.every(i => i === x ? true : free(i) && R.belt[i] === undefined && !NODE[i] && !R.doors.some(d => d.in === i || d.out === i));
    if (open && inward && R.belt[c] !== along) for (const i of way) S.belt[i] = back;
    else if (open && !inward) for (const i of [c, ...way]) S.belt[i] = along;
    else if (inward) S.belt[x] = 1;
    if (!inward) S.belt[x] = 3;
    clearPlan([x, ...(open ? way : [])]);
  }
  rebuild(); return true;
}

// ———— Förderbänder ————
// Wert 0–3: Richtung. 4–7: Kreuzung, waagerechtes und senkrechtes Band laufen getrennt übereinander weg.
// Zeigt ein Band auf ein Gebäude, liefert es hinein. Fängt es neben einem Gebäude an oder wurde es aus ihm
// herausgezogen (S.tap), holt es dort ab. Bänder, die nur vorbeilaufen, bleiben unberührt. Unter Teppich darf es durch.
const bdirs = v => v < 4 ? [v] : [v & 2 ? 2 : 0, v & 1 ? 3 : 1];
const cross = (a, b) => { const h = a & 1 ? b : a, v = a & 1 ? a : b; return 4 + (h === 2 ? 2 : 0) + (v === 3 ? 1 : 0); };
const ahead = (c, d) => { const x = cx(c) + DX[d], y = cy(c) + DY[d]; return inRoom(x, y) ? idx(x, y) : -1; };
function rebuildBands() {
  const old = R.lanes; R.lanes = {}; R.order = [];
  for (const key in S.band) {
    const c = +key; if (!R.own[c]) continue; if (solid(c)) { delete S.band[key]; continue; }
    for (const d of bdirs(S.band[c])) { const id = c * 2 + (d & 1), o = old[id] || (S.band[c] < 4 && old[id ^ 1]) || null; const l = R.lanes[id] = { id, c, d, q: o ? o.q : [], to: null, m: null }; R.order.push(l); }
  }
  for (const l of R.order) {
    const n = ahead(l.c, l.d);
    if (n >= 0) { if (solid(n)) l.m = R.mach[n]; else if (S.band[n] !== undefined) l.to = bdirs(S.band[n]).length > 1 ? (R.lanes[n * 2 + (l.d & 1)]?.d === l.d ? R.lanes[n * 2 + (l.d & 1)] : null) : S.band[n] === (l.d + 2) % 4 ? null : R.lanes[n * 2 + (S.band[n] & 1)]; }
    if (l.to) l.to.fed = true;
  }
  // outs: wohin ein Gebäude abgibt. d: Richtung vom Gebäude zum Band
  for (const l of R.order) {
    const plain = S.band[l.c] < 4, tap = S.tap[l.c], src = d => { const n = ahead(l.c, (d + 2) % 4); if (n < 0 || !solid(n)) return false; R.mach[n].outs.push({ d, l }); return true; };
    if (tap !== undefined && (plain || (tap & 1) === (l.d & 1)) && src(tap)) continue;
    if (!l.fed && !src(l.d) && plain) for (const d of [0, 1, 2, 3]) if (d !== l.d && d !== (l.d + 2) % 4) src(d);
  }
  for (const m of S.b) if (m.k === 'split') for (let d = 0; d < 4; d++) { const n = ahead(idx(m.x, m.y), d); if (n >= 0 && solid(n) && !['split', 'lift'].includes(R.mach[n].k)) m.outs.push({ d, m: R.mach[n] }); }
}
// Band einen Schritt weiterziehen. pd: Richtung, mit der der Zug auf a gekommen ist (für Kreuzungen)
function layBand(a, b, pd) {
  const d = dirTo(a, b); if (d < 0 || !inRoom(cx(a), cy(a)) || !inRoom(cx(b), cy(b)) || (solid(a) && solid(b))) return false;
  if (!solid(a)) {
    const v = S.band[a];
    if (v >= 4) { if (pd !== d) return false; const o = bdirs(v)[d & 1 ? 0 : 1]; S.band[a] = cross(o, d); }
    else S.band[a] = v !== undefined && pd === d && (v & 1) !== (d & 1) ? cross(v, d) : d;
  }
  if (!solid(b)) { const v = S.band[b]; if (v === undefined || v === (d + 2) % 4) S.band[b] = d; if (solid(a)) S.tap[b] = d; else if (v === undefined) delete S.tap[b]; }
  clearPlan([a, b].filter(c => !solid(c))); rebuild(); return true;
}
// Alles, was mit diesem Band zusammenhängt
function bandLine(c) {
  const out = new Set(R.order.filter(l => l.c === c)); let n = 0;
  while (n !== out.size) { n = out.size; for (const l of R.order) if (!out.has(l) && (out.has(l.to) || [...out].some(o => o.to === l))) out.add(l); }
  return [...out];
}
// Vorne liegt etwas, das dieses Gebäude nie braucht
const wrong = l => l.m && l.q[0]?.p >= 1 && l.m.k !== 'split' && !(B[l.m.k].r?.i[l.q[0].k] || B[l.m.k].use?.[l.q[0].k]);
function dotBand(c) { if (!free(c)) return false; const v = S.band[c]; S.band[c] = v === undefined || v >= 4 ? 0 : (v + 1) % 4; rebuild(); return true; }
const beltSpeed = () => 1.25 ** up('band');              // Felder pro Sekunde, 2 Waren pro Feld
const beltCap = () => beltSpeed() * 120;
const roomAt = l => !l.q.length || l.q[l.q.length - 1].p >= .5;
const accepts = (m, i) => {
  if (m.k === 'split') return !m.h;
  const need = B[m.k].r ? B[m.k].r.i[i] : B[m.k].use?.[i]; return !!need && (m.inv[i] || 0) + 1 <= Math.max(need * 3, B[m.k].use ? 8 : 4);
};
function deliver(m, i) { if (m.k === 'split') m.h = i; else m.inv[i] = (m.inv[i] || 0) + 1; }
function moveBands(dt) {
  const v = beltSpeed() * dt, n = R.order.length; if (!n) return;
  for (let j = 0, s = R.tick % n; j < n; j++) {   // jedes Mal woanders anfangen: So kommen an Einmündungen alle dran
    const l = R.order[(s + j) % n], q = l.q;
    for (let i = 0; i < q.length; i++) {
      const it = q[i];
      if (i) { it.p = Math.min(it.p + v, Math.max(it.p, q[i - 1].p - .5)); continue; }
      const last = l.to?.q[l.to.q.length - 1];
      it.p = Math.min(it.p + v, Math.max(it.p, l.to ? (last && last !== it ? Math.min(1.5, last.p + .5) : 1.5) : 1));
      if (it.p < 1) continue;
      if (l.m) { if (accepts(l.m, it.k)) { deliver(l.m, it.k); q.shift(); i--; } else it.p = 1; }
      else if (l.to && l.to !== l && (!last || last.p >= .5)) { q.shift(); it.p = Math.min(it.p - 1, last ? last.p - .5 : 1); it.f = l.d; l.to.q.push(it); i--; }
      else it.p = 1;
    }
  }
}
// Fertiges reihum auf alle Bänder legen, die vom Gebäude wegführen
function emit(m) {
  const n = m.outs.length;
  for (let j = 0; j < n; j++) { const o = m.outs[(j + (m.rr || 0)) % n]; if (roomAt(o.l)) { o.l.q.push({ k: makes(m), p: 0, f: o.d }); m.rr = ((m.rr || 0) + j + 1) % n; return true; } }
  return false;
}
const makes = m => m.k === 'lift' ? NODE[idx(m.x, m.y)].i : B[m.k].r.o;
const makeTime = m => B[m.k].r.t / (m.k === 'lift' ? NODE[idx(m.x, m.y)]?.r || 1 : 1) / 1.15 ** perk('akkord') / lvMul(m.k);
const perMin = m => 60 / makeTime(m);
// st: an (läuft), fehlt (Zutat m.miss fehlt), voll (Ware kommt nicht weg)
function work(m, dt) {
  if (m.k === 'split') {
    if (!m.h) return;
    // Ziele: wegführende Bänder und direkt angrenzende Gebäude, die die Ware brauchen
    const ls = m.f ? m.outs.filter(o => (m.h === m.f) === (o.d === m.side)) : m.outs, n = ls.length;
    for (let j = 0; j < n; j++) {
      const o = ls[(j + (m.rr || 0)) % n];
      if (o.l ? !roomAt(o.l) : !accepts(o.m, m.h)) continue;
      if (o.l) o.l.q.push({ k: m.h, p: 0, f: o.d }); else deliver(o.m, m.h);
      m.rr = ((m.rr || 0) + j + 1) % n; m.h = null; return;
    }
    return;
  }
  const r = B[m.k].r; if (!r) return;
  for (let n = 0; n < 4 && m.o > 0 && emit(m); n++) m.o--;
  if (!m.run) {
    m.miss = Object.keys(r.i).find(i => (m.inv[i] || 0) < r.i[i]);
    if (m.o >= 2) m.st = 'voll'; else if (m.miss) m.st = 'fehlt';
    else { for (const i in r.i) { m.inv[i] -= r.i[i]; tally(i, r.i[i], 'used'); } m.run = true; m.st = 'an'; }
  }
  if (m.run && (m.p += dt / makeTime(m)) >= 1) { m.p -= 1; m.o++; tally(makes(m), 1, 'made'); m.run = false; if (m.p > .5) m.p = 0; }
  if (!m.run && m.st !== 'an') m.p = 0;
  m.eff = (m.eff || 0) + ((m.st === 'an') - (m.eff || 0)) * dt / 12;
}

function erase(c, bandFirst) {
  const m = R.mach[c]; if (m) { sell(m); return true; }
  const lines = [['belt', R.belt[c] !== undefined], ['band', S.band[c] !== undefined]]; if (bandFirst) lines.reverse();
  for (const [k, there] of lines) if (there) { delete S[k][c]; if (k === 'band') delete S.tap[c]; rebuild(); return true; }
  const p = S.plan.find(p => overlap(p, { k: p.k === 'boss' ? 'boss' : 'slot', x: cx(c), y: cy(c) }));
  if (p) { S.plan.splice(S.plan.indexOf(p), 1); return true; }
  return false;
}
function buildPlan() {   // baut vom Bauplan, was bezahlbar ist, billigstes zuerst
  let n = 0;
  for (;;) {
    const p = S.plan.filter(p => unlocked(p.k) && canPlace(p.k, p.x, p.y)).sort((a, b) => cost(a.k) - cost(b.k))[0];
    if (!p || S.chips < cost(p.k)) return n;
    S.plan.splice(S.plan.indexOf(p), 1); const { k, x, y, ...opt } = p; build(k, x, y, opt); n++;
  }
}
function buyUp(k) {
  const c = upCost(k); if (!upOpen(k) || S.chips < c) return false;
  S.chips -= c; S.up[k] = up(k) + 1; rebuild(); return true;
}
function buyPerk(k) {
  const c = perkCost(k); if (perk(k) >= PERK[k].max || S.ruf < c) return false;
  S.ruf -= c; S.perk[k] = perk(k) + 1; if (k === 'start') S.chips += startCap(perk(k)) - startCap(perk(k) - 1); return true;   // Schwarzgeld gibt es sofort, nicht erst beim nächsten Neustart
}

// ———— Türsteher ————
const RULES = {
  leer:  ['Pleite oder lustlos', g => g.money < 1 || g.mood <= 0],
  geld:  ['Pleite',              g => g.money < 1],
  lust:  ['Schlecht gelaunt',    g => g.mood <= 2 && g.money >= 1],
  voll:  ['Will noch spielen',   g => g.money >= 1 && g.mood > 0],
  r0:    ['Laufkunden',          g => g.rank === 0],
  r1:    ['Spieler',             g => g.rank === 1],
  r2:    ['Stammgäste',          g => g.rank === 2],
  r3:    ['VIPs',                g => g.rank === 3],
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
  else if (r > .9 && S.stats.guests > 40) type = 'o';   // Rentner: nur Automaten, langweilen sich nie
  const rank = type === 'h' ? 1 : 0, w = wallet(type) * RANKX ** rank;
  return { id: ++R.id, type, rank, look: Math.floor(Math.random() * 6), money: w, wallet: w, mul: 1, paid: 0, share: 0, mood: moodMax(type), max: moodMax(type), drinks: 0, atm: 0, show: false, last: '', p: 0, c: door.in, fx: cx(door.in), fy: -.7, m: null, wait: 0, idle: 0, fresh: true, turn: 0 };
}
// Alles besetzt, aber jemand ist fertig und will genau hier zurück auf den Teppich: Platztausch
const swapFor = (m, c) => m.in.find(o => o.done && o.c === c);
const lacks = m => Object.keys(B[m.k].use || {}).find(i => (m.inv[i] || 0) < B[m.k].use[i]);
function wants(g, m) {
  const b = B[m.k];
  if ((m.in.length >= b.seats && !swapFor(m, g.c)) || g.lastM === m || lacks(m)) return 0;
  if (g.type === 'c') return b.stake ? 100 : 0;
  if (b.to) return g.rank === b.to - 1 && g.mood > 0 && g.money >= 1 ? 2000 : 0;
  if (m.k === 'atm') return g.money < 1 && g.mood > 0 && !g.atm ? 1000 : 0;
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
  g.m = best; g.t = g.t0 = playTime(best, g.type); g.done = false; g.sat = R.t; g.idle = 0;
  for (const i in B[best.k].use) { best.inv[i] -= B[best.k].use[i]; tally(i, B[best.k].use[i], 'used'); }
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
// Der Gast zahlt v, die Stufen von Tisch und Tresen machen daraus mehr Einnahmen
const pay = (g, v, k) => { g.money -= v; g.paid += v; g.share += v / g.wallet; if (g.money < 1) g.money = 0; return earn(v * lvMul(k) * g.mul); };
function settle(g) {
  const m = g.m, k = m.k, mid = { x: m.x + B[k].w / 2, y: m.y + B[k].h / 2 }, ev = (type, v) => R.ev.push({ type, v, ...mid, g, m }), price = 1.5 ** up('geld') * RANKX ** g.rank;
  g.done = true; g.lastM = m;
  if (g.type === 'c') { const v = Math.min(S.chips, stake(k, 'c') * 6 * bonus()); S.chips -= v; S.stats.stolen += v; g.mood--; if (v >= 1) ev('steal', v); return; }
  if (B[k].to) { g.rank = B[k].to; g.mul += lvMul(k) - 1; g.money *= RANKX; g.wallet *= RANKX; S.stats.rank[g.rank]++; m.got++; ev('rank', g.rank); }
  else if (k === 'atm') { g.atm++; const w = wallet(g.type) * RANKX ** g.rank; g.money += w; const v = earn(w * .1 * lvMul(k)); m.got += v; ev('atm', v); }
  else if (k === 'bar') { const e = pay(g, Math.min(g.money, 2 * price), k); g.drinks++; g.mood = Math.min(g.max, g.mood + 3); g.last = k; m.got += e; ev('drink', e); }
  else if (k === 'show') { const e = pay(g, Math.min(g.money, 6 * price), k); g.show = true; g.mood = g.max; g.last = k; m.got += e; ev('show', e); }
  else {
    const s = Math.min(g.money, stake(k, g.type, g.rank)), bored = g.last === k && g.type !== 'o';
    if (Math.random() < .07) { g.money += s; g.mood = Math.min(g.max, g.mood + 1); ev('win', s); }
    else { g.mood = Math.max(0, g.mood - (bored ? 2 : 1)); const e = pay(g, s, k); m.got += e; ev('pay', e); }
    g.last = k;
  }
}
function leave(g) {
  R.guests.splice(R.guests.indexOf(g), 1); R.occ[g.c] = null;
  if (g.type === 'c') return;
  const why = g.money < 1 ? 'broke' : g.mood <= 0 ? 'bored' : 'missed';
  S.stats.guests++; if (why === 'broke') { S.stats.broke++; if (g.type === 'h') S.stats.hrBroke++; }
  R.out.push([g.share, why, g.rank]); if (R.out.length > 60) R.out.shift();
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
  if (++g.idle >= 24) annoy(g);   // läuft nur rum: So lösen sich auch überfüllte Schleifen wieder auf
  g.turn = turnOf(g, n);
  return true;
}
function tick(dt) {
  R.t += dt; R.tick++;
  const v = speed();
  // Eingänge
  if (S.ms.boss || S.ms.karten) R.cheat -= dt;
  for (const d of R.doors) {
    R.spawn[d.p] = Math.min(1.5, (R.spawn[d.p] ?? .85) + rate() * dt);
    const ok = R.belt[d.in] !== undefined && !R.occ[d.in] && !(R.ret[d.in] > 0 && R.ent[d.in] === 'b');   // wer von der Kasse aufsteht, ist auch hier abwechselnd dran
    if (R.spawn[d.p] >= 1 && ok) { R.spawn[d.p] -= 1; R.jam[d.p] = 0; const g = newGuest(d); R.guests.push(g); R.occ[d.in] = g; R.ent[d.in] = 'b'; g.turn = turnOf(g, d.in); }
    else if (R.spawn[d.p] >= 1) R.jam[d.p] = (R.jam[d.p] || 0) + dt;
  }
  // Hinten: Maschinen und Bänder
  for (const m of S.b) if (B[m.k].back) work(m, dt);
  moveBands(dt);
  // Vorne: Tische
  R.ret = [];
  for (const m of S.b) for (const g of [...m.in]) {
    g.t -= dt;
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
  // Einmal pro Sekunde: Einnahmen über 30 s, Waren pro Minute geglättet
  if ((R.secT += dt) >= 1) {
    R.secT -= 1; R.sec.push(R.secAcc); R.secAcc = 0; if (R.sec.length > 30) R.sec.shift();
    S.cps = R.sec.reduce((a, b) => a + b, 0) / R.sec.length; if (R.sec.length > 20) S.stats.bestCps = Math.max(S.stats.bestCps, S.cps);
    for (const i in R.cnt) { const c = R.cnt[i], r = R.rate[i] ||= { made: 0, used: 0 }; for (const k in r) { r[k] += (c[k] * 60 - r[k]) / 20; c[k] = 0; } }
  }
  if (R.out.length >= 20) S.stats.bestOut = Math.max(S.stats.bestOut, yieldAvg());
  if (perk('trupp') && S.plan.length && R.tick % 20 === 0) buildPlan();
}

// ———— Ziele ————
const has = k => count(k) > 0, made = i => S.stats.made[i] || 0;
const GOALS = [
  ['Stell einen zweiten Automaten an den Teppich', () => count('slot') >= 2, 15],
  ['Bring deine Automaten auf Stufe 2', () => lv('slot') >= 2, 25],
  ['Schalte Roulette frei', () => S.ms.roul, 60],
  ['Stell einen Roulettetisch an den Teppich', () => has('roul'), 60],
  ['Automaten auf Stufe 10, dann verdoppeln sie sich', () => lv('slot') >= 10, 150],
  ['Schalte eigene Jetons frei', () => S.ms.jeton, 300],
  ['Kauf das Grundstück unter dem Saal', () => S.land[HOME + PC], 100],
  ['Tipp auf die Kunststoff-Luke und bau den Lastenaufzug', () => has('lift'), 200],
  ['Zieh ein Förderband vom Aufzug in eine Jetonpresse', () => made('jeton') >= 1, 300],
  ['Zieh ein Band von der Presse zu einer Kasse am Teppich', () => S.stats.rank[1] >= 1, 500],
  ['Mach 30 Gäste zu Spielern', () => S.stats.rank[1] >= 30, 1500],
  ['Schalte die Bar frei', () => S.ms.bar, 2000],
  ['Schenk 10 Drinks aus', () => (S.stats.used?.drink || 0) >= 10, 5000],
  ['Verdiene 300 pro Sekunde', () => R.sec.length > 15 && S.cps >= 300, 8000],
  ['Schalte Blackjack frei', () => S.ms.karten, 1e4],
  ['Bring Karten an einen Blackjacktisch', () => (S.stats.used?.karte || 0) >= 5, 2e4],
  ['Erwisch einen Falschspieler, den im Trenchcoat', () => S.stats.caught >= 1, 3e4],
  ['Verdiene 10 Tsd. pro Sekunde', () => R.sec.length > 15 && S.cps >= 1e4, 2e5],
  ['Schalte Goldjetons frei', () => S.ms.club, 5e5],
  ['Mach 25 Gäste zu Stammgästen', () => S.stats.rank[2] >= 25, 3e6],
  ['Besitze 6 Grundstücke', () => landCount() >= 6, 5e6],
  ['Schalte das VIP-Programm frei', () => S.ms.vip, 1e8],
  ['Setz alles auf Rot', () => S.stats.runs >= 1, 0],
  // Ab hier Ruf statt Chips, sonst überspringt die Belohnung den nächsten Durchlauf
  ['Mach 25 Gäste zu VIPs', () => S.stats.rank[3] >= 25, 0, 2],
  ['Öffne einen zweiten Eingang', () => R.doors.length >= 2, 0, 3],
  ['Verdiene 1 Mrd. pro Sekunde', () => S.cps >= 1e9, 0, 5],
  ['Kauf das ganze Viertel', () => landCount() >= LAND.length, 0, 20],
];
function bossWorks(m) { const c = idx(m.x, m.y), t = (S.belt[c] + m.side + 4) % 4, x = cx(c) + DX[t], y = cy(c) + DY[t]; return inRoom(x, y) && R.belt[idx(x, y)] !== undefined && R.belt[idx(x, y)] !== (t + 2) % 4; }
function checkGoal() {
  const g = GOALS[S.goal]; if (!g || !g[1]()) return null;
  S.goal++; S.chips += g[2]; S.run += g[2]; S.stats.earned += g[2]; S.ruf += g[3] || 0; S.rufAll += g[3] || 0; return g;
}

// ———— Alles auf Rot ————
const WHEEL_RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const KEEP = ['rule', 'side', 'f'];   // Einstellungen, die Bauplan und Spielstand mitnehmen
const pickM = (m, more = []) => Object.fromEntries(['k', 'x', 'y', ...KEEP, ...more].filter(i => m[i] !== undefined).map(i => [i, m[i]]));
function allIn(pick) {   // pick: 'r' oder 's'. Danach ist das Casino weg, Grundstücke, Freischaltungen, Teppich, Bänder und Bauplan bleiben.
  const num = Math.floor(Math.random() * 37), col = num === 0 ? 'g' : WHEEL_RED.includes(num) ? 'r' : 's';
  const base = rufGain(), gain = base * (col === 'g' ? 5 : col === pick ? 2 : 1);
  S.ruf += gain; S.rufAll += gain; S.stats.runs++; if (col === pick || col === 'g') S.stats.wins++;
  S.plan = [...S.b.map(m => pickM(m)), ...S.plan];
  S.b = []; S.up = {}; S.lv = {}; S.run = 0; S.cps = 0; S.chips = startCap(perk('start'));
  R = freshRuntime(); rebuild();
  return { num, col, gain, base, won: col === pick || col === 'g' };
}
const serialize = () => JSON.stringify({ ...S, last: Date.now(), b: S.b.map(m => pickM(m, ['got'])) });
function load(d) {
  const f = freshState(); S = (d.v | 0) < 3 ? f : Object.assign(f, d, { stats: Object.assign(f.stats, d.stats) });   // ältere Stände passen nicht zu diesen Regeln
  S.b = (S.b || []).filter(m => B[m.k]); S.plan = (S.plan || []).filter(m => B[m.k]); S.land[HOME] = 1;
  R = freshRuntime(); rebuild();
}
R = freshRuntime(); rebuild();
