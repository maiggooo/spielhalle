// Gemeinsames für Metes Corner: Geldbeutel, Kater Mete und alle Slot-Symbole als SVG.
// Synchron am Anfang vom <body> laden.

// Ein Geldbeutel für alle Automaten: derselbe Speicher wie der MAIKUR auf der Startseite (Cent)
const wallet = {
  get() { try { const v = localStorage.getItem('maikur'); if (v !== null && +v >= 0) return Math.round(+v); } catch {} return 4000; },
  set(c) { try { localStorage.setItem('maikur', Math.round(c)); } catch {} },
};
const euro = c => (c / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

const OUT = '#150C1F'; // dicke Umrisslinie
const letter = (id, ch, top, dark) => `<symbol id="s${id}" viewBox="0 0 100 100">
  <g font-family="'Lilita One', Impact, sans-serif" font-size="86" text-anchor="middle" stroke="${OUT}" stroke-width="13" stroke-linejoin="round" paint-order="stroke">
    <text x="50" y="84" fill="${dark}">${ch}</text><text x="50" y="78" fill="${top}">${ch}</text></g></symbol>`;

// Katzenkopf mit Fes, Mitte 130/98. Wird für Mete, das Wild, den Geist und die Leben benutzt.
const catHead = `
  <g stroke="${OUT}" stroke-width="6" stroke-linejoin="round">
    <path class="ear l" d="M60 84L46 12l60 30z" fill="#3D2E54"/><path class="ear r" d="M200 84l14-72-60 30z" fill="#3D2E54"/>
    <path d="M63 60l-7-30 27 14zM197 60l7-30-27 14z" fill="#FF8FB1" stroke="none"/>
    <path d="M130 32c52 0 84 30 84 68 0 42-38 64-84 64s-84-22-84-64c0-38 32-68 84-68z" fill="#3D2E54"/>
    <path d="M52 112c8 32 40 46 78 46s70-14 78-46c2 36-34 52-78 52s-80-16-78-52z" fill="#2A1F3D" stroke="none"/>
    <ellipse cx="130" cy="126" rx="44" ry="28" fill="#6A5785" stroke="none"/>
  </g>
  <g class="eyes"><ellipse cx="96" cy="92" rx="20" ry="18" fill="#FFE45C" stroke="${OUT}" stroke-width="5"/><ellipse cx="164" cy="92" rx="20" ry="18" fill="#FFE45C" stroke="${OUT}" stroke-width="5"/>
    <ellipse class="pupil" cx="96" cy="92" rx="5" ry="15" fill="${OUT}"/><ellipse class="pupil" cx="164" cy="92" rx="5" ry="15" fill="${OUT}"/></g>
  <path d="M122 106h16l-8 10z" fill="#FF8FB1" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M94 122c12 6 60 6 72 0-4 22-18 30-36 30s-32-8-36-30z" fill="#fff" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M112 126v21M130 127v24M148 126v21" stroke="${OUT}" stroke-width="3"/><path d="M148 126.500c6-.5 12-2 16-3.5-3 13-8 20-16 23.500z" fill="#FFC531" stroke="${OUT}" stroke-width="3"/>
  <path d="M60 118l-34-8M60 128l-34 4M200 118l34-8M200 128l34 4" stroke="#C9B8E0" stroke-width="3.5" stroke-linecap="round"/>
  <g class="shades" stroke="${OUT}" stroke-width="6" stroke-linejoin="round">
    <path d="M62 76h60c2 0 4 2 4 4 0 22-10 34-30 34S64 104 60 80c0-2 0-4 2-4zM138 76h60c2 0 2 2 2 4-4 24-16 34-36 34s-30-12-30-34c0-2 2-4 4-4z" fill="#FFC531"/>
    <path d="M70 83h46c-1 15-8 23-20 23-14 0-23-8-26-23zM144 83h46c-3 15-12 23-26 23-12 0-19-8-20-23z" fill="#1B1030" stroke="none"/>
    <path d="M76 87h12l-8 11zM150 87h12l-8 11z" fill="#fff" opacity=".55" stroke="none"/><path d="M120 79h20" stroke="#FFC531" stroke-width="7"/>
  </g>
  <g stroke="${OUT}" stroke-width="6" stroke-linejoin="round"><path d="M84 60L96 4h68l12 56z" fill="#D3192B"/><path d="M87 57L98 7h14l-6 50z" fill="#A3101F" stroke="none"/>
    <path d="M86 50h88" stroke="#FFC531" stroke-width="5"/><ellipse cx="130" cy="4" rx="34" ry="4" fill="#A3101F" stroke-width="4"/></g>
  <g class="tassel" stroke="${OUT}" stroke-linejoin="round"><path d="M130 4c22-2 38 6 42 26" fill="none" stroke-width="8"/><path d="M130 4c22-2 38 6 42 26" fill="none" stroke="#FFC531" stroke-width="3.5"/>
    <path d="M165 30h14l5 26h-24z" fill="#FFC531" stroke-width="4"/><path d="M168 36v18M172 36v18M176 36v18" stroke="#C98A14" stroke-width="2"/></g>`;

// Halbmond mit Stern, 100er-Raster
const HILAL = '<path d="M60.1 9.2A42 42 0 1 0 90.2 62A33 33 0 1 1 60.1 9.2z"/><path d="M59 40L70.2 35.8L70.7 23.8L78.2 33.2L89.8 30L83.2 40L89.8 50L78.2 46.8L70.7 56.2L70.2 44.2z"/>';
const paw = (f, s = '') => `<g fill="${f}" ${s}><path d="M50 46c14 0 27 14 27 27 0 10-8 14-14 14-5 0-8-3-13-3s-8 3-13 3c-6 0-14-4-14-14 0-13 13-27 27-27z"/><ellipse cx="18" cy="50" rx="9" ry="12.5" transform="rotate(-22 18 50)"/><ellipse cx="37" cy="27" rx="9.5" ry="14" transform="rotate(-6 37 27)"/><ellipse cx="63" cy="27" rx="9.5" ry="14" transform="rotate(6 63 27)"/><ellipse cx="82" cy="50" rx="9" ry="12.5" transform="rotate(22 82 50)"/></g>`;

document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="gMoon" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFFDF0"/><stop offset=".6" stop-color="#FFE9A0"/><stop offset="1" stop-color="#F2B84B"/></radialGradient>
  ${letter(0, 'J', '#5FE0D2', '#1F8A86')}${letter(1, 'Q', '#7DB2FF', '#2F55B8')}${letter(2, 'K', '#8EDB62', '#3C8A2E')}${letter(3, 'A', '#FF5A5F', '#A3202A')}
  <symbol id="s4" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round">
    <path d="M10 52a40 37 0 1 0 80 0a40 37 0 1 0-80 0zM36 52a14 12 0 1 0 28 0a14 12 0 1 0-28 0z" fill="#E09A48" fill-rule="evenodd"/>
    <path d="M14 62c6 18 22 26 36 26s30-8 36-26c-4 10-18 18-36 18S18 72 14 62z" fill="#B0652A" stroke="none"/>
    <path d="M22 30c6 8 8 14 6 22M44 16c4 6 4 14 0 22M70 20c-2 8 0 14 6 18M84 44c-8 2-14 8-14 14M66 82c-2-8-8-12-14-14M30 80c2-8 8-12 14-14" fill="none" stroke-width="3" stroke-linecap="round"/></g>
    <g fill="#FFF3D0">${[[26,40],[34,26],[56,22],[74,30],[80,56],[70,74],[48,80],[24,64],[62,40],[40,40]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.4" ry="1.4"/>`).join('')}</g></symbol>
  <symbol id="s5" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round">
    <ellipse cx="50" cy="86" rx="42" ry="10" fill="#fff"/><ellipse cx="50" cy="85" rx="30" ry="5.5" fill="none" stroke="#D3192B" stroke-width="3"/>
    <path d="M28 10h44c0 14-12 20-12 34 0 14 13 20 11 38H29c-2-18 11-24 11-38 0-14-12-20-12-34z" fill="#D8F3FF"/>
    <path d="M31 22h38c-3 8-9 13-9 22 0 14 13 20 11 38H29c-2-18 11-24 11-38 0-9-6-14-9-22z" fill="#C4361E" stroke="none"/><path d="M33 26h9c-2 6-1 12 2 18-6-4-9-10-11-18z" fill="#E86A3E" stroke="none"/>
    <path d="M28 10h44c0 14-12 20-12 34 0 14 13 20 11 38H29c-2-18 11-24 11-38 0-14-12-20-12-34z" fill="none"/><path d="M28 10h44" stroke="#FFC531" stroke-width="4"/></g></symbol>
  <symbol id="s6" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M50 2v96" stroke-width="9"/><path d="M50 2v96" stroke="#C9D6E2" stroke-width="4"/>
    <path d="M14 16c0-6 72-6 72 0l-20 70c-2 6-30 6-32 0z" fill="#C06A30"/><path d="M50 13c18 0 36 1 36 3l-20 70c-1 3-8 5-16 5z" fill="#93481D" stroke="none"/>
    <path d="M18 30c10 4 20-3 32 1s22-4 32 0M22 46c8 4 18-3 28 1s20-4 28 0M26 62c8 3 16-3 24 1s16-3 22 0M30 76c6 3 14-2 20 1s12-2 16 0" fill="none" stroke-width="3"/>
    <path d="M20 22c6 2 12 0 18 2M24 38c5 2 10 0 15 1M28 54c4 2 9 0 13 1" fill="none" stroke="#F0A060" stroke-width="3"/>
    <ellipse cx="50" cy="13" rx="34" ry="6" fill="#E9EEF2"/><path d="M70 22l10-4 2 6zM62 40l10-3 1 5z" fill="#4CAF50" stroke-width="2"/><circle cx="34" cy="68" r="4" fill="#E0394F" stroke-width="2"/></g></symbol>
  <symbol id="s7" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5"><circle cx="50" cy="54" r="42" fill="#1E4FD8"/><circle cx="50" cy="54" r="28" fill="#fff"/><circle cx="50" cy="54" r="19" fill="#4CC3F5"/><circle cx="50" cy="54" r="9" fill="#0B1030"/></g>
    <path d="M22 40c6-14 18-22 32-23" fill="none" stroke="#7FA6FF" stroke-width="5" stroke-linecap="round"/><circle cx="46" cy="50" r="3.5" fill="#fff"/>
    <path d="M50 12V4" stroke="#FFC531" stroke-width="4"/><path d="M84 8l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/></symbol>
  <symbol id="s8" viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="16" fill="#FFC531" stroke="${OUT}" stroke-width="5"/><path d="M50 50L4 20v60zM50 50l46-30v60zM50 50L20 4h60zM50 50L20 96h60z" fill="#FF9F2E"/>
    <g transform="translate(-2 2) scale(.4)">${catHead}</g><g font-family="'Lilita One', Impact, sans-serif" font-size="32" text-anchor="middle" stroke="${OUT}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"><text x="50" y="92" fill="#fff">WILD</text></g></symbol>
  <symbol id="s9" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round"><path d="M68.4 5.7L76.9 23.1L94.3 31.6L88 50L94.3 68.4L76.9 76.9L68.4 94.3L50 88L31.6 94.3L23.1 76.9L5.7 68.4L12 50L5.7 31.6L23.1 23.1L31.6 5.7L50 12z" fill="#E30A17"/><circle cx="50" cy="50" r="32" fill="#7A0610" stroke="#FFC531" stroke-width="3"/></g>
    <g transform="translate(26 14) scale(.44)" fill="#fff">${HILAL}</g><g font-family="'Lilita One', Impact, sans-serif" font-size="36" text-anchor="middle" stroke="${OUT}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"><text x="50" y="82" fill="#FFE45C">FS</text></g></symbol>
  <symbol id="s10" viewBox="0 0 100 100"><g fill="url(#gMoon)" stroke="${OUT}" stroke-width="5" stroke-linejoin="round">${HILAL}</g>
    <path d="M24 34c4-10 12-17 22-20" fill="none" stroke="#FFFDF0" stroke-width="4" stroke-linecap="round"/></symbol>
  <symbol id="paw" viewBox="0 0 100 100">${paw('#FFC531', `stroke="${OUT}" stroke-width="4"`)}</symbol>
  <symbol id="fish" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round"><path d="M66 50l28-24c4 16 4 32 0 48z" fill="#23B26B"/><path d="M6 52c14-32 48-34 66-2-18 34-52 32-66 2z" fill="#4BE38F"/><path d="M34 32c6-14 18-14 24-8l2 12" fill="#23B26B"/><circle cx="24" cy="46" r="6" fill="#fff" stroke-width="4"/></g></symbol>
  <symbol id="sack" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round"><path d="M36 30c-24 18-32 62-14 64h56c18-2 10-46-14-64z" fill="#B98552"/><path d="M78 94c18-2 10-46-14-64 4 30 0 52-20 64z" fill="#8F6238" stroke="none"/><path d="M36 30c-24 18-32 62-14 64h56c18-2 10-46-14-64z" fill="none"/><path d="M34 30L26 8c8 4 14 0 24 2 8-4 16 2 24-2l-8 22z" fill="#D9A56C"/><path d="M32 30h36" stroke="#E0394F" stroke-width="9" stroke-linecap="round"/></g></symbol>
  <symbol id="face" viewBox="20 0 220 170">${catHead}</symbol>
  <symbol id="ghost" viewBox="20 -40 220 230"><ellipse cx="130" cy="-18" rx="44" ry="13" fill="none" stroke="#FFE45C" stroke-width="9"/>${catHead}</symbol>
</defs></svg>`);

// Mete selbst, lehnt mit den Pfoten über einer Kante. Stimmung über die Klassen hype / win / sad.
const CAT = `<svg class="cat" viewBox="0 0 280 226" aria-hidden="true">
  <path class="cat-tail" d="M214 214c44 4 58-28 44-58s2-44 12-38" fill="none" stroke="${OUT}" stroke-width="26" stroke-linecap="round"/>
  <path class="cat-tail" d="M214 214c44 4 58-28 44-58s2-44 12-38" fill="none" stroke="#3D2E54" stroke-width="15" stroke-linecap="round"/>
  <g stroke="${OUT}" stroke-width="6" stroke-linejoin="round"><path d="M42 230c0-56 34-86 88-86s88 30 88 86z" fill="#D3192B"/><path d="M42 230c0-56 34-86 88-86-34 16-46 46-46 86z" fill="#A3101F" stroke="none"/>
    <path d="M88 160c8 34 76 34 84 0" fill="none" stroke-width="13"/><path d="M88 160c8 34 76 34 84 0" fill="none" stroke="#FFC531" stroke-width="7" stroke-dasharray="9 4"/>
    <circle cx="130" cy="197" r="17" fill="#FFC531"/></g>
  <text x="130" y="206" text-anchor="middle" font-family="'Lilita One', Impact, sans-serif" font-size="24" fill="${OUT}">M</text>
  <g class="cat-head">${catHead}</g>
  <g class="cat-paws" stroke="${OUT}" stroke-width="6"><path d="M44 226c-6-26 8-36 26-36s32 10 26 36z" fill="#3D2E54"/><path d="M61 226v-12M78 226v-12" stroke-width="4"/><path d="M164 226c-6-26 8-36 26-36s32 10 26 36z" fill="#3D2E54"/><path d="M181 226v-12M198 226v-12" stroke-width="4"/></g></svg>`;

document.head.insertAdjacentHTML('beforeend', `<style>
  .cat { overflow: visible; display: block; }
  .cat-head { transform-origin: 130px 160px; animation: cat-idle 3.6s ease-in-out infinite; }
  @keyframes cat-idle { 0%,100% { transform: rotate(-2.500deg); } 50% { transform: rotate(2.500deg) translateY(2px); } }
  .cat .tassel { transform-origin: 130px 4px; animation: tassel 1.8s ease-in-out infinite alternate; }
  @keyframes tassel { from { transform: rotate(-6deg); } to { transform: rotate(10deg); } }
  .cat.win .tassel, .cat.hype .tassel { animation-duration: .35s; }
  .cat-tail { transform-origin: 214px 214px; animation: cat-tail 2.800s ease-in-out infinite; }
  @keyframes cat-tail { 50% { transform: rotate(14deg); } }
  .cat .shades { transition: transform .35s cubic-bezier(.34,1.56,.64,1); }
  .cat .pupil { transform-box: fill-box; transform-origin: center; transition: transform .3s; }
  .cat.hype .shades { transform: translateY(26px) rotate(-3deg); }
  .cat.hype .pupil { transform: scaleX(2.6); }
  .cat.hype .cat-head { animation-duration: .5s; }
  .cat.win .cat-head { animation: cat-nod .38s ease-in-out infinite alternate; }
  @keyframes cat-nod { from { transform: translateY(6px) rotate(-5deg); } to { transform: translateY(-12px) rotate(5deg); } }
  .cat.win .cat-paws { animation: cat-paws .19s ease-in-out infinite alternate; }
  @keyframes cat-paws { to { transform: translateY(-9px); } }
  .cat.sad .cat-head { animation: none; transform: translateY(12px) rotate(8deg); transition: transform .5s; }
  @media (prefers-reduced-motion: reduce) { .cat * { animation: none !important; } }
</style>`);
