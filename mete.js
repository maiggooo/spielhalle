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

// Katzenkopf, Mitte 130/98. Wird für Mete, das Wild, den Geist und die Leben benutzt.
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
  <g stroke="${OUT}" stroke-width="6" stroke-linejoin="round"><path d="M78 52c2-32 24-46 52-46s50 14 52 46z" fill="#E0394F"/><path d="M78 52c2-32 24-46 52-46-20 6-32 22-34 46z" fill="#B4263C" stroke="none"/>
    <rect x="70" y="44" width="120" height="20" rx="10" fill="#FF6B7B"/><path d="M92 46v16M112 46v16M132 46v16M152 46v16M172 46v16" stroke-width="3"/></g>`;

const paw = (f, s = '') => `<g fill="${f}" ${s}><path d="M50 46c14 0 27 14 27 27 0 10-8 14-14 14-5 0-8-3-13-3s-8 3-13 3c-6 0-14-4-14-14 0-13 13-27 27-27z"/><ellipse cx="18" cy="50" rx="9" ry="12.5" transform="rotate(-22 18 50)"/><ellipse cx="37" cy="27" rx="9.5" ry="14" transform="rotate(-6 37 27)"/><ellipse cx="63" cy="27" rx="9.5" ry="14" transform="rotate(6 63 27)"/><ellipse cx="82" cy="50" rx="9" ry="12.5" transform="rotate(22 82 50)"/></g>`;

document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="gMoon" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#FFFDF0"/><stop offset=".6" stop-color="#FFE9A0"/><stop offset="1" stop-color="#F2B84B"/></radialGradient>
  ${letter(0, 'J', '#5FD0C5', '#2C7F86')}${letter(1, 'Q', '#B98BF0', '#6A3FA8')}${letter(2, 'K', '#FF9F52', '#B4562A')}${letter(3, 'A', '#FF6B7B', '#A82840')}
  <symbol id="s4" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linecap="round" fill="none">
    <path d="M70 80c12 8 20 2 24 8" stroke-width="11"/><path d="M70 80c12 8 20 2 24 8" stroke="#FF5FA2"/>
    <circle cx="48" cy="48" r="37" fill="#FF5FA2"/><path d="M13 58c8 24 40 36 62 12-10 18-52 20-62-12z" fill="#C2347A" stroke="none"/>
    <g stroke-width="4"><path d="M20 30c18-6 40 2 52 22M16 42c18-5 38 4 48 24M26 20c20-4 42 6 54 22"/><path d="M28 78c-2-16 6-38 30-52M42 84c0-16 8-34 28-46M16 62c2-10 8-22 22-34"/></g></g>
    <path d="M28 26c5-5 10-7 15-7" stroke="#FFC4DD" stroke-width="5" stroke-linecap="round" fill="none"/></symbol>
  <symbol id="s5" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round">
    <path d="M20 44c-6-20 4-34 20-34s18 14 8 16-10-6-4-6" fill="#C9D6E2"/>
    <path d="M62 46c-4-12 0-20 8-28l-4-14c10 0 14 4 16 10 4-4 10-6 16-4-4 4-8 8-10 14-2 8-4 16-12 22z" fill="#7FD1FF"/>
    <path d="M8 46h84v26c0 12-18 20-42 20S8 84 8 72z" fill="#1FA3A8"/><path d="M8 58h84v16H8z" fill="#FFE45C" stroke="none"/>
    <path d="M8 46h84v26c0 12-18 20-42 20S8 84 8 72z" fill="none"/><ellipse cx="50" cy="46" rx="42" ry="11" fill="#0E5B66"/><path d="M60 47c-4 0-2-4 0-8h18c0 4 0 8-4 10z" fill="#7FD1FF" stroke="none"/>
    <path d="M32 66c8-7 20-7 27 0l8-6v12l-8-6c-7 7-19 7-27 0z" fill="#E0394F" stroke-width="3"/></g></symbol>
  <symbol id="s6" viewBox="0 0 100 100"><g transform="rotate(38 50 50)" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"><path d="M43 42h14v52H43z" fill="#F7C948"/><path d="M57 66h18v10H57zM57 82h13v10H57z" fill="#F7C948"/><path d="M50 42v50" stroke="#C98A14" stroke-width="4"/><circle cx="50" cy="26" r="23" fill="#FFDF7A"/><circle cx="50" cy="26" r="9" fill="#3B1466"/><path d="M34 20c3-7 8-10 14-11" fill="none" stroke="#FFF6D6" stroke-linecap="round"/></g></symbol>
  <symbol id="s7" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5" stroke-linejoin="round"><path d="M26 18h48l20 24-44 48L6 42z" fill="#4FC3FF"/><path d="M26 18l10 24 14-24zM74 18L64 42 50 18z" fill="#A6E4FF" stroke-width="3"/><path d="M6 42h30l14 48z" fill="#2E93E0" stroke-width="3"/><path d="M36 42h28L50 90z" fill="#7BD4FF" stroke-width="3"/><path d="M94 42H64L50 90z" fill="#1D6FC0" stroke-width="3"/><path d="M36 42h28L50 18z" fill="#D8F4FF" stroke-width="3"/></g><path d="M22 10l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/></symbol>
  <symbol id="s8" viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="16" fill="#FFC531" stroke="${OUT}" stroke-width="5"/><path d="M50 50L4 20v60zM50 50l46-30v60zM50 50L20 4h60zM50 50L20 96h60z" fill="#FF9F2E"/>
    <g transform="translate(-2 2) scale(.4)">${catHead}</g><g font-family="'Lilita One', Impact, sans-serif" font-size="32" text-anchor="middle" stroke="${OUT}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"><text x="50" y="92" fill="#fff">WILD</text></g></symbol>
  <symbol id="s9" viewBox="0 0 100 100"><g stroke="${OUT}" stroke-width="5"><path d="M50 3l10 9 13-4 5 13 13 4-2 14 8 11-8 11 2 14-13 4-5 13-13-4-10 9-10-9-13 4-5-13-13-4 2-14-8-11 8-11-2-14 13-4 5-13 13 4z" fill="#FF3D9A" stroke-linejoin="round"/><circle cx="50" cy="50" r="33" fill="#3B1466"/></g>
    <g transform="translate(27 14) scale(.46)">${paw('#FF9AD0')}</g><g font-family="'Lilita One', Impact, sans-serif" font-size="36" text-anchor="middle" stroke="${OUT}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"><text x="50" y="82" fill="#FFE45C">FS</text></g></symbol>
  <symbol id="s10" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="url(#gMoon)" stroke="${OUT}" stroke-width="5"/><g fill="#E2A63F" opacity=".55"><circle cx="30" cy="36" r="7"/><circle cx="68" cy="28" r="5"/><circle cx="74" cy="46" r="4"/></g>
    <path d="M22 78c4-14 12-18 18-18l-2-16 9 6h8l9-6-1 18c8 4 13 14 13 24-8 6-17 8-26 8s-20-5-28-16z" fill="${OUT}"/><path d="M45 56l5 1-5 3zM59 56l-5 1 5 3z" fill="#FFE45C"/></symbol>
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
  <g stroke="${OUT}" stroke-width="6" stroke-linejoin="round"><path d="M42 230c0-56 34-86 88-86s88 30 88 86z" fill="#6B2FB0"/><path d="M42 230c0-56 34-86 88-86-34 16-46 46-46 86z" fill="#4E1F85" stroke="none"/>
    <path d="M88 160c8 34 76 34 84 0" fill="none" stroke-width="13"/><path d="M88 160c8 34 76 34 84 0" fill="none" stroke="#FFC531" stroke-width="7" stroke-dasharray="9 4"/>
    <circle cx="130" cy="197" r="17" fill="#FFC531"/></g>
  <text x="130" y="206" text-anchor="middle" font-family="'Lilita One', Impact, sans-serif" font-size="24" fill="${OUT}">M</text>
  <g class="cat-head">${catHead}</g>
  <g class="cat-paws" stroke="${OUT}" stroke-width="6"><path d="M44 226c-6-26 8-36 26-36s32 10 26 36z" fill="#3D2E54"/><path d="M61 226v-12M78 226v-12" stroke-width="4"/><path d="M164 226c-6-26 8-36 26-36s32 10 26 36z" fill="#3D2E54"/><path d="M181 226v-12M198 226v-12" stroke-width="4"/></g></svg>`;

document.head.insertAdjacentHTML('beforeend', `<style>
  .cat { overflow: visible; display: block; }
  .cat-head { transform-origin: 130px 160px; animation: cat-idle 3.6s ease-in-out infinite; }
  @keyframes cat-idle { 0%,100% { transform: rotate(-2.500deg); } 50% { transform: rotate(2.500deg) translateY(2px); } }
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
