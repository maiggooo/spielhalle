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

/* ————— Host: GM-Gerät ————— */
async function abrHost(A) {
  const { $, esc } = A;
  window.abrOnline?.schliessen();
  const mp = Multiplayer.create(ONLINE_SPIEL, { maxPlayers: 40 });
  const uhr = serverUhr();
  let code = typeof A.S?.online === 'string' ? A.S.online : null;
  if (code) { // nach Neuladen: in den alten Raum zurück und wieder Host werden
    try { await mp.join(code, 'Gamemaster'); await mp.ref('hostId').set(mp.me); }
    catch { code = null; }
  }
  if (!code) code = await mp.host('Gamemaster', {});
  if (A.S) {
    A.S.online = code; A.sichern();
    // Nach Neuladen sind die Team-Fotos hier weg, im Raum liegen sie noch: zurückholen, sonst verschwinden sie bei allen
    const alt = (await mp.ref('state/fotos').get().catch(() => null))?.val() || [];
    A.S.teams.forEach((t, i) => { if (alt[i] && !A.fotos[t.name]) A.fotos[t.name] = alt[i]; });
  }

  let raum = null, zuletzt = '', fotosZuletzt = '', musik = null;
  let buzz = null;      // { n, seit } solange der Buzzer offen ist
  let buzzer = null;    // wer zuletzt am schnellsten war: { name, team }
  let frageKey = '';

  const mitspieler = () => Object.entries(raum?.players || {}).filter(([id]) => id !== raum.hostId);

  // Vor dem Start (Setup = Lobby): nur die Teams, damit sich alle schon eins aussuchen können
  const teamsJetzt = () => A.S ? A.S.teams : A.lobbyTeams;

  function zustand() {
    if (!A.S) return { screen: 'lobby', teams: A.lobbyTeams.map(t => ({ n: t.name, f: t.farbe, p: 0 })) };
    const S = A.S, screen = document.querySelector('.screen.on')?.id.replace('screen-', '') || 'setup';
    const st = { screen, teams: S.teams.map(t => ({ n: t.name, f: t.farbe, p: t.punkte })), waehlt: S.waehlt };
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
      if (A.uhr && !$('uhr').hidden) st.uhr = { ende: A.uhr.ende + uhr.versatz, sek: A.uhr.sek };
      if (musik && au && musik.src === au.src) st.frage.musik = musik;
    }
    if (screen === 'pause') st.pause = `${$('pauseTitel').textContent}: ${$('pauseText').textContent}`;
    if (screen === 'ende') st.ende = $('sieger').textContent;
    if (buzz) st.buzz = { n: buzz.n, gesperrt: A.S.offen?.versucht || [] };
    if (buzzer) st.buzzer = buzzer;
    return st;
  }

  // Buzzer ist offen, solange eine Frage läuft, niemand dran ist und noch Teams übrig sind (nach „Falsch“)
  function buzzLage() {
    const offen = !!(A.S && A.aktuell && A.S.offen && A.dranIndex() === -1 && A.uebrig().length);
    const key = A.S && A.aktuell ? `${A.aktuell.k}-${A.aktuell.w}-${A.S.runde}` : '';
    if (key !== frageKey) { frageKey = key; buzzer = null; }
    if (offen && !buzz) buzz = { n: Date.now() }; // eindeutige Runde, alte Buzzes zählen nicht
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
    if (fj !== fotosZuletzt) { fotosZuletzt = fj; mp.setState({ fotos }); }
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
  function raumZeigen() {
    if (zu) return; // späte Firebase-Meldungen nach dem Schließen
    const leute = mitspieler(), teams = teamsJetzt();
    const proTeam = teams.map((t, i) => ({ t, wer: leute.filter(([, p]) => p.data?.team === i).map(([, p]) => p.name) }));
    const ohne = leute.filter(([, p]) => !Number.isInteger(p.data?.team) || !teams[p.data.team]).map(([, p]) => p.name);
    const liste = `<ul>${proTeam.map(({ t, wer }) => `<li><b style="color:${t.farbe}">${esc(t.name)}</b>: ${wer.length ? wer.map(esc).join(', ') : '—'}</li>`).join('')}
      ${ohne.length ? `<li>Noch ohne Team: ${ohne.map(esc).join(', ')}</li>` : ''}</ul>`;
    const offen = $('raum').querySelector('details')?.open;
    const html = !A.S
      ? `<div class="lobby"><div class="kicker">Raumcode</div><span class="code">${esc(code)}</span>
          <div>Die anderen öffnen Abräumen, tippen auf <b>Raum beitreten</b> und geben den Code ein.
          <button class="btn ghost" type="button" data-teilen>Link schicken</button></div></div>
        <b>${leute.length} ${leute.length === 1 ? 'Mitspieler ist' : 'Mitspieler sind'} da</b>${teams.length ? liste : '<div>Leg unten Teams an, dann können sich alle eins aussuchen.</div>'}`
      : `<details ${offen ? 'open' : ''}><summary>📡 <span class="code">${esc(code)}</span> · ${leute.length} Mitspieler</summary>${liste}</details>
        ${buzz ? '<div class="buzz">⚡ Buzzer ist offen …</div>' : buzzer ? `<div class="buzz">⚡ ${esc(buzzer.name)} (${esc(A.S.teams[buzzer.team]?.name)}) war am schnellsten</div>` : ''}`;
    $('raum').hidden = false;
    if (html !== raumHtml) { raumHtml = html; $('raum').innerHTML = html; }
  }
  const teilen = e => {
    if (!e.target.closest('[data-teilen]')) return;
    e.preventDefault();
    const url = raumLink(code);
    if (navigator.share) navigator.share({ title: 'Abräumen', text: `Mach mit bei Abräumen, Raum ${code}`, url }).catch(() => {});
    else navigator.clipboard?.writeText(url).then(() => alert('Link kopiert'));
  };
  $('raum').addEventListener('click', teilen);

  mp.onChange(r => {
    if (!r) return;
    raum = r;
    buzzPruefen();
    raumZeigen();
  });

  window.abrOnline = {
    code,
    senden,
    schliessen() {
      zu = true;
      MUSIK_EVENTS.forEach(t => document.removeEventListener(t, musikMelden, true));
      $('raum').removeEventListener('click', teilen);
      $('raum').hidden = true;
      $('raum').innerHTML = '';
      mp.setState({ spiel: { screen: 'zu' } }).finally(() => mp.leave()); // Mitspieler sehen „Raum ist zu“
      window.abrOnline = null;
    }
  };
  senden();
}

/* ————— Mitspieler ————— */
async function abrSpieler(code, H) {
  const { $, esc, punkte, ton } = H;
  const box = $('spieler');
  const mp = Multiplayer.create(ONLINE_SPIEL, { maxPlayers: 40 });
  const MERK = `abraeumen-raum-${code}`;
  let ich = null;
  try { ich = JSON.parse(sessionStorage.getItem(MERK)); } catch {}
  let st = null, raum = null, fotos = [], meinBuzz = null, alteTeams = null, medienKey = '', musikKey = '', umGemeldet = 0;

  // Ein Audio-Element für alles; der erste Tipper schaltet es frei (sonst blockt vor allem iOS den Ton)
  const audio = new Audio();
  audio.preload = 'auto';
  const freischalten = () => { audio.play().then(() => audio.pause()).catch(() => {}); ton('feld'); };
  document.addEventListener('pointerdown', freischalten, { once: true });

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
    try { await mp.join(code, name); }
    catch (e) { return beitretenForm(e.message === 'Raum nicht gefunden' ? `Raum ${code} gibt es nicht (mehr). Code richtig?` : e.message); }
    ich = { name, team: ich?.team ?? null };
    sessionStorage.setItem(MERK, JSON.stringify(ich));
    if (Number.isInteger(ich.team)) mp.setMine({ team: ich.team });
    mp.onChange(r => {
      raum = r;
      st = r?.state?.spiel || null;
      if (st) st.teams ??= []; // Firebase speichert leere Listen nicht
      fotos = r?.state?.fotos || [];
      zeichnen();
    });
  }

  const teamWahl = () => `<div class="ansage" style="margin-top:10px">Zu welchem Team gehörst du?</div>
    <div class="teamwahl">${st.teams.map((t, i) =>
      `<button class="btn" type="button" data-team="${i}" style="--i:${i};border-color:${t.f};color:${t.f}">${fotoHtml(i)}${esc(t.n)}</button>`).join('')}</div>`;

  const fotoHtml = (i, cls = 'tfoto') => fotos[i] ? `<img class="${cls}" src="${esc(fotos[i])}" alt="">` : '';

  // Vor dem Start: Team aussuchen, sehen wer schon wo ist
  function lobby(team) {
    const leute = Object.entries(raum.players || {}).filter(([id]) => id !== raum.hostId).map(([, p]) => p);
    return `<div class="gross lobbytitel">Lobby</div>
      <p class="sub">${st.teams.length ? (team == null ? 'Such dir ein Team aus.' : 'Du bist drin.') + ' Der Gamemaster startet, sobald alle da sind' : 'Der Gamemaster legt gerade die Teams an'}<span class="punkte3"><i>.</i><i>.</i><i>.</i></span></p>
      <div class="teamwahl lobbyteams">${st.teams.map((t, i) => {
        const wer = leute.filter(p => p.data?.team === i).map(p => `<span class="namechip">${esc(p.name)}</span>`).join('');
        return `<button class="btn${i === team ? ' primary' : ''}" type="button" data-team="${i}" style="--i:${i};--c:${t.f};border-color:${t.f};${i === team ? '' : `color:${t.f}`}">${fotoHtml(i)}${esc(t.n)}<span class="namen">${wer || '<span class="leer">noch keiner</span>'}</span></button>`;
      }).join('')}</div>`;
  }

  // Wer ist gerade dran: auf dem Brett das wählende Team, bei der Frage das mit der Farbe der Ansage
  const aktivesTeam = () => st.screen === 'brett' ? st.waehlt
    : st.screen === 'frage' && st.frage?.farbe ? st.teams.findIndex(t => t.f === st.frage.farbe) : -1;

  // Animationen nur beim Wechsel der Ansicht, nicht bei jedem Neuzeichnen (das passiert bei jeder Änderung im Raum)
  let letzteAnsicht = '', altZu = null, altLoesung = null, altBuzzN = null, altBuzzer = '', jubelEnde = '';

  function zeichnen() {
    if (!raum || st?.screen === 'zu') return void (audio.pause(), box.innerHTML = '<p class="sub">Der Raum ist zu. Der Gamemaster hat das Spiel beendet.</p>');
    if (!st) return void (box.innerHTML = '<p class="sub">Warte auf den Gamemaster …</p>');
    const team = Number.isInteger(ich.team) && st.teams[ich.team] ? ich.team : null;
    const ansicht = [st.screen, st.brett?.titel, st.frage?.kat, st.frage?.q].join('|');
    const neu = ansicht !== letzteAnsicht;
    letzteAnsicht = ansicht;
    const diff = punkteDiff();
    const aktiv = aktivesTeam();
    const kopf = `<div class="ich"><span>Raum <b>${esc(code)}</b> · ${esc(ich.name)}${team != null ? ` · <b style="color:${st.teams[team].f}">${esc(st.teams[team].n)}</b>` : ''}</span>
      ${team != null && st.screen !== 'ende' ? '<button class="btn ghost" type="button" data-wechseln style="padding:4px 10px;font-size:11px">Team wechseln</button>' : ''}</div>`;
    const teams = `<div class="teams">${st.teams.map((t, i) =>
      `<div class="team${i === aktiv ? ' aktiv' : ''}${i === team ? ' mein' : ''}" style="--c:${t.f}">${fotoHtml(i)}<div class="n">${esc(t.n)}</div><div class="p">${punkte(diff ? diff.alt[i] ?? t.p : t.p)}</div></div>`).join('')}</div>`;
    let inhalt = '';
    if (st.screen === 'lobby') inhalt = lobby(team);
    else if (team == null) inhalt = teamWahl();
    else if (st.screen === 'brett' && st.brett) inhalt = brett(st.brett, neu);
    else if (st.screen === 'frage' && st.frage) inhalt = frage(st.frage, team);
    else if (st.screen === 'pause') inhalt = `<div class="gross slam">Runde vorbei!</div><p class="sub">${esc(st.pause || '')}</p>${rangliste(team)}`;
    else if (st.screen === 'ende') inhalt = ende(team);
    else inhalt = '<p class="sub">Gleich geht’s los …</p>';

    // Medien (Bilder, Audio) nur neu bauen, wenn sie sich ändern, sonst flackert es und Musik bricht ab
    const alteMedien = box.querySelector('#sMedien');
    box.innerHTML = `<div class="ansicht${neu ? ' neu' : ''}">${kopf}${st.screen === 'lobby' || st.screen === 'ende' ? '' : teams}${inhalt}</div>`;
    const neueMedien = box.querySelector('#sMedien');
    if (neueMedien) {
      const f = st.frage, key = JSON.stringify([f.bilder, f.zoom && f.zoom.replace(/--o:[^;]*;?/, '')]);
      if (alteMedien && key === medienKey) neueMedien.replaceWith(alteMedien);
      else { medienKey = key; neueMedien.innerHTML = medien(f); }
      const zb = box.querySelector('#sMedien .zoombox');
      if (zb) { zb.setAttribute('style', f.zoom); zb.classList.toggle('auf', f.auf); }
    }
    if (diff) punkteZeigen(diff, team);
    if (neu) ansichtNeu(team);
    ereignisse(team);
    uhrZeigen();
    musikSteuern();
  }

  // Beim Wechsel: Ton und ein bisschen Show
  function ansichtNeu(team) {
    if (st.screen === 'frage') ton('feld');
    if (st.screen === 'pause') { ton('joker'); window.fx?.burst('confetti', .6); }
    if (st.screen === 'ende') siegerShow(team);
  }

  // Lösung, Buzzer auf, wer gebuzzert hat: jeweils einmal ansagen
  function ereignisse(team) {
    const f = st.screen === 'frage' ? st.frage : null;
    const loesung = f?.loesung || null;
    if (loesung && loesung !== altLoesung) box.querySelector('.loesung')?.classList.add('frisch');
    altLoesung = loesung;
    const n = st.buzz?.n ?? null;
    if (n && n !== altBuzzN && !st.buzz.gesperrt?.includes(team)) {
      banner('⚡ Buzzer offen!', 'gold');
      navigator.vibrate?.([60, 60, 60]);
    }
    altBuzzN = n;
    const wer = st.buzzer && f && !loesung ? `${st.buzzer.name}|${st.buzzer.team}` : '';
    if (wer && wer !== altBuzzer) {
      const t = st.teams[st.buzzer.team];
      banner(`<small>am schnellsten</small>⚡ ${esc(st.buzzer.name)}`, '', t?.f);
    }
    altBuzzer = wer;
  }

  // Große Ansage quer über den Bildschirm, liegt außerhalb von box und übersteht das Neuzeichnen
  function banner(html, art = '', farbe = '') {
    const el = document.createElement('div');
    el.className = `banner ${art}`;
    if (farbe) el.style.setProperty('--c', farbe);
    el.innerHTML = `<div>${html}</div>`;
    document.body.append(el);
    setTimeout(() => el.remove(), 1900);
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
        <div class="${esc(f.cls)}">${esc(f.q)}</div>
        <div class="sub">${esc(f.sub)}</div>
        <div class="medien" id="sMedien"></div>
        <div class="joker">${esc(f.joker)}</div>
        <div class="uhr" id="sUhr" hidden><div class="balken"><i></i></div><b></b></div>
        ${f.loesung ? `<div class="loesung zeigt">${f.loesung}</div>` : ''}
      </div>
      ${f.dran ? `<div class="zug" style="--c:${esc(f.farbe || 'var(--gold-hi)')}"><div class="ansage" style="margin:0">${esc(f.dran)}</div>
        ${st.buzzer && !f.loesung ? `<div class="warum">⚡ ${esc(st.buzzer.name)} war am schnellsten</div>` : ''}</div>` : ''}
      ${st.buzz ? (darf
        ? `<button class="buzzer" type="button" data-buzz ${gebuzzert ? 'disabled' : ''}>${gebuzzert ? 'Gebuzzert!' : 'BUZZ!'}</button>`
        : '<p class="sub">Dein Team lag schon falsch, jetzt sind die anderen dran.</p>') : ''}`;
  }

  // Rangliste mit Balken, gleiche Punkte = gleicher Platz
  function rangfolge() {
    const r = st.teams.map((t, i) => ({ ...t, i })).sort((a, b) => b.p - a.p);
    r.forEach(t => { t.platz = r.findIndex(x => x.p === t.p) + 1; });
    return r;
  }
  function rangliste(team) {
    const r = rangfolge(), max = Math.max(1, ...r.map(t => Math.abs(t.p)));
    return `<div class="rangliste">${r.map((t, k) => `<div class="rang${t.i === team ? ' mein' : ''}" style="--c:${t.f};--i:${k};--w:${Math.max(4, Math.abs(t.p) / max * 100)}%">
      <b>${t.platz}.</b>${fotoHtml(t.i)}<span class="n">${esc(t.n)}</span><span class="bar"><i></i></span><span class="p">${punkte(t.p)}</span></div>`).join('')}</div>`;
  }

  // Siegerehrung: Podest (2 · 1 · 3), Krone, eigene Schlagzeile, der Rest darunter
  function ende(team) {
    const r = rangfolge(), mein = r.find(t => t.i === team);
    const geteilt = r.filter(t => t.platz === 1).length > 1;
    const titel = !mein ? 'Abgeräumt!'
      : mein.platz === 1 ? (geteilt ? 'Gleichstand an der Spitze!' : 'Ihr habt gewonnen!')
      : mein.platz === 2 ? 'Platz 2, knapp vorbei!' : `Platz ${mein.platz}`;
    const podest = [r[1], r[0], r[2]].filter(Boolean);
    const medaille = ['🥇', '🥈', '🥉'];
    return `<div class="sieger${mein?.platz === 1 ? ' gewonnen' : ''}">
      <div class="strahlen" aria-hidden="true"></div>
      <div class="kicker">Siegerehrung</div>
      <div class="gross slam">${esc(titel)}</div>
      <div class="podest">${podest.map(t => `<div class="stufe p${t.platz}${t.i === team ? ' mein' : ''}" style="--c:${t.f}">
        ${t.platz === 1 ? '<div class="krone">👑</div>' : ''}
        <div class="kopfbild">${fotos[t.i] ? `<img src="${esc(fotos[t.i])}" alt="">` : medaille[t.platz - 1] || '🎖️'}</div>
        <div class="n">${esc(t.n)}</div><div class="p">${punkte(t.p)}</div>
        <div class="sockel"><span>${t.platz}</span></div></div>`).join('')}</div>
      ${r.length > 3 ? rangliste(team).replace('class="rangliste"', 'class="rangliste rest"') : ''}
    </div>`;
  }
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
  function punkteZeigen({ alt, neu }, team) {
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
    const plus = neu.findIndex((p, i) => p > alt[i]), minus = neu.findIndex((p, i) => p < alt[i]);
    if (plus >= 0) {
      ton('richtig');
      navigator.vibrate?.([30, 40, 30]);
      if (plus === team) { window.fx?.burst('confetti', 1.2); banner(`🎉 +${punkte(neu[plus] - alt[plus])} für euch!`, 'gold'); }
      else window.fx?.burst('coins', .8);
    } else if (minus >= 0) {
      ton('falsch');
      navigator.vibrate?.(200);
      if (minus === team) { document.body.classList.remove('autsch'); void document.body.offsetWidth; document.body.classList.add('autsch'); }
    }
  }

  let uhrTakt = null;
  function uhrZeigen() {
    clearInterval(uhrTakt);
    const u = st.uhr, el = box.querySelector('#sUhr');
    if (!u || !el || st.frage?.loesung) return;
    el.hidden = false;
    let zuletzt;
    const schritt = () => {
      const rest = Math.max(0, u.ende - (Date.now() + versatz)), s = Math.ceil(rest / 1000);
      el.querySelector('i').style.transform = `scaleX(${rest / u.sek / 1000})`;
      el.querySelector('b').textContent = rest ? s : '⏰ Zeit um!';
      el.classList.toggle('knapp', s <= 5);
      el.classList.toggle('um', !rest);
      if (s !== zuletzt && s <= 5 && s > 0) ton('tick');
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
    const m = st.frage?.musik, key = JSON.stringify(m || null);
    if (key === musikKey) return;
    musikKey = key;
    if (!m || st.frage?.loesung && !m.an) { audio.pause(); return; }
    if (audio.src !== m.src) audio.src = m.src;
    const pos = m.pos + (m.an ? (Date.now() + versatz - m.um) / 1000 : 0);
    try { audio.currentTime = Math.max(0, pos); } catch {}
    if (m.an) audio.play().catch(() => { box.insertAdjacentHTML('afterbegin', '<p class="sub">🔊 Tipp einmal irgendwo hin, damit du die Musik hörst.</p>'); });
    else audio.pause();
  }

  box.addEventListener('click', e => {
    const t = e.target.closest('[data-team]');
    if (t) { ich.team = +t.dataset.team; sessionStorage.setItem(MERK, JSON.stringify(ich)); mp.setMine({ team: ich.team }); return zeichnen(); }
    if (e.target.closest('[data-wechseln]')) { ich.team = null; sessionStorage.setItem(MERK, JSON.stringify(ich)); mp.setMine({ team: null }); return zeichnen(); }
    const b = e.target.closest('[data-buzz]');
    if (b && st?.buzz && meinBuzz !== st.buzz.n) {
      meinBuzz = st.buzz.n;
      mp.setMine({ buzz: { n: st.buzz.n, t: Multiplayer.NOW() } });
      navigator.vibrate?.(60);
      ton('joker');
      zeichnen();
    }
  });

  let versatz = 0;
  await mp.ready;
  firebase.database().ref('.info/serverTimeOffset').on('value', s => { versatz = s.val() || 0; });
  if (ich?.name) beitreten(ich.name);
  else beitretenForm();
}
