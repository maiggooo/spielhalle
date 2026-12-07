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
  if (A.S) { A.S.online = code; A.sichern(); }

  let raum = null, zuletzt = '', musik = null;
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
  let st = null, raum = null, meinBuzz = null, alteTeams = null, medienKey = '', musikKey = '', umGemeldet = 0;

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
      zeichnen();
    });
  }

  const teamWahl = () => `<div class="ansage" style="margin-top:10px">Zu welchem Team gehörst du?</div>
    <div class="teamwahl">${(st?.teams || []).map((t, i) =>
      `<button class="btn" type="button" data-team="${i}" style="border-color:${t.f};color:${t.f}">${esc(t.n)}</button>`).join('')}</div>`;

  // Vor dem Start: Team aussuchen, sehen wer schon wo ist
  function lobby(team) {
    const leute = Object.entries(raum.players || {}).filter(([id]) => id !== raum.hostId).map(([, p]) => p);
    return `<div class="gross" style="font-size:clamp(28px, 7vw, 50px)">Lobby</div>
      <p class="sub">${st.teams.length ? (team == null ? 'Such dir ein Team aus.' : 'Du bist drin.') + ' Der Gamemaster startet, sobald alle da sind.' : 'Der Gamemaster legt gerade die Teams an …'}</p>
      <div class="teamwahl">${st.teams.map((t, i) => {
        const wer = leute.filter(p => p.data?.team === i).map(p => esc(p.name)).join(', ');
        return `<button class="btn${i === team ? ' primary' : ''}" type="button" data-team="${i}" style="flex-direction:column;border-color:${t.f};${i === team ? '' : `color:${t.f}`}">${esc(t.n)}<small style="display:block;font-weight:500;text-transform:none;letter-spacing:0;opacity:.8">${wer || '—'}</small></button>`;
      }).join('')}</div>`;
  }

  function zeichnen() {
    if (!raum || st?.screen === 'zu') return void (audio.pause(), box.innerHTML = '<p class="sub">Der Raum ist zu. Der Gamemaster hat das Spiel beendet.</p>');
    if (!st) return void (box.innerHTML = '<p class="sub">Warte auf den Gamemaster …</p>');
    const team = Number.isInteger(ich.team) && st.teams[ich.team] ? ich.team : null;
    effekte();
    const kopf = `<div class="ich"><span>Raum <b>${esc(code)}</b> · ${esc(ich.name)}${team != null ? ` · <b style="color:${st.teams[team].f}">${esc(st.teams[team].n)}</b>` : ''}</span>
      ${team != null ? '<button class="btn ghost" type="button" data-wechseln style="padding:4px 10px;font-size:11px">Team wechseln</button>' : ''}</div>`;
    const teams = `<div class="teams">${st.teams.map((t, i) =>
      `<div class="team${i === team ? ' dran' : ''}" style="--c:${t.f}"><div class="n">${esc(t.n)}</div><div class="p">${punkte(t.p)}</div></div>`).join('')}</div>`;
    let inhalt = '';
    if (st.screen === 'lobby') inhalt = lobby(team);
    else if (team == null) inhalt = teamWahl();
    else if (st.screen === 'brett' && st.brett) inhalt = brett(st.brett);
    else if (st.screen === 'frage' && st.frage) inhalt = frage(st.frage, team);
    else if (st.screen === 'pause') inhalt = `<div class="gross" style="font-size:clamp(28px, 7vw, 50px)">Pause</div><p class="sub">${esc(st.pause || '')}</p>`;
    else if (st.screen === 'ende') inhalt = `<div class="kicker">Gewonnen hat</div><div class="gross">${esc(st.ende || '')}</div>`;
    else inhalt = '<p class="sub">Gleich geht’s los …</p>';

    // Medien (Bilder, Audio) nur neu bauen, wenn sie sich ändern, sonst flackert es und Musik bricht ab
    const alteMedien = box.querySelector('#sMedien');
    box.innerHTML = kopf + (st.screen === 'lobby' ? '' : teams) + inhalt;
    const neueMedien = box.querySelector('#sMedien');
    if (neueMedien) {
      const f = st.frage, key = JSON.stringify([f.bilder, f.zoom && f.zoom.replace(/--o:[^;]*;?/, '')]);
      if (alteMedien && key === medienKey) neueMedien.replaceWith(alteMedien);
      else { medienKey = key; neueMedien.innerHTML = medien(f); }
      const zb = box.querySelector('#sMedien .zoombox');
      if (zb) { zb.setAttribute('style', f.zoom); zb.classList.toggle('auf', f.auf); }
    }
    uhrZeigen();
    musikSteuern();
  }

  const brett = b => `<div class="kicker">${esc(b.titel)}</div>
    <div class="brett" style="grid-template-columns:repeat(${b.kats.length}, minmax(0, 1fr))">
      ${b.kats.map(k => `<div class="kopf">${esc(k)}</div>`).join('')}
      ${b.werte.map((w, z) => b.kats.map((_, s) => `<button class="feld" type="button" tabindex="-1" ${b.zu?.[z]?.[s] === '1' ? 'disabled' : ''}>${punkte(w)}</button>`).join('')).join('')}
    </div><div class="ansage">${esc(b.wer)}</div>`;

  function medien(f) {
    return (f.bilder || []).map((b, i) => i === 0 && f.zoom
      ? `<div class="zoombox"><img src="${esc(b.src)}" alt="" draggable="false"></div>`
      : `<img src="${esc(b.src)}" alt="" class="${esc(b.cls)}">`).join('')
      + (f.audio ? '<p class="sub">🎧 Der Gamemaster spielt den Ausschnitt ab, hör hin.</p>' : '');
  }

  function frage(f, team) {
    const darf = st.buzz && !st.buzz.gesperrt?.includes(team);
    const gebuzzert = st.buzz && meinBuzz === st.buzz.n;
    return `<div class="frage-box">
        <div class="kicker">${esc(f.kat)}</div>
        <div class="${esc(f.cls)}">${esc(f.q)}</div>
        <div class="sub">${esc(f.sub)}</div>
        <div class="medien" id="sMedien"></div>
        <div class="joker">${esc(f.joker)}</div>
        <div class="uhr" id="sUhr" hidden><div class="balken"><i></i></div><b></b></div>
        ${f.loesung ? `<div class="loesung on">${f.loesung}</div>` : ''}
      </div>
      ${f.dran ? `<div class="zug" style="--c:${esc(f.farbe || 'var(--gold-hi)')}"><div class="ansage" style="margin:0">${esc(f.dran)}</div>
        ${st.buzzer && !f.loesung ? `<div class="warum">⚡ ${esc(st.buzzer.name)} war am schnellsten</div>` : ''}</div>` : ''}
      ${st.buzz ? (darf
        ? `<button class="buzzer" type="button" data-buzz ${gebuzzert ? 'disabled' : ''}>${gebuzzert ? 'Gebuzzert!' : 'BUZZ!'}</button>`
        : '<p class="sub">Dein Team lag schon falsch, jetzt sind die anderen dran.</p>') : ''}`;
  }

  // Punkte gestiegen oder gefallen: Ton und Wackeln wie beim GM, Lösung neu: Ton
  function effekte() {
    const neu = st.teams.map(t => t.p);
    if (alteTeams && alteTeams.length === neu.length) {
      const plus = neu.findIndex((p, i) => p > alteTeams[i]), minus = neu.findIndex((p, i) => p < alteTeams[i]);
      if (plus >= 0) { ton('richtig'); window.fx?.burst('coins', 1); navigator.vibrate?.([30, 40, 30]); setTimeout(() => wackeln(plus, 'jubel'), 0); }
      else if (minus >= 0) { ton('falsch'); navigator.vibrate?.(200); setTimeout(() => wackeln(minus, 'patzer'), 0); }
    }
    alteTeams = neu;
  }
  function wackeln(i, cls) {
    const el = box.querySelectorAll('.teams .team')[i];
    el?.classList.add(cls);
    setTimeout(() => el?.classList.remove(cls), 1200);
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
