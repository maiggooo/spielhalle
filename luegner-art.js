// Alle Zeichnungen für Lügner als SVG: Masken, Kartensymbole, Shotglas, Lampe, Flaschenregal.
// Verläufe liegen einmal zentral in DEFS, die Zeichnungen greifen per url(#…) darauf zu.
const ART = (() => {
const lin = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a !== undefined ? ` stop-opacity="${a}"` : ""}/>`).join("")}</linearGradient>`;
const rad = (id, stops, at = 'cx=".5" cy=".5" r=".5"') => lin(id, stops, at).replaceAll("linearGradient", "radialGradient");
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  ${lin("gold", [[0, "#FFF3C2"], [.35, "#EFC257"], [.68, "#9C6418"], [.85, "#D9A441"], [1, "#7A4A10"]])}
  ${lin("goldH", [[0, "#9C6418"], [.3, "#FFE9A6"], [.55, "#E0AC44"], [1, "#7A4A10"]], 'x1="0" y1="0" x2="1" y2="0"')}
  ${lin("bone", [[0, "#FFFAEC"], [.6, "#E6D6B4"], [1, "#B79E74"]])}
  ${lin("coat", [[0, "#4A2A2C"], [.25, "#231214"], [1, "#0A0506"]])}
  ${lin("leather", [[0, "#8A6140"], [.5, "#573821"], [1, "#23140B"]])}
  ${lin("black", [[0, "#5A4E5E"], [.35, "#26202B"], [1, "#0C090F"]])}
  ${lin("fox", [[0, "#FFB45E"], [.5, "#EE6A22"], [1, "#A8330F"]])}
  ${lin("red", [[0, "#FF5A4A"], [.5, "#C41B26"], [1, "#5E0713"]])}
  ${lin("wine", [[0, "#B3263A"], [.5, "#7A1022"], [1, "#3A0610"]])}
  ${lin("green", [[0, "#4FBF8B"], [.5, "#17734F"], [1, "#08341F"]])}
  ${lin("moon", [[0, "#F2F7FF"], [.55, "#A9BEDD"], [1, "#4E648C"]])}
  ${lin("porc", [[0, "#FFFFFF"], [.6, "#EFE6E4"], [1, "#B9A5A6"]])}
  ${lin("steel", [[0, "#FFFFFF"], [.5, "#9FB4C0"], [1, "#4B5F6E"]], 'x1="0" y1="0" x2="1" y2="0"')}
  ${lin("absinth", [[0, "#F0FFB0"], [.3, "#B4F24A"], [1, "#2E9A2A"]])}
  ${lin("glassSide", [[0, "#FFFFFF", .55], [.12, "#FFFFFF", .08], [.5, "#FFFFFF", .02], [.86, "#FFFFFF", .10], [1, "#FFFFFF", .5]], 'x1="0" y1="0" x2="1" y2="0"')}
  ${lin("shade", [[0, "#000", .55], [.28, "#000", 0], [.7, "#000", 0], [1, "#000", .62]], 'x1="0" y1="0" x2="1" y2="0"')}
  ${lin("under", [[0, "#FFE7B0", .34], [.3, "#FFE7B0", 0], [.62, "#000", 0], [1, "#120006", .7]])}
  ${rad("socket", [[0, "#000"], [.7, "#0A0204"], [1, "#2B0D10"]])}
  ${rad("petal", [[0, "#5E0713"], [.6, "#C41B2E"], [1, "#FF6B6B"]])}
</defs></svg>`;

/* ================= MASKEN (viewBox 0 -30 200 290) ================= */
const both = p => p + `<g transform="matrix(-1 0 0 1 200 0)">${p}</g>`;
// Licht von der Lampe oben, Schatten an den Rändern
const lit = d => `<path d="${d}" fill="url(#shade)"/><path d="${d}" fill="url(#under)"/>`;
const eyes = (hole, x, y, c, r = 5) => `<g class="eyes">${both(`<path d="${hole}" fill="url(#socket)"/><g class="pupil"><circle cx="${x}" cy="${y}" r="${r * 2.1}" fill="${c}" opacity=".28"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * .3}" cy="${y - r * .35}" r="${r * .32}" fill="#fff"/></g>`)}</g>`;
const bust = (trim, neck = "") => `<path d="M2 262C6 214 40 200 70 190L100 214L130 190C160 200 194 214 198 262Z" fill="url(#coat)"/>
  <path d="M70 190L100 262L56 262L44 214Z" fill="#170B0D"/><path d="M130 190L100 262L144 262L156 214Z" fill="#170B0D"/>
  <path d="M70 190L44 214L58 226L52 240L84 262L100 262Z" fill="url(#${trim})" opacity=".92"/><path d="M130 190L156 214L142 226L148 240L116 262L100 262Z" fill="url(#${trim})" opacity=".92"/>
  <path d="M4 250C10 214 42 201 70 190M196 250C190 214 158 201 130 190" stroke="#FFCF87" stroke-width="1.6" fill="none" opacity=".55"/>${neck}`;
const bow = c => `<path d="M100 214L74 202V230ZM100 214L126 202V230Z" fill="url(#${c})"/><rect x="93" y="206" width="14" height="17" rx="4" fill="url(#${c})" stroke="#0004"/>`;

const FACE = "M100 44C140 44 159 74 156 110C153 150 130 188 100 194C70 188 47 150 44 110C41 74 60 44 100 44Z";
const FOX = "M100 50C134 42 160 62 168 92C152 116 134 132 121 164C114 184 107 196 100 198C93 196 86 184 79 164C66 132 48 116 32 92C40 62 66 42 100 50Z";
const DEVIL = "M100 46C140 42 160 74 155 108C151 148 126 180 100 206C74 180 49 148 45 108C40 74 60 42 100 46Z";
const SKULL = "M100 38C148 38 164 74 157 108C154 126 145 132 143 146L140 178C136 196 118 200 100 200C82 200 64 196 60 178L57 146C55 132 46 126 43 108C36 74 52 38 100 38Z";
const CAT = "M100 54C132 48 158 70 160 106C160 148 132 184 100 188C68 184 40 148 40 106C42 70 68 48 100 54Z";
const HARE = "M100 52C134 52 154 78 152 110C150 152 126 186 100 190C74 186 50 152 48 110C46 78 66 52 100 52Z";

const MASKS = [
  { k: "fuchs", n: "Fuchs", c: "#FF8A3C", svg: bust("wine", bow("green"))
    + both(`<path d="M44 92L26 4L94 58Z" fill="url(#fox)"/><path d="M48 76L36 24L78 60Z" fill="#2A0D08"/><path d="M26 4L36 24L30 26Z" fill="#1A0705"/>`)
    + `<path d="${FOX}" fill="url(#fox)"/>` + both(`<path d="M32 92C58 98 80 114 90 142C94 160 98 176 100 198C93 196 86 184 79 164C66 132 48 116 32 92Z" fill="url(#bone)"/>`) + lit(FOX)
    + `<path d="M100 56L107 78L100 104L93 78Z" fill="url(#gold)"/>` + both(`<path d="M52 82Q72 70 90 88" stroke="#7E1D0C" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M62 128l-20 2M66 136l-18 7" stroke="#8A3A1A" stroke-width="2.4" stroke-linecap="round"/>`)
    + eyes("M56 98Q74 84 92 110Q72 116 56 98Z", 76, 101, "#FFD23E")
    + `<path d="M88 182Q100 174 112 182Q108 194 100 196Q92 194 88 182Z" fill="#120608"/><ellipse cx="96" cy="183" rx="4" ry="1.8" fill="#fff" opacity=".6"/>` },
  { k: "teufel", n: "Teufel", c: "#FF3B3B", svg: bust("red", bow("black"))
    + both(`<path d="M58 78C30 62 14 28 28 -14C38 18 60 34 88 48Z" fill="url(#goldH)"/><path d="M34 34C44 36 52 40 58 46M29 16C36 20 42 24 46 28M42 52C52 52 62 54 70 58" stroke="#5E380C" stroke-width="3" fill="none" stroke-linecap="round"/>`)
    + `<path d="${DEVIL}" fill="url(#red)"/>${lit(DEVIL)}` + both(`<path d="M50 84C66 82 84 92 96 110L92 92C80 76 64 70 52 72Z" fill="#33040B"/><path d="M60 132Q72 140 70 156" stroke="#5E0713" stroke-width="3" fill="none" stroke-linecap="round"/>`)
    + eyes("M56 100Q76 96 92 116Q72 122 56 100Z", 76, 108, "#FFE35A")
    + `<path d="M91 118L86 140Q100 150 114 140L109 118" fill="#8E0F1B"/><path d="M92 142q4 4 7 0M101 142q3 4 7 0" stroke="#2A0207" stroke-width="3" fill="none"/>
      <path d="M62 148Q100 170 138 148Q128 184 100 186Q72 184 62 148Z" fill="#1A0206"/><path d="M66 152Q100 172 134 152L128 164L121 160L115 170L107 164L100 173L93 164L85 170L79 160L72 164Z" fill="#FFF4DC"/><path d="M92 188L100 214L108 188Z" fill="#1A0409"/><path d="M100 54L108 66L100 80L92 66Z" fill="url(#gold)"/>` },
  { k: "pest", n: "Pestarzt", c: "#9BE564", svg: bust("black")
    + `<path d="M40 190C24 140 34 60 100 44C166 60 176 140 160 190L100 214Z" fill="#120C10"/><path d="${FACE}" fill="url(#leather)"/>${lit(FACE)}
      <path d="M78 112C82 164 90 210 100 226C110 210 118 164 122 112C112 102 88 102 78 112Z" fill="url(#leather)"/><path d="M78 112C82 164 90 210 100 226C96 180 95 140 97 106C88 106 82 108 78 112Z" fill="#fff" opacity=".12"/><path d="M122 112C118 164 110 210 100 226C106 180 107 140 104 105C112 106 118 108 122 112Z" fill="#000" opacity=".4"/>
      <path d="M100 108V214" stroke="#1E1008" stroke-width="2"/><path d="M94 122h12M94 136h12M95 150h10M96 164h8M97 178h6M98 192h4" stroke="#F0C98A" stroke-width="2" stroke-linecap="round"/>`
    + both(`<circle cx="69" cy="104" r="23" fill="url(#gold)"/><circle cx="69" cy="104" r="17" fill="#050806"/><path d="M50 104h-9M69 81v-6" stroke="#E0AC44" stroke-width="4"/>`)
    + eyes("M53 104a16 16 0 1 0 32 0a16 16 0 1 0 -32 0Z", 69, 105, "#A6F25C", 6) + both(`<path d="M58 94Q66 88 76 91" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/>`)
    + `<path d="M58 62C56 18 64 -4 100 -4C136 -4 144 18 142 62Z" fill="url(#black)"/><path d="M57 50Q100 64 143 50V64Q100 78 57 64Z" fill="url(#wine)"/><ellipse cx="100" cy="66" rx="88" ry="15" fill="#0E0A0F"/><ellipse cx="100" cy="62" rx="88" ry="14" fill="url(#black)"/><path d="M58 60C70 66 130 66 142 60L142 50Q100 64 58 50Z" fill="url(#wine)"/><rect x="90" y="48" width="20" height="17" rx="2" fill="none" stroke="url(#gold)" stroke-width="4"/>` },
  { k: "harlekin", n: "Harlekin", c: "#F2C14E", svg: bust("green", `<path d="M50 206L66 226L78 208L92 230L100 210L108 230L122 208L134 226L150 206L100 190Z" fill="url(#wine)"/><g fill="url(#gold)"><circle cx="66" cy="228" r="6"/><circle cx="92" cy="232" r="6"/><circle cx="108" cy="232" r="6"/><circle cx="134" cy="228" r="6"/></g>`)
    + `<path d="M46 98C10 92 -4 50 12 14C30 34 62 22 100 60Z" fill="url(#wine)"/><path d="M154 98C190 92 204 50 188 14C170 34 138 22 100 60Z" fill="url(#green)"/><path d="M62 70C62 26 84 -4 104 -22C108 10 140 30 138 70Z" fill="url(#gold)"/>
      <g fill="url(#gold)" stroke="#6B430F"><circle cx="12" cy="14" r="10"/><circle cx="188" cy="14" r="10"/><circle cx="104" cy="-19" r="10"/></g>
      <path d="${FACE}" fill="url(#bone)"/><path d="M100 44C140 44 159 74 156 110C153 150 130 188 100 194Z" fill="url(#black)"/>${lit(FACE)}<path d="M44 86Q100 46 156 86L154 72Q100 32 46 72Z" fill="url(#gold)"/>
      <path d="M72 76L86 106L72 140L58 106Z" fill="url(#wine)"/><path d="M128 76L142 106L128 140L114 106Z" fill="url(#gold)"/>`
    + eyes("M56 106Q72 92 88 106Q72 118 56 106Z", 72, 106, "#FFF6D8")
    + `<path d="M94 116Q90 138 100 142Q110 138 106 116" fill="#0003"/><path d="M62 150Q78 160 100 158Q124 156 142 140Q132 178 100 178Q74 176 62 150Z" fill="#7A1022"/><path d="M68 155Q100 168 136 147Q120 164 100 166Q80 166 68 155Z" fill="#FFF8E6"/>
      <path d="M58 142q-5 9 0 12q6 -3 0 -12Z" fill="#5AD0FF"/>` },
  { k: "schaedel", n: "Schädel", c: "#F5E6C4", svg: bust("black", bow("wine"))
    + `<path d="${SKULL}" fill="url(#bone)"/>${lit(SKULL)}`
    + both(`<path d="M46 106a25 25 0 1 1 50 0a25 23 0 1 1 -50 0Z" fill="#8E1622"/><g fill="none" stroke="url(#gold)" stroke-width="3"><path d="M44 106a27 27 0 1 1 54 0a27 25 0 1 1 -54 0Z" stroke-dasharray="3 5"/></g><path d="M56 146q8 6 6 18M64 172l-6 6" stroke="#8C744C" stroke-width="2.4" fill="none" stroke-linecap="round"/>`)
    + eyes("M50 106a21 21 0 1 1 42 0a21 19 0 1 1 -42 0Z", 71, 107, "#FF5136", 6)
    + `<path d="M100 122C94 130 88 140 92 146Q97 148 100 141Q103 148 108 146C112 140 106 130 100 122Z" fill="#1A0A08"/>
      <path d="M66 162Q100 172 134 162V184Q100 196 66 184Z" fill="#2A1510"/><g fill="#FFF7E2" stroke="#A98F63"><rect x="69" y="163" width="10" height="11" rx="3"/><rect x="80" y="165" width="11" height="12" rx="3"/><rect x="92" y="166" width="11" height="12" rx="3"/><rect x="104" y="165" width="11" height="12" rx="3"/><rect x="116" y="163" width="11" height="11" rx="3" fill="url(#gold)"/><rect x="71" y="177" width="10" height="9" rx="3"/><rect x="82" y="179" width="11" height="10" rx="3"/><rect x="94" y="180" width="11" height="10" rx="3"/><rect x="106" y="179" width="11" height="10" rx="3"/><rect x="118" y="177" width="9" height="9" rx="3"/></g>
      <path d="M100 74q-8 -8 0 -16q8 8 0 16M86 78q-3 -10 8 -12M114 78q3 -10 -8 -12" fill="none" stroke="#8E1622" stroke-width="3" stroke-linecap="round"/>
      <path d="M52 56C50 10 52 -10 56 -24Q100 -34 144 -24C148 -10 150 10 148 56Z" fill="url(#black)"/><path d="M52 34Q100 48 148 34V56Q100 70 52 56Z" fill="url(#wine)"/><ellipse cx="100" cy="56" rx="78" ry="12" fill="url(#black)"/><path d="M52 52Q100 66 148 52V40Q100 54 52 40Z" fill="url(#wine)"/><path d="M122 48q10 -26 30 -36q-6 24 -24 38Z" fill="url(#fox)"/>` },
  { k: "katze", n: "Katze", c: "#6BF0A8", svg: bust("gold")
    + both(`<path d="M46 98L34 14L94 60Z" fill="url(#black)"/><path d="M50 78L44 34L78 62Z" fill="#7A2B3E"/>`)
    + `<path d="${CAT}" fill="url(#black)"/>${lit(CAT)}<g fill="none" stroke="url(#gold)" stroke-width="3" stroke-linecap="round"><path d="M100 60V86M100 60q-14 4 -18 18M100 60q14 4 18 18"/></g>`
    + both(`<path d="M46 122Q60 130 74 128M52 138Q64 142 76 136" stroke="url(#gold)" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M70 146L18 136M70 152L16 156M72 158L24 174" stroke="#FFF" stroke-width="1.4" opacity=".75"/>`)
    + `<g class="eyes">${both(`<path d="M50 108Q70 84 92 114Q70 126 50 108Z" fill="#0A2016"/><path d="M53 108Q70 88 89 113Q70 122 53 108Z" fill="#59E38F"/><path d="M53 108Q70 88 89 113Q80 98 68 98Q58 99 53 108Z" fill="#0F5C38" opacity=".7"/><g class="pupil"><ellipse cx="71" cy="107" rx="4" ry="11" fill="#04100A"/><circle cx="68" cy="102" r="2.4" fill="#fff"/></g>`)}</g>
      <path d="M90 138Q100 134 110 138Q106 148 100 150Q94 148 90 138Z" fill="#FF8FA5"/><path d="M100 150V158M100 158Q88 170 78 160M100 158Q112 170 122 160" stroke="#E0AC44" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M88 164l4 11l4 -9ZM112 164l-4 11l-4 -9Z" fill="#fff"/>` },
  { k: "mond", n: "Mond", c: "#9CC7FF", svg: bust("moon")
    + `<path d="M28 196C2 120 30 10 100 2C170 10 198 120 172 196L100 216Z" fill="#141C38"/><path d="M28 196C2 120 30 10 100 2C170 10 198 120 172 196" fill="none" stroke="url(#gold)" stroke-width="3"/>
      <g fill="#FFE9A6"><path d="M40 70l2 6l6 2l-6 2l-2 6l-2 -6l-6 -2l6 -2Z"/><path d="M160 60l2 6l6 2l-6 2l-2 6l-2 -6l-6 -2l6 -2Z"/><path d="M100 10l3 8l8 3l-8 3l-3 8l-3 -8l-8 -3l8 -3Z"/><circle cx="60" cy="38" r="2"/><circle cx="142" cy="34" r="2"/><circle cx="32" cy="116" r="2"/><circle cx="169" cy="110" r="2"/></g>
      <circle cx="100" cy="116" r="72" fill="url(#moon)"/><path d="M100 44A72 72 0 0 1 100 188A98 98 0 0 0 100 44Z" fill="#20305A" opacity=".82"/><circle cx="100" cy="116" r="72" fill="url(#under)"/>
      <g fill="#7E93B8" opacity=".5"><circle cx="60" cy="150" r="9"/><circle cx="76" cy="168" r="5"/><circle cx="52" cy="84" r="6"/><circle cx="82" cy="64" r="8"/></g>`
    + eyes("M56 110Q74 96 90 110Q74 124 56 110Z", 74, 110, "#CDE6FF") + both(`<path d="M52 104Q74 86 94 104" stroke="#2B3C66" stroke-width="4" fill="none" stroke-linecap="round"/>`)
    + `<path d="M100 112Q90 136 100 142Q106 142 108 138" stroke="#3C4F7C" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M72 156Q100 176 130 152" stroke="#2B3C66" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M58 128v14" stroke="#5AD0FF" stroke-width="5" stroke-linecap="round"/>` },
  { k: "hase", n: "Hase", c: "#FFB7C5", svg: bust("wine", bow("gold"))
    + `<path d="M56 76C30 40 34 -22 54 -27C76 -24 90 20 88 64Z" fill="url(#porc)"/><path d="M60 62C46 34 46 -8 55 -14C68 -8 78 26 78 58Z" fill="#F08CA0"/><path d="M112 64C112 40 120 14 140 -2C162 -10 186 12 190 40C176 34 160 36 148 76Z" fill="url(#porc)"/><path d="M122 60C122 42 130 22 144 10C158 8 170 16 176 28C160 28 148 40 140 66Z" fill="#F08CA0"/><path d="M140 -2C162 -10 186 12 190 40C178 20 160 10 140 -2Z" fill="#0002"/>
      <path d="${HARE}" fill="url(#porc)"/>${lit(HARE)}<path d="M136 58l-10 16l8 10l-12 14M134 84l12 6M126 74l-12 -4" stroke="#6E4A50" stroke-width="2" fill="none"/>`
    + both(`<circle cx="66" cy="138" r="13" fill="#F08CA0" opacity=".5"/>`) + eyes("M56 108a16 18 0 1 1 32 0a16 18 0 1 1 -32 0Z", 72, 109, "#FF3355", 7)
    + `<path d="M91 134Q100 129 109 134Q105 143 100 145Q95 143 91 134Z" fill="#E2516C"/><path d="M100 145V152M100 152Q88 162 80 154M100 152Q112 162 120 154" stroke="#6E4A50" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M91 158h8.500v15h-8.500ZM100.5 158h8.500v15h-8.500Z" fill="#fff" stroke="#B9A5A6"/>` }
];
const byKey = Object.fromEntries(MASKS.map(m => [m.k, m]));
const mask = k => `<svg class="mask" viewBox="0 -30 200 290" style="--eye:${byKey[k]?.c || "#fff"}" aria-hidden="true">${(byKey[k] || MASKS[0]).svg}</svg>`;

/* ================= KARTEN ================= */
const petals = (n, r, w, h, o) => Array.from({ length: n }, (_, i) => `<ellipse cx="50" cy="${44 - r}" rx="${w}" ry="${h}" transform="rotate(${i * 360 / n + o} 50 44)" fill="url(#petal)" stroke="#4A0410" stroke-width="1.2"/>`).join("");
const EMBLEM = {
  K: `<path d="M18 66L10 30Q22 42 32 46Q42 34 50 12Q58 34 68 46Q78 42 90 30L82 66Z" fill="url(#gold)" stroke="#6B430F" stroke-width="1.5"/><path d="M50 12Q46 40 32 46Q22 42 10 30L18 66H50Z" fill="#fff" opacity=".16"/><path d="M18 66H82L80 82Q50 90 20 82Z" fill="url(#goldH)" stroke="#6B430F" stroke-width="1.5"/>
    <circle cx="10" cy="28" r="5" fill="url(#gold)" stroke="#6B430F"/><circle cx="90" cy="28" r="5" fill="url(#gold)" stroke="#6B430F"/><circle cx="50" cy="10" r="6" fill="url(#red)" stroke="#6B430F"/><path d="M50 44l8 10l-8 10l-8 -10Z" fill="url(#red)" stroke="#4A0410"/><circle cx="30" cy="57" r="4" fill="url(#green)"/><circle cx="70" cy="57" r="4" fill="url(#green)"/><g fill="#FFF8E6"><circle cx="28" cy="76" r="3"/><circle cx="39" cy="78" r="3"/><circle cx="50" cy="78.5" r="3"/><circle cx="61" cy="78" r="3"/><circle cx="72" cy="76" r="3"/></g>`,
  R: `<path d="M50 60Q54 80 46 98" stroke="#17734F" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M50 82Q66 66 84 74Q74 92 50 86ZM49 90Q34 74 18 82Q26 98 48 93Z" fill="url(#green)" stroke="#08341F"/>${petals(5, 20, 17, 15, 36)}${petals(5, 12, 14, 13, 0)}${petals(4, 6, 10, 9, 45)}<path d="M50 38c5 0 7 5 4 8s-9 1 -9 -4s6 -9 11 -7s8 9 4 13" stroke="#FF9A9A" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  D: `<g transform="rotate(38 50 50)"><path d="M50 100L41 82L43 38H57L59 82Z" fill="url(#steel)" stroke="#2C3B46" stroke-width="1.5"/><path d="M50 100L41 82L43 38H50Z" fill="#fff" opacity=".35"/><path d="M50 44V88" stroke="#4B5F6E" stroke-width="2"/><path d="M24 30Q50 42 76 30Q80 40 70 42Q50 46 30 42Q20 40 24 30Z" fill="url(#gold)" stroke="#6B430F" stroke-width="1.5"/><rect x="44" y="8" width="12" height="26" rx="3" fill="url(#wine)" stroke="#2A0207"/><path d="M44 14l12 5M44 21l12 5M44 28l12 4" stroke="#E0AC44" stroke-width="2"/><circle cx="50" cy="4" r="8" fill="url(#gold)" stroke="#6B430F"/><circle cx="50" cy="4" r="4" fill="url(#green)"/><circle cx="50" cy="38" r="4" fill="url(#red)"/></g>`,
  J: `<svg x="8" y="2" width="84" height="96" viewBox="-6 -34 212 236">${byKey.harlekin.svg.slice(byKey.harlekin.svg.indexOf('<path d="M46 98C10'))}</svg>`
};
const NAMES = { K: ["Krone", "Kronen"], R: ["Rose", "Rosen"], D: ["Dolch", "Dolche"], J: ["Joker", "Joker"] };
const LOGO = "M7 14C22 6 42 6 57 14C61 34 52 54 32 60C12 54 3 34 7 14ZM15 25C16 33 27 34 29 27C26 20 19 20 15 25ZM49 25C45 20 38 20 35 27C37 34 48 33 49 25ZM17 40C26 45 40 44 49 36C45 50 23 54 17 40Z";
const emblem = c => `<svg class="emblem" viewBox="0 0 100 100" aria-hidden="true">${EMBLEM[c]}</svg>`;
const front = c => `<div class="face front f-${c}"><i>${emblem(c)}</i>${emblem(c)}<i>${emblem(c)}</i></div>`;
const BACK = `<div class="face rear"><svg viewBox="0 0 64 64" aria-hidden="true"><path fill="url(#gold)" fill-rule="evenodd" d="${LOGO}"/></svg></div>`;
const card = (c, open) => `<div class="card${open ? " open" : ""}"${c ? ` data-c="${c}"` : ""}><div class="turn">${BACK}${c ? front(c) : ""}</div></div>`;

/* ================= SHOTGLAS ================= */
let gid = 0;
function glass() {
  const id = "gl" + gid++;
  return `<svg class="shot" viewBox="0 0 100 130" aria-hidden="true"><clipPath id="${id}"><path d="M17 14L26 98Q50 104 74 98L83 14Z"/></clipPath>
    <ellipse cx="50" cy="122" rx="36" ry="6" fill="#000" opacity=".5"/>
    <path d="M12 6L23 116Q50 126 77 116L88 6Z" fill="#CFE9FF" opacity=".10"/>
    <g clip-path="url(#${id})"><g class="liquid"><rect x="0" y="34" width="100" height="80" fill="url(#absinth)"/><ellipse cx="50" cy="34" rx="33" ry="5.5" fill="#F4FFC4"/><g class="bubbles" fill="#F4FFC4" opacity=".8"><circle cx="38" cy="82" r="2"/><circle cx="58" cy="70" r="1.5"/><circle cx="49" cy="92" r="1.7"/><circle cx="64" cy="88" r="1.2"/></g></g></g>
    <path d="M12 6L23 116Q50 126 77 116L88 6Z" fill="url(#glassSide)"/><path d="M26 100L27 112Q50 121 73 112L74 100Q50 106 26 100Z" fill="#fff" opacity=".28"/>
    <path d="M22 16L30 88" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/><path d="M78 20L73 70" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".5"/>
    <ellipse cx="50" cy="7" rx="38" ry="5.5" fill="none" stroke="#fff" stroke-width="2" opacity=".75"/></svg>`;
}

/* ================= BAR ================= */
const LAMP = `<svg class="lamp" viewBox="0 0 260 200" aria-hidden="true"><path d="M130 0V74" stroke="#0A0506" stroke-width="5"/><path d="M130 0V74" stroke="#E0AC44" stroke-width="1.5"/><rect x="116" y="66" width="28" height="22" rx="5" fill="url(#gold)"/>
  <path d="M96 86H164C196 104 228 136 236 164H24C32 136 64 104 96 86Z" fill="url(#green)"/><path d="M96 86H112C84 108 60 136 54 164H24C32 136 64 104 96 86Z" fill="#fff" opacity=".18"/><rect x="18" y="160" width="224" height="9" rx="4.5" fill="url(#gold)"/>
  <ellipse cx="130" cy="170" rx="96" ry="9" fill="#FFF3C4"/><ellipse cx="130" cy="176" rx="34" ry="15" fill="#FFFBE8"/></svg>`;
function shelf() {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tint = ["#7A3A10", "#2D6B3A", "#8E1622", "#C98A2B", "#3A5A3A", "#5A1E10", "#B8601C", "#244B52"];
  const row = (y, h) => {
    let x = -10, out = "";
    while (x < 1210) {
      const w = 26 + rnd() * 26, bh = h * (.55 + rnd() * .4), t = y - bh, m = x + w / 2, nw = 5 + rnd() * 4, sh = bh * (.3 + rnd() * .15), c = tint[Math.floor(rnd() * tint.length)];
      out += `<path d="M${x} ${y}V${t + sh + 12}Q${x} ${t + sh} ${m - nw} ${t + sh * .7}V${t}H${m + nw}V${t + sh * .7}Q${x + w} ${t + sh} ${x + w} ${t + sh + 12}V${y}Z" fill="${c}" opacity="${.55 + rnd() * .4}"/><rect x="${x + w * .16}" y="${t + sh + 14}" width="${w * .12}" height="${bh * .45}" rx="2" fill="#FFE9B0" opacity=".5"/><rect x="${x + 2}" y="${y - bh * .38}" width="${w - 4}" height="${bh * .2}" fill="#E9D6A8" opacity="${rnd() * .5}"/><rect x="${m - nw - 1}" y="${t - 5}" width="${nw * 2 + 2}" height="8" rx="2" fill="#1A0D08"/>`;
      x += w + 5 + rnd() * 12;
    }
    return out + `<rect x="0" y="${y}" width="1200" height="12" fill="#2A140C"/><rect x="0" y="${y}" width="1200" height="2.5" fill="#C98A3A" opacity=".7"/>`;
  };
  return `<svg class="shelf" viewBox="0 0 1200 460" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><rect width="1200" height="460" fill="#1C0B09"/>
    <defs>${rad("backlight", [[0, "#FFB24A", .95], [.5, "#B4501C", .4], [1, "#3A1008", 0]])}</defs><g fill="url(#backlight)"><ellipse cx="200" cy="120" rx="240" ry="120"/><ellipse cx="600" cy="120" rx="260" ry="130"/><ellipse cx="1000" cy="120" rx="240" ry="120"/><ellipse cx="380" cy="290" rx="260" ry="110"/><ellipse cx="840" cy="290" rx="260" ry="110"/></g>${row(170, 130)}${row(330, 130)}</svg>`;
}
return { DEFS, MASKS, byKey, mask, emblem, card, front, glass, LAMP, shelf, LOGO, NAMES };
})();
