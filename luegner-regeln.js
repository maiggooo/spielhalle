// Spielregeln von Lügner ohne Anzeige. Jede Funktion ändert den Spielstand s und läuft in einer Firebase-Transaktion.
// Gibt eine Funktion false zurück, war der Zug nicht erlaubt und nichts wird gespeichert.
// ponytail: Handkarten stehen offen im Raumzustand, wie bei Wizard. Wer in den Entwicklertools schnüffelt, kann schummeln.
const REGELN = (() => {
const MIN = 2, MAX = 8, HAND = 5, GLASSES = 6;
const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Firebase speichert keine leeren Listen und Objekte, hier kommen sie zurück
function norm(s) {
  for (const k of ["names", "mask", "alive", "hands", "used", "stats"]) s[k] ||= {};
  s.order ||= [];
  s.settings ||= { limit: 60 };
  for (const id of s.order) { s.hands[id] ||= []; s.used[id] ||= []; s.stats[id] ||= { lies: 0, good: 0, bad: 0 }; }
  return s;
}
const alive = s => s.order.filter(id => s.alive[id]);
const left = (s, id) => GLASSES - s.used[id].length;
function nextFrom(s, id, ok = () => true) {
  const n = s.order.length, i = s.order.indexOf(id);
  for (let k = 1; k <= n; k++) { const x = s.order[(i + k) % n]; if (s.alive[x] && ok(x)) return x; }
  return null;
}
const isLie = (s, cards) => cards.some(c => c !== s.table && c !== "J");
// Alle anderen sind ihre Karten los: Wer übrig bleibt, muss zweifeln
const mustCall = s => !!s.last && alive(s).every(id => id === s.turn || !s.hands[id].length);

function deal(s, first) {
  const ids = alive(s), sets = ids.length > 4 ? 2 : 1;
  const deck = mix([..."KKKKKKRRRRRRDDDDDDJJ".repeat(sets)]);
  s.hands = {};
  s.order.forEach(id => s.hands[id] = s.alive[id] ? deck.splice(0, HAND) : []);
  Object.assign(s, { phase: "play", round: (s.round || 0) + 1, table: "KRD"[Math.floor(Math.random() * 3)], turn: first, last: null, plays: 0, pile: 0, call: null, drink: null });
}

function start(s, players) { // players: [{ id, name, mask }]
  if (s.phase !== "lobby" || players.length < MIN) return false;
  players = players.slice(0, MAX);
  Object.assign(s, { order: mix(players.map(p => p.id)), names: {}, mask: {}, alive: {}, used: {}, stats: {}, hands: {}, round: 0, winner: null });
  players.forEach(p => { s.names[p.id] = p.name; s.mask[p.id] = p.mask; s.alive[p.id] = true; });
  norm(s);
  deal(s, s.order[0]);
}

function play(s, id, idx) {
  const hand = s.hands[id];
  idx = [...new Set(idx)].filter(i => i >= 0 && i < hand?.length);
  if (s.phase !== "play" || s.turn !== id || mustCall(s) || idx.length < 1 || idx.length > 3) return false;
  const cards = idx.map(i => hand[i]);
  s.hands[id] = hand.filter((_, i) => !idx.includes(i));
  s.plays++; s.pile += cards.length;
  s.last = { by: id, cards, n: s.plays };
  if (isLie(s, cards)) s.stats[id].lies++;
  s.turn = nextFrom(s, id, x => x !== id && s.hands[x].length);
}

function call(s, id) {
  if (s.phase !== "play" || s.turn !== id || !s.last) return false;
  const lie = isLie(s, s.last.cards);
  s.stats[id][lie ? "good" : "bad"]++;
  s.call = { by: id, who: s.last.by, lie, drinker: lie ? s.last.by : id };
  s.phase = "reveal";
}

function pick(s, id, glass, luck = Math.random()) {
  if (s.phase !== "reveal" || s.call.drinker !== id || s.used[id].includes(glass) || !(glass >= 0 && glass < GLASSES)) return false;
  const dead = luck < 1 / left(s, id);
  s.used[id].push(glass);
  s.drink = { id, glass, dead };
  s.phase = "drunk";
  if (dead) { s.alive[id] = false; s.hands[id] = []; }
  if (alive(s).length === 1) s.winner = alive(s)[0];
}

function next(s) {
  if (s.phase !== "drunk") return false;
  if (s.winner) { s.phase = "end"; return; }
  deal(s, s.alive[s.drink.id] ? s.drink.id : nextFrom(s, s.drink.id));
}

// Wer die Bar verlässt, ist raus. Die Runde wird neu ausgeteilt, damit niemand auf ihn wartet.
function quit(s, id) {
  if (!s.alive[id] || ["lobby", "end"].includes(s.phase)) return false;
  s.alive[id] = false; s.hands[id] = [];
  const rest = alive(s);
  if (rest.length <= 1) { s.winner = rest[0] || null; s.phase = "end"; }
  else deal(s, nextFrom(s, id));
}

// Zeit abgelaufen oder Handy weg: ein zufälliger Zug
function auto(s) {
  if (s.phase === "play") return mustCall(s) ? call(s, s.turn) : play(s, s.turn, [Math.floor(Math.random() * s.hands[s.turn].length)]);
  if (s.phase === "reveal") { const id = s.call.drinker; return pick(s, id, mix([...Array(GLASSES).keys()].filter(i => !s.used[id].includes(i)))[0]); }
  return next(s);
}
return { MIN, MAX, GLASSES, norm, alive, left, mustCall, isLie, nextFrom, start, deal, play, call, pick, next, quit, auto };
})();
