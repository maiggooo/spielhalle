// Kleiner QR-Code-Generator, läuft ohne Netz und ohne fremden Dienst.
// qr("https://…") gibt eine Matrix aus true/false zurück (ohne Rand). Byte-Modus, Fehlerkorrektur M.
// ponytail: nur Version 1 bis 6, also bis 106 Zeichen. Für einen Raum-Link reicht das.
function qr(text) {
  const data = [...new TextEncoder().encode(text)], len = data.length;
  const RAW = [0, 26, 44, 70, 100, 134, 172], ECC = [0, 10, 16, 26, 18, 24, 16], BLOCKS = [0, 1, 1, 1, 2, 2, 4];
  const room = v => RAW[v] - ECC[v] * BLOCKS[v];
  let v = 1;
  while (v <= 6 && room(v) < len + 2) v++;
  if (v > 6) throw new Error("Text zu lang für den QR-Code");

  // Daten: Kennung 0100, Länge, Bytes, Ende 0000, dann auffüllen
  const nib = [4, len >> 4, len & 15, ...data.flatMap(b => [b >> 4, b & 15]), 0];
  const words = [];
  for (let i = 0; i < nib.length; i += 2) words.push(nib[i] << 4 | nib[i + 1]);
  for (let pad = 0xEC; words.length < room(v); pad ^= 0xEC ^ 0x11) words.push(pad);

  // Fehlerkorrektur (Reed-Solomon über GF(256))
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1, a = a << 1 ^ (a & 128 ? 0x11D : 0)) if (b & 1) r ^= a; return r; };
  let gen = [1];
  for (let i = 0, root = 1; i < ECC[v]; i++, root = mul(root, 2)) {
    const next = [...gen, 0];
    gen.forEach((g, k) => next[k + 1] ^= mul(g, root));
    gen = next;
  }
  const size = room(v) / BLOCKS[v], blocks = [];
  for (let b = 0; b < BLOCKS[v]; b++) {
    const d = words.slice(b * size, (b + 1) * size), rem = [...d, ...Array(ECC[v]).fill(0)];
    for (let i = 0; i < size; i++) { const f = rem[i]; if (f) gen.forEach((g, k) => rem[i + k] ^= mul(g, f)); }
    blocks.push({ d, e: rem.slice(size) });
  }
  const all = [];
  for (const part of ["d", "e"]) for (let i = 0; i < blocks[0][part].length; i++) for (const b of blocks) all.push(b[part][i]);

  // Feste Muster
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(false)), fix = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!on; fix[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  if (v > 1) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(n - 7 + x, n - 7 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  const format = mask => {
    let r = mask; // Stufe M hat die Kennung 00
    for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537;
    const bits = (mask << 10 | r) ^ 0x5412, on = i => bits >> i & 1;
    for (let i = 0; i < 6; i++) set(8, i, on(i));
    set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, on(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, on(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, on(i));
    set(8, n - 8, true);
  };
  format(0);

  // Daten im Zickzack von rechts unten
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - k : k;
      if (!fix[y][x] && i < all.length * 8) { m[y][x] = !!(all[i >> 3] >> 7 - (i & 7) & 1); i++; }
    }
  }

  // Maske mit den wenigsten langen Reihen und Klötzen
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2,
    (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  const flip = k => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fix[y][x] && MASK[k](x, y) === 0) m[y][x] = !m[y][x]; };
  const score = () => {
    let p = 0;
    for (let a = 0; a < n; a++) for (const at of [b => m[a][b], b => m[b][a]])
      for (let b = 1, run = 1; b < n; b++) { run = at(b) === at(b - 1) ? run + 1 : 1; if (run === 5) p += 3; else if (run > 5) p++; }
    for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) if (m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
    return p;
  };
  let best = 0, low = Infinity;
  for (let k = 0; k < 8; k++) { flip(k); format(k); const p = score(); if (p < low) { low = p; best = k; } flip(k); }
  flip(best); format(best);
  return m;
}

// Fertiges Bild zum Einsetzen: dunkel auf weiß mit Rand, damit Kameras es auch auf dunklen Seiten erkennen
function qrBild(link) {
  const m = qr(link), n = m.length + 8;
  const d = m.flatMap((row, y) => row.flatMap((on, x) => on ? [`M${x + 4} ${y + 4}h1v1h-1z`] : [])).join("");
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR-Code zum Beitreten"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#111" shape-rendering="crispEdges"/></svg>`;
}
