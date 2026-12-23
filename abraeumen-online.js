// Online-Modus für Abräumen. Wird nur geladen, wenn der GM einen Raum öffnet oder jemand beitritt
// (abraeumen.html lädt vorher Firebase und multiplayer.js, wie Wizard).
//
// Der GM ist der einzige Host: Sein Gerät hat den Spielstand und die Lösungen. Es schreibt nach jeder
// sichtbaren Änderung eine Momentaufnahme unter state/spiel in den Raum. Gebaut wird sie aus dem, was
// der GM gerade selbst sieht (wie beim GM-Fenster), die Lösung nur, wenn sie schon aufgedeckt ist.
// Mitspieler schreiben nur ihre eigenen Daten: { team, buzz: { n, t } }.

const ONLINE_SPIEL = 'abraeumen';
const raumLink = code => `${location.origin}${location.pathname}?raum=${code}`;

// Versatz zur Firebase-Serverzeit, damit Timer und Musik auf allen Geräten gleich laufen
function serverUhr() {
  const uhr = { versatz: 0, jetzt: () => Date.now() + uhr.versatz };
  firebase.database().ref('.info/serverTimeOffset').on('value', s => { uhr.versatz = s.val() || 0; });
  return uhr;
}

// War das Handy gesperrt oder eine andere App vorn, ist die Verbindung oft tot, ohne dass es jemand merkt: Man sieht
// einen alten Stand und Buzzes hängen fest. Beim Zurückkommen deshalb gleich neu verbinden.
let wegSeit = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return void (wegSeit = Date.now());
  if (Date.now() - wegSeit < 3000 || !firebase.apps.length) return;
  firebase.database().goOffline();
  firebase.database().goOnline();
});

/* ————— Host: GM-Gerät ————— */
async function abrHost(A) {
  const { $, esc } = A;
  window.abrOnline?.schliessen();
  const mp = Multiplayer.create(ONLINE_SPIEL, { maxPlayers: 40 });
  const uhr = serverUhr();
  // Raum vom laufenden Spiel oder aus der Lobby (beides übersteht ein Neuladen)
  let code = typeof A.S?.online === 'string' ? A.S.online : !A.S && A.lobbyCode || null;
  const zurueck = !!code;
  if (code) { // nach Neuladen: in den alten Raum zurück und wieder Host werden
    try { await mp.join(code, 'Gamemaster'); await mp.ref('hostId').set(mp.me); }
    catch { code = null; }
  }
  if (!code) code = await mp.host('Gamemaster', {});
  if (A.S) { A.S.online = code; A.sichern(); }

  // Team-Fotos liegen nicht im Raum (den kann jeder Angemeldete auflisten), sondern unter fotos/<code>:
  // lesen kann sie nur, wer den Code kennt. Solange die Datenbank-Regeln das noch nicht kennen, wie bisher im Raum.
  const fotosRef = firebase.database().ref(`games/${ONLINE_SPIEL}/fotos/${code}`);
  let fotosPrivat = true, fotosAltWeg = false;
  async function fotosSchreiben(fotos) {
    if (fotosPrivat) {
      try {
        await fotosRef.set(fotos);
        if (!fotosAltWeg) { fotosAltWeg = true; mp.setState({ fotos: null }); }
        return;
      } catch { fotosPrivat = false; }
    }
    mp.setState({ fotos });
  }
  if (zurueck) {
    // Nach Neuladen sind die Team-Fotos hier weg, im Raum liegen sie noch: zurückholen, sonst verschwinden sie bei allen
    const alt = (await fotosRef.get().catch(() => null))?.val() || (await mp.ref('state/fotos').get().catch(() => null))?.val() || [];
    (A.S ? A.S.teams : A.lobbyTeams).forEach((t, i) => { if (alt[i] && !A.fotos[t.name]) A.fotos[t.name] = alt[i]; });
  }

  let raum = null, zuletzt = '', fotosZuletzt = '', musik = null;
  let buzz = null;      // { n, seit } solange der Buzzer offen ist
  let buzzer = null;    // wer zuletzt am schnellsten war: { name, team }
  let frageKey = '';

  const mitspieler = () => Object.entries(raum?.players || {}).filter(([id, p]) => id !== raum.hostId && !p.data?.tv);
  const tvDa = () => Object.values(raum?.players || {}).some(p => p.data?.tv);

  // Vor dem Start (Setup = Lobby): nur die Teams, damit sich alle schon eins aussuchen können
  const teamsJetzt = () => A.S ? A.S.teams : A.lobbyTeams;

  function zustand() {
    if (!A.S) return { screen: 'lobby', teams: A.lobbyTeams.map(t => ({ n: t.name, f: t.farbe, p: 0 })), kats: A.lobbyKats, bgm: A.musikLage() };
    const S = A.S, screen = document.querySelector('.screen.on')?.id.replace('screen-', '') || 'setup';
    const st = { screen, bgm: A.musikLage(), teams: S.teams.map(t => ({ n: t.name, f: t.farbe, p: t.punkte, ...(t.joker && { j: t.joker }), ...(A.brennt(S.teams.indexOf(t)) && { fe: 1 }) })), waehlt: S.waehlt };
    if (screen === 'brett') st.brett = {
      kats: S.kats.map(id => { const k = A.katVon(id); return `${k.emoji} ${k.name}`; }),
      werte: A.werte(), zu: A.werte().map(w => S.kats.map(k => S.weg.includes(`${S.runde}-${k}-${w}`) ? 1 : 0).join('')), // je Zeile: 1 = schon gespielt
      titel: $('rundeTitel').textContent, wer: $('wer').textContent
    };
    if (screen === 'frage') {
      const zb = $('fMedien').querySelector('.zoombox'), au = $('fMedien').querySelector('audio');
      const aufgedeckt = $('fLoesung').classList.contains('on');
      st.frage = {
        kat: $('fKat').textContent, q: $('fText').textContent, cls: $('fText').className, sub: $('fSub').textContent,
        bilder: [...$('fMedien').querySelectorAll('img')].map(i => ({ src: i.getAttribute('src'), cls: i.className })),
        zoom: zb ? zb.getAttribute('style') : null, auf: !!zb?.classList.contains('auf'), audio: au ? au.src : null,
        joker: $('fJoker').textContent,
        loesung: aufgedeckt ? $('fLoesung').innerHTML : null, // vorher nie, sonst stünde sie im Netz
        dran: $('zug').hidden ? '' : $('zug').querySelector('.ansage')?.textContent || '',
        farbe: $('zug').style.getPropertyValue('--c') || ''
      };
      if (S.offen && !S.offen.zf) st.frage.feld = [A.werte().indexOf(S.offen.w), S.kats.indexOf(S.offen.k)]; // Zeile, Spalte: das Feld fliegt vom Brett nach vorn
      if (A.wettErgebnis?.da) st.frage.wettErg = A.wettErgebnis;
      if (S.offen?.er) st.frage.er = A.UEBERRASCHUNGEN[S.offen.er];
      if (S.offen && A.aktuell) {
        const wt = S.offen.wette;
        if (wt) st.frage.wette = { id: wt.bis, ende: wt.bis + uhr.versatz, w: A.wettWert(A.aktuell.w), da: Object.keys(wt.tipps).map(Number) }; // wer getippt hat, nicht was
        st.frage.dranI = A.dranIndex();
        st.frage.klau = S.offen.klau || null;
        st.frage.ev = S.offen.ev || null;
        if (S.joker) { // welche Teams ihren Joker gerade setzen dürfen
          const ok = art => S.teams.map((_, i) => i).filter(i => A.jokerOk(art, i));
          st.frage.jb = ok('b');
          st.frage.jk = ok('k');
        }
      }
      if (A.uhr && !$('uhr').hidden) st.uhr = { ende: A.uhr.ende + uhr.versatz, sek: A.uhr.sek };
      if (A.zoomLauf && zb) { st.frage.zl = { ...A.zoomLauf, um: A.zoomLauf.um + uhr.versatz }; st.frage.zoom = st.frage.zoom.replace(/--z:[^;]*/, `--z:${A.zoomLauf.z0}`); } // Stand fest, die Handys rechnen selbst
      if (musik && au && musik.src === au.src) st.frage.musik = musik;
    }
    if (screen === 'blitz' && S.blitz && !S.blitz.fertig) {
      st.blitz = A.blitzStand();
      if (S.blitz.phase === 'laeuft') st.uhr = { ende: S.blitz.ende + uhr.versatz, sek: st.blitz.sek };
    }
    if (screen === 'finale' && S.fin) st.fin = A.finaleStand();
    if (screen === 'tutorial' && S.tut != null) { const f = A.tutorialFolien(); st.tut = { i: Math.min(S.tut, f.length - 1), f }; }
    if (screen === 'pause') st.pause = `${$('pauseTitel').textContent}: ${$('pauseText').textContent}`;
    if (screen === 'ende') { st.ende = $('sieger').textContent; st.awards = A.awards(); }
    if (buzz) st.buzz = { n: buzz.n, gesperrt: A.S.offen?.versucht || [] };
    if (buzzer) st.buzzer = buzzer;
    return st;
  }

  // Buzzer ist offen, solange eine Frage läuft, niemand dran ist und noch Teams übrig sind (nach „Falsch“)
  function buzzLage() {
    const offen = !!(A.S && A.aktuell && A.S.offen && A.dranIndex() === -1 && A.uebrig().length);
    const key = A.S && A.aktuell ? `${A.aktuell.k}-${A.aktuell.w}-${A.S.runde}` : '';
    if (key !== frageKey) { frageKey = key; buzzer = null; }
    if (offen && !buzz) buzz = { n: Math.round(uhr.jetzt()) }; // eindeutige Runde, alte Buzzes zählen nicht; Serverzeit für die Reaktionszeit
    if (!offen) buzz = null;
  }

  // Schnellster Buzz (Serverzeit) eines Teams, das noch nicht falsch lag, räumt ab
  function buzzPruefen() {
    if (!buzz || !A.S) return;
    const S = A.S;
    const [erster] = mitspieler()
      .map(([, p]) => p)
      .filter(p => p.data?.buzz?.n === buzz.n && Number.isInteger(p.data.team) && S.teams[p.data.team] && !S.offen.versucht.includes(p.data.team))
      .sort((a, b) => a.data.buzz.t - b.data.buzz.t);
    if (!erster) return;
    buzzer = { name: erster.name, team: erster.data.team };
    const ms = erster.data.buzz.t - buzz.n; // fürs Award „Schnellster Buzzer“
    if (ms > 0 && ms < 60000 && !(S.stat?.buzz?.ms <= ms)) { (S.stat ||= {}).buzz = { name: erster.name, t: erster.data.team, ms }; A.sichern(); }
    buzz = null;
    A.ton('joker');
    document.querySelector(`#zug button[data-klau="${erster.data.team}"]`)?.click();
    raumZeigen();
  }

  function senden() {
    buzzLage();
    const st = zustand(), json = JSON.stringify(st);
    if (json !== zuletzt) { zuletzt = json; mp.setState({ spiel: st }); }
    // Fotos getrennt, damit sie nicht bei jeder Änderung mitgeschickt werden
    const fotos = teamsJetzt().map(t => A.fotos[t.name] || ''), fj = JSON.stringify(fotos);
    if (fj !== fotosZuletzt) { fotosZuletzt = fj; fotosSchreiben(fotos); }
    raumZeigen();
  }

  // Musik: GM startet, stoppt und spult im eigenen Player, alle anderen hören mit
  const musikMelden = e => {
    const au = e.target;
    if (!(au instanceof HTMLAudioElement) || !au.closest('#fMedien')) return;
    musik = { an: !au.paused && !au.ended, pos: au.currentTime, um: uhr.jetzt(), src: au.src };
    senden();
  };
  const MUSIK_EVENTS = ['play', 'pause', 'seeked', 'ended'];
  MUSIK_EVENTS.forEach(t => document.addEventListener(t, musikMelden, true));

  // Lobby: großer Code und wer schon da ist. Im Spiel nur eine Zeile, aufklappbar.
  // Nur schreiben, wenn sich etwas ändert: #raum liegt in <main>, jede Änderung weckt den MutationObserver,
  // der wieder senden() ruft. Vorher lief das als Dauerschleife alle 80 ms und machte das Handy träge.
  let raumHtml = '', zu = false;
  // Raumcode ausblenden, damit Zuschauer im Stream ihn nicht abschreiben; übersteht ein Neuladen
  const CODE_ZU = 'abraeumen-code-zu';
  let codeZu = sessionStorage.getItem(CODE_ZU) === '1';
  function raumZeigen() {
    if (zu) return; // späte Firebase-Meldungen nach dem Schließen
    window.musikNeu?.(); // TV gekommen oder gegangen: Musik dort oder hier
    const leute = mitspieler(), teams = teamsJetzt();
    const proTeam = teams.map((t, i) => ({ t, wer: leute.filter(([, p]) => p.data?.team === i).map(([, p]) => p.name) }));
    const ohne = leute.filter(([, p]) => !Number.isInteger(p.data?.team) || !teams[p.data.team]).map(([, p]) => p.name);
    const liste = `<ul>${proTeam.map(({ t, wer }) => `<li><b style="color:${t.farbe}">${esc(t.name)}</b>: ${wer.length ? wer.map(esc).join(', ') : '—'}</li>`).join('')}
      ${ohne.length ? `<li>Noch ohne Team: ${ohne.map(esc).join(', ')}</li>` : ''}</ul>`;
    const offen = $('raum').querySelector('details')?.open;
    const codeHtml = `<span class="code">${codeZu ? '•••••' : esc(code)}</span>`;
    const qrHtml = codeZu ? '' : qrBild(raumLink(code)); // im Stream mit dem Code zusammen ausgeblendet
    const codeKnopf = `<button class="btn ghost" type="button" data-code>${codeZu ? '👁 Code zeigen' : '🙈 Code ausblenden'}</button>`;
    const html = !A.S
      ? `<div class="lobby"><div class="kicker">Raumcode</div>${codeHtml}${qrHtml}${codeKnopf}
          <div>Die anderen scannen den QR-Code. Oder sie öffnen Abräumen, tippen auf <b>Raum beitreten</b> und geben den Code ein.
          <button class="btn ghost" type="button" data-teilen>Link schicken</button></div>
          <div>${tvDa() ? '📺 TV ist verbunden.' : '📺 Großer Bildschirm? Am TV oder Laptop Abräumen öffnen, Code eingeben, <b>Als TV-Bildschirm</b>.'}</div></div>
        <b>${leute.length} ${leute.length === 1 ? 'Mitspieler ist' : 'Mitspieler sind'} da</b>${teams.length ? liste : '<div>Leg unten Teams an, dann können sich alle eins aussuchen.</div>'}`
      : `<details ${offen ? 'open' : ''}><summary>📡 ${codeHtml} · ${leute.length} Mitspieler${tvDa() ? ' · 📺 TV' : ''} ${codeKnopf}</summary>${qrHtml}${liste}</details>
        ${buzz ? '<div class="buzz">⚡ Buzzer ist offen …</div>' : buzzer ? `<div class="buzz">⚡ ${esc(buzzer.name)} (${esc(A.S.teams[buzzer.team]?.name)}) war am schnellsten</div>` : ''}`;
    $('raum').hidden = false;
    if (html !== raumHtml) { raumHtml = html; $('raum').innerHTML = html; }
  }
  const teilen = e => {
    if (e.target.closest('[data-code]')) {
      e.preventDefault(); // sonst klappt die Zeile auf
      codeZu = !codeZu;
      sessionStorage.setItem(CODE_ZU, codeZu ? '1' : '');
      return raumZeigen();
    }
    if (!e.target.closest('[data-teilen]')) return;
    e.preventDefault();
    const url = raumLink(code);
    if (navigator.share) navigator.share({ title: 'Abräumen', text: `Mach mit bei Abräumen, Raum ${code}`, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => alert('Link kopiert'));
  };
  $('raum').addEventListener('click', teilen);

  // Joker vom Handy: { art: 'b' | 'k', n }, jede Anfrage einmal; was beim Start schon im Raum lag, ist alt
  let jokerGesehen = null;
  function jokerPruefen() {
    const anfragen = mitspieler().filter(([, p]) => p.data?.joker?.n).map(([id, p]) => ({ key: `${id}-${p.data.joker.n}`, p }));
    if (!jokerGesehen) return void (jokerGesehen = new Set(anfragen.map(x => x.key)));
    for (const { key, p } of anfragen) {
      if (jokerGesehen.has(key)) continue;
      jokerGesehen.add(key);
      const { art } = p.data.joker, t = p.data.team;
      if ((art === 'b' || art === 'k') && Number.isInteger(t) && A.S && A.joker(art, t)) { A.S.offen.ev.wer = p.name; A.sichern(); }
    }
  }

  // Wett-Finale: Einsatz und Antwort vom Handy ({ id, e, a, n }), älteste zuerst, damit die neueste Meldung je Team gilt
  function finalePruefen() {
    if (!A.S?.fin) return;
    mitspieler().map(([, p]) => p).filter(p => p.data?.fin && Number.isInteger(p.data.team))
      .sort((a, b) => a.data.fin.n - b.data.fin.n).forEach(p => A.finaleVomHandy(p.data.team, p.data.fin));
  }

  // Mitwetten: { id, r, t } vom Handy, früheste zuerst, denn pro Team zählt der erste Tipp
  function wettenPruefen() {
    if (!A.S?.offen?.wette) return;
    mitspieler().map(([, p]) => p.data).filter(d => d?.wette && Number.isInteger(d.team))
      .sort((a, b) => a.wette.t - b.wette.t).forEach(d => A.wetteVomHandy(d.team, d.wette, d.wette.t - uhr.versatz));
  }

  mp.onChange(r => {
    if (!r) return;
    raum = r;
    buzzPruefen();
    jokerPruefen();
    finalePruefen();
    wettenPruefen();
    raumZeigen();
  });

  window.abrOnline = {
    code,
    tvDa,
    senden,
    schliessen() {
      zu = true;
      MUSIK_EVENTS.forEach(t => document.removeEventListener(t, musikMelden, true));
      $('raum').removeEventListener('click', teilen);
      $('raum').hidden = true;
      $('raum').innerHTML = '';
      fotosRef.remove().catch(() => {});
      mp.setState({ spiel: { screen: 'zu' } }).finally(() => mp.leave()); // Mitspieler sehen „Raum ist zu“
      window.abrOnline = null;
    }
  };
  senden();
}

/* ————— Mitspieler ————— */
async function abrSpieler(code, H) {
  const { $, esc, punkte, ton, banner, balkenLauf, endspurt } = H;
  const box = $('spieler');
  // H außerdem: rangfolge, ranglisteHtml, siegerHtml (siehe abraeumen.html)
  const mp = Multiplayer.create(ONLINE_SPIEL, { maxPlayers: 40 });
  const tv = !!H.tv;
  // Name und Team pro Raum merken, auch wenn der Tab zu war (iPhone schließt gern Tabs); nach 12 Stunden vergessen
  const MERK = `abraeumen-raum-${code}`;
  let ich = null;
  if (tv) ich = { name: '📺 TV', team: null };
  else try { const m = JSON.parse(localStorage.getItem(MERK)); if (m && Date.now() - (m.zeit || 0) < 12 * 3600e3) ich = m; } catch {}
  let meinTipp = null, wettTakt = null; // Mitwetten: { id, r } dieses Handys
  let finMein = null; // was dieses Handy fürs Wett-Finale geschickt hat: { id, e, a, n }
  let st = null, raum = null, fotos = [], fotosPrivat = null, meinBuzz = null, alteTeams = null, medienKey = '', musikKey = '', umGemeldet = 0;

  // Ein Audio-Element für alles; der erste Tipper schaltet es frei (sonst blockt vor allem iOS den Ton).
  // Der Hinweis liegt fest über allem und lässt Tipper durch, damit der erste BUZZ nicht verloren geht.
  const audio = new Audio();
  audio.preload = 'auto';
  const tonHinweis = () => {
    if (!document.getElementById('tonAn')) document.body.insertAdjacentHTML('beforeend', `<div id="tonAn">🔊 ${tv ? 'Einmal klicken oder OK drücken für Ton & Musik' : 'Einmal tippen für Ton & Musik'}</div>`);
    ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, freischalten, { once: true }));
  };
  const freischalten = () => {
    ['pointerdown', 'keydown'].forEach(t => document.removeEventListener(t, freischalten));
    document.getElementById('tonAn')?.remove();
    audio.play().then(() => { if (!st?.frage?.musik?.an) audio.pause(); }).catch(() => {});
    ton('feld');
  };
  tonHinweis();

  function beitretenForm(fehler = '') {
    box.innerHTML = `<div class="kicker">Abräumen · Raum ${esc(code)}</div>
      <div class="gross" style="font-size:clamp(30px, 8vw, 54px)">Mitspielen</div>
      <form class="add-row" id="beitrittForm" style="max-width:420px;margin:18px auto 0">
        <input id="nameIn" placeholder="Dein Name" maxlength="20" autocomplete="off" aria-label="Dein Name" value="${esc(ich?.name || '')}" required>
        <button class="btn primary" type="submit">Beitreten</button>
      </form>${fehler ? `<p class="sub">${esc(fehler)}</p>` : ''}
      <p><a class="back" href="${location.pathname}">← Anderen Code eingeben</a></p>
      <p class="note">Der Gamemaster liest vor und wertet. Du siehst Brett und Fragen und buzzerst, wenn ein anderes Team danebenliegt.</p>`;
    $('beitrittForm').addEventListener('submit', e => {
      e.preventDefault();
      const name = $('nameIn').value.trim();
      if (name) beitreten(name);
    });
  }

  async function beitreten(name) {
    box.innerHTML = '<p class="sub">Verbinde …</p>';
    altBild = '';
    try { await mp.join(code, name); }
    catch (e) { return beitretenForm(e.message === 'Raum nicht gefunden' ? `Raum ${code} gibt es nicht (mehr). Code richtig?` : e.message); }
    ich = { name, team: ich?.team ?? null, teamName: ich?.teamName ?? null };
    merken();
    if (tv) mp.setMine({ tv: true });
    else if (Number.isInteger(ich.team)) mp.setMine({ team: ich.team });
    mp.onChange(r => {
      raum = r;
      st = r?.state?.spiel || null;
      if (st) st.teams ??= []; // Firebase speichert leere Listen nicht
      fotos = fotosPrivat || r?.state?.fotos || [];
      nachtragen();
      zeichnen();
    });
    // Fotos liegen getrennt vom Raum, nur mit dem Code lesbar (siehe abrHost)
    firebase.database().ref(`games/${ONLINE_SPIEL}/fotos/${code}`).on('value',
      s => { fotosPrivat = s.val(); if (fotosPrivat) { fotos = fotosPrivat; zeichnen(); } }, () => {});
  }
  // Bei jedem Verbindungsabbruch löscht Firebase den Spieler samt Team und Buzz, zurück kommt nur der Name.
  // Ohne Team zählt der GM keinen Buzz. Deshalb alles, was im Raum fehlt, noch einmal schicken.
  function nachtragen() {
    const p = raum?.players?.[mp.me];
    if (!p) return; // multiplayer.js meldet uns gerade neu an, danach kommt die nächste Änderung
    const d = p.data || {}, neu = {};
    if (tv) { if (!d.tv) neu.tv = true; }
    else {
      if (Number.isInteger(ich.team) && d.team !== ich.team) neu.team = ich.team;
      if (st?.buzz && meinBuzz === st.buzz.n && d.buzz?.n !== meinBuzz) neu.buzz = { n: meinBuzz, t: Multiplayer.NOW() };
      if (meinTipp && st?.frage?.wette?.id === meinTipp.id && d.wette?.id !== meinTipp.id) neu.wette = { ...meinTipp, t: Multiplayer.NOW() };
      if (finMein && st?.screen === 'finale' && d.fin?.id !== finMein.id) neu.fin = finMein;
    }
    if (Object.keys(neu).length) mp.setMine(neu).catch(() => {});
  }
  function merken() { if (!tv) localStorage.setItem(MERK, JSON.stringify({ ...ich, zeit: Date.now() })); }
  function teamSetzen(i) {
    ich.team = i;
    ich.teamName = i == null ? null : st.teams[i]?.n ?? null;
    merken();
    mp.setMine({ team: i });
  }
  // Der GM kann in der Lobby Teams löschen, dann rutschen die Nummern: über den Namen wiederfinden
  function teamAbgleichen() {
    if (!ich.teamName || !st.teams.length) return;
    const i = st.teams.findIndex(t => t.n === ich.teamName);
    if (i !== ich.team) teamSetzen(i >= 0 ? i : null);
  }

  const teamWahl = () => `<div class="ansage" style="margin-top:10px">Zu welchem Team gehörst du?</div>
    <div class="teamwahl">${st.teams.map((t, i) =>
      `<button class="btn" type="button" data-team="${i}" style="--i:${i};border-color:${t.f};color:${t.f}">${fotoHtml(i)}${esc(t.n)}</button>`).join('')}</div>`;

  const fotoHtml = (i, cls = 'tfoto') => fotos[i] ? `<img class="${cls}" src="${esc(fotos[i])}" alt="">` : '';

  // Vor dem Start: Team aussuchen, sehen wer schon wo ist
  function lobby(team) {
    const leute = Object.entries(raum.players || {}).filter(([id, p]) => id !== raum.hostId && !p.data?.tv).map(([, p]) => p);
    return `${tv ? `<div class="tvcode"><div><div class="kicker">Raumcode</div><span class="code">${esc(code)}</span></div>${qrBild(raumLink(code))}
        <p class="sub">Mitspielen: QR-Code scannen oder ${esc(location.host + location.pathname)} öffnen, <b>Raum beitreten</b>, Code eingeben</p></div>` : '<div class="gross lobbytitel">Lobby</div>'}
      <p class="sub">${st.teams.length ? (tv ? 'Sucht euch am Handy ein Team aus.' : team == null ? 'Such dir ein Team aus.' : 'Du bist drin.') + ' Der Gamemaster startet, sobald alle da sind' : 'Der Gamemaster legt gerade die Teams an'}<span class="punkte3"><i>.</i><i>.</i><i>.</i></span></p>
      <div class="teamwahl lobbyteams">${st.teams.map((t, i) => {
        const wer = leute.filter(p => p.data?.team === i).map(p => `<span class="namechip">${esc(p.name)}</span>`).join('');
        return `<button class="btn${i === team ? ' primary' : ''}" type="button" data-team="${i}" style="--i:${i};--c:${t.f};border-color:${t.f};${i === team ? '' : `color:${t.f}`}">${fotoHtml(i)}${esc(t.n)}<span class="namen">${wer || '<span class="leer">noch keiner</span>'}</span></button>`;
      }).join('')}</div>${lobbyKats()}`;
  }

  // Welche Kategorien drankommen, mit kurzer Erklärung, damit sich alle schon einstellen können
  function lobbyKats() {
    const karte = (k, i) => `<div class="katkarte" style="--i:${i}"><b>${esc(k.e)} ${esc(k.n)}</b>${k.x ? `<small>${esc(k.x)}</small>` : ''}</div>`;
    const r1 = st.kats?.r1 || [], r2 = st.kats?.r2 || [];
    if (!r1.length) return '';
    return `<div class="lobbykats"><div class="kicker">${r2.length ? 'Kategorien Runde 1' : 'Die Kategorien'}</div><div class="katkarten">${r1.map(karte).join('')}</div>
      ${r2.length ? `<div class="kicker">Runde 2</div><div class="katkarten">${r2.map(karte).join('')}</div>` : ''}</div>`;
  }

  // Wer ist gerade dran: auf dem Brett das wählende Team, bei der Frage das mit der Farbe der Ansage
  const aktivesTeam = () => st.screen === 'brett' ? st.waehlt
    : st.screen === 'blitz' ? st.blitz?.t ?? -1
    : st.screen !== 'frage' ? -1
    : st.frage?.dranI ?? (st.frage?.farbe ? st.teams.findIndex(t => t.f === st.frage.farbe) : -1);

  // Animationen nur beim Wechsel der Ansicht, nicht bei jedem Neuzeichnen (das passiert bei jeder Änderung im Raum)
  let letzteAnsicht = '', altZu = null, altLoesung = null, altBuzzN = null, altBuzzer = '', jubelEnde = '', altEv, altUeb = '';

  // Ist der GM weg (Handy gesperrt, Tab zu), steht sonst einfach alles still
  function gmHinweis(an) {
    const el = document.getElementById('gmWeg');
    if (an && !el) document.body.insertAdjacentHTML('beforeend', '<div id="gmWeg">⏳ Der Gamemaster ist kurz weg, gleich geht’s weiter …</div>');
    if (!an) el?.remove();
  }

  // Alles, was man sieht, hängt davon ab. Buzzert oder tippt jemand anders, ändert sich hier meist nichts, dann bleibt die Ansicht stehen
  let altBild = '', altDran = false;
  const bildKey = () => JSON.stringify([st, ich, meinBuzz, meinTipp, finMein, fotos.map(f => f.length), !!raum.players?.[raum.hostId], Math.round(versatz / 200),
    st.screen === 'lobby' && Object.values(raum.players || {}).map(p => [p.name, p.data?.team, p.data?.tv]), st.frage?.wette && st.frage.wette.ende > Date.now() + versatz]);
  const duDran = (an, farbe) => { box.classList.toggle('duDran', an); if (an) box.style.setProperty('--c', farbe); };

  function zeichnen() {
    if (raum && st && st.screen !== 'zu') {
      const key = bildKey();
      if (key === altBild) return;
      altBild = key;
    } else { altBild = ''; duDran(false); endspurt(false); }
    gmHinweis(!!raum && !!st && !['zu', 'ende'].includes(st.screen) && !raum.players?.[raum.hostId]);
    if (!raum || st?.screen === 'zu') return void (audio.pause(), tv && H.musik(null), box.innerHTML = '<p class="sub">Der Raum ist zu. Der Gamemaster hat das Spiel beendet.</p>');
    if (!st) return void (box.innerHTML = '<p class="sub">Warte auf den Gamemaster …</p>');
    teamAbgleichen();
    const team = Number.isInteger(ich.team) && st.teams[ich.team] ? ich.team : null;
    const ansicht = [st.screen, st.brett?.titel, st.frage?.kat, st.frage?.q, st.fin?.phase, st.tut?.i, st.blitz?.phase, st.blitz?.t].join('|');
    const neu = ansicht !== letzteAnsicht;
    letzteAnsicht = ansicht;
    const diff = punkteDiff();
    const aktiv = aktivesTeam();
    const kopf = tv ? `<div class="ich"><span>📺 Raum <b>${esc(code)}</b></span><span>Mitmachen: Abräumen öffnen, Code <b>${esc(code)}</b></span></div>`
      : `<div class="ich"><span>Raum <b>${esc(code)}</b> · ${esc(ich.name)}${team != null ? ` · <b style="color:${st.teams[team].f}">${esc(st.teams[team].n)}</b>` : ''}</span>
      ${team != null && st.screen !== 'ende' ? '<button class="btn ghost" type="button" data-wechseln style="padding:4px 10px;font-size:11px">Team wechseln</button>' : ''}</div>`;
    const teams = `<div class="teams">${st.teams.map((t, i) =>
      `<div class="team${i === aktiv ? ' aktiv' : ''}${t.fe ? ' feuer' : ''}${i === H.spitze(st.teams.map(x => x.p)) ? ' vorn' : ''}${i === team ? ' mein' : ''}" style="--c:${t.f}">${fotoHtml(i)}<div class="n">${esc(t.n)}</div><div class="p">${punkte(diff ? diff.alt[i] ?? t.p : t.p)}</div>${t.j ? `<div class="jz">🔤${t.j.b || 0} 🦝${t.j.k || 0}</div>` : ''}</div>`).join('')}</div>`;
    let inhalt = '';
    if (st.screen === 'lobby') inhalt = lobby(team);
    else if (team == null && !tv) inhalt = teamWahl();
    else if (st.screen === 'brett' && st.brett) inhalt = brett(st.brett, neu);
    else if (st.screen === 'frage' && st.frage) inhalt = frage(st.frage, team);
    else if (st.screen === 'tutorial' && st.tut?.f?.[st.tut.i]) inhalt = H.tutorialHtml(st.tut.f[st.tut.i], st.tut.i, st.tut.f.length, st.teams, neu);
    else if (st.screen === 'blitz' && st.blitz) inhalt = blitz(st.blitz, team);
    else if (st.screen === 'finale' && st.fin) inhalt = finale(st.fin, team);
    else if (st.screen === 'pause') inhalt = `<div class="gross slam">Runde vorbei!</div><p class="sub">${esc(st.pause || '')}</p>${rangliste(team)}`;
    else if (st.screen === 'ende') inhalt = ende(team);
    else inhalt = '<p class="sub">Gleich geht’s los …</p>';

    // Medien (Bilder, Audio) nur neu bauen, wenn sie sich ändern, sonst flackert es und Musik bricht ab
    const alteMedien = box.querySelector('#sMedien');
    // Vom Brett zur Frage: das gewählte Feld merken, bevor es weg ist
    const [zeile, spalte] = st.screen === 'frage' && st.frage?.feld || [], altesBrett = zeile >= 0 && box.querySelector('.brett');
    const feld = altesBrett && altesBrett.querySelectorAll('.feld')[zeile * altesBrett.querySelectorAll('.kopf').length + spalte];
    const flug = feld && [feld.getBoundingClientRect(), feld.textContent, altesBrett.querySelectorAll('.kopf')[spalte].textContent, st.frage.er];
    const tippt = document.activeElement?.id === 'finIn' ? document.activeElement.value : null; // Eingabe überlebt das Neuzeichnen
    box.innerHTML = `<div class="ansicht${neu ? ' neu' : ''}">${tv && st.screen === 'lobby' ? '' : kopf}${st.screen === 'lobby' || st.screen === 'ende' ? '' : teams}${inhalt}</div>`;
    const neueMedien = box.querySelector('#sMedien');
    if (neueMedien) {
      const f = st.frage, key = JSON.stringify([f.bilder, f.zoom && f.zoom.replace(/--[oz]:[^;]*;?/g, '')]);
      if (alteMedien && key === medienKey) neueMedien.replaceWith(alteMedien);
      else { medienKey = key; neueMedien.innerHTML = medien(f); }
      const zb = box.querySelector('#sMedien .zoombox');
      if (zb && f.auf) { zoomHalt(zb); zb.classList.add('auf'); }
      else if (zb) { if (!zb.fahrt) zb.setAttribute('style', f.zoom); zb.classList.remove('auf'); }
    }
    zoomZeigen();
    if (tippt != null && $('finIn')) { $('finIn').value = tippt; $('finIn').focus(); }
    if (diff) punkteZeigen(diff, team);
    const geflogen = flug && H.feldFlug(...flug);
    if (neu) ansichtNeu(team, geflogen);
    ereignisse(team, geflogen);
    const binDran = team != null && aktiv === team && !st.frage?.loesung;
    duDran(binDran, st.teams[team]?.f);
    if (binDran && !altDran && st.screen === 'brett') { banner('🎯 Ihr wählt!', '', st.teams[team].f); navigator.vibrate?.([60, 40, 60]); }
    altDran = binDran;
    uhrZeigen();
    musikSteuern();
    clearTimeout(wettTakt); // Tippzeit vorbei: Knöpfe weg, auch wenn sich sonst nichts tut
    const rest = st.frage?.wette ? st.frage.wette.ende - Date.now() - versatz : 0;
    if (rest > 0) wettTakt = setTimeout(zeichnen, rest + 50);
  }

  // Beim Wechsel: Ton und ein bisschen Show
  function ansichtNeu(team, geflogen) {
    if (st.screen === 'frage' && !geflogen) ton('feld');
    if (st.screen === 'pause') { ton('joker'); window.fx?.burst('confetti', .6); }
    if (st.screen === 'ende') siegerShow(team);
  }

  // Lösung, Buzzer auf, wer gebuzzert hat: jeweils einmal ansagen
  function ereignisse(team, geflogen) {
    const f = st.screen === 'frage' ? st.frage : null;
    const loesung = f?.loesung || null;
    if (loesung && loesung !== altLoesung) box.querySelector('.loesung')?.classList.add('frisch');
    altLoesung = loesung;
    const n = st.buzz?.n ?? null;
    if (n && n !== altBuzzN && !st.buzz.gesperrt?.includes(team)) {
      banner('⚡ Buzzer offen!', geflogen ? 'gold' : 'gold sofort'); // bei „Alle gegen alle“ erst das Feld aufdecken
      navigator.vibrate?.([60, 60, 60]);
    }
    altBuzzN = n;
    const wer = st.buzzer && f && !loesung ? `${st.buzzer.name}|${st.buzzer.team}` : '';
    if (wer && wer !== altBuzzer) {
      const t = st.teams[st.buzzer.team];
      banner(`<small>am schnellsten</small>⚡ ${esc(st.buzzer.name)}`, 'sofort', t?.f);
    }
    altBuzzer = wer;
    const ueb = f?.er ? `${f.kat}|${f.er.n}` : '';
    if (ueb && ueb !== altUeb && !loesung && !geflogen) { banner(`<small>Überraschungsfeld</small>${esc(f.er.e)} ${esc(f.er.n)}`, 'gold'); navigator.vibrate?.([40, 40, 120]); }
    altUeb = ueb;
    // Joker: einmal groß ansagen, wer was gesetzt hat
    const ev = f?.ev, id = ev?.id ?? null;
    if (id && altEv !== undefined && id !== altEv) {
      const t = st.teams[ev.t], wer = esc(ev.wer || t?.n || 'Gamemaster');
      banner(ev.art === 'k' ? `<small>Punkte-Klau!</small>🦝 ${wer}` : `<small>Buchstaben-Joker</small>🔤 ${wer}`, '', t?.f);
      navigator.vibrate?.([40, 40, 40]);
      ton('joker');
    }
    altEv = id;
  }

  function brett(b, neu) {
    const zu = (b.werte || []).map((_, z) => b.zu?.[z] || '').join('');
    const frischZu = i => altZu && altZu.length === zu.length && altZu[i] !== '1' && zu[i] === '1';
    let i = 0;
    const html = `<div class="kicker">${esc(b.titel)}</div>
    <div class="brett" style="--spalten:${b.kats.length}">
      ${b.kats.map((k, s) => `<div class="kopf" style="--i:${s}">${esc(k)}</div>`).join('')}
      ${b.werte.map((w, z) => b.kats.map((_, s) => {
        const idx = i++, weg = b.zu?.[z]?.[s] === '1';
        return `<button class="feld${frischZu(idx) ? ' gerade' : ''}" type="button" tabindex="-1" style="--i:${z + s}" ${weg ? 'disabled' : ''}>${punkte(w)}</button>`;
      }).join('')).join('')}
    </div><div class="ansage">${esc(b.wer)}</div>`;
    altZu = zu;
    return html;
  }

  function medien(f) {
    return (f.bilder || []).map((b, i) => i === 0 && f.zoom
      ? `<div class="zoombox"><img src="${esc(b.src)}" alt="" draggable="false"></div>`
      : `<img src="${esc(b.src)}" alt="" class="${esc(b.cls)}">`).join('')
      + (f.audio ? '<div class="hoerhin"><span class="welle"><i></i><i></i><i></i><i></i><i></i></span>Der Gamemaster spielt den Ausschnitt ab, hör hin.</div>' : '');
  }

  function frage(f, team) {
    const darf = st.buzz && !st.buzz.gesperrt?.includes(team);
    const gebuzzert = st.buzz && meinBuzz === st.buzz.n;
    const musikAn = f.musik?.an && !f.loesung;
    return `<div class="frage-box${musikAn ? ' musik' : ''}">
        <div class="kicker">${esc(f.kat)}</div>
        <div class="ereignis">${f.er ? `${esc(f.er.e)} ${esc(f.er.n)}: ${esc(f.er.x)}` : ''}</div>
        <div class="${esc(f.cls)}">${esc(f.q)}</div>
        <div class="sub">${esc(f.sub)}</div>
        <div class="medien" id="sMedien"></div>
        <div class="joker">${esc(f.joker)}</div>
        ${f.klau && !f.loesung ? `<div class="klauinfo">🦝 <b style="color:${esc(st.teams[f.klau.von]?.f || '')}">${esc(st.teams[f.klau.von]?.n || '')}</b> klaut die Punkte, wenn <b style="color:${esc(st.teams[f.klau.gegen]?.f || '')}">${esc(st.teams[f.klau.gegen]?.n || '')}</b> richtig liegt</div>` : ''}
        <div class="uhr" id="sUhr" hidden><div class="balken"><i></i></div><b></b></div>
        ${f.loesung ? `<div class="loesung zeigt">${f.loesung}</div>` : ''}
      </div>
      ${f.dran ? `<div class="zug" style="--c:${esc(f.farbe || 'var(--gold-hi)')}"><div class="ansage" style="margin:0">${esc(f.dran)}</div>
        ${st.buzzer && !f.loesung ? `<div class="warum">⚡ ${esc(st.buzzer.name)} war am schnellsten</div>` : ''}</div>` : ''}
      ${st.buzz && tv ? '<div class="ansage tvbuzz">⚡ Buzzer offen!</div>' : st.buzz ? (darf
        ? `<button class="buzzer" type="button" data-buzz ${gebuzzert ? 'disabled' : ''}>${gebuzzert ? 'Gebuzzert!' : 'BUZZ!'}</button>`
        : '<p class="sub">Dein Team lag schon falsch, jetzt sind die anderen dran.</p>') : ''}
      ${wetten(f, team)}${jokerLeiste(f, team)}`;
  }

  // Mitwetten: Schafft es das Team am Zug? Ein Tipp pro Team, nur solange die Zeit läuft
  function wetten(f, team) {
    const w = f.wette, name = i => `<b style="color:${esc(st.teams[i]?.f || '')}">${esc(st.teams[i]?.n || '')}</b>`;
    if (!w) {
      const erg = f.wettErg;
      return erg ? `<div class="wetten">👀 ${erg.gut?.length ? `Richtig getippt: ${erg.gut.map(name).join(', ')} · +${punkte(erg.plus)}` : 'Niemand hat richtig getippt'}</div>` : '';
    }
    const zeit = w.ende - Date.now() - versatz > 0, da = w.da || [];
    if (tv) return `<div class="wetten">👀 ${zeit ? 'Mitwetten läuft' : 'Tipps sind zu'}: ${da.length} von ${st.teams.length - 1} Teams haben getippt</div>`;
    if (team === f.dranI) return '';
    const mein = meinTipp?.id === w.id ? meinTipp : null;
    if (mein || da.includes(team)) return `<div class="wetten">👀 ${mein ? `Dein Tipp: ${mein.r ? '👍 schafft es' : '👎 schafft es nicht'}` : 'Dein Team hat schon getippt'}</div>`;
    return zeit ? `<div class="wetten">👀 Schafft ${name(f.dranI)} das? Richtig getippt: +${punkte(w.w)}
      <div class="wettknoepfe"><button class="btn ok" type="button" data-wette="1">👍 Schafft es</button><button class="btn nein" type="button" data-wette="0">👎 Schafft es nicht</button></div></div>` : '';
  }

  // Blitzrunde: alle sehen die Fragen, antworten darf nur das Team am Zug
  function blitz(b, team) {
    const t = st.teams[b.t] || {}, mein = b.t === team, name = `<b style="--c:${esc(t.f)}">${esc(t.n)}</b>`;
    const stand = `${b.n || 0} richtig · +${punkte(b.plus || 0)}`, kopf = '<div class="kicker">⚡ Blitzrunde</div>';
    if (b.phase === 'bereit') return `${kopf}<div class="gross slam">${mein ? 'Ihr seid dran!' : esc(t.n)}</div>
      <p class="sub">${b.sek} Sekunden, so viele Fragen wie möglich. Jede richtige bringt +${punkte(b.wert)}, falsch kostet nichts.</p>`;
    if (b.phase === 'um') return `${kopf}<div class="gross slam">⏰ Zeit um!</div><div class="ansage">${name}: ${stand}</div>`;
    return `${kopf}<div class="uhr" id="sUhr" hidden><div class="balken"><i></i></div><b></b></div>
      <div class="frage-box"><div class="frage${/[\p{L}\p{N}]/u.test(b.q) ? '' : ' emoji'}">${esc(b.q)}</div><div class="sub">${esc(b.sub)}</div></div>
      <div class="ansage">${mein ? 'Laut antworten!' : `${name} antwortet`}</div>
      <div class="blitzstand">${stand}${b.letzte ? ` · eben: <span class="${b.letzte.ok ? 'ja' : 'nein'}">${b.letzte.ok ? '✔' : '✘'} ${esc(b.letzte.a)}</span>` : ''}</div>`;
  }

  // Wett-Finale: erst Einsatz setzen, dann Antwort tippen, am Ende alle Ergebnisse. TV sieht nur, wer schon so weit ist.
  function finale(f, team) {
    const mein = team != null && !tv ? f.teams[team] : null, ichSchon = finMein?.id === f.id ? finMein : {};
    const stand = was => `<div class="finteams">${f.teams.map((t, i) => `<div style="--c:${esc(st.teams[i]?.f || '')}">${esc(st.teams[i]?.n || '')}
      <small>${t[was] ? '✔ fertig' : '… überlegt noch'}</small></div>`).join('')}</div>`;
    let h = `<div class="kicker">Wett-Finale · ${esc(f.kat)}</div>`;
    if (f.phase === 'einsatz') {
      h += `<div class="gross slam">Wie viel setzt ihr?</div><p class="sub">Richtig: Einsatz dazu. Falsch: Einsatz weg. Die anderen sehen ihn erst am Ende.</p>`;
      if (mein) h += `${mein.g ? `<div class="ansage">✔ Euer Einsatz${ichSchon.e != null ? `: ${punkte(ichSchon.e)}` : ' ist drin'}</div>` : ''}
        <form class="add-row finform" data-fin="e"><input id="finIn" type="number" inputmode="numeric" min="0" max="${f.max[team]}" step="50" placeholder="0 – ${punkte(f.max[team])}" aria-label="Einsatz" required>
        <button class="btn primary" type="submit">${mein.g ? 'Ändern' : 'Setzen'}</button></form>`;
      return h + stand('g');
    }
    h += `<div class="frage-box"><div class="frage${f.q.length > 110 ? ' lang' : ''}">${esc(f.q)}</div>${f.a ? `<div class="loesung zeigt">${esc(f.a)}</div>` : ''}</div>`;
    if (f.phase === 'frage') {
      if (mein) h += `<form class="add-row finform" data-fin="a"><input id="finIn" maxlength="120" placeholder="Eure Antwort" autocomplete="off" aria-label="Antwort" required>
        <button class="btn primary" type="submit">${mein.b ? 'Ändern' : 'Abschicken'}</button></form>${mein.b ? `<p class="sub">✔ Beim Gamemaster: „${esc(ichSchon.a || '…')}“</p>` : ''}`;
      return h + stand('b');
    }
    return h + `<div class="finteams">${f.teams.map((t, i) => `<div style="--c:${esc(st.teams[i]?.f || '')}">${esc(st.teams[i]?.n || '')}
      ${t.a ? `<span class="antwort">„${esc(t.a)}“</span>` : ''}<span class="${t.r ? 'plus' : 'minus'}">${t.r ? '+' : '−'}${punkte(t.e || 0)}</span></div>`).join('')}</div>`;
  }
  box.addEventListener('submit', e => {
    const form = e.target.closest('[data-fin]'), f = st?.fin;
    if (!form || !f || tv) return;
    e.preventDefault();
    const v = $('finIn').value.trim();
    if (!v || !Number.isInteger(ich.team)) return;
    finMein = finMein?.id === f.id ? finMein : { id: f.id };
    if (form.dataset.fin === 'e') finMein.e = Math.max(0, Math.min(f.max[ich.team] ?? 0, Math.round(+v) || 0));
    else finMein.a = v.slice(0, 120);
    finMein.n = Multiplayer.NOW(); // Serverzeit: bei mehreren Handys im Team gilt die neueste Meldung
    mp.setMine({ fin: finMein });
    $('finIn').value = '';
    $('finIn').blur();
    navigator.vibrate?.(40);
    ton('joker');
  });

  // Eigene Joker: Buchstaben nur fürs Team am Zug, Punkte-Klau nur gegen ein anderes Team, solange es noch nicht gewertet ist
  function jokerLeiste(f, team) {
    const j = st.teams[team]?.j;
    if (!j || f.loesung || !(j.b || j.k)) return '';
    const knopf = (art, n, text) => n ? `<button class="btn" type="button" data-joker="${art}" ${(art === 'b' ? f.jb : f.jk)?.includes(team) ? '' : 'disabled'}>${text} · ${n}</button>` : '';
    return `<div class="jokerleiste">${knopf('b', j.b, '🔤 Buchstaben')}${knopf('k', j.k, '🦝 Punkte klauen')}</div>`;
  }

  // Rangliste und Siegerehrung baut abraeumen.html, der GM-Bildschirm zeigt dieselben
  const rangfolge = () => H.rangfolge(st.teams);
  const rangliste = team => H.ranglisteHtml(st.teams, fotos, team);
  const ende = team => H.siegerHtml(st.teams, fotos, team, st.awards || []);
  function siegerShow(team) {
    const mein = rangfolge().find(t => t.i === team);
    const key = st.ende + '|' + team;
    if (jubelEnde === key) return;
    jubelEnde = key;
    ton('richtig');
    if (mein?.platz === 1) {
      [0, 600, 1300, 2200, 3200].forEach((ms, k) => setTimeout(() => window.fx?.burst(k % 2 ? 'coins' : 'confetti', 1.2), ms));
      navigator.vibrate?.([80, 60, 80, 60, 200]);
    } else {
      window.fx?.burst('confetti', .8);
      setTimeout(() => window.fx?.burst('coins', .6), 900);
    }
  }

  // Punkte: alte Werte merken, nach dem Zeichnen hochrollen lassen, +/- schweben über dem Team
  function punkteDiff() {
    const neu = st.teams.map(t => t.p), alt = alteTeams;
    alteTeams = neu;
    if (!alt || alt.length !== neu.length || alt.every((p, i) => p === neu[i])) return null;
    return { alt, neu };
  }
  let vorn = null;
  function punkteZeigen({ alt, neu }, team) {
    vorn ??= H.spitze(alt) >= 0 ? H.spitze(alt) : null;
    const boxen = box.querySelectorAll('.teams .team');
    neu.forEach((p, i) => {
      if (p === alt[i]) return;
      const el = boxen[i];
      if (!el) return;
      const pEl = el.querySelector('.p');
      pEl.dataset.fxText = punkte(alt[i]);
      window.fx?.roll ? window.fx.roll(pEl, punkte(p)) : (pEl.textContent = punkte(p));
      const d = p - alt[i], s = document.createElement('span');
      s.className = `schild ${d > 0 ? 'plus' : 'minus'}`;
      s.textContent = `${d > 0 ? '+' : '−'}${punkte(Math.abs(d))}`;
      el.append(s);
      el.classList.add(d > 0 ? 'jubel' : 'patzer');
      setTimeout(() => el.classList.remove('jubel', 'patzer'), 1200);
    });
    if (st.screen !== 'ende') { // Führungswechsel, in der Blitzrunde erst wenn die Zeit um ist
      const v = H.spitze(neu);
      if (v >= 0) { if (vorn != null && v !== vorn && st.screen !== 'blitz') setTimeout(() => { banner(`<small>Neue Führung</small>👑 ${esc(st.teams[v]?.n)}`, '', st.teams[v]?.f); ton('krone'); }, 900); if (st.screen !== 'blitz') vorn = v; }
    }
    const plus = neu[team] > alt[team] ? team : neu.findIndex((p, i) => p > alt[i]), minus = neu.findIndex((p, i) => p < alt[i]);
    if (plus >= 0) {
      ton('richtig', st.screen === 'blitz' ? Math.min(12, Math.max(0, (st.blitz?.folge || 1) - 1)) : 0);
      navigator.vibrate?.([30, 40, 30]);
      if (plus === team) { window.fx?.burst('confetti', st.screen === 'blitz' ? .3 : 1.2); if (st.screen !== 'blitz') banner(`🎉 +${punkte(neu[plus] - alt[plus])} für euch!`, 'gold'); }
      else window.fx?.burst('coins', .8);
    } else if (minus >= 0) {
      ton('falsch');
      navigator.vibrate?.(200);
      if (minus === team) { document.body.classList.remove('autsch'); void document.body.offsetWidth; document.body.classList.add('autsch'); }
    }
  }

  // Zoom-Duell: Bild zoomt heraus wie beim GM, gerechnet mit Serverzeit
  function zoomZeigen() {
    const zl = st.screen === 'frage' && st.frage?.zl, zb = box.querySelector('#sMedien .zoombox');
    if (!zl || !zb || st.frage.auf) return;
    zb.classList.toggle('laeuft', zl.an);
    zoomFahrt(zb, zl, Date.now() + versatz);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st) zoomZeigen(); }); // verdeckt gestartet: Stelle nachstellen

  let uhrTakt = null;
  function uhrZeigen() {
    clearInterval(uhrTakt);
    endspurt(false);
    const u = st.uhr, el = box.querySelector('#sUhr'), knapp = st.screen === 'blitz' ? 10 : 5;
    if (!u || !el || st.frage?.loesung) return;
    el.hidden = false;
    let zuletzt;
    const schritt = () => {
      const rest = Math.max(0, u.ende - (Date.now() + versatz)), s = Math.ceil(rest / 1000);
      if (s !== zuletzt) {
        el.querySelector('b').textContent = rest ? s : '⏰ Zeit um!';
        balkenLauf(el.querySelector('i'), rest, u.sek);
        el.classList.toggle('knapp', s <= knapp);
        el.classList.toggle('um', !rest);
        endspurt(s <= knapp && s > 0);
        if (s <= knapp && s > 0) ton(s <= 5 ? 'tick' : 'herz');
      }
      zuletzt = s;
      if (!rest) {
        clearInterval(uhrTakt);
        if (umGemeldet !== u.ende) { umGemeldet = u.ende; ton('um'); }
      }
    };
    schritt();
    uhrTakt = setInterval(schritt, 100);
  }

  // Musik folgt dem GM: gleiche Stelle, gleicher Zeitpunkt
  function musikSteuern() {
    if (tv) H.musik(st?.screen === 'zu' ? null : st?.bgm || null); // Hintergrundmusik spielt online der TV
    const m = st.frage?.musik, key = JSON.stringify(m || null);
    if (key === musikKey) return;
    musikKey = key;
    if (!m || st.frage?.loesung && !m.an) { audio.pause(); return; }
    if (audio.src !== m.src) audio.src = m.src;
    const pos = m.pos + (m.an ? (Date.now() + versatz - m.um) / 1000 : 0);
    try { audio.currentTime = Math.max(0, pos); } catch {}
    if (m.an) audio.play().catch(tonHinweis);
    else audio.pause();
  }

  box.addEventListener('click', e => {
    if (tv) return; // der Fernseher spielt nicht mit
    const t = e.target.closest('[data-team]');
    if (t) { teamSetzen(+t.dataset.team); return zeichnen(); }
    if (e.target.closest('[data-wechseln]')) { teamSetzen(null); return zeichnen(); }
    const jk = e.target.closest('[data-joker]');
    if (jk && !jk.disabled) {
      const art = jk.dataset.joker;
      if (!confirm(art === 'k' ? 'Punkte-Klau einsetzen? Liegt das Team am Zug richtig, bekommt ihr die Punkte.' : 'Buchstaben-Joker einsetzen? Ihr seht 10 % der Lösung.')) return;
      mp.setMine({ joker: { art, n: Date.now() } });
      jk.disabled = true;
      return;
    }
    const wt = e.target.closest('[data-wette]');
    if (wt && st?.frage?.wette) {
      meinTipp = { id: st.frage.wette.id, r: wt.dataset.wette === '1' };
      mp.setMine({ wette: { ...meinTipp, t: Multiplayer.NOW() } });
      navigator.vibrate?.(40);
      ton('joker');
      return zeichnen();
    }
    buzzern(e);
  });
  // Buzzer zählt schon beim Aufsetzen des Fingers: schneller, und der Tipp geht nicht verloren, wenn die Ansicht
  // zwischen Aufsetzen und Loslassen neu gezeichnet wird. Der Klick oben bleibt für die Tastatur.
  function buzzern(e) {
    if (tv || !e.target.closest('[data-buzz]') || !st?.buzz || meinBuzz === st.buzz.n) return;
    meinBuzz = st.buzz.n;
    mp.setMine({ team: ich.team, buzz: { n: meinBuzz, t: Multiplayer.NOW() } }).catch(() => {}); // abgelehnt: nachtragen() schickt ihn noch einmal
    navigator.vibrate?.(60);
    ton('joker');
    zeichnen();
  }
  box.addEventListener('pointerdown', buzzern);

  let versatz = 0;
  await mp.ready;
  firebase.database().ref('.info/serverTimeOffset').on('value', s => { versatz = s.val() || 0; });
  if (ich?.name) beitreten(ich.name);
  else beitretenForm();
}
