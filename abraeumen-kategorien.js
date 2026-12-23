// Kategorien für „Abräumen“ (abraeumen.html).
//
// Jede Kategorie ist ein Eintrag in KATEGORIEN:
//    { id:'xyz', name:'Name', emoji:'🎲', async frage(stufe, nimm, schwer) { … return { q, a, … }; } }
//    schwer: true im Schwer-Modus. Listen nehmen im Normal-Modus nur ihren bekannten Anfang (siehe fenster).
//    stufe: 1–8, je höher, desto schwerer. Im Schwer-Modus 1–5 = 100–500 (Runde 1), 6–8 = 1000/1500/2000 (Runde 2),
//    sonst höchstens 5 mit halben Stufen (Zuordnung: STUFE und STUFE_NORMAL in abraeumen.html). Tabellen je Stufe
//    deshalb mit wert() lesen (Zahlen, Zwischenwert) oder mit ganz() (würfelt bei 3,5 zwischen Stufe 3 und 4).
//    nimm(liste): zufälliges Element, das in diesem Spiel noch nicht dran war (und möglichst auch in
//    früheren Spielen nicht, das merkt sich der Browser).
//    extra: true  → wird nie zufällig gewählt, nur von Hand (Fragen aus „Der Dümmste fliegt“).
//    Im Setup stehen die Kategorien nach Themen sortiert: Zuordnung in GRUPPEN unten.
//    Kurze Erklärung (erscheint beim Drüberfahren im Setup und auf dem Brett): in ERKLAERUNGEN unten.
//
// Für eine Kategorie aus einer Liste reicht meist:
//    listenKategorie('id', 'Name', '🎲', LISTE, eintrag => ({ q, a }))
//    LISTE ist nach Schwierigkeit sortiert (leicht zuerst). Jede Stufe zieht aus einem Fenster von
//    mindestens 30 Einträgen, die Fenster wandern mit der Stufe nach hinten und überlappen sich.
//
// Eine Frage ist ein Objekt:
//    q            Fragetext (Pflicht)
//    a            Antwort (Pflicht)
//    sub          Kleiner Zusatz unter der Frage, für alle sichtbar (z. B. „±4 °C zählt“)
//    info         Notiz nur für den Gamemaster
//    bild         Bild-URL, wird mit der Frage gezeigt
//    silhouette   true: Bild erst schwarz, beim Auflösen in Farbe
//    audio        Audio-URL (Player erscheint unter der Frage, startet erst auf Knopfdruck)
//    loesungsbild Bild-URL, die erst beim Auflösen erscheint
//    zoom         Zahl: Bild so stark vergrößert zeigen (Ausschnitt), beim Auflösen ganz
//    quelle       [[Text, Link], …]: Quellenangabe und Lizenz, klein unter der Lösung (Wikimedia-Bilder bekommen ihre von selbst)
//    schild       true: Frage als Autokennzeichen darstellen
//    karte        [Breite, Länge, Zoom]: beim Auflösen eine Karte mit Stecknadel zeigen
// Kategorie mit duell: true: alle Teams dürfen sofort antworten (Buzzer bzw. reinrufen), siehe Zoom-Duell.

const MIN_FRAGEN = 30;
const holeJSON = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} bei ${new URL(url, location.href).hostname}`);
  return r.json();
};
const bereich = (von, bis) => Array.from({ length: bis - von + 1 }, (_, i) => von + i);
const zahlDE = (n, stellen = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen });
const CC_BY_SA = 'https://creativecommons.org/licenses/by-sa/4.0/deed.de';
// Texte aus Wikipedia: Artikel (mit Autorenliste), Lizenz und Hinweis auf Änderungen
const wikiQuelle = (titel, geaendert, sprache = 'de') =>
  [[`Text: Wikipedia, „${titel}“`, `https://${sprache}.wikipedia.org/wiki/${encodeURIComponent(titel.replace(/ /g, '_'))}`], ['CC BY-SA 4.0', CC_BY_SA], [geaendert]];
const zufall = (von, bis) => von + Math.floor(Math.random() * (bis - von + 1));
const ganz = stufe => Math.floor(stufe) + (Math.random() < stufe % 1);
const wert = (tabelle, stufe) => { const i = Math.floor(stufe) - 1, r = stufe % 1; return r ? tabelle[i] * (1 - r) + tabelle[i + 1] * r : tabelle[i]; };
const jahre = n => `${n} ${n === 1 ? 'Jahr' : 'Jahre'}`;

// Fenster einer sortierten Liste für eine Stufe, mindestens MIN_FRAGEN groß.
// Schwer-Modus: ganze Liste, Stufen 1–8. Normal: nur der bekannte Anfang (BEKANNT, mindestens 40 Einträge),
// Stufen 1–5 darauf verteilt, mit größeren Fenstern für mehr Abwechslung.
const BEKANNT = 0.4;
function fenster(liste, stufe, schwer = true, bekannt = BEKANNT) {
  const max = schwer ? 8 : 5;
  if (!schwer) liste = liste.slice(0, Math.max(40, Math.ceil(liste.length * bekannt)));
  const g = Math.min(Math.max(MIN_FRAGEN, Math.ceil(liste.length / (schwer ? 4 : 3))), liste.length);
  const start = Math.round((Math.min(stufe, max) - 1) * (liste.length - g) / (max - 1));
  return liste.slice(start, start + g);
}
// bekannt: Anteil für den Normal-Modus, größer bei Listen, in denen fast alles geläufig ist
const listenKategorie = (id, name, emoji, liste, machFrage, bekannt) =>
  ({ id, name, emoji, frage: async (stufe, nimm, schwer) => machFrage(nimm(fenster(liste, stufe, schwer, bekannt)), stufe) });

/* ————— Länder (nach Bekanntheit sortiert): Code, Name, Hauptstadt, Notiz ————— */
const LAENDER = [
  ['de', 'Deutschland', 'Berlin'], ['fr', 'Frankreich', 'Paris'], ['it', 'Italien', 'Rom'], ['es', 'Spanien', 'Madrid'],
  ['us', 'USA', 'Washington, D.C.'], ['gb', 'Großbritannien', 'London'], ['jp', 'Japan', 'Tokio'], ['br', 'Brasilien', 'Brasília'],
  ['ca', 'Kanada', 'Ottawa'], ['ch', 'Schweiz', 'Bern'], ['at', 'Österreich', 'Wien'], ['tr', 'Türkei', 'Ankara'],
  ['gr', 'Griechenland', 'Athen'], ['nl', 'Niederlande', 'Amsterdam'], ['cn', 'China', 'Peking'], ['ru', 'Russland', 'Moskau'],
  ['pl', 'Polen', 'Warschau'], ['se', 'Schweden', 'Stockholm'], ['no', 'Norwegen', 'Oslo'], ['dk', 'Dänemark', 'Kopenhagen'],
  ['pt', 'Portugal', 'Lissabon'], ['be', 'Belgien', 'Brüssel'], ['ie', 'Irland', 'Dublin'], ['fi', 'Finnland', 'Helsinki'],
  ['au', 'Australien', 'Canberra'], ['in', 'Indien', 'Neu-Delhi'], ['mx', 'Mexiko', 'Mexiko-Stadt'], ['ar', 'Argentinien', 'Buenos Aires'],
  ['eg', 'Ägypten', 'Kairo'], ['kr', 'Südkorea', 'Seoul'], ['za', 'Südafrika', 'Pretoria', 'Regierungssitz; Parlament in Kapstadt'], ['cz', 'Tschechien', 'Prag'],
  ['hu', 'Ungarn', 'Budapest'], ['hr', 'Kroatien', 'Zagreb'], ['ua', 'Ukraine', 'Kiew'], ['il', 'Israel', 'Jerusalem', 'international umstritten, viele Botschaften sind in Tel Aviv'],
  ['th', 'Thailand', 'Bangkok'], ['ma', 'Marokko', 'Rabat'], ['tn', 'Tunesien', 'Tunis'], ['sa', 'Saudi-Arabien', 'Riad'],
  ['ae', 'Vereinigte Arabische Emirate', 'Abu Dhabi'], ['is', 'Island', 'Reykjavík'], ['nz', 'Neuseeland', 'Wellington'], ['cl', 'Chile', 'Santiago de Chile'],
  ['co', 'Kolumbien', 'Bogotá'], ['pe', 'Peru', 'Lima'], ['cu', 'Kuba', 'Havanna'], ['jm', 'Jamaika', 'Kingston'],
  ['ro', 'Rumänien', 'Bukarest'], ['bg', 'Bulgarien', 'Sofia'], ['rs', 'Serbien', 'Belgrad'], ['si', 'Slowenien', 'Ljubljana'],
  ['sk', 'Slowakei', 'Bratislava'], ['lu', 'Luxemburg', 'Luxemburg'], ['mt', 'Malta', 'Valletta'], ['cy', 'Zypern', 'Nikosia'],
  ['ee', 'Estland', 'Tallinn'], ['lv', 'Lettland', 'Riga'], ['lt', 'Litauen', 'Vilnius'], ['ve', 'Venezuela', 'Caracas'],
  ['id', 'Indonesien', 'Jakarta'], ['ph', 'Philippinen', 'Manila'], ['vn', 'Vietnam', 'Hanoi'], ['sg', 'Singapur', 'Singapur'],
  ['my', 'Malaysia', 'Kuala Lumpur'], ['pk', 'Pakistan', 'Islamabad'], ['ir', 'Iran', 'Teheran'], ['iq', 'Irak', 'Bagdad'],
  ['af', 'Afghanistan', 'Kabul'], ['sy', 'Syrien', 'Damaskus'], ['lb', 'Libanon', 'Beirut'], ['jo', 'Jordanien', 'Amman'],
  ['qa', 'Katar', 'Doha'], ['kw', 'Kuwait', 'Kuwait-Stadt'], ['ng', 'Nigeria', 'Abuja'], ['ke', 'Kenia', 'Nairobi'],
  ['et', 'Äthiopien', 'Addis Abeba'], ['gh', 'Ghana', 'Accra'], ['sn', 'Senegal', 'Dakar'], ['dz', 'Algerien', 'Algier'],
  ['ly', 'Libyen', 'Tripolis'], ['kp', 'Nordkorea', 'Pjöngjang'], ['mn', 'Mongolei', 'Ulan Bator'], ['np', 'Nepal', 'Kathmandu'],
  ['bd', 'Bangladesch', 'Dhaka'], ['lk', 'Sri Lanka', 'Sri Jayawardenepura Kotte', 'Colombo ist die größte Stadt'], ['mm', 'Myanmar', 'Naypyidaw'], ['kh', 'Kambodscha', 'Phnom Penh'],
  ['la', 'Laos', 'Vientiane'], ['kz', 'Kasachstan', 'Astana'], ['uz', 'Usbekistan', 'Taschkent'], ['ge', 'Georgien', 'Tiflis'],
  ['am', 'Armenien', 'Jerewan'], ['az', 'Aserbaidschan', 'Baku'], ['by', 'Belarus', 'Minsk'], ['md', 'Moldau', 'Chișinău'],
  ['al', 'Albanien', 'Tirana'], ['mk', 'Nordmazedonien', 'Skopje'], ['ba', 'Bosnien und Herzegowina', 'Sarajevo'], ['me', 'Montenegro', 'Podgorica'],
  ['xk', 'Kosovo', 'Pristina'], ['ad', 'Andorra', 'Andorra la Vella'], ['mc', 'Monaco', 'Monaco'], ['sm', 'San Marino', 'San Marino'],
  ['li', 'Liechtenstein', 'Vaduz'], ['va', 'Vatikanstadt', 'Vatikanstadt'], ['bo', 'Bolivien', 'Sucre', 'Regierungssitz ist La Paz'], ['py', 'Paraguay', 'Asunción'],
  ['uy', 'Uruguay', 'Montevideo'], ['ec', 'Ecuador', 'Quito'], ['pa', 'Panama', 'Panama-Stadt'], ['cr', 'Costa Rica', 'San José'],
  ['gt', 'Guatemala', 'Guatemala-Stadt'], ['hn', 'Honduras', 'Tegucigalpa'], ['sv', 'El Salvador', 'San Salvador'], ['ni', 'Nicaragua', 'Managua'],
  ['do', 'Dominikanische Republik', 'Santo Domingo'], ['ht', 'Haiti', 'Port-au-Prince'], ['bs', 'Bahamas', 'Nassau'], ['tz', 'Tansania', 'Dodoma', 'größte Stadt ist Daressalam'],
  ['ug', 'Uganda', 'Kampala'], ['rw', 'Ruanda', 'Kigali'], ['cm', 'Kamerun', 'Yaoundé'], ['ci', 'Elfenbeinküste', 'Yamoussoukro', 'Wirtschaftszentrum ist Abidjan'],
  ['sd', 'Sudan', 'Khartum'], ['ss', 'Südsudan', 'Juba'], ['so', 'Somalia', 'Mogadischu'], ['ao', 'Angola', 'Luanda'],
  ['mz', 'Mosambik', 'Maputo'], ['zw', 'Simbabwe', 'Harare'], ['zm', 'Sambia', 'Lusaka'], ['na', 'Namibia', 'Windhoek'],
  ['bw', 'Botswana', 'Gaborone'], ['mg', 'Madagaskar', 'Antananarivo'], ['cd', 'Demokratische Republik Kongo', 'Kinshasa'], ['cg', 'Republik Kongo', 'Brazzaville'],
  ['ml', 'Mali', 'Bamako'], ['ne', 'Niger', 'Niamey'], ['td', 'Tschad', 'N’Djamena'], ['bf', 'Burkina Faso', 'Ouagadougou'],
  ['mr', 'Mauretanien', 'Nouakchott'], ['ye', 'Jemen', 'Sanaa'], ['om', 'Oman', 'Maskat'], ['bh', 'Bahrain', 'Manama'],
  ['tm', 'Turkmenistan', 'Aschgabat'], ['kg', 'Kirgisistan', 'Bischkek'], ['tj', 'Tadschikistan', 'Duschanbe'], ['bt', 'Bhutan', 'Thimphu'],
  ['mv', 'Malediven', 'Malé'], ['bn', 'Brunei', 'Bandar Seri Begawan'], ['tl', 'Osttimor', 'Dili'], ['pg', 'Papua-Neuguinea', 'Port Moresby'],
  ['fj', 'Fidschi', 'Suva'], ['ws', 'Samoa', 'Apia'], ['to', 'Tonga', 'Nukuʻalofa'], ['vu', 'Vanuatu', 'Port Vila'],
  ['sb', 'Salomonen', 'Honiara'], ['sc', 'Seychellen', 'Victoria'], ['mu', 'Mauritius', 'Port Louis'], ['km', 'Komoren', 'Moroni'],
  ['dj', 'Dschibuti', 'Dschibuti'], ['er', 'Eritrea', 'Asmara'], ['bi', 'Burundi', 'Gitega', 'bis 2019 Bujumbura'], ['mw', 'Malawi', 'Lilongwe'],
  ['ls', 'Lesotho', 'Maseru'], ['sz', 'Eswatini', 'Mbabane', 'früher Swasiland; königliche Hauptstadt ist Lobamba'], ['gm', 'Gambia', 'Banjul'], ['gn', 'Guinea', 'Conakry'],
  ['gw', 'Guinea-Bissau', 'Bissau'], ['sl', 'Sierra Leone', 'Freetown'], ['lr', 'Liberia', 'Monrovia'], ['tg', 'Togo', 'Lomé'],
  ['bj', 'Benin', 'Porto-Novo', 'Regierungssitz ist Cotonou'], ['ga', 'Gabun', 'Libreville'], ['gq', 'Äquatorialguinea', 'Malabo'], ['cf', 'Zentralafrikanische Republik', 'Bangui'],
  ['st', 'São Tomé und Príncipe', 'São Tomé'], ['cv', 'Kap Verde', 'Praia'], ['lc', 'St. Lucia', 'Castries'], ['vc', 'St. Vincent und die Grenadinen', 'Kingstown'],
  ['gd', 'Grenada', 'St. George’s'], ['kn', 'St. Kitts und Nevis', 'Basseterre'], ['ag', 'Antigua und Barbuda', 'Saint John’s'], ['dm', 'Dominica', 'Roseau'],
  ['bb', 'Barbados', 'Bridgetown'], ['tt', 'Trinidad und Tobago', 'Port of Spain'], ['bz', 'Belize', 'Belmopan'], ['gy', 'Guyana', 'Georgetown'],
  ['sr', 'Suriname', 'Paramaribo'], ['ki', 'Kiribati', 'South Tarawa'], ['tv', 'Tuvalu', 'Funafuti'], ['nr', 'Nauru', 'Yaren', 'keine offizielle Hauptstadt, Regierungssitz Yaren'],
  ['mh', 'Marshallinseln', 'Majuro'], ['fm', 'Mikronesien', 'Palikir'], ['pw', 'Palau', 'Ngerulmud']
];
// Länder ohne Umriss-Bild bei mapsicon (geprüft)
const OHNE_UMRISS = ['xk', 'tv', 'mh', 'fm'];
// Stadtstaaten: Frage nach der Hauptstadt wäre geschenkt
const STADTSTAATEN = ['lu', 'sg', 'mc', 'sm', 'va', 'dj'];

// Karte beim Auflösen: Land [Breite, Länge, Hauptstadt-Breite, Hauptstadt-Länge] (Wikidata, gerundet)
const LAND_ORT = {
  de:[51.5,10.5,52.52,13.38], fr:[47,2,48.86,2.35], it:[42.5,12.5,41.89,12.48], es:[40.2,-3.5,40.42,-3.7], us:[39.83,-98.58,38.9,-77.04], gb:[54.6,-2,51.51,-0.13], jp:[35,136,35.69,139.69], br:[-14,-53,-15.79,-47.88],
  ca:[56,-109,45.42,-75.69], ch:[46.8,8.23,46.95,7.45], at:[48,14,48.21,16.37], tr:[39,36,39.94,32.84], gr:[38.5,23,37.98,23.73], nl:[52.37,4.88,52.37,4.88], cn:[35.84,103.45,39.9,116.41], ru:[66.42,94.25,55.75,37.62],
  pl:[52,19,52.23,21.01], se:[61,15,59.33,18.07], no:[59.93,10.68,59.91,10.74], dk:[56,10,55.68,12.57], pt:[38.7,-9.18,38.71,-9.14], be:[50.64,4.67,50.85,4.35], ie:[53,-8,53.35,-6.26], fi:[65,27,60.17,24.94],
  au:[-25,133,-35.29,149.13], in:[22.8,83,28.61,77.21], mx:[23,-102,19.35,-99.14], ar:[-34,-64,-34.6,-58.38], eg:[27,29,30.04,31.24], kr:[36,128,37.56,126.99], za:[-29,24,-25.75,28.19], cz:[50,15,50.09,14.42],
  hu:[47,19,47.5,19.04], hr:[45.25,15.47,45.81,15.98], ua:[49,32,50.45,30.52], il:[31,35,31.78,35.23], th:[14,101,13.75,100.52], ma:[32,-6,34.02,-6.84], tn:[34,10,36.8,10.18], sa:[23.72,44.12,24.64,46.72],
  ae:[24.4,54.3,24.45,54.4], is:[65,-19,64.15,-21.93], nz:[-41.2,174,-41.29,174.78], cl:[-33,-71,-33.44,-70.65], co:[4,-73.25,4.61,-74.08], pe:[-9.4,-76,-12.06,-77.04], cu:[22,-79.5,23.14,-82.36], jm:[18.18,-77.4,17.97,-76.79],
  ro:[46,25,44.41,26.1], bg:[42.75,25.5,42.7,23.32], rs:[43.95,20.93,44.82,20.46], si:[46,15,46.05,14.51], sk:[48.7,19.7,48.15,17.11], lu:[49.77,6.13,49.61,6.13], mt:[35.9,14.4,35.9,14.51], cy:[35,33,35.17,33.37],
  ee:[59,26,59.44,24.75], lv:[57,25,56.95,24.11], lt:[55.2,24,54.69,25.28], ve:[8,-67,10.51,-66.91], id:[-2,118,-6.18,106.83], ph:[12,123,14.6,120.98], vn:[16,108,21.02,105.84], sg:[1.3,103.8,1.3,103.8],
  my:[3.78,102.31,3.15,101.7], pk:[30,71,33.7,73.04], ir:[32,53,35.69,51.39], iq:[33,43,33.32,44.37], af:[33,66,34.53,69.17], sy:[35.22,38.58,33.51,36.29], lb:[33.83,35.77,33.89,35.51], jo:[31.2,36.5,31.95,35.93],
  qa:[25.27,51.21,25.29,51.53], kw:[29.17,47.6,29.38,47.98], ng:[9,8,9.06,7.49], ke:[0.1,38,-1.29,36.82], et:[9,40,9.04,38.75], gh:[7.95,-1.02,5.56,-0.2], sn:[14.37,-14.28,14.67,-17.43], dz:[28,1,36.78,3.06],
  ly:[27,17,32.89,13.19], kp:[40,127,39.02,125.75], mn:[46,105,47.92,106.91], np:[28,84,27.71,85.32], bd:[24.02,89.87,23.73,90.39], lk:[7,81,6.93,79.86], mm:[22,96,19.75,96.12], kh:[12.5,105,11.57,104.92],
  la:[18.2,104.1,17.98,102.63], kz:[48,68,51.13,71.43], uz:[41,66,41.31,69.28], ge:[42,44,41.72,44.79], am:[40.38,44.95,40.18,44.51], az:[40.3,47.7,40.37,49.84], by:[53.53,28.05,53.9,27.56], md:[47.25,28.52,47.02,28.84],
  al:[41,20,41.33,19.82], mk:[41.65,21.72,42,21.43], ba:[44,18,43.86,18.41], me:[42.77,19.22,42.44,19.26], xk:[42.55,20.83,42.67,21.17], ad:[42.54,1.6,42.51,1.52], mc:[43.73,7.42,43.73,7.42], sm:[43.93,12.47,43.93,12.45],
  li:[47.15,9.55,47.14,9.52], va:[41.9,12.45,41.9,12.45], bo:[-17.06,-64.99,-16.5,-68.13], py:[-23.5,-58,-25.28,-57.63], uy:[-33,-56,-34.91,-56.19], ec:[-1,-78,-0.22,-78.51], pa:[8.62,-80.37,8.97,-79.53], cr:[10,-84,9.93,-84.08],
  gt:[15.5,-90.25,14.64,-90.51], hn:[14.63,-86.82,14.11,-87.2], sv:[13.67,-88.87,13.7,-89.19], ni:[13,-85,12.15,-86.27], do:[18.8,-70.2,18.46,-69.94], ht:[19,-72.8,18.55,-72.34], bs:[25,-77.4,25.08,-77.34], tz:[-6.31,34.85,-6.18,35.75],
  ug:[1.28,32.39,0.31,32.58], rw:[-2,30,-1.95,30.12], cm:[5.13,12.65,3.86,11.52], ci:[8,-6,6.82,-5.27], sd:[15,32,15.6,32.53], ss:[7,30,4.85,31.58], so:[6,47,2.04,45.34], ao:[-12.35,17.35,-8.81,13.23],
  mz:[-19,35,-25.97,32.57], zw:[-19,30,-17.83,31.05], zm:[-14,28,-15.42,28.28], na:[-23,17,-22.57,17.08], bw:[-22.2,23.7,-24.66,25.91], mg:[-20,47,-18.91,47.53], cd:[-2.88,23.66,-4.32,15.31], cg:[-0.75,15.38,-4.27,15.27],
  ml:[17,-4,12.65,-7.99], ne:[17,10,13.52,2.12], td:[15.47,19.4,12.11,15.05], bf:[12.27,-2.07,12.37,-1.53], mr:[21,-11,18.09,-15.98], ye:[15.5,48,12.8,45.03], om:[21,57,23.61,58.59], bh:[26.07,50.55,26.22,50.58],
  tm:[39,60,37.95,58.38], kg:[41,75,42.87,74.57], tj:[38.58,71.37,38.57,68.79], bt:[27.45,90.5,27.47,89.63], mv:[4.18,73.51,4.18,73.51], bn:[4.4,114.57,4.92,114.92], tl:[-8.97,125.75,-8.55,125.58], pg:[-6.3,147,-9.48,147.15],
  fj:[-18,178,-18.13,178.44], ws:[-13.74,-172.22,-13.83,-171.83], to:[-20.59,-174.81,-21.13,-175.2], vu:[-16.63,168.02,-17.73,168.32], sb:[-9.47,159.82,-9.43,159.95], sc:[-7.1,52.77,-4.62,55.45], mu:[-20.2,57.5,-20.16,57.5], km:[-12.3,43.7,-11.7,43.25],
  dj:[11.8,42.43,11.6,43.15], er:[15.48,38.25,15.33,38.92], bi:[-3.67,29.82,-3.43,29.93], mw:[-13,34,-13.99,33.77], ls:[-29.55,28.25,-29.32,27.48], sz:[-26.48,31.43,-26.32,31.13], gm:[13.5,-15.5,13.45,-16.58], gn:[10,-11,9.51,-13.71],
  gw:[12,-15,11.86,-15.58], sl:[8.5,-12.1,8.49,-13.24], lr:[6.53,-9.75,6.31,-10.8], tg:[8.25,1.18,6.13,1.22], bj:[8.83,2.18,6.48,2.62], ga:[-0.68,11.5,0.41,9.44], gq:[1.5,10,1.59,10.82], cf:[6.7,20.9,4.37,18.56],
  st:[0.32,6.6,0.34,6.73], cv:[15.3,-23.7,14.92,-23.51], lc:[13.88,-60.97,14.01,-60.99], vc:[13.25,-61.2,13.16,-61.23], gd:[12.1,-61.7,12.05,-61.75], kn:[17.27,-62.67,17.3,-62.73], ag:[17.12,-61.85,17.12,-61.84], dm:[15.42,-61.33,15.3,-61.38],
  bb:[13.17,-59.55,13.1,-59.62], tt:[10.67,-61.52,10.67,-61.52], bz:[17.07,-88.7,17.25,-88.77], gy:[5.73,-59.32,6.81,-58.15], sr:[4,-56,5.87,-55.17], ki:[1.47,173.03,1.33,172.97], tv:[-7.47,178.01,-8.5,179.12], nr:[-0.53,166.94,-0.55,166.92],
  mh:[9.82,169.29,7.09,171.38], fm:[6.92,158.18,6.92,158.19], pw:[7.47,134.55,7.5,134.62]
};
// [Breite, Länge, Kartenzoom] fürs Land, mit hauptstadt: true für die Hauptstadt (näher dran)
const landKarte = (code, hauptstadt = false) => { const o = LAND_ORT[code]; return o && (hauptstadt ? [o[2], o[3], 5] : [o[0], o[1], 3]); };

/* ————— Pokémon: nur die ersten 151 plus die bekanntesten späteren, leicht → schwer ————— */
const POKEMON_LEICHT = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 19, 23, 24, 25, 26, 27, 35, 37, 38, 39, 41, 43, 50, 52, 54, 58, 59, 60, 63, 66, 68, 74,
  77, 79, 81, 92, 93, 94, 95, 98, 104, 106, 107, 109, 113, 116, 121, 122, 124, 125, 126, 129, 130, 131, 132, 133, 134, 135, 136,
  137, 138, 143, 144, 145, 146, 147, 149, 150, 151
];
const POKEMON_SPAETER = [
  152, 155, 158, 172, 175, 196, 197, 202, 212, 214, 243, 244, 245, 248, 249, 250, 251, 252, 255, 257, 258, 282, 306, 359, 373,
  376, 380, 381, 382, 383, 384, 385, 386, 393, 445, 448, 470, 471, 483, 484, 487, 491, 493, 494, 571, 643, 644, 658, 700, 722,
  725, 728, 778, 888, 889, 906, 909, 912, 1007, 1008
];
const POKEMON = [...new Set([...POKEMON_LEICHT, ...bereich(1, 151), ...POKEMON_SPAETER])];

/* ————— Songs (Suchbegriffe für iTunes), bekannteste zuerst ————— */
const SONGS = [
  'Queen Bohemian Rhapsody', 'Ed Sheeran Shape of You', 'Helene Fischer Atemlos durch die Nacht', 'Luis Fonsi Despacito',
  'Pharrell Williams Happy', 'Michael Jackson Billie Jean', 'ABBA Dancing Queen', 'Apache 207 Breaking your heart',
  'The Weeknd Blinding Lights', 'Adele Rolling in the Deep', 'Nena 99 Luftballons', 'Shakira Hips Don\'t Lie',
  'Mark Forster Au Revoir', 'Coldplay Viva la Vida', 'PSY Gangnam Style', 'Lady Gaga Bad Romance',
  'Rammstein Du hast', 'Taylor Swift Shake It Off', 'Avicii Wake Me Up', 'Mark Ronson Uptown Funk',
  'Peter Fox Haus am See', 'Wham! Last Christmas', 'Eminem Lose Yourself', 'Dua Lipa Levitating',
  'Cro Easy', 'Nirvana Smells Like Teen Spirit', 'Andreas Bourani Auf uns', 'Harry Styles As It Was',
  'Lil Nas X Old Town Road', 'Tones and I Dance Monkey', 'Ed Sheeran Thinking Out Loud', 'Ed Sheeran Galway Girl', 'Passenger Let Her Go',
  'James Blunt You\'re Beautiful', 'Milky Chance Stolen Dance', 'Clean Bandit Rather Be', 'Rag\'n\'Bone Man Human', 'Alice Merton No Roots',
  'Kings of Leon Sex on Fire', 'The White Stripes Seven Nation Army', 'Metallica Nothing Else Matters', 'Scorpions Wind of Change',
  'Bryan Adams Summer of \'69', 'John Denver Take Me Home Country Roads', 'Neil Diamond Sweet Caroline', 'Mariah Carey All I Want for Christmas Is You',
  'George Michael Careless Whisper', 'Eurythmics Sweet Dreams (Are Made of This)', 'Alphaville Forever Young', 'Cher Believe',
  'Vengaboys Boom, Boom, Boom, Boom!!', 'O-Zone Dragostea Din Tei', 'Crazy Frog Axel F', 'Darude Sandstorm', 'Alan Walker Faded', 'Major Lazer Lean On',
  'OMI Cheerleader', 'MAGIC! Rude',
  'Linkin Park In the End', 'Rihanna Umbrella', 'Miley Cyrus Flowers', 'Die Toten Hosen Tage wie diese',
  'Billie Eilish bad guy', 'Robin Schulz Sugar', 'Katy Perry Roar', 'Gotye Somebody That I Used to Know',
  'Seeed Ding', 'Kraftklub Songs für Liam', 'Britney Spears Toxic', 'Bonez MC RAF Camora 500 PS',
  'Sido Bilder im Kopf', 'Toto Africa', 'a-ha Take On Me', 'Europe The Final Countdown',
  'AC/DC Highway to Hell', 'Guns N\' Roses Sweet Child O\' Mine', 'Backstreet Boys I Want It That Way', 'Spice Girls Wannabe',
  'Las Ketchup Asereje', 'Lou Bega Mambo No. 5', 'Tim Bendzko Nur noch kurz die Welt retten', 'Lena Satellite',
  'Queen We Will Rock You', 'Michael Jackson Thriller', 'ABBA Mamma Mia', 'The Beatles Hey Jude',
  'The Beatles Yellow Submarine', 'Elvis Presley Jailhouse Rock', 'Bon Jovi Livin\' on a Prayer', 'Village People Y.M.C.A.',
  'Gloria Gaynor I Will Survive', 'Bee Gees Stayin\' Alive', 'Boney M. Rasputin', 'Dschinghis Khan Moskau',
  'Ed Sheeran Perfect', 'Justin Bieber Baby', 'Ariana Grande 7 rings', 'Taylor Swift Love Story',
  'Olivia Rodrigo drivers license', 'Lewis Capaldi Someone You Loved', 'Imagine Dragons Believer', 'OneRepublic Counting Stars',
  'Maroon 5 Moves Like Jagger', 'Bruno Mars Just the Way You Are', 'Sia Chandelier', 'Black Eyed Peas I Gotta Feeling',
  'LMFAO Party Rock Anthem', 'Carly Rae Jepsen Call Me Maybe', 'Avicii Levels', 'Lukas Graham 7 Years',
  'Mark Forster Chöre', 'Helene Fischer Herzbeben', 'DJ Ötzi Ein Stern', 'Wolfgang Petry Wahnsinn',
  'Matthias Reim Verdammt ich lieb dich', 'Roland Kaiser Joana', 'Die Ärzte Schrei nach Liebe', 'Rammstein Sonne',
  'Tokio Hotel Durch den Monsun', 'Silbermond Das Beste', 'Unheilig Geboren um zu leben', 'Los del Rio Macarena',
  'Meghan Trainor All About That Bass', 'Amy Winehouse Rehab', 'Kanye West Stronger', 'Drake One Dance', 'Ava Max Sweet but Psycho',
  'DJ Robin Schürze Layla', 'Nina Chuba Wildberry Lillet', 'Kerstin Ott Die immer lacht', 'Mickie Krause Schatzi schenk mir ein Foto',
  'Olaf Henning Cowboy und Indianer', 'Peter Schilling Major Tom', 'Sportfreunde Stiller Ein Kompliment', 'Reinhard Mey Über den Wolken',
  'Udo Jürgens Ich war noch niemals in New York', 'Udo Jürgens Griechischer Wein', 'Shawn Mendes Camila Cabello Señorita', 'Camila Cabello Havana',
  'Taylor Swift Cruel Summer', 'Avril Lavigne Complicated', 'P!nk So What', 'Robbie Williams Angels', 'Snap! Rhythm Is a Dancer',
  'Ace of Base All That She Wants', 'Corona The Rhythm of the Night', 'Daddy Yankee Gasolina',
  'Eiffel 65 Blue', 'Aqua Barbie Girl', 'Britney Spears ...Baby One More Time', 'Beyoncé Single Ladies',
  'Lady Gaga Poker Face', 'Katy Perry Firework', 'Eminem Without Me', 'Coolio Gangsta\'s Paradise',
  'Vanilla Ice Ice Ice Baby', 'MC Hammer U Can\'t Touch This', 'Rick Astley Never Gonna Give You Up', 'Whitney Houston I Wanna Dance with Somebody',
  'Bonnie Tyler Total Eclipse of the Heart', 'Smash Mouth All Star', 'Shakira Waka Waka', 'Sabrina Carpenter Espresso',
  'Glass Animals Heat Waves', 'Måneskin Beggin\'', 'Rosé Bruno Mars APT.', 'Lady Gaga Bruno Mars Die With a Smile',
  'Udo Lindenberg Apache 207 Komet', 'Capital Bra Cherry Lady', 'Die Ärzte Westerland', 'Falco Rock Me Amadeus',
  'Daft Punk Get Lucky', 'Outkast Hey Ya', 'The Killers Mr. Brightside', 'Kylie Minogue Can\'t Get You Out of My Head',
  'Deichkind Remmidemmi', 'AnnenMayKantereit Pocahontas', 'Clueso Gewinner', 'Max Giesinger 80 Millionen',
  'Wincent Weiss Musik sein', 'Juli Perfekte Welle', 'Wir sind Helden Nur ein Wort', 'Silbermond Symphonie',
  'Revolverheld Ich lass für dich das Licht an', 'Fettes Brot Jein', 'Die Fantastischen Vier Die da', 'Haftbefehl Chabos wissen wer der Babo ist',
  'Marteria Kids', 'Casper So perfekt', 'Blur Song 2', 'Oasis Wonderwall',
  'Red Hot Chili Peppers Californication', 'Survivor Eye of the Tiger', 'Whitney Houston I Will Always Love You', 'Celine Dion My Heart Will Go On',
  'Dr. Alban It\'s My Life', 'Haddaway What Is Love', 'Scooter How Much Is the Fish', 'Mr. President Coco Jamboo',
  'Queen Don\'t Stop Me Now', 'Michael Jackson Beat It', 'Journey Don\'t Stop Believin\'', 'Modern Talking Cheri Cheri Lady',
  'Ed Sheeran Bad Habits', 'Justin Bieber Sorry', 'Taylor Swift Anti-Hero', 'Imagine Dragons Radioactive',
  'Bruno Mars Locked Out of Heaven', 'Sia Cheap Thrills', 'Macklemore Can\'t Hold Us', 'Pitbull Timber',
  'Calvin Harris Summer', 'David Guetta Titanium', 'Kygo Firestone', 'Felix Jaehn Ain\'t Nobody',
  'Alle Farben Supergirl', 'Mark Forster 194 Länder', 'Andrea Berg Du hast mich tausendmal belogen', 'Nena Leuchtturm',
  'Rammstein Engel', 'Peter Fox Zukunft Pink', 'Capital Bra Berlin lebt', 'Bausa Was du Liebe nennst',
  'Cro Traum', 'Kraftklub Ich will nicht nach Berlin', 'Sido Astronaut', 'Glasperlenspiel Geiles Leben',
  'Philipp Poisel Wie soll ein Mensch das ertragen', 'Adel Tawil Lieder', 'Mo-Do Eins, Zwei, Polizei', 'Christina Aguilera Genie in a Bottle',
  'Destiny\'s Child Survivor', 'Beyoncé Crazy in Love', 'Rihanna Diamonds', 'Kesha TiK ToK',
  'Nelly Furtado Maneater', 'Eminem Love the Way You Lie', '50 Cent In da Club', 'Snoop Dogg Drop It Like It\'s Hot',
  'Baha Men Who Let the Dogs Out', 'Nico Santos Rooftop', 'Zartmann Tau mich auf', 'Alex Warren Ordinary', 'Lola Young Messy', 'Die Prinzen Millionär',
  'Echt Du trägst keine Liebe in dir', 'Xavier Naidoo Dieser Weg', 'Ich + Ich So soll es bleiben', 'Loreen Euphoria',
  'Conchita Wurst Rise Like a Phoenix', 'The Rasmus In the Shadows', 'Evanescence Bring Me to Life', 'Maroon 5 This Love',
  'The Black Eyed Peas Where Is the Love?', 'Usher Yeah!', 'Jason Derulo Savage Love', 'Sean Paul Get Busy',
  'Will Smith Men in Black', 'House of Pain Jump Around', 'Cyndi Lauper Girls Just Want to Have Fun', 'Madonna Like a Prayer',
  'Prince Purple Rain', 'Tina Turner The Best', 'Kim Wilde Kids in America', 'Dexys Midnight Runners Come On Eileen',
  'Queen Another One Bites the Dust', 'Lenny Kravitz Fly Away', 'Coldplay Yellow', 'Coldplay Fix You',
  'Arctic Monkeys Do I Wanna Know?', 'Doja Cat Say So', 'Post Malone Circles', 'Post Malone Sunflower',
  'The Weeknd Starboy', 'Dua Lipa Don\'t Start Now', 'Chappell Roan Good Luck, Babe!', 'Benson Boone Beautiful Things',
  'Teddy Swims Lose Control', 'Hozier Too Sweet', 'Kendrick Lamar Not Like Us', 'Vengaboys We\'re Going to Ibiza',
  'Modern Talking You\'re My Heart You\'re My Soul', 'Herbert Grönemeyer Männer', 'Marius Müller-Westernhagen Freiheit', 'Peter Maffay Über sieben Brücken musst du gehn',
  'Kraftwerk Das Model', 'Nena Irgendwie irgendwo irgendwann', 'Trio Da Da Da', 'Ideal Blaue Augen',
  'Spider Murphy Gang Skandal im Sperrbezirk', 'Extrabreit Hurra hurra die Schule brennt', 'Massive Attack Teardrop', 'Portishead Glory Box',
  'Pixies Where Is My Mind', 'Radiohead Creep', 'The Cure Boys Don\'t Cry', 'Joy Division Love Will Tear Us Apart',
  'Depeche Mode Enjoy the Silence', 'Element of Crime Delmenhorst', 'Tocotronic Freiburg', 'Die Sterne Was hat dich bloß so ruiniert',
  'Blumfeld Tausend Tränen tief', 'Can Vitamin C', 'Neu! Hallogallo', 'Ton Steine Scherben Macht kaputt was euch kaputt macht',
  'Einstürzende Neubauten Sabrina', 'Kraftwerk Autobahn', 'Rio Reiser König von Deutschland', 'Hildegard Knef Für mich soll\'s rote Rosen regnen',
  'Marlene Dietrich Lili Marleen', 'Comedian Harmonists Veronika der Lenz ist da', 'Velvet Underground Sunday Morning', 'Talking Heads Once in a Lifetime',
  'Kate Bush Running Up That Hill', 'Fleetwood Mac Dreams', 'David Bowie Heroes'
];

/* ————— Personen (Titel der deutschen Wikipedia-Artikel), bekannteste zuerst ————— */
const LEUTE = [
  'Angela_Merkel', 'Cristiano_Ronaldo', 'Taylor_Swift', 'Elon_Musk', 'Barack_Obama', 'Lionel_Messi', 'Donald_Trump', 'Albert_Einstein',
  'Michael_Jackson', 'Beyoncé', 'Olaf_Scholz', 'Billie_Eilish', 'Thomas_Müller', 'Helene_Fischer', 'Leonardo_DiCaprio', 'Rihanna',
  'Wladimir_Putin', 'Ed_Sheeran', 'Jürgen_Klopp', 'Heidi_Klum', 'Til_Schweiger', 'Kim_Kardashian', 'Keanu_Reeves', 'Lady_Gaga',
  'Lamine_Yamal', 'Jude_Bellingham', 'Ronaldinho', 'David_Beckham', 'Diego_Maradona', 'Pelé', 'Pep_Guardiola', 'Sabrina_Carpenter', 'Olivia_Rodrigo',
  'Drake_(Rapper)', 'The_Weeknd', 'Jay-Z', 'Madonna_(Künstlerin)', 'Miley_Cyrus', 'Katy_Perry', 'Justin_Timberlake', 'Britney_Spears',
  'Pink_(Musikerin)', 'Elton_John', 'Paul_McCartney', 'John_Lennon', 'Freddie_Mercury', 'David_Bowie', 'Bob_Marley', 'Mick_Jagger', 'Jennifer_Lawrence',
  'Julia_Roberts', 'Natalie_Portman', 'Emma_Stone', 'Millie_Bobby_Brown', 'Jenna_Ortega', 'Tom_Holland_(Schauspieler)', 'Zac_Efron', 'Adam_Sandler',
  'Jim_Carrey', 'Rowan_Atkinson', 'Jackie_Chan', 'Bruce_Willis', 'Sylvester_Stallone',
  'Brad_Pitt', 'Angelina_Jolie', 'Mark_Zuckerberg', 'Bill_Gates', 'Steve_Jobs', 'Manuel_Neuer', 'Dieter_Bohlen', 'Günther_Jauch',
  'Stefan_Raab', 'Jan_Böhmermann', 'Joko_Winterscheidt', 'Klaas_Heufer-Umlauf', 'Bill_Kaulitz', 'Sebastian_Vettel', 'Dirk_Nowitzki', 'Friedrich_Merz',
  'Justin_Bieber', 'Ariana_Grande', 'Selena_Gomez', 'Bruno_Mars', 'Jennifer_Lopez', 'Elvis_Presley', 'Marilyn_Monroe', 'Charlie_Chaplin',
  'Mahatma_Gandhi', 'Martin_Luther_King', 'Nelson_Mandela', 'Elisabeth_II.', 'Charles_III.', 'Franziskus_(Papst)', 'Greta_Thunberg', 'Jeff_Bezos',
  'Tom_Hanks', 'Robert_Downey_Jr.', 'Chris_Hemsworth', 'Jennifer_Aniston', 'Matthias_Schweighöfer', 'Elyas_M’Barek', 'Barbara_Schöneberger', 'Thomas_Gottschalk',
  'Michael_Bully_Herbig', 'Otto_Waalkes', 'Hape_Kerkeling', 'Mario_Barth', 'Lena_Meyer-Landrut', 'Mark_Forster', 'Sido', 'MontanaBlack', 'Pietro_Lombardi_(Sänger)', 'Gronkh', 'Knossi', 'Julien_Bam', 'Daniela_Katzenberger', 'Bastian_Schweinsteiger', 'Oliver_Kahn', 'Philipp_Lahm',
  'Joshua_Kimmich', 'Neymar', 'Robert_Lewandowski', 'Harry_Kane', 'Rafael_Nadal', 'Novak_Djokovic', 'Muhammad_Ali', 'Michael_Jordan',
  'Samuel_L._Jackson', 'Denzel_Washington', 'George_Clooney', 'Matt_Damon', 'Harrison_Ford', 'Jack_Nicholson', 'Al_Pacino', 'Robert_De_Niro',
  'Christoph_Waltz', 'Daniel_Brühl', 'Moritz_Bleibtreu', 'Christian_Ulmen', 'Bastian_Pastewka', 'Anke_Engelke', 'Michael_Mittermeier', 'Oliver_Pocher',
  'Elton_(Moderator)', 'Kai_Pflaume', 'Markus_Lanz', 'Carolin_Kebekus', 'Felix_Lobrecht', 'Palina_Rojinski', 'Lena_Gercke', 'Tom_Kaulitz',
  'Shirin_David', 'Nina_Chuba', 'Ski_Aggu', 'Roland_Kaiser', 'Andrea_Berg', 'DJ_Ötzi', 'Wincent_Weiss', 'Antonio_Rüdiger', 'Niclas_Füllkrug',
  'İlkay_Gündoğan',
  'Stephen_Hawking', 'Leonardo_da_Vinci', 'John_F._Kennedy', 'Winston_Churchill', 'Abraham_Lincoln', 'Frank-Walter_Steinmeier', 'Karl_Lauterbach',
  'Kim_Jong-un', 'Robert_Habeck', 'Ursula_von_der_Leyen', 'Christian_Lindner', 'Markus_Söder', 'Annalena_Baerbock', 'Joe_Biden', 'Emmanuel_Macron',
  'Wolodymyr_Selenskyj', 'Michael_Schumacher', 'Boris_Becker', 'Steffi_Graf', 'Wladimir_Klitschko', 'Franz_Beckenbauer', 'Toni_Kroos', 'Jamal_Musiala',
  'Florian_Wirtz', 'Kylian_Mbappé', 'Erling_Haaland', 'Usain_Bolt', 'Roger_Federer', 'Serena_Williams', 'LeBron_James', 'Lewis_Hamilton',
  'Max_Verstappen', 'Tom_Cruise', 'Johnny_Depp', 'Scarlett_Johansson', 'Emma_Watson', 'Daniel_Radcliffe', 'Will_Smith', 'Dwayne_Johnson',
  'Arnold_Schwarzenegger', 'Margot_Robbie', 'Zendaya', 'Timothée_Chalamet', 'Adele_(Sängerin)', 'Shakira', 'Eminem', 'Harry_Styles',
  'Dua_Lipa', 'Morgan_Freeman', 'Ryan_Reynolds', 'Ryan_Gosling', 'Oprah_Winfrey', 'Kanye_West', 'Tim_Bendzko', 'Peter_Fox', 'Bushido_(Rapper)', 'Kollegah', 'Rezo', 'LeFloid', 'Dagi_Bee', 'Bianca_Claßen',
  'Sophia_Thomalla', 'Atze_Schröder', 'Luke_Mockridge', 'Kurt_Krömer', 'Lothar_Matthäus', 'Mesut_Özil', 'Miroslav_Klose', 'Kai_Havertz',
  'Leroy_Sané', 'Julian_Nagelsmann', 'Joachim_Löw', 'Zlatan_Ibrahimović', 'Mohamed_Salah', 'Alexander_Zverev', 'Michael_Phelps', 'Mike_Tyson',
  'Tiger_Woods', 'Kobe_Bryant', 'Tom_Brady', 'Mick_Schumacher', 'Julius_Caesar', 'Kleopatra_VII.', 'Che_Guevara', 'Fidel_Castro',
  'Marco_Reus', 'Mats_Hummels', 'Jérôme_Boateng', 'Lukas_Podolski', 'Rudi_Völler', 'Jannik_Sinner', 'Carlos_Alcaraz', 'Dennis_Schröder',
  'Conor_McGregor', 'Meghan,_Duchess_of_Sussex', 'William,_Prince_of_Wales', 'Catherine,_Princess_of_Wales', 'Diana,_Princess_of_Wales',
  'Melania_Trump', 'Michelle_Obama', 'Hillary_Clinton', 'George_W._Bush', 'J._D._Vance', 'Tim_Cook', 'MrBeast', 'PewDiePie', 'Leo_XIV.',
  'Benedikt_XVI.', 'Mutter_Teresa',
  'Mao_Zedong', 'Xi_Jinping', 'Recep_Tayyip_Erdoğan', 'Kamala_Harris', 'Boris_Johnson', 'Sahra_Wagenknecht', 'Gregor_Gysi', 'Alice_Weidel',
  'Jens_Spahn', 'Hubert_Aiwanger', 'Boris_Pistorius', 'Snoop_Dogg', 'Apache_207', 'Capital_Bra', 'Udo_Lindenberg', 'Herbert_Grönemeyer',
  'Nena', 'Peter_Maffay', 'Otto_von_Bismarck', 'Konrad_Adenauer', 'Willy_Brandt', 'Helmut_Kohl', 'Helmut_Schmidt', 'Gerhard_Schröder',
  'Karl_Marx', 'Rosa_Luxemburg', 'Martin_Luther', 'Johann_Wolfgang_von_Goethe', 'Friedrich_Schiller', 'Ludwig_van_Beethoven', 'Wolfgang_Amadeus_Mozart', 'Johann_Sebastian_Bach',
  'Marie_Curie', 'Isaac_Newton', 'Charles_Darwin', 'Sigmund_Freud', 'Frida_Kahlo', 'Pablo_Picasso', 'Vincent_van_Gogh', 'Max_Planck',
  'Lise_Meitner', 'Werner_Heisenberg', 'Alexander_von_Humboldt', 'Carl_Friedrich_Gauß', 'Robert_Koch', 'Immanuel_Kant', 'Friedrich_Nietzsche', 'Hannah_Arendt',
  'Thomas_Mann', 'Bertolt_Brecht', 'Marlene_Dietrich', 'Sophie_Scholl', 'Claus_Schenk_Graf_von_Stauffenberg', 'Ada_Lovelace', 'Nikola_Tesla'
];

/* ————— Emoji-Rätsel (Filme, Serien, Märchen), leichteste zuerst ————— */
const EMOJIS = [
  ['🦁👑', 'Der König der Löwen'], ['🚢🧊💔', 'Titanic'], ['🕷️🧑', 'Spider-Man'], ['🦖🏝️🚙', 'Jurassic Park'],
  ['⚡👓🧙', 'Harry Potter'], ['🐠🔍', 'Findet Nemo'], ['❄️👸⛄', 'Die Eiskönigin'], ['🦇🧑', 'Batman'],
  ['👻🚫', 'Ghostbusters'], ['🧸🤠🚀', 'Toy Story'], ['🦈🌊🏖️', 'Der weiße Hai'], ['🍫🏭🎫', 'Charlie und die Schokoladenfabrik'],
  ['🐷☔🟤', 'Peppa Wutz'], ['🐶🐾🚒🚓', 'Paw Patrol'], ['🐱🐭🧀', 'Tom und Jerry'], ['🐻🍯🎈', 'Winnie Puuh'],
  ['🧢⚡🐭', 'Pokémon'], ['⛏️🟩🧟', 'Minecraft'], ['🟡👻🍒', 'Pac-Man'], ['🍄⭐🐢🏎️', 'Mario Kart'],
  ['🎀👠💗🚗', 'Barbie'], ['🔵👽🌳🏹', 'Avatar – Aufbruch nach Pandora'], ['🃏🤡💄🚬', 'Joker'], ['🕴️🔫🍸', 'James Bond'],
  ['🛡️🧪🐗🐕', 'Asterix und Obelix'], ['👧🐒🐴💪', 'Pippi Langstrumpf'], ['👵🛏️❄️', 'Frau Holle'], ['🦍👶🌴💪', 'Tarzan'], ['🐉⚔️👧🇨🇳', 'Mulan'],
  ['🕯️🏠🦋🇨🇴', 'Encanto'], ['🦁💰💼📺', 'Die Höhle der Löwen'], ['🌴🪳👑📺', 'Dschungelcamp (Ich bin ein Star – Holt mich hier raus!)'],
  ['🎤🪑🔄🔴', 'The Voice'], ['👠📸💃🌹', 'Germany’s Next Topmodel'], ['🌹🤵👩👩👩', 'Der Bachelor'],
  ['🐺🐐🐐🐐🏠', 'Der Wolf und die sieben Geißlein'], ['🐈👢👑', 'Der gestiefelte Kater'], ['🐭🟠🐘📺', 'Die Sendung mit der Maus'],
  ['🐑🚜🐕😄', 'Shaun das Schaf'], ['🔵🍄🏘️', 'Die Schlümpfe'], ['🩷🐆💎🕵️', 'Der rosarote Panther'], ['🐕🍖👻🚐', 'Scooby-Doo'],
  ['🤖🔫😎🏍️', 'Terminator'], ['🤠🏺🐍', 'Indiana Jones'], ['🦌🌳🔥🐰', 'Bambi'], ['🐶⚫⚪🧥', '101 Dalmatiner'], ['🏹🦊💰🌳', 'Robin Hood'],
  ['⚔️🔴😂🦸‍♂️', 'Deadpool'], ['🔱🐠💪🌊', 'Aquaman'], ['👨‍🏫🚨💰🏫', 'Fack ju Göhte'], ['🐘🌼🍬', 'Benjamin Blümchen'],
  ['👧🧹🥔🐸', 'Bibi Blocksberg'], ['🐭❤️🧤🏰', 'Micky Maus'],
  ['🧱⬇️🎮', 'Tetris'], ['🐦😡🐷', 'Angry Birds'], ['🐒👦🌴🐍', 'Das Dschungelbuch'], ['👦👃🪵', 'Pinocchio'],
  ['🎄👹💚', 'Der Grinch'], ['👹👁️🚪😱', 'Die Monster AG'], ['🦁🦓🦒🦛🗽', 'Madagascar'], ['🍌👓💛🦹', 'Ich – Einfach unverbesserlich'],
  ['🔥🚒👨‍🚒', 'Feuerwehrmann Sam'], ['🧔🔨🏗️', 'Bob der Baumeister'], ['🐓🐈🐕🫏🎶', 'Die Bremer Stadtmusikanten'], ['👩🏼‍🦳🗼', 'Rapunzel'],
  ['🦔💨💍', 'Sonic'], ['🔺🔫🧑‍🚀🔪', 'Among Us'], ['🦸‍♂️🔨⚡', 'Thor'], ['🦸‍♂️🤖❤️', 'Iron Man'],
  ['💚😡💪', 'Hulk'], ['🐼🥋', 'Kung Fu Panda'], ['🟢👹🧅', 'Shrek'], ['🐀👨‍🍳🇫🇷', 'Ratatouille'],
  ['🤖🌱🚀', 'WALL·E'], ['💍🌋🧙‍♂️', 'Der Herr der Ringe'], ['🏴‍☠️🦜⚓', 'Fluch der Karibik'], ['🧜‍♀️🐚🦀', 'Arielle, die Meerjungfrau'],
  ['🦍🏙️✈️', 'King Kong'], ['🧞‍♂️🪔🐒', 'Aladdin'], ['🏎️⚡🏁', 'Cars'], ['👽📞🏠', 'E.T. – Der Außerirdische'],
  ['🌌⚔️🤖', 'Star Wars'], ['🍝🐶❤️', 'Susi und Strolch'], ['🐘👂🎪', 'Dumbo'], ['🦊🐰🚓', 'Zoomania'],
  ['🎈🏠👴🐕', 'Oben'], ['🟡👓🍌', 'Minions'], ['🧽🍍🌊', 'SpongeBob Schwammkopf'], ['🍄👨‍🔧👸', 'Der Super Mario Bros. Film'],
  ['🐝🌼🍯', 'Die Biene Maja'], ['🍎👸🪞', 'Schneewittchen'], ['👠🕛🎃', 'Cinderella'], ['🐺👵🧺', 'Rotkäppchen'],
  ['🍬🏠🧙‍♀️', 'Hänsel und Gretel'], ['🧠😊😢😡', 'Alles steht Kopf'], ['🌹🦁👸', 'Die Schöne und das Biest'], ['🐸👑💋', 'Der Froschkönig'],
  ['🏎️💨👨‍👨‍👦🔧', 'Fast & Furious'], ['🚗🤖💥', 'Transformers'], ['👨‍🚀🐒🗽', 'Planet der Affen'], ['🧪👴🥒🛸', 'Rick and Morty'],
  ['🎄💰👴👻👻👻', 'Eine Weihnachtsgeschichte'], ['🎅❄️🚂🔔', 'Der Polarexpress'], ['🇸🇪🎶👰🏝️', 'Mamma Mia!'], ['🎤👑👨🏻🎹', 'Bohemian Rhapsody'],
  ['💣🎩🔬☢️', 'Oppenheimer'], ['🪐🏜️🐛', 'Dune – Der Wüstenplanet'], ['📞👻🔪😱', 'Scream'], ['🎃🔪🎭', 'Halloween'], ['🧸🍺🗣️', 'Ted'],
  ['🐺💵🏙️🥂', 'The Wolf of Wall Street'], ['🌙🏛️🦖🔦', 'Nachts im Museum'], ['🐟😢🔎💙', 'Findet Dorie'],
  ['👸🐻🏹', 'Merida – Legende der Highlands'], ['🐱🎹🎺🇫🇷', 'Aristocats'], ['🔔⛪🇫🇷', 'Der Glöckner von Notre-Dame'], ['🦆💰🎩🏊', 'DuckTales'],
  ['🐞🐈‍⬛🗼', 'Miraculous'], ['👨‍⚕️💊🦯😒', 'Dr. House'], ['💉🔪🩸🚤', 'Dexter'], ['⛓️👨‍🦲🗺️🏃', 'Prison Break'],
  ['👠🍸🗽👩👩👩👩', 'Sex and the City'], ['🪂🏗️🔫🕺', 'Fortnite'], ['🗡️🛡️🧝👸', 'The Legend of Zelda'], ['🦍🛢️🍌', 'Donkey Kong'],
  ['🚗⚽🚀', 'Rocket League'], ['💎🟢🏠👨‍👩‍👧', 'Die Sims'], ['🏝️🦝🏠🐟', 'Animal Crossing'], ['👴🐈🥧🐔', 'Pettersson und Findus'],
  ['👧🌟🌟👗💰', 'Sterntaler'],
  ['🌹😴👸', 'Dornröschen'], ['🕶️💊🐇', 'Matrix'], ['👨‍🚀🌽🕳️⏳', 'Interstellar'], ['🃏😈🦇', 'The Dark Knight'],
  ['🏃‍♂️🍫📦', 'Forrest Gump'], ['🚗⏰⚡', 'Zurück in die Zukunft'], ['💤🌀🏙️', 'Inception'], ['🧪👨‍🏫💸', 'Breaking Bad'],
  ['🐉👑❄️', 'Game of Thrones'], ['🔦🚲👾', 'Stranger Things'], ['🦑🎮💰', 'Squid Game'], ['☕🛋️👫', 'Friends'],
  ['🏠🎄👦🔒', 'Kevin – Allein zu Haus'], ['👨‍👩‍👧‍👦💛🍩', 'Die Simpsons'], ['🧟‍♂️🧟‍♀️🚶', 'The Walking Dead'], ['🔬🛋️🤓', 'The Big Bang Theory'],
  ['🏝️✈️🔢', 'Lost'], ['🦸‍♀️🛡️⚔️', 'Wonder Woman'], ['🐜🧑', 'Ant-Man'], ['🐆👑', 'Black Panther'],
  ['🛡️⭐🇺🇸', 'Captain America'], ['👨‍👩‍👧‍👦🦸‍♂️🦸‍♀️', 'Die Unglaublichen'], ['🌺🌊🐷🐔', 'Vaiana'], ['🧛‍♂️🏨🌙', 'Hotel Transsilvanien'],
  ['🎩🐇🃏⏰', 'Alice im Wunderland'], ['🪓🐺🐷🐷🐷', 'Die drei kleinen Schweinchen'], ['🐻🎩🍊', 'Paddington'], ['👧🐻🐻🐻🥣', 'Goldlöckchen und die drei Bären'],
  ['👸🫛🛏️', 'Die Prinzessin auf der Erbse'], ['🦢🐣😢', 'Das hässliche Entlein'], ['👑👕🙈', 'Des Kaisers neue Kleider'], ['🧔‍♂️🧵🌾💰', 'Rumpelstilzchen'],
  ['🖤👧🖐️🏫', 'Wednesday'], ['💰🏦🎭🔴', 'Haus des Geldes'], ['👑🇬🇧🫖', 'The Crown'], ['🌙🧛‍♂️🐺💔', 'Twilight'],
  ['🏹🔥👧', 'Die Tribute von Panem'], ['🕵️‍♂️🎻🔍🇬🇧', 'Sherlock'], ['🌌🖖🚀', 'Star Trek'], ['🍥🦊🥷', 'Naruto'],
  ['🏴‍☠️👒🍖', 'One Piece'], ['🐉🟠⭐', 'Dragon Ball'], ['🧟🌻', 'Pflanzen gegen Zombies'], ['🍬🍭💥', 'Candy Crush'],
  ['🚗💰🔫🌴', 'GTA'], ['🧱🦸‍♂️🎵', 'The Lego Movie'], ['🦁🧙‍♀️🚪', 'Die Chroniken von Narnia'], ['🐊⏰🧚', 'Peter Pan'],
  ['🛸👽🇺🇸💥', 'Independence Day'], ['👰🔪🗡️', 'Kill Bill'], ['🍔🔫💼', 'Pulp Fiction'], ['🧙‍♀️👠🌪️', 'Der Zauberer von Oz'],
  ['🌍🧊🦣', 'Ice Age'], ['🍕🐢🥷', 'Teenage Mutant Ninja Turtles'], ['☂️👜🌬️👩', 'Mary Poppins'], ['🐉🧒🔥', 'Drachenzähmen leicht gemacht'],
  ['🎸💀🌼', 'Coco'], ['🥊🏃‍♂️🏛️', 'Rocky'], ['🛩️🕶️🏐', 'Top Gun'], ['🏛️⚔️🦁', 'Gladiator'],
  ['👹🌸🗡️👘', 'Demon Slayer'], ['📓🍎💀', 'Death Note'], ['🧱🏰👹🧣', 'Attack on Titan'], ['🪒🧢🐎🥃', 'Peaky Blinders'], ['⚖️👔🏙️', 'Suits'],
  ['🧑‍🌾🥕🐄🏡', 'Stardew Valley'], ['👧🐷👻♨️🐉', 'Chihiros Reise ins Zauberland'], ['🌳🐈🚌☔', 'Mein Nachbar Totoro'],
  ['🧟🚂🇰🇷', 'Train to Busan'], ['📼📞📺👧', 'Ring'], ['🐻🪓🏔️❄️', 'The Revenant – Der Rückkehrer'], ['👽🚀😱🐈', 'Alien'],
  ['🧙‍♂️🐭🧹💧', 'Fantasia'],
  ['🚌💣🏎️', 'Speed'], ['🌪️🐄🚗', 'Twister'], ['🔪🏠👨‍👩‍👧', 'Knives Out'], ['🧛🏰🦇', 'Dracula'],
  ['🧟⚡🔩', 'Frankenstein'], ['🐋⚓🧔', 'Moby Dick'], ['📺🏠👀🌊🚪', 'Die Truman Show'], ['🛁🔪🏨', 'Psycho'],
  ['🐦🐦🐦😱', 'Die Vögel'], ['🧔🏝️🏐', 'Cast Away – Verschollen'], ['📚🧒🦁🐲', 'Die unendliche Geschichte'], ['👦🏿🚂🏝️', 'Jim Knopf und Lukas der Lokomotivführer'],
  ['👻🏰👨‍👩‍👧', 'Das Gespenst von Canterville'], ['🌊🏝️🧔‍♂️🐾', 'Robinson Crusoe'], ['💀🏴‍☠️🗺️🏝️', 'Die Schatzinsel'], ['🎅🧝‍♂️💚', 'Buddy – Der Weihnachtself'],
  ['💃🕺🕶️🎤', 'Grease'], ['💃🍉🕺', 'Dirty Dancing'], ['💍👰🤵⚰️', 'Vier Hochzeiten und ein Todesfall'], ['🎰💰🕴️🕴️🕴️', 'Ocean\'s Eleven'],
  ['🌪️🦈', 'Sharknado'], ['🐍✈️', 'Snakes on a Plane'], ['👨‍🔬🕰️📦🔵', 'Doctor Who'], ['🧑‍⚕️🏥❤️🩺', 'Grey\'s Anatomy'],
  ['👔🏢📎', 'Stromberg / The Office'], ['🦍🦖⚔️', 'Godzilla vs. Kong'], ['🕰️👶👴', 'Der seltsame Fall des Benjamin Button'], ['🤡🎈🌧️', 'Es'],
  ['🎹💃🌃⭐', 'La La Land'], ['🚣👦🐯', 'Life of Pi'], ['🧑‍🚀🔴🥔', 'Der Marsianer'], ['🔁⏰🐿️', 'Und täglich grüßt das Murmeltier'],
  ['🎭🎶👻', 'Das Phantom der Oper'], ['🗡️👑🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'Braveheart'], ['🚂❄️🌍', 'Snowpiercer'], ['🦢🩰🖤', 'Black Swan'],
  ['🧙‍♂️🏔️🐉💰', 'Der Hobbit'], ['👴🌊🐟', 'Der alte Mann und das Meer']
];

/* ————— Buchstabensalat: kurze Wörter zuerst ————— */
const WOERTER = (
  'HAUS HUND BAUM BALL BROT MOND AUTO BUCH BERG GELD HOSE PARK WALD SAND ROSE BETT TOPF KUCHEN ' +
  'KATZE BLUME SONNE APFEL PIZZA STUHL TISCH KERZE WOLKE BIRNE ' +
  'FENSTER GARTEN SCHULE KIRCHE BRILLE TASCHE KOFFER SPIEGEL ZUCKER BUTTER MESSER TELLER ' +
  'FAHRRAD KAROTTE PINGUIN GIRAFFE ELEFANT KAMERA GITARRE TROMPETE SCHLITTEN KALENDER ' +
  'FLUGZEUG REGENBOGEN SCHOKOLADE BIBLIOTHEK TELEFON DINOSAURIER KROKODIL SCHMETTERLING ' +
  'KUEHLSCHRANK STAUBSAUGER WASCHMASCHINE FERNSEHER TANKSTELLE BAUSTELLE FEUERWEHR ' +
  'POLIZEIAUTO KRANKENHAUS WEIHNACHTSMANN OSTERHASE SCHNEEMANN SONNENBRILLE LEUCHTTURM ' +
  'ACHTERBAHN RIESENRAD ZAHNBUERSTE KAFFEEMASCHINE KLEIDERSCHRANK SCHREIBTISCH HUBSCHRAUBER ' +
  'STRASSENBAHN AUTOBAHN BUNDESKANZLER FUSSBALLSPIEL TISCHTENNIS WINTERJACKE GEBURTSTAG ' +
  'ABENTEUER GEHEIMNIS MARMELADE ZAUBERER SCHATZKISTE PIRATENSCHIFF RAUMSCHIFF ASTRONAUT ' +
  'VULKANAUSBRUCH THERMOMETER KOPFHOERER TASCHENLAMPE REGENSCHIRM BRIEFTRAEGER ERDBEERKUCHEN ' +
  'KAUGUMMI SPAGHETTI LAKRITZE ZWIEBELRING BRATWURST PFANNKUCHEN QUIZSENDUNG SPIELHALLE ' +
  'ZEBRA HEXE CLOWN KNOPF SCHUH JACKE SOCKE HONIG KAMIN PIRAT PUPPE GEIGE FLOETE POKAL HANDY PILOT ' +
  'GURKE KAKTUS BANANE TOMATE ZITRONE KIRSCHE ZWIEBEL MUETZE WECKER KISSEN TEPPICH DUSCHE ROBOTER ' +
  'DRACHE VAMPIR KOENIG RITTER PRINZESSIN TROMMEL KLAVIER WUERFEL PUZZLE SCHACH FUSSBALL KUECHE ' +
  'PFANNE LOEFFEL KRAWATTE HANDSCHUH REGENJACKE SCHLUESSEL BRIEFKASTEN TASCHENRECHNER ' +
  'FERNBEDIENUNG KOPFKISSEN BADEWANNE WASSERHAHN ZAHNPASTA TOILETTENPAPIER HANDTUCH STECKDOSE ' +
  'GLUEHBIRNE WOHNZIMMER FUEHRERSCHEIN PARKPLATZ FLUGHAFEN BAHNHOF MOTORRAD TRAKTOR SCHIFF ' +
  'VERKEHRSSCHILD SCHWIMMBAD STRANDKORB SANDBURG SONNENCREME EISDIELE LAGERFEUER RUCKSACK ' +
  'SCHLAFSACK WASSERFALL GEWITTER SCHNEEFLOCKE TANNENBAUM ADVENTSKALENDER LEBKUCHEN FEUERWERK ' +
  'GEMUESE KARTOFFEL PAPRIKA ERDBEERE HIMBEERE WASSERMELONE KNOBLAUCH CURRYWURST SCHNITZEL POMMES ' +
  'BROETCHEN FRUEHSTUECK PAPAGEI SCHLANGE HAMSTER KAENGURU SCHNECKE DELFIN EISBAER DETEKTIV ZIRKUS ' +
  'MUSEUM THEATER KONZERT KARNEVAL GESPENST SCHLOSS SCHWERT GOLDMEDAILLE TORWART SCHIEDSRICHTER ' +
  'ELFMETER COMPUTER TASTATUR BILDSCHIRM PASSWORT POPCORN GROSSMUTTER HOCHZEIT ZAHNARZT BAECKER ' +
  'KELLNER PFLASTER FIEBER SKELETT DAUMEN ELLENBOGEN GAENSEHAUT ' +
  'NASHORN WALROSS EICHHOERNCHEN FLEDERMAUS SCHILDKROETE TINTENFISCH MAULWURF STACHELSCHWEIN'
).split(' ').sort((a, b) => a.length - b.length);

/* ————— Wetter-Städte ————— */
const STAEDTE = [
  ['Berlin', 52.52, 13.41], ['Dubai', 25.2, 55.27], ['Reykjavík', 64.15, -21.94], ['New York', 40.71, -74.01],
  ['Sydney', -33.87, 151.21], ['Tokio', 35.68, 139.69], ['Kairo', 30.04, 31.24], ['Moskau', 55.76, 37.62],
  ['Rio de Janeiro', -22.91, -43.17], ['Kapstadt', -33.92, 18.42], ['Bangkok', 13.75, 100.5], ['Oslo', 59.91, 10.75],
  ['Mexiko-Stadt', 19.43, -99.13], ['Mumbai', 19.08, 72.88], ['Anchorage', 61.22, -149.9], ['Singapur', 1.35, 103.82],
  ['München', 48.14, 11.58], ['Hamburg', 53.55, 9.99], ['Paris', 48.86, 2.35], ['London', 51.51, -0.13],
  ['Rom', 41.9, 12.5], ['Madrid', 40.42, -3.7], ['Istanbul', 41.01, 28.98], ['Athen', 37.98, 23.73],
  ['Los Angeles', 34.05, -118.24], ['Chicago', 41.88, -87.63], ['Toronto', 43.65, -79.38], ['Buenos Aires', -34.6, -58.38],
  ['Lima', -12.05, -77.04], ['Nairobi', -1.29, 36.82], ['Marrakesch', 31.63, -8.01], ['Peking', 39.9, 116.41],
  ['Köln', 50.94, 6.96], ['Frankfurt am Main', 50.11, 8.68], ['Stuttgart', 48.78, 9.18], ['Leipzig', 51.34, 12.37], ['Dresden', 51.05, 13.74],
  ['Bremen', 53.08, 8.8], ['Hannover', 52.37, 9.73], ['Nürnberg', 49.45, 11.08], ['Kiel', 54.32, 10.14], ['Palma de Mallorca', 39.57, 2.65],
  ['Barcelona', 41.39, 2.17], ['Sevilla', 37.39, -5.99], ['Mailand', 45.46, 9.19], ['Venedig', 45.44, 12.32], ['Neapel', 40.85, 14.27],
  ['Amsterdam', 52.37, 4.9], ['Brüssel', 50.85, 4.35], ['Kopenhagen', 55.68, 12.57], ['Stockholm', 59.33, 18.07], ['Dublin', 53.35, -6.26],
  ['Edinburgh', 55.95, -3.19], ['Prag', 50.08, 14.44], ['Warschau', 52.23, 21.01], ['Budapest', 47.5, 19.04], ['Kiew', 50.45, 30.52],
  ['Bukarest', 44.43, 26.1], ['Antalya', 36.9, 30.7], ['Innsbruck', 47.27, 11.4], ['Nizza', 43.7, 7.27], ['Las Palmas (Gran Canaria)', 28.12, -15.43],
  ['Funchal (Madeira)', 32.65, -16.91], ['Tromsø', 69.65, 18.96], ['Longyearbyen (Spitzbergen)', 78.22, 15.65], ['Miami', 25.76, -80.19],
  ['San Francisco', 37.77, -122.42], ['Washington, D.C.', 38.91, -77.04], ['New Orleans', 29.95, -90.07], ['Vancouver', 49.28, -123.12],
  ['Montreal', 45.5, -73.57], ['Havanna', 23.11, -82.37], ['Cancún', 21.16, -86.85], ['Bogotá', 4.71, -74.07], ['Santiago de Chile', -33.45, -70.67],
  ['São Paulo', -23.55, -46.63], ['Casablanca', 33.57, -7.59], ['Dakar', 14.72, -17.47], ['Lagos', 6.52, 3.38], ['Addis Abeba', 9.01, 38.75],
  ['Johannesburg', -26.2, 28.05], ['Mekka', 21.39, 39.86], ['Doha', 25.29, 51.53], ['Teheran', 35.69, 51.39], ['Bagdad', 33.31, 44.37],
  ['Jerusalem', 31.77, 35.21], ['Kathmandu', 27.72, 85.32], ['Denpasar (Bali)', -8.65, 115.22], ['Manila', 14.6, 120.98], ['Hanoi', 21.03, 105.85],
  ['Shanghai', 31.23, 121.47], ['Ulaanbaatar', 47.92, 106.92], ['Perth', -31.95, 115.86], ['Melbourne', -37.81, 144.96], ['Auckland', -36.85, 174.76],
  ['Seoul', 37.57, 126.98], ['Hongkong', 22.32, 114.17], ['Delhi', 28.61, 77.21], ['Honolulu', 21.31, -157.86],
  ['Helsinki', 60.17, 24.94], ['Wien', 48.21, 16.37], ['Zürich', 47.38, 8.54], ['Lissabon', 38.72, -9.14],
  ['Nuuk', 64.18, -51.69], ['Ushuaia', -54.8, -68.3], ['Las Vegas', 36.17, -115.14], ['Jakutsk', 62.03, 129.73]
];
const WETTER_TOLERANZ = [4, 3, 2.5, 2, 1.5, 1.5, 1, 1]; // °C je Stufe

/* ————— Wikipedia-Bilder: Titel des deutschen Artikels oder [Titel, Antwort], bekannteste zuerst ————— */
const wikiEintrag = e => Array.isArray(e) ? e : [e, e.replace(/_/g, ' ')];
// Originalfotos haben oft 4 bis 8 MB, das dauert auf Handys ewig. In der Breite b sind es ein paar hundert KB.
// Wikimedia hat feste Breiten (330, 500, 960, 1280, 1920), Bilder kleiner als b gibt es nur als Original.
function passend(original, klein, b) {
  if (!original) return klein;
  return klein && original.width > b && /\/\d+px-/.test(klein) ? klein.replace(/\/\d+px-/, `/${b}px-`) : original.source;
}
async function wikiBilder(titel) {
  const d = await holeJSON(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titel)}`);
  const bild = passend(d.originalimage, d.thumbnail?.source, 960);
  if (!bild) throw new Error(`Kein Bild bei ${titel}`);
  return { bild, gross: passend(d.originalimage, d.thumbnail?.source, 1920), klein: d.thumbnail?.source || bild };
}
const wikiBild = async titel => (await wikiBilder(titel)).bild;

// „Ganz nah dran“: Ausschnitt suchen, auf dem man etwas erkennt, statt Himmel, Wiese oder Laub.
// Das kleine Vorschaubild wird abgetastet: Punkte gibt es für Farben, die im Bild selten sind (Himmel und
// Hintergrund sind häufig, das Motiv nicht), mal Struktur (keine glatten Flächen), etwas mehr in der Mitte.
// Ergebnis: transform-origin für die Zoombox („x% y%“). Bei scale(z) sieht man ab o·(1 − 1/z) ein Stück der Breite 1/z.
// Zoom-Duell: zl = { z0, d, pos, um, an }. pos Sekunden schon gezoomt, seit um (ms) weiter, wenn an.
// In d Sekunden von z0 auf 1, gleichmäßig fürs Auge (exponentiell).
const ZOOM_DAUER = 30;
const zoomBei = (zl, jetzt) => zl.z0 ** (1 - Math.min(1, (zl.pos + (zl.an ? (jetzt - zl.um) / 1000 : 0)) / zl.d));
// Zoomt die Zoombox als fertige Animation: läuft flüssig in der Grafikkarte statt 20-mal pro Sekunde per Skript.
function zoomFahrt(zb, zl, jetzt) {
  zoomHalt(zb);
  zb.style.setProperty('--z', zoomBei(zl, jetzt));
  const rest = zl.d * 1000 - zl.pos * 1000 - (jetzt - zl.um), img = zb.querySelector('img');
  if (!zl.an || rest <= 0 || !img) return;
  zb.fahrt = img.animate(Array.from({ length: 41 }, (_, i) => ({ transform: `scale(${zoomBei(zl, jetzt + rest * i / 40)})` })), { duration: rest, fill: 'forwards' });
}
// Anhalten, wo das Bild gerade ist, damit das Aufdecken von dort weiterzoomt
function zoomHalt(zb) {
  if (!zb.fahrt) return;
  const img = zb.querySelector('img');
  if (img) zb.style.setProperty('--z', new DOMMatrix(getComputedStyle(img).transform).a);
  zb.fahrt.cancel();
  zb.fahrt = null;
  img?.offsetWidth;
}
async function guteStelle(src, zoom) {
  const img = new Image();
  img.crossOrigin = 'anonymous'; // Wikimedia erlaubt das, sonst ließe sich das Bild nicht auslesen
  img.src = src;
  await img.decode();
  const N = 96, quer = img.naturalWidth >= img.naturalHeight;
  const w = quer ? N : Math.max(8, Math.round(N * img.naturalWidth / img.naturalHeight));
  const h = quer ? Math.max(8, Math.round(N * img.naturalHeight / img.naturalWidth)) : N;
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, w, h);
  const px = cx.getImageData(0, 0, w, h).data, n = w * h;
  const farbe = new Uint16Array(n), anzahl = new Float32Array(512), hell = new Float32Array(n), daempfen = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], oben = i < n * .6;
    farbe[i] = (r >> 5) << 6 | (g >> 5) << 3 | b >> 5;
    anzahl[farbe[i]]++;
    hell[i] = (r + g + b) / 765;
    // Himmel und Wolken (blau oder fast weiß, eher oben) zählen kaum, Laub und Wiese (klar grün) nur halb
    daempfen[i] = oben && (b > r + 15 && b >= g - 10 || Math.min(r, g, b) > 195) ? .2 : g > r + 12 && g > b + 12 ? .5 : 1;
  }
  // Summenbild der Punkte, damit jedes Fenster schnell zusammengezählt ist
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const struktur = Math.abs(hell[i] - hell[x + 1 < w ? i + 1 : i]) + Math.abs(hell[i] - hell[y + 1 < h ? i + w : i]);
    const punkte = Math.log(n / anzahl[farbe[i]]) * (0.15 + Math.min(1, struktur * 6)) * daempfen[i];
    I[(y + 1) * (w + 1) + x + 1] = punkte + I[y * (w + 1) + x + 1] + I[(y + 1) * (w + 1) + x] - I[y * (w + 1) + x];
  }
  const fw = Math.max(1, Math.round(w / zoom)), fh = Math.max(1, Math.round(h / zoom));
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y + fh <= h; y++) for (let x = 0; x + fw <= w; x++) {
    const summe = I[(y + fh) * (w + 1) + x + fw] - I[y * (w + 1) + x + fw] - I[(y + fh) * (w + 1) + x] + I[y * (w + 1) + x];
    const dx = (x + fw / 2) / w - .5, dy = (y + fh / 2) / h - .5;
    const wert = summe * (1 - 1.2 * (dx * dx + dy * dy));
    if (wert > best) { best = wert; bx = x; by = y; }
  }
  const pro = (s, f, g) => g > f ? Math.round(100 * s / (g - f)) : 50;
  return `${pro(bx, fw, w)}% ${pro(by, fh, h)}%`;
}
const TIERE = [
  'Löwe', 'Tiger', ['Afrikanischer_Elefant', 'Elefant'], ['Giraffen', 'Giraffe'], 'Eisbär', ['Großer_Panda', 'Panda'],
  ['Steppenzebra', 'Zebra'], 'Koala', ['Flusspferd', 'Nilpferd (Flusspferd)'], ['Hauskatze', 'Katze'], ['Hausschwein', 'Schwein'],
  ['Hauspferd', 'Pferd'], ['Hausschaf', 'Schaf'], ['Hausziege', 'Ziege'], ['Haushuhn', 'Huhn'], ['Hausrind', 'Kuh (Rind)'],
  ['Haushund', 'Hund'], ['Hausmaus', 'Maus'], ['Wanderratte', 'Ratte'], ['Goldhamster', 'Hamster'], ['Hausmeerschweinchen', 'Meerschweinchen'],
  ['Hausesel', 'Esel'], ['Trampeltier', 'Kamel (Trampeltier)'], ['Europäischer_Dachs', 'Dachs'], ['Europäischer_Maulwurf', 'Maulwurf'],
  ['Weinbergschnecke', 'Schnecke (Weinbergschnecke)'], ['Gemeiner_Regenwurm', 'Regenwurm'], ['Europäischer_Hummer', 'Hummer'],
  ['Taschenkrebs', 'Krebs (Taschenkrebs)'], ['Ohrenqualle', 'Qualle (Ohrenqualle)'], ['Seesterne', 'Seestern'],
  ['Gewöhnliches_Stachelschwein', 'Stachelschwein'], ['Streifenskunk', 'Stinktier'], ['Großer_Emu', 'Emu'], ['Truthuhn', 'Truthahn (Pute)'],
  ['Graugans', 'Gans (Graugans)'], ['Silbermöwe', 'Möwe (Silbermöwe)'], ['Kolibris', 'Kolibri'], ['Rosapelikan', 'Pelikan'], ['Stadttaube', 'Taube'],
  ['Schleiereule', 'Eule (Schleiereule)'], ['Wanderfalke', 'Falke (Wanderfalke)'], ['Gänsegeier', 'Geier (Gänsegeier)'],
  'Wolf', 'Braunbär', ['Rotfuchs', 'Fuchs'], ['Feldhase', 'Hase'], ['Eurasisches_Eichhörnchen', 'Eichhörnchen'], ['Braunbrustigel', 'Igel'],
  ['Kaiserpinguin', 'Pinguin (Kaiserpinguin)'], ['Nilkrokodil', 'Krokodil'], ['Großer_Tümmler', 'Delfin'], ['Gemeiner_Schimpanse', 'Schimpanse'],
  ['Westlicher_Gorilla', 'Gorilla'], ['Östliches_Graues_Riesenkänguru', 'Känguru'], 'Erdmännchen', 'Waschbär', ['Lama_(Kamel)', 'Lama'], 'Alpaka', 'Dromedar',
  'Uhu', 'Weißkopfseeadler', ['Rosaflamingo', 'Flamingo'], ['Hellroter_Ara', 'Ara (Papagei)'], ['Blauer_Pfau', 'Pfau'],
  ['Afrikanischer_Strauß', 'Strauß'], ['Weißstorch', 'Storch'], ['Höckerschwan', 'Schwan'], ['Stockente', 'Ente (Stockente)'],
  ['Siebenpunkt-Marienkäfer', 'Marienkäfer'], ['Westliche_Honigbiene', 'Biene'], ['Gewöhnlicher_Krake', 'Krake (Oktopus)'], 'Weißer_Hai',
  ['Buckelwal', 'Wal (Buckelwal)'], ['Schwertwal', 'Orca (Schwertwal)'], 'Seehund', 'Walross', ['Breitmaulnashorn', 'Nashorn'], 'Gepard',
  ['Gelbhaubenkakadu', 'Kakadu'], 'Wellensittich', 'Kanarienvogel', ['Libellen', 'Libelle'], ['Deutsche_Wespe', 'Wespe'], ['Hummeln', 'Hummel'],
  'Hirschkäfer', ['Grünes_Heupferd', 'Heuschrecke (Grünes Heupferd)'], ['Skorpione', 'Skorpion'], ['Vogelspinnen', 'Vogelspinne'],
  ['Falscher_Clownfisch', 'Clownfisch'], ['Kugelfische', 'Kugelfisch'], ['Roter_Piranha', 'Piranha'], ['Atlantischer_Lachs', 'Lachs'], 'Hecht',
  'Karpfen', 'Walhai', 'Blauwal', ['Klapperschlangen', 'Klapperschlange'], 'Kreuzotter', ['Geckos', 'Gecko'], 'Feuersalamander',
  ['Galápagos-Riesenschildkröte', 'Riesenschildkröte'],
  'Leopard', 'Jaguar', 'Puma', ['Eurasischer_Luchs', 'Luchs'], 'Schneeleopard', ['Orang-Utans', 'Orang-Utan'], ['Europäischer_Biber', 'Biber'],
  ['Eurasischer_Fischotter', 'Fischotter'], 'Seepferdchen', ['Grüne_Meeresschildkröte', 'Meeresschildkröte'], ['Pantherchamäleon', 'Chamäleon'],
  ['Grüner_Leguan', 'Leguan'], 'Komodowaran', 'Axolotl', ['Europäischer_Laubfrosch', 'Laubfrosch'], ['Tagpfauenauge', 'Tagpfauenauge (Schmetterling)'],
  ['Europäische_Gottesanbeterin', 'Gottesanbeterin'], ['Kolkrabe', 'Rabe (Kolkrabe)'], 'Elster', 'Rotkehlchen', 'Amsel', 'Kohlmeise', ['Haussperling', 'Spatz (Haussperling)'],
  ['Buntspecht', 'Specht (Buntspecht)'], ['Riesentukan', 'Tukan'], 'Rentier', 'Elch', 'Rothirsch', 'Reh', 'Wildschwein',
  ['Alpensteinbock', 'Steinbock'], 'Gämse', ['Alpenmurmeltier', 'Murmeltier'], ['Amerikanischer_Bison', 'Bison'], 'Wisent', 'Yak',
  'Moschusochse', 'Narwal', ['Weißwal', 'Beluga (Weißwal)'], 'Pottwal', ['Mantarochen', 'Mantarochen'], ['Hammerhaie', 'Hammerhai'],
  'Königskobra', ['Große_Anakonda', 'Anakonda'], 'Fennek', 'Polarfuchs', ['Tüpfelhyäne', 'Hyäne'], 'Warzenschwein', ['Streifengnu', 'Gnu'],
  'Springbock', 'Okapi', ['Flachlandtapir', 'Tapir'], ['Großer_Ameisenbär', 'Ameisenbär'], ['Braunkehl-Faultier', 'Faultier'],
  ['Steinmarder', 'Marder (Steinmarder)'], 'Hermelin', 'Frettchen', ['Chinchillas', 'Chinchilla'], 'Kojote', ['Goldschakal', 'Schakal'], 'Dingo',
  ['Mantelpavian', 'Pavian'], ['Schwarzfersenantilope', 'Impala (Antilope)'], ['Kaffernbüffel', 'Büffel (Kaffernbüffel)'], 'Vielfraß', 'Marabu',
  ['Wildkaninchen', 'Kaninchen'], 'Kellerassel', ['Stubenfliege', 'Fliege (Stubenfliege)'], ['Zauneidechse', 'Eidechse (Zauneidechse)'],
  ['Neunbinden-Gürteltier', 'Gürteltier'], 'Schnabeltier', ['Beutelteufel', 'Tasmanischer Teufel'], ['Nacktnasenwombat', 'Wombat'],
  ['Katta', 'Katta (Lemur)'], ['Kleiner_Panda', 'Roter Panda'], 'Mandrill', 'Nasenaffe', ['Philippinen-Koboldmaki', 'Koboldmaki'],
  'Fingertier', ['Kurzschnabeligel', 'Ameisenigel'], 'Quokka', 'Fossa', ['Karibik-Manati', 'Seekuh (Manati)'], 'Dugong',
  'Papageitaucher', 'Eisvogel', 'Wiedehopf', 'Schuhschnabel', 'Nacktmull', 'Saiga', ['Schuppentiere', 'Schuppentier'], 'Serval',
  'Karakal', 'Ozelot', ['Helmkasuar', 'Kasuar'], ['Sekretär_(Vogel)', 'Sekretär'], 'Blaufußtölpel', 'Quastenflosser',
  ['Pfeilschwanzkrebse', 'Pfeilschwanzkrebs'], 'Bärtierchen', 'Gerenuk', ['Capybara', 'Wasserschwein (Capybara)'], 'Kragenechse'
];
const ORTE = [
  ['Eiffelturm', 'Eiffelturm (Paris)'], ['Brandenburger_Tor', 'Brandenburger Tor (Berlin)'], ['Kolosseum', 'Kolosseum (Rom)'],
  ['Freiheitsstatue', 'Freiheitsstatue (New York)'], ['Big_Ben', 'Big Ben (London)'], ['Schloss_Neuschwanstein', 'Schloss Neuschwanstein'],
  ['Taj_Mahal', 'Taj Mahal (Indien)'], ['Chinesische_Mauer', 'Chinesische Mauer'], ['Kölner_Dom', 'Kölner Dom'],
  ['Sydney_Opera_House', 'Opernhaus Sydney'], ['Cristo_Redentor_(Rio_de_Janeiro)', 'Christusstatue (Rio de Janeiro)'], ['Schiefer_Turm_von_Pisa', 'Schiefer Turm von Pisa'],
  ['Louvre', 'Louvre (Paris)'], ['Stephansdom', 'Stephansdom (Wien)'], ['Brooklyn_Bridge', 'Brooklyn Bridge (New York)'],
  ['Times_Square', 'Times Square (New York)'], ['Olympiaturm', 'Olympiaturm (München)'], 'Frauenkirche_(München)',
  ['Le_Mont-Saint-Michel', 'Mont-Saint-Michel'], ['Sacré-Cœur_de_Montmartre', 'Sacré-Cœur (Paris)'], ['Spanische_Treppe', 'Spanische Treppe (Rom)'],
  ['Markusdom', 'Markusdom (Venedig)'], ['Engelsburg', 'Engelsburg (Rom)'], ['Forum_Romanum', 'Forum Romanum (Rom)'], ['Vesuv', 'Vesuv (Italien)'],
  ['Ätna', 'Ätna (Sizilien)'], ['Camp_Nou', 'Camp Nou (Barcelona)'], ['Park_Güell', 'Park Güell (Barcelona)'],
  ['Kleine_Meerjungfrau', 'Kleine Meerjungfrau (Kopenhagen)'], ['Preikestolen', 'Preikestolen (Norwegen)'], ['Strokkur', 'Strokkur, Geysir (Island)'],
  ['Parlamentsgebäude_(Budapest)', 'Parlament (Budapest)'], ['Festung_Hohensalzburg', 'Festung Hohensalzburg (Salzburg)'],
  ['Porta_Nigra', 'Porta Nigra (Trier)'],
  ['Pyramiden_von_Gizeh', 'Pyramiden von Gizeh'], ['Machu_Picchu', 'Machu Picchu (Peru)'], ['Akropolis', 'Akropolis (Athen)'],
  ['Sagrada_Família', 'Sagrada Família (Barcelona)'], ['Burj_Khalifa', 'Burj Khalifa (Dubai)'], ['Empire_State_Building', 'Empire State Building (New York)'],
  ['Golden_Gate_Bridge', 'Golden Gate Bridge (San Francisco)'], ['Tower_Bridge', 'Tower Bridge (London)'], ['Stonehenge', 'Stonehenge'],
  ['Petersdom', 'Petersdom (Vatikan)'], ['Reichstagsgebäude', 'Reichstagsgebäude (Berlin)'], ['Elbphilharmonie', 'Elbphilharmonie (Hamburg)'], ['Frauenkirche_(Dresden)', 'Frauenkirche (Dresden)'], ['Zugspitze', 'Zugspitze'],
  ['Mount_Rushmore_National_Memorial', 'Mount Rushmore'], ['Niagarafälle', 'Niagarafälle'], ['Grand_Canyon', 'Grand Canyon'],
  ['Uluru', 'Uluru (Ayers Rock)'], ['Matterhorn', 'Matterhorn'], ['Mount_Everest', 'Mount Everest'], ['Moskauer_Kreml', 'Kreml (Moskau)'],
  ['Basilius-Kathedrale', 'Basilius-Kathedrale (Moskau)'], ['Alhambra', 'Alhambra (Granada)'], ['Atomium', 'Atomium (Brüssel)'],
  ['Manneken_Pis', 'Manneken Pis (Brüssel)'], ['Petra_(Jordanien)', 'Petra (Jordanien)'], ['Angkor_Wat', 'Angkor Wat (Kambodscha)'],
  ['Hagia_Sophia', 'Hagia Sophia (Istanbul)'], ['Sultan-Ahmed-Moschee', 'Blaue Moschee (Istanbul)'], ['Arc_de_Triomphe_de_l’Étoile', 'Arc de Triomphe (Paris)'],
  ['Notre-Dame_de_Paris', 'Notre-Dame (Paris)'], ['Schloss_Versailles', 'Schloss Versailles'],
  'Burg_Eltz', 'Aachener_Dom', ['Semperoper', 'Semperoper (Dresden)'], ['Oberbaumbrücke', 'Oberbaumbrücke (Berlin)'],
  ['Königssee', 'Königssee (Bayern)'], ['Basteibrücke', 'Basteibrücke (Sächsische Schweiz)'],
  ['One_World_Trade_Center', 'One World Trade Center (New York)'], ['Monument_Valley', 'Monument Valley (USA)'],
  ['Antelope_Canyon', 'Antelope Canyon (USA)'], ['Grand_Prismatic_Spring', 'Grand Prismatic Spring (Yellowstone)'],
  ['Salto_Ángel', 'Salto Ángel (Venezuela)'], ['Zuckerhut_(Felsen)', 'Zuckerhut (Rio de Janeiro)'],
  ['Salar_de_Uyuni', 'Salar de Uyuni, Salzwüste (Bolivien)'], ['Mausoleum_Qin_Shihuangdis', 'Terrakotta-Armee (China)'],
  ['Borobudur', 'Borobudur (Indonesien)'], 'Tokyo_Tower', ['Fushimi_Inari-Taisha', 'Fushimi Inari-Taisha (Kyoto)'],
  ['Sydney_Harbour_Bridge', 'Harbour Bridge (Sydney)'],
  ['Fontana_di_Trevi', 'Trevi-Brunnen (Rom)'], ['Rialtobrücke', 'Rialtobrücke (Venedig)'], ['Kapellbrücke', 'Kapellbrücke (Luzern)'],
  ['Schloss_Schönbrunn', 'Schloss Schönbrunn (Wien)'], ['Wiener_Riesenrad', 'Riesenrad im Prater (Wien)'], ['Karlsbrücke', 'Karlsbrücke (Prag)'],
  ['Burg_Hohenzollern', 'Burg Hohenzollern'], ['Wartburg', 'Wartburg (Eisenach)'], ['Heidelberger_Schloss', 'Heidelberger Schloss'],
  ['Dresdner_Zwinger', 'Zwinger (Dresden)'], ['Ulmer_Münster', 'Ulmer Münster'], ['Hermannsdenkmal', 'Hermannsdenkmal'],
  ['Völkerschlachtdenkmal', 'Völkerschlachtdenkmal (Leipzig)'], ['Kaiser-Wilhelm-Gedächtniskirche', 'Kaiser-Wilhelm-Gedächtniskirche (Berlin)'],
  ['Checkpoint_Charlie', 'Checkpoint Charlie (Berlin)'], ['Siegessäule_(Berlin)', 'Siegessäule (Berlin)'], ['Schloss_Sanssouci', 'Schloss Sanssouci (Potsdam)'],
  ['Speicherstadt', 'Speicherstadt (Hamburg)'], ['Holstentor', 'Holstentor (Lübeck)'], ['Loreley', 'Loreley'], ['Externsteine', 'Externsteine'],
  ['Moai', 'Moai (Osterinsel)'], ['Verbotene_Stadt', 'Verbotene Stadt (Peking)'], ['Burg_Himeji', 'Burg Himeji (Japan)'],
  ['Itsukushima-Schrein', 'Itsukushima-Schrein (Japan)'], ['Fuji_(Vulkan)', 'Fuji (Japan)'], ['Marina_Bay_Sands', 'Marina Bay Sands (Singapur)'],
  ['Petronas_Towers', 'Petronas Towers (Kuala Lumpur)'], ['CN_Tower', 'CN Tower (Toronto)'], ['Space_Needle', 'Space Needle (Seattle)'],
  ['Hollywood_Sign', 'Hollywood-Schriftzug'], ['Alcatraz', 'Alcatraz (San Francisco)'], ['Kapitol_der_Vereinigten_Staaten', 'Kapitol (Washington, D.C.)'],
  ['Weißes_Haus', 'Weißes Haus (Washington, D.C.)'], ['Lincoln_Memorial', 'Lincoln Memorial (Washington, D.C.)'], ['Flatiron_Building', 'Flatiron Building (New York)'],
  ['Gateway_Arch', 'Gateway Arch (St. Louis)'], ['Hoover_Dam', 'Hoover Dam'],
  ['Iguaçu-Wasserfälle', 'Iguazú-Wasserfälle'], ['Victoriafälle', 'Victoriafälle'], ['Kilimandscharo', 'Kilimandscharo'],
  'Zwölf_Apostel_(Australien)', ['Great_Barrier_Reef', 'Great Barrier Reef (Australien)'], ['Galataturm', 'Galataturm (Istanbul)'],
  ['Kaaba', 'Kaaba (Mekka)'], ['Schloss_Bran', 'Schloss Bran, „Draculaschloss“ (Rumänien)'], ['Wembley-Stadion_(2007)', 'Wembley-Stadion (London)'],
  ['Loch_Ness', 'Loch Ness (Schottland)'], ['Cheops-Pyramide', 'Cheops-Pyramide (Gizeh)'], 'Wuppertaler_Schwebebahn',
  ['Lange_Anna', 'Lange Anna (Helgoland)'], ['Leuchtturm_Westerheversand', 'Leuchtturm Westerheversand (Nordsee)'], 'Schweriner_Schloss', 'Eiger',
  ['Tafelberg_(Südafrika)', 'Tafelberg (Kapstadt)'], ['Abu_Simbel', 'Abu Simbel (Ägypten)'], ['Große_Sphinx_von_Gizeh', 'Sphinx von Gizeh'],
  ['Burj_al_Arab', 'Burj al Arab (Dubai)'], ['Scheich-Zayid-Moschee', 'Scheich-Zayid-Moschee (Abu Dhabi)'], ['Felsendom', 'Felsendom (Jerusalem)'],
  ['Klagemauer', 'Klagemauer (Jerusalem)'], ['Pantheon_(Rom)', 'Pantheon (Rom)'], ['Dogenpalast', 'Dogenpalast (Venedig)'],
  ['Ponte_Vecchio', 'Ponte Vecchio (Florenz)'], ['Mailänder_Dom', 'Mailänder Dom'], ['Stari_most', 'Stari most (Mostar)'],
  ['Meteora', 'Meteora-Klöster (Griechenland)'], ['Hallgrímskirkja', 'Hallgrímskirkja (Reykjavík)'], ['Edinburgh_Castle', 'Edinburgh Castle'],
  ['Buckingham_Palace', 'Buckingham Palace (London)'], ['London_Eye', 'London Eye'], ['The_Shard', 'The Shard (London)'],
  ['Tower_of_London', 'Tower of London'], ['Westminster_Abbey', 'Westminster Abbey (London)'], ['Giant’s_Causeway', 'Giant’s Causeway (Nordirland)'],
  ['Torre_de_Belém', 'Torre de Belém (Lissabon)'], ['Guggenheim-Museum_Bilbao', 'Guggenheim-Museum (Bilbao)'], ['Aquädukt_von_Segovia', 'Aquädukt von Segovia'],
  ['Mezquita-Catedral_de_Córdoba', 'Mezquita (Córdoba)'], ['Plitvicer_Seen', 'Plitvicer Seen (Kroatien)'], ['Pamukkale', 'Pamukkale (Türkei)'], ['Kappadokien', 'Kappadokien (Türkei)'], ['Santorin', 'Santorini']
];

/* ————— Videospiele: Steam-Screenshots (Dateinamen vorab geholt), bekannteste zuerst ————— */
const STEAM_BILD = 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/';
const VIDEOSPIELE = [
  [3240220, "Grand Theft Auto V", ["d61184a98c1cf2db2b08b2999c04b0519e3615bb/ss_d61184a98c1cf2db2b08b2999c04b0519e3615bb", "8340fd391012e12be7e4c02e65801a2648a6b60e/ss_8340fd391012e12be7e4c02e65801a2648a6b60e", "f2e70b5823510daa062293ff0b03821e1dee2d37/ss_f2e70b5823510daa062293ff0b03821e1dee2d37", "6959cc5d64cce82cb68a27457cfa46fb4d50f897/ss_6959cc5d64cce82cb68a27457cfa46fb4d50f897", "0231bf16835cd4f6d83523d76aa8d91cb2dfef9b/ss_0231bf16835cd4f6d83523d76aa8d91cb2dfef9b", "60690d0fdbd022ab1527ba6d080d42c1812a0f39/ss_60690d0fdbd022ab1527ba6d080d42c1812a0f39"]],
  [945360, "Among Us", ["ss_b7374128e5b786a302a716bca038d604b00ffe46", "ss_719484b5e0314cc2ae43793786448e032056a31d", "ss_ffd9c8926cbd7fce3ca5e5efb4399c47bb196bc8", "ss_1fbd9dc9fd6a2710d233a088ef426a6d78fcf884", "ss_9d11502fa973580a82b532b25f1901b8425c28f9", "ss_17be75e178e3520c986504504ada8535de19cc0d"]],
  [1097150, "Fall Guys", ["ss_6b957574e0e60159e692d926ae7104dc54c207c7", "ss_8a3bfa98cf4b35d78ccf0d24f4d459af8f6965e2", "ss_9e380dcadcaa9d0cd6c34b0a508f2624030b135b", "ss_b695ced32eeef3059970c195b222460990d55401", "ss_99f491b2df8f09b7a9421c1d055a150fbed98530", "ss_9cf27581d536cb4f6dd11f32a107260d9d52c59b"]],
  [1222670, "Die Sims 4", ["ss_537683e5e29c2d6d02c64aa7321dcb26166f7d82", "ss_2fc938d99a1e87893852cb2d2113478190607941", "ss_b447d6436d2d00cd5e7c170e509b2246dfc879e8", "ss_e1f0ce3ca2c9a538e382cc8b040944fe05af4bb2", "ss_7d9baea1aedeeb41cb197a9e45a30f0b91b4baf9"]],
  [730, "Counter-Strike 2", ["9c8b8fd6ebb2c84a1c38541369e6c05db7f1fbe0/ss_9c8b8fd6ebb2c84a1c38541369e6c05db7f1fbe0", "4ef95eed5fcd98c576bf13e024bc6c845b622132/ss_4ef95eed5fcd98c576bf13e024bc6c845b622132", "ss_13bb35638c0267759276f511ee97064773b37a51", "ss_0f8cf82d019c614760fd20801f2bb4001da7ea77", "ss_ef82850f036dac5772cb07dbc2d1116ea13eb163", "ss_76f6730dbb911650ba1f41c8e5b4bac638b5beea"]],
  [2669320, "EA SPORTS FC 25", ["ss_857b4aaf3c10b2a886d60f029f32b2f86d968311", "ss_aeeea35bf96fad387b97befd9a5c4b9d8ee2ac1a", "ss_c8460408705b54e37228cc320a2da1c19e4dc12f", "ss_ee0be94a0a8e1325050481bcf351d736e6d2982d", "ss_ded26e23554cb4d0612b8f531304f8f486eafcf4", "ss_709f8a775654b083b7faf991522f657dda2a14a9"]],
  [227300, "Euro Truck Simulator 2", ["e040f74641ac21f15e3ec7c2415fc8b4de0b6bf9/ss_e040f74641ac21f15e3ec7c2415fc8b4de0b6bf9", "edbff61a062a49d1d97269e53b8afbffde05bb24/ss_edbff61a062a49d1d97269e53b8afbffde05bb24", "c610d985eb21cc22c26507b53cd843cfa0b3a00d/ss_c610d985eb21cc22c26507b53cd843cfa0b3a00d", "a944c7f801629bfa0cfb91fa7b23b4ff95e11753/ss_a944c7f801629bfa0cfb91fa7b23b4ff95e11753", "06aa11ece5d3303cfcfeafb3c81734258a7dd614/ss_06aa11ece5d3303cfcfeafb3c81734258a7dd614", "5dff1bca6580b5df288a4ad061e4f92f62f6a073/ss_5dff1bca6580b5df288a4ad061e4f92f62f6a073"]],
  [2300320, "Landwirtschafts-Simulator 25", ["0bd36a1bd96d3c4a428bfd56f8697d045011e23c/ss_0bd36a1bd96d3c4a428bfd56f8697d045011e23c", "4fa589ab4b102a4b346d03295b5d26c6a14726be/ss_4fa589ab4b102a4b346d03295b5d26c6a14726be", "a91040d614c5f319b0fa5d02dde31e9835d0cc4e/ss_a91040d614c5f319b0fa5d02dde31e9835d0cc4e", "a7ee675587f7fd56a486ff28cf0c141a1a12b920/ss_a7ee675587f7fd56a486ff28cf0c141a1a12b920", "cb7fbbbf5cf11862685e5c022ebc56913771b48d/ss_cb7fbbbf5cf11862685e5c022ebc56913771b48d", "3c4c7112a992787be2ee0933af733d846f199d71/ss_3c4c7112a992787be2ee0933af733d846f199d71"]],
  [990080, "Hogwarts Legacy", ["ss_725bf58485beb4aa37a3a69c1e2baa69bf3e4653", "ss_df93b5e8a183f7232d68be94ae78920a90de1443", "ss_94058497bf0f8fabdde17ee8d59bece609a60663", "ss_8e08976236d29b1897769257ac3c64e9264792a5", "ss_d4930d675af053dc1e61a876a34fc003e85e261f"]],
  [1174180, "Red Dead Redemption 2", ["ss_66b553f4c209476d3e4ce25fa4714002cc914c4f", "ss_bac60bacbf5da8945103648c08d27d5e202444ca", "ss_668dafe477743f8b50b818d5bbfcec669e9ba93e", "ss_4ce07ae360b166f0f650e9a895a3b4b7bf15e34f", "ss_d1a8f5a69155c3186c65d1da90491fcfd43663d9"]],
  [292030, "The Witcher 3", ["f7f564ecedd09b3e503b071a637aeefdedbeedd8/ss_f7f564ecedd09b3e503b071a637aeefdedbeedd8", "0a38e4d0d57f15934772dbe09b322d08132d5518/ss_0a38e4d0d57f15934772dbe09b322d08132d5518", "19c03c2b997d3a393fc629fd42f55ddb4a3d8dd0/ss_19c03c2b997d3a393fc629fd42f55ddb4a3d8dd0", "3a3f430982cc3bccac1633d3ea60a30bf3d1ae9e/ss_3a3f430982cc3bccac1633d3ea60a30bf3d1ae9e", "78ecbfb8bc64b8e9d4a372f4a8ffa5069e9325d0/ss_78ecbfb8bc64b8e9d4a372f4a8ffa5069e9325d0", "203487f667e4ac00baf482b1c93c87a2b830a6fc/ss_203487f667e4ac00baf482b1c93c87a2b830a6fc"]],
  [413150, "Stardew Valley", ["ss_b887651a93b0525739049eb4194f633de2df75be", "ss_9ac899fe2cda15d48b0549bba77ef8c4a090a71c", "ss_4fa0866709ede3753fdf2745349b528d5e8c4054", "ss_d836f0a5b0447fb6a2bdb0a6ac5f954949d3c41e", "ss_5f3cb09dcb08938e014020a9ffe44ac4e15fbc62", "ss_6422d297347258086b389e3d5d9c0e0c698312e4"]],
  [105600, "Terraria", ["ss_8c03886f214d2108cafca13845533eaa3d87d83f", "ss_ae168a00ab08104ba266dc30232654d4b3c919e5", "ss_9edd98caaf9357c2f40758f354475a56e356e8b0", "ss_75ea9a7e39eb34b40efa1e6dfd2536098dc4734b", "ss_782374517c1792debd74d24856203b876eba3a5d", "ss_04dd9f0a5773b686a452ba480b951f83b3ed5061"]],
  [252950, "Rocket League", ["4fa01c320d22f31d78fd9fcb27dbd3bd8871b903/ss_4fa01c320d22f31d78fd9fcb27dbd3bd8871b903", "23e7d4fcf10475923be9078e55b449b7fc9792d9/ss_23e7d4fcf10475923be9078e55b449b7fc9792d9", "41bd974bde088dc623fae68db333f5b8bb42700e/ss_41bd974bde088dc623fae68db333f5b8bb42700e", "c63c0fca3829cc9977efcc7d3402809592c27e16/ss_c63c0fca3829cc9977efcc7d3402809592c27e16", "94c1a6af68435a14550fa4e40e6f98c3e44d29a4/ss_94c1a6af68435a14550fa4e40e6f98c3e44d29a4", "e98f1fa5f2ac54b30c010c34b238e882847fa45b/ss_e98f1fa5f2ac54b30c010c34b238e882847fa45b", "a74d82e5f820e6656e27b907ec252aa3ddb9bbb4/ss_a74d82e5f820e6656e27b907ec252aa3ddb9bbb4"]],
  [322170, "Geometry Dash", ["ss_05cb182b93131a5faf0516232a7ad27c83f2c0e8", "ss_5aa7c52b6f29b138712c0e89c7f9f2791ec289a9", "ss_267a8eff67ed643e4f1d49054da5102a07b7ffae", "ss_0e841fa6622be28851d8aa9624bb0d727c533029", "ss_1e5328e6955e4037c4e1dfbe761dbb34f3d293da", "ss_d542f0b64117d289239b068582b7f94f2764063c", "ss_f8428bf7ccc0e1412a8d9eee24d5c483df38ab54"]],
  [1290000, "PowerWash Simulator", ["ss_8782c713c59761ebaacabb214672655a1599ce79", "ss_29593230c1bbcd6a6f3e371311d21b663679ccaf", "ss_fdb99469c33092c9eeb564f8c00e05f7dbc298c8", "ss_49aeb7a5528416c4e830740f0258206ec04510e2", "ss_4598c670e3a988145425d3097aa1ce0571b81229", "ss_16730364e49ea4e3eb4c5913aa64c1392443dffb", "ss_d2bb76f204d3bc7bc499c5816b942a333001b210"]],
  [920210, "LEGO Star Wars: Die Skywalker Saga", ["ss_7b54bb64490ba1ad69881ae6779bf45cba01d31b", "ss_11724e6828790b387c50faca84ac7b1117a7077c", "ss_bfdacc6a1cd6092fa5510fd6120ccbdac5ecd461", "ss_2196c501be46e59a8f574e23c86c26c9787b47d8", "ss_240e97d85ac3391a4a332190f1af40b290b2d623", "ss_dae7d63d06bb47ab07c86d0f643d8195d5c4a6ac", "ss_2b99c2ac40f518cc03f765f6b8fb6cb5e0569262"]],
  [203160, "Tomb Raider", ["ss_65861a8ea2efcb01fca8aa4b1233663bb053ab54", "ss_cd920308517efb19c11b44e251af89e40fb412d5", "ss_8f34a87469f3a0c73049cbd0469bdff6e3d22713", "ss_822faf14b04eac6140067109e75a5a859f4f42db", "ss_7d3c4be984498b4374210a3291e5cf266fa6dd32", "ss_c93f9a97f2fd890f21c829cf8781850484eec7f3", "ss_846fd1166a03b1d3147618aaba1ff7ef4477085d"]],
  [1659420, "Uncharted", ["e59420593825cddd6c5718561b1ffa44d4086f4d/ss_e59420593825cddd6c5718561b1ffa44d4086f4d", "1bb804eb1e1ac1b23840c977586c8f9c2c0393a8/ss_1bb804eb1e1ac1b23840c977586c8f9c2c0393a8", "074469c3a7070c2a821ae984705276028ebf34c2/ss_074469c3a7070c2a821ae984705276028ebf34c2", "f2571b7c3de0eaffdee86191b70840c958cc1354/ss_f2571b7c3de0eaffdee86191b70840c958cc1354", "2bf8a52b2f2e9915e5042182f7c389d2d1ceff8e/ss_2bf8a52b2f2e9915e5042182f7c389d2d1ceff8e", "1edd0d038f7fc754dcd276b7435f2c1f97b3cba0/ss_1edd0d038f7fc754dcd276b7435f2c1f97b3cba0", "98081b56abb5e412b1e9abe067c5de6168f96a52/ss_98081b56abb5e412b1e9abe067c5de6168f96a52"]],
  [2651280, "Marvel’s Spider-Man 2", ["ss_e4b67059ddedaeebd91fce113745f3eb99736f56", "ss_b4be948946130b7e140be82f24f1f9ccefae9117", "ss_f4140ba12158b812d9c1adc86c484d8e84b92e92", "ss_7ef8bc176702470fdc73f62f8e537c3912e70444", "ss_474a7ffe98998719c22025cc99da1f45dfca025e", "ss_aa8346cf207a1e114c5f9e7f6c3086c5dc9c3050", "ss_b34716a6d4505bfe32f83530e46aac5a5728f441"]],
  [1774580, "Star Wars Jedi: Survivor", ["ss_e589d6bb347c13f7226f0b294fd12880ced8d171", "ss_6f2e72d773e4280f3a4860c7fb1d62e72932a9b0", "ss_f14055548a6c51171036ebb3d00ddf5c97e5bd05", "ss_bb84b8cbf9294c6166819c3d3328c4efbdb9d46c", "ss_3c8dd0328d9d5944083d1c1da10f316de090c67d", "ss_3ed1979b4d57f7819813e1c11462e1f631a83987", "ss_72e3265e1983d759d133338b613df2010cf5eb56"]],
  [1237950, "Star Wars Battlefront II", ["ss_4d4265ec83814642cc303d5fe312da8cf6d6a80f", "ss_625abcf051f814c2f009ac9322d4c470271fa0e2", "ss_6a84c15d3d4ecacdb36545be857d208d6c7d3e92", "ss_5b05cfc5e4e6a3f4bde51f2b20370e5f367bddf4", "ss_a0bb86ca908239a33c1bba05bd5e3743d11f9d4c", "ss_741f131aba46c488d750062c1b5715c286681e9d", "ss_62929b25465c56870bb13d8559b03dd69eca744b"]],
  [2488620, "F1 24", ["fdd8ef6ba735ff768f1c022950773b287794a601/ss_fdd8ef6ba735ff768f1c022950773b287794a601", "ef2ffcbbe719f986d6f00512c49ebee93588639c/ss_ef2ffcbbe719f986d6f00512c49ebee93588639c", "26aac4ac6a0da02a01c3ad9cc020666238998ca8/ss_26aac4ac6a0da02a01c3ad9cc020666238998ca8", "692878ffcbe2246b28dba5ba4a927ec314e17709/ss_692878ffcbe2246b28dba5ba4a927ec314e17709", "95a64ae6cdb1fe24870370674fb1b462fe3cc87e/ss_95a64ae6cdb1fe24870370674fb1b462fe3cc87e", "c39194023e6f15f8ba7239600041b3ad64381964/ss_c39194023e6f15f8ba7239600041b3ad64381964", "ab576d9d59d553e3f7057c7ad42006ef6ea588c4/ss_ab576d9d59d553e3f7057c7ad42006ef6ea588c4"]],
  [244210, "Assetto Corsa", ["ss_cc532907a14b12117825c609b9c941768ce87e51", "ss_b97afb7a10ad6455c01d0e2a191e105007cf7504", "ss_131963607a54afaf64688397d9742af37149148d", "ss_276544bf9b71fe701254f1d065e97c0be74f65e2", "ss_6c771fd2bff6a09d39541d0aee04a7f663927e0f", "ss_a098061e7aaf52410030a012d07582b11ff4cb72", "ss_61a962d326288c0dcd88edcd062a62b89e41d77d"]],
  [2878980, "NBA 2K25", ["ss_8e3db832678488ed1003fa41cc0ef9bd74d332e5", "ss_40b45c20c14c8996000e81f697bd1d09f26ea5fd", "ss_0d4dd0f0fdfe67d8b3c641816b53b01a6ba062a0", "ss_3a08987033974b0e58d9d9f21794da91aae82811", "ss_53d356c675679bf18c50aa65ebcbc7c3857669d1", "ss_0cb3e2c1d49ebade8a1470889a51ba1e53f1dca4", "ss_50899970d4cc8b1200348501fa0e0811b9cedfa5"]],
  [397540, "Borderlands 3", ["ss_9868ee40f39749a4c8222502cf86525ee32c1bef", "ss_f2053d688ec55f2269c47b24313539938bef9064", "ss_624638e46ed590d4bb1835558a5ab0981f7baadd", "ss_3531d9f91265d94fc06f6587eba1ca49f2c423d1", "ss_6f1836277ffe8733503a9446d51b8c7eb3d20d5f", "ss_bd8b719de92cfc9e65cd96d5da74426918964291", "ss_f983c0c1cc566b8ca21a6c45e6f044b57aff0f0f"]],
  [1238810, "Battlefield V", ["ss_73a21e43ec44cac9aab41d122a284582d194d352", "ss_0c20c45d2e00feae5b9edfb6526662cc3c669164", "ss_d1952d018415b94bed85a503713a05ab12a407d6", "ss_0569f81cafd8b18870d6d5bc296ad557f5576067", "ss_818562302f3d6fdcab1689e5618a52e4b53a71f6", "ss_1d38895ccc9beb342a0759fdaa7bd98a0c57d024", "ss_a933e1c44fa328825219907f1dd84718da671f28"]],
  [534380, "Dying Light 2", ["ss_df6aeb006060f7b26439f4bc7bee8b9e96c80e02", "ss_9ba79964c3878648a1469d263df7fb17fc3d521c", "ss_d7906b3946d4857d28c159e7a1555a003a4426f8", "ss_6b8d4cc1f7d657745cfd7aab941d3be0067dec00", "ss_fe9a52a60f4739a44cbd8b0c0856033ea6996624", "ss_84ca00f3d3b48e0a1fa6b96b17f02a65f1447950", "ss_28860dda506d28aea744a08744bad8afb1b506c5"]],
  [412020, "Metro Exodus", ["ss_f0297eacbfb4266f311a8cb4137e4ef8b7cdd00b", "ss_bd875dbf865e70cda73a7cd6b132cadacfdb768b", "ss_7ef17676a804b0d646c38583ba0f68f33b3f3d9e", "ss_23815433fdd4a63064da79222fdefb569eeafaba", "ss_4613c0b4d861ac5dbbac9a1e06a8abecfa3b34d5", "ss_a142b2ad182bce7032a9a3d46216080feb76a3f6", "ss_76733d65d429aed586ef02772297efbf8bf45a22"]],
  [703080, "Planet Zoo", ["ss_fac76f23b1b655dd0459db1a443bc8adb02e4279", "ss_275f9a046ba89aa45944a940b4a5c1baaf50c81e", "ss_6a247086e998d16983a109f2ab9567b16ddd6ec1", "ss_37ad5481dcb9ba88f42ef718d0a98450a878ec34", "ss_c57319ad1fcc446a6a241b279a8477f7b741cd76", "ss_80cb8f59aed7f52334556b26632dad78b3f3cdba", "ss_41bb0f354ae0223c82d0c35116c1f4dbb0236333"]],
  [1244460, "Jurassic World Evolution 2", ["ss_e2043f89661bf4da80628e6ab1e97b0a67f1c7ed", "ss_96527037800b404246c4e508062c925eabae20a6", "ss_f22feb0cee0172cd3b9d1b6c845b90d911ee8858", "ss_efde72180f48c4b722b04ac7c0b13ee46b45bdf0", "ss_c78eddae3abebf2fadcf02dd72219e1bb9041406", "ss_30300bd64f04746dbfdd9de44ae3e209aaae0510", "ss_07e3315833ed65b2c968214c617e6bbbea514654"]],
  [268500, "XCOM 2", ["ss_a95cdbe487dbabf6621962fc92f438e26c5fdfd3", "ss_ca76303e136d2ea500b8e6546d4319502ae8862a", "ss_200cb06b3ff1b9af8d445d349391554ac48635b4", "ss_b2694a32e6211c47b886ee76eabdbcc41cf4b408", "ss_50b987ea0074e44de58a9b4df87efb529cc8f625", "ss_0c78d6e8493172f6d6276eb82dc76399159f2f11", "ss_375a36bca7fb6374e94078f17fc7c8104a4896eb"]],
  [1462040, "Final Fantasy VII Remake", ["ss_20a352a2c20dd4bfb08fa131dc4c2e763510f584", "ss_55903e74751601e42fb7f858d5c07ec048386ce2", "ss_ac55306d00923f2902de20bb5ade7f9cc190e8cf", "ss_6e30290a5de36f3274a11bd6c78f077c9e489115", "ss_170c616f08812827d70ac2d9099447a52e114546"]],
  [1245620, "Elden Ring", ["ss_943bf6fe62352757d9070c1d33e50b92fe8539f1", "ss_dcdac9e4b26ac0ee5248bfd2967d764fd00cdb42", "ss_3c41384a24d86dddd58a8f61db77f9dc0bfda8b5", "ss_e0316c76f8197405c1312d072b84331dd735d60b", "ss_ef61b771ee6b269b1f0cb484233e07a0bfb5f81b", "ss_b1b91299d7e4b94201ac840aa64de54d9f5cb7f3"]],
  [1091500, "Cyberpunk 2077", ["ss_2f649b68d579bf87011487d29bc4ccbfdd97d34f", "900f9bda156599fcd235f08ffb64667f9baa1afe/ss_900f9bda156599fcd235f08ffb64667f9baa1afe", "f678ed77c2fe7060ac9c64e32e1472e3ec3ab7dc/ss_f678ed77c2fe7060ac9c64e32e1472e3ec3ab7dc", "0ed9487e305983d60646ba163a3d8970efb6b347/ss_0ed9487e305983d60646ba163a3d8970efb6b347", "ss_0e64170751e1ae20ff8fdb7001a8892fd48260e7", "f39ac45fd0d29c687b0c822b704f93a0764ce3e0/ss_f39ac45fd0d29c687b0c822b704f93a0764ce3e0"]],
  [620, "Portal 2", ["ss_f3f6787d74739d3b2ec8a484b5c994b3d31ef325", "ss_6a4f5afdaa98402de9cf0b59fed27bab3256a6f4", "ss_0cdd90fafc160b52d08b303d205f9fd4e83cf164", "ss_ec35a739b4b33270eb170d9e561c5b016cba50a6", "ss_3d13161104a04603a0524536770c5f74626db4c0", "ss_8a772608d29ffd56ac013d2ac7c4388b96e87a21"]],
  [489830, "The Elder Scrolls V: Skyrim Special Edition", ["ss_73c1a0bb7e1720c8a1847186c3ddd837d3ca7a8d", "ss_d64b646612ab1402bdda8e400672aa0dbcb352ea", "ss_b6bb6f79278505b3f48567f08c21f7a0eb171c68", "ss_921ccea650df936a0b14ebd5dd4ecc73c1d2a12d", "ss_8c7ecd394afb581b9b2137a3de04433f78fdf4ea", "ss_50c3da9e29e9b0368889379cdd03a71aba8d614c"]],
  [377160, "Fallout 4", ["ss_f7861bd71e6c0c218d8ff69fb1c626aec0d187cf", "ss_910437ac708aed7c028f6e43a6224c633d086b0a", "ss_f649b8e57749f380cca225db5074edbb1e06d7f5", "ss_c310f858e6a7b02ffa21db984afb0dd1b24c1423", "ss_5e2d136759e0ff4e0d74940fffc9c64e8cdcd833", "ss_c6b798424a93617b4b825aea3bcd9547c0b0a5ce"]],
  [850190, "Goat Simulator 3", ["ss_88ddec97bc688866e9f721bfec70ba789d1b24b2", "ss_62ea64e6444e595117eb355d6a7b76c7c131246a", "ss_712025982bb09e2e6cf5c5d4387f5e20681d573e", "ss_bf05315e3aa4cd4867a579b1d367acfd6c235360", "ss_8ed77ea3b650d72f9030114cbc2e5b39db03a537", "ss_7839c98e47cb2131773b04f41766d7fe739f5246"]],
  [584400, "Sonic Mania", ["ss_27efb8f61892a9bd732952c76dae9dd7ad1b6748", "ss_93ee106db863c16e00989ad9d51bcbea4af91ab0", "ss_72b7374ba1d4978c2b5e7c74c2e56aecc33b0d3c", "ss_5168ae3cd4e0ccac9808325242ccb2e6760ee2f0", "ss_1e19c5bd7aaada51a7811f8468f5fb71cf42f3f7"]],
  [1966720, "Lethal Company", ["ss_78075e9a94675823024f12fce9d69b243cca94f8", "ss_51860be59845771c01a3a4d9ab1ebf773f16fef5", "ss_08fa3ef83b6eb70313119096f82285fa411f02e5", "ss_568d97dfa9d8d3128157d84c9437030ccc1011b0", "ss_e07f1d6ee90e3669118096dab1fe52c20ec6ce10", "ss_0499d96a2b9ca0fc8966d77e6d5c95ae94c38492"]],
  [739630, "Phasmophobia", ["59dae9ceff1db372fe9b0f7f19c0e8bddce11c46/ss_59dae9ceff1db372fe9b0f7f19c0e8bddce11c46", "13efc45400ff83e575bd54ebba14ac376000f0ff/ss_13efc45400ff83e575bd54ebba14ac376000f0ff", "721f4bad5bf1e14a3ed15a4e93949916d4e3afcc/ss_721f4bad5bf1e14a3ed15a4e93949916d4e3afcc", "ccede5587e5ce8f26a49a1ad79b0027c7917b923/ss_ccede5587e5ce8f26a49a1ad79b0027c7917b923", "e698e68f010dba60e01ea3a6f805859dc8546461/ss_e698e68f010dba60e01ea3a6f805859dc8546461", "ec30a770064ea10c2bcfb1b3002a3dbd086be516/ss_ec30a770064ea10c2bcfb1b3002a3dbd086be516"]],
  [1623730, "Palworld", ["ss_f81b7c4f20be3b99f76a1415c4cdb9b444c99b97", "648ed4266fc18f413292292741304ef648421c55/ss_648ed4266fc18f413292292741304ef648421c55", "ss_b3cea7c9f04a67d784d4c6a0c157a11d6268b189", "cd7b46028d10c21db8fc8217192094d309efcebc/ss_cd7b46028d10c21db8fc8217192094d309efcebc", "ss_06e27c15c7b4b10233c937b887cf6a6925c83009", "ss_a99fba5536acde781bd863cb3555c10b5b96c0ae"]],
  [1086940, "Baldur's Gate 3", ["ss_c73bc54415178c07fef85f54ee26621728c77504", "ss_73d93bea842b93914d966622104dcb8c0f42972b", "ss_cf936d31061b58e98e0c646aee00e6030c410cda", "ss_b6a6ee6e046426d08ceea7a4506a1b5f44181543", "ss_6b8faba0f6831a406ce015648958da9612d14dbb", "ss_8fc5eba770b4a1639b31666908bdd2bbc1aa2ae4"]],
  [1172470, "Apex Legends", ["61bab081f3fdc1373da42fa962497ed2ea760890/ss_61bab081f3fdc1373da42fa962497ed2ea760890", "51c8778e7d61d7834436c2e68084b17243711505/ss_51c8778e7d61d7834436c2e68084b17243711505", "f591a8185a61079f0d43ef2a59002f00ef496ffd/ss_f591a8185a61079f0d43ef2a59002f00ef496ffd", "756eb71fa6a7f567f132d26c8bfea5c2ff0dee0d/ss_756eb71fa6a7f567f132d26c8bfea5c2ff0dee0d", "990eed82d89b5c403168804b6b891cb7acc93426/ss_990eed82d89b5c403168804b6b891cb7acc93426"]],
  [578080, "PUBG: Battlegrounds", ["c16e2f2d122cae77a1cbaca19263df0f2d2214fa/ss_c16e2f2d122cae77a1cbaca19263df0f2d2214fa", "aa1c51a9b45c88e770b443d8d3cd28f3024b0760/ss_aa1c51a9b45c88e770b443d8d3cd28f3024b0760", "bf9b3de5896d4ec7ef9531938b26946cded81fdf/ss_bf9b3de5896d4ec7ef9531938b26946cded81fdf", "faa4f9f6caa9613f07fd1193a143f66e0fac489c/ss_faa4f9f6caa9613f07fd1193a143f66e0fac489c", "3ae78fac4c07e9a2e2955286014355d6b7f3c8c7/ss_3ae78fac4c07e9a2e2955286014355d6b7f3c8c7", "eb19c1ce924ff4689105242257b6d377ffe2e264/ss_eb19c1ce924ff4689105242257b6d377ffe2e264"]],
  [1938090, "Call of Duty", ["ee5f6b6aebe4dc9e86b49c4e309d361b132df308/ss_ee5f6b6aebe4dc9e86b49c4e309d361b132df308", "6b8f4040a1e923f036e04d9eb21ecb0f866be57e/ss_6b8f4040a1e923f036e04d9eb21ecb0f866be57e", "10d6a60711209aa8019cedab4667532af49f5d2a/ss_10d6a60711209aa8019cedab4667532af49f5d2a", "c487faffcf6ee3dab12f7973265fc0608c621275/ss_c487faffcf6ee3dab12f7973265fc0608c621275", "22eeb7b79a4053916a834d83330fe3934bd9650b/ss_22eeb7b79a4053916a834d83330fe3934bd9650b", "3b091c0e1911b3b070baa3ae40471a9ec4a98ab7/ss_3b091c0e1911b3b070baa3ae40471a9ec4a98ab7"]],
  [2357570, "Overwatch 2", ["c48aa3d3379473f92df5f2665e1a28144900b1f8/ss_c48aa3d3379473f92df5f2665e1a28144900b1f8", "6cea8a8817ae0a8dd5198052ffeba742b1a90b8e/ss_6cea8a8817ae0a8dd5198052ffeba742b1a90b8e", "2830b5babd473e7e76fa522d4c1858386d3acfb1/ss_2830b5babd473e7e76fa522d4c1858386d3acfb1", "b17b61def60cb8b3f693cb3a6b80152f7963b04e/ss_b17b61def60cb8b3f693cb3a6b80152f7963b04e", "78e99c6da684734a84fcd69aff1baa7b5fe996f6/ss_78e99c6da684734a84fcd69aff1baa7b5fe996f6", "ec6de0364a1014e97ab05a7cad9f187be0bd494e/ss_ec6de0364a1014e97ab05a7cad9f187be0bd494e"]],
  [1817070, "Marvel’s Spider-Man Remastered", ["ss_dfe778bf6d66e952e4acd4e1f926f7615b609ddf", "ss_427677cf78195df94702f0a963cd9eaeb9d8935a", "ss_dfba6f2477bfa42be69ddfdffbd421d3943d20bf", "ss_5b5448df07bc74ba236f2c007fd0ec19cc1d22b6", "ss_ad14a7daa190cb150fbb070afc70bc64d66a5e2e", "ss_000ef57509c773d07a94c1b8c27a8f8966274d62"]],
  [1593500, "God of War", ["ss_6eccc970b5de2943546d93d319be1b5c0618f21b", "ss_f1bff24d3967a21d303d95e11ed892e3d9113057", "ss_3670ba72c7e3e9c3c3225547ef2c1053504e62b8", "ss_93a3ca63aa2cd8c675bbb6430324ee3f2d44b845", "ss_1bd99270dcbd4ff9fe9c94b0d9c8ffc50ebb42c7", "ss_0858b868ea51d53f73bd805ba7382f027dd33dca"]],
  [1888930, "The Last of Us Part I", ["ss_3f1805ecddafacee7f61f87cb8e4624435a83ee3", "ss_89fffc2857dcae29dee2a09f1be33d745610e19d", "ss_8cd55ab975b2e47f4d4d9a0da4ae6948040ef807", "ss_f4829000d3677a9b5b2f234482a7deff12b31ac9", "ss_3bed642215856b863799884f6f11671a1ef014d4", "ss_a80060b89b2c81121c2d7a3fc2a3b13ddc18a0a6"]],
  [477160, "Human Fall Flat", ["777d3ec5b37dc1f3eea73a794d9308db3f381cf8/ss_777d3ec5b37dc1f3eea73a794d9308db3f381cf8", "0d1bd829d870d64e987fb473f495b34b79260f64/ss_0d1bd829d870d64e987fb473f495b34b79260f64", "da9c1eb8bd700bfc1370bdfae62195c0644d00bc/ss_da9c1eb8bd700bfc1370bdfae62195c0644d00bc", "447ea633cdc96cd66b0938c924a493be530e34c1/ss_447ea633cdc96cd66b0938c924a493be530e34c1", "e951b754f255b423452f77c68170a0634487d8b9/ss_e951b754f255b423452f77c68170a0634487d8b9", "26fd6b9b24e60c24252554c4efe303fd99fa7558/ss_26fd6b9b24e60c24252554c4efe303fd99fa7558"]],
  [1426210, "It Takes Two", ["ss_3e59753eefaba9a7704a18e902b48e8d38e95e0b", "ss_6e987a0678b013bfd0073a9ac4703e1f04ca4dea", "ss_fdac523e3ea4d2f32a44449bb8c224857563bd7d", "ss_4a62bc8fa398fc5b2094a6225dc5ecff9485f824", "ss_a15164ddd357ab3c0b2aff575a6b215b2d91b406", "ss_d7a931229cbf1cc25975bb5860cbde5b9bbc826a"]],
  [268910, "Cuphead", ["ss_e3096a5555cb77d88db165c83d5ef3a24af1354a", "ss_615455299355eaf552c638c7ea5b24a8b46e02dd", "ss_483fb089be0093beeef03525276803a9ca4f66a1", "ss_48477e4a865827aa0be6a44f00944d8d2a3e5eb9", "ss_380296effbf1073bbedfd480e50cf246eb542b66", "ss_aefad3850c3bc04000cbe0d620bea6807e0a0331"]],
  [220, "Half-Life 2", ["ss_47b4105b396de408cb8b6b4f358c69e5e2a62dae", "ss_0e499071a60a20b24149ad65a8edb769250f2921", "ss_ffb00abd45012680e4f209355ec81f961b6dd1fb", "ss_b822a29b3804e05ab9517cac99a5d978d109a32b", "ss_c400361f185800786ea984e795f2a0dd4afee990", "ss_a2aeefb3ad34c46af5c381ff03ac0973892f5530"]],
  [440, "Team Fortress 2", ["ss_ea21f7bbf4f79bada4554df5108d04b6889d3453", "ss_e3aedb2ab36bba8cfe611b1e0eaa807e4bb2d742", "ss_ee24a769dc1d81dcbd7b250d16530394adee4264", "ss_9faaa506d91bf19dbb398e0c06a684b337f85f91", "ss_7de978f22a7059151c31d0488dc57c5c7703c48b", "ss_e79f2490af3247b4b0f8d412d437b72c321cfe3b"]],
  [550, "Left 4 Dead 2", ["ss_2eae29fbdfe8e5e8999b96d8bb28c5db70507968", "ss_29b3b4f2a3994c889f6fc12e0781d9d4726ef33f", "ss_9488e329bb42d792a059fb44cb7135d25b6262f5", "ss_6ec4ee04d4924b099e25ce79f3d6571c3b623b3b", "ss_73ad69168a263ce585e4823d9607d901719ca3c5", "ss_a9c1227ffe8a1968e234b3ebda08e773fc619e37"]],
  [4000, "Garry's Mod", ["ss_af060d0a9aeb6598e154c9704ce250b0e63b2266", "ss_d314d7dba0987b3e7f49154964bda0ae74ee5161", "ss_3d320f333fb74413911cbc2bffae9bdda683e2ec", "ss_12741a4344b5cfee33726ae219476c8634517f7d", "ss_74a181b4584a04c88ee316df31a850ab2810fb79", "ss_a6133770663ff34d535adf050f2af64ab47a6974"]],
  [570, "Dota 2", ["ss_ad8eee787704745ccdecdfde3a5cd2733704898d", "ss_7ab506679d42bfc0c0e40639887176494e0466d9", "ss_c9118375a2400278590f29a3537769c986ef6e39", "ss_f9ebafedaf2d5cfb80ef1f74baa18eb08cad6494", "ss_27b6345f22243bd6b885cc64c5cda74e4bd9c3e8", "ss_b33a65678dc71cc98df4890e22a89601ee56a918"]],
  [1551360, "Forza Horizon 5", ["ss_cf56e25a0290556ba83229eb0ab370d10be0407c", "ss_00f0090174380eeaf8753bd3d1028b6772c3aebf", "ss_b65236b365315ebb6da6114ce42cd74b59cab3c8", "ss_0a13a7ccd38e7c3e6a5f1720050732833b53b6a8", "ss_3654a5988db68f9b47740f9f6a9299682c365599", "ss_0bc32360d32b21abdf889422385cd753862dd73e"]],
  [1222680, "Need for Speed Heat", ["ss_4127c58a6a10124b4ba28375ec937a977aba37fc", "ss_6994870577a41882c458cd00d852d8092116c81c", "ss_1f752c037d7cbab2e1658f36d5c76d11e91e4fec", "ss_720840b2cb26c38d0e4ad32085afb5f46b2bb6c6", "ss_4e3387eb370a80ca7c1e80309baa9d812a6caa8a"]],
  [2537590, "Microsoft Flight Simulator 2024", ["ss_62dee3ea5e0ef5989a33b93eecab18c41d865b72", "ss_2c5ad31f74f8787cd1f2180ec3001d6b6d46b8f9", "ss_632088560168c4be6e1b8c6b85fbf6901220ca71", "ss_b4cdc13836299a875d57b3a5b17f845eef131930", "ss_b031d4853f9ec7bb4b353410a75cabc5d770b9a0", "ss_9bccd11f151b75c3b54dbaa0a972715606102925"]],
  [1687950, "Persona 5 Royal", ["ss_663171dc3afce8fe987e57e8659f91b69faa39bc", "ss_a3258aba84ae2f2ff13a02a160f7495bfc152adb", "ss_ddcc016b8e5c434ccbd1a89c0157ce73acf905ae", "ss_c665872b4c5cb3a4e4fd3a4abde97ee60fe51e33", "ss_63d2164bf39a43905e9602381f43a9ad4ab46dea", "ss_38d09e40dd56df43a1bb083dc94e27cb1360b526", "ss_56f354736174fdb01b7b295b587ca72ca9254df7"]],
  [678950, "Dragon Ball FighterZ", ["ss_3d48baf2e7aaf087afbab1c4268637df528eb2c8", "ss_1702e9bc7ba4ce2dce2555c8d63612aafb5c757a", "ss_3f18dbe6561ea68c5acb055e3eaa97f480022c24", "ss_bcced8fb8be5b0ba2ec2495ae73c6827ccd611e8", "ss_23da24c6bfb4ef8af767aee077d0cc146892153a", "ss_239163189583f7f94812f8bef9298e1b2e668160", "ss_ce878729bacf2a48a180d294ee17686633d7e017"]],
  [349040, "Naruto Shippuden: Ultimate Ninja Storm 4", ["ss_61a26c1cd4f6ec0fe8635156d8239b9903f7da4f", "ss_053f86d775e5b4ebfc0eb1d8ae42754c66d25130", "ss_4f91876c2dbcc95cd32fdf3d9cf68895737b33ef", "ss_1167f11ce3f8a6a6a333856052d109d1ae3deb26", "ss_192d0984ea11ebcb191659b699a041cbf07b0fba", "ss_5704ce4ef591ee128fc246960a3e11f79977118c", "ss_b1d66236ad6ab2d95f7c5e0bf6f519c4b91a107d"]],
  [578330, "LEGO City Undercover", ["ss_465da99717ba44edb88c5f8023da8d4c3b04e6be", "ss_c0ae7d9dd26c3b4855a1df5a507b1eebbfca8e33", "ss_8d34d792c7af51a299f0479b1eaf192594203e14", "ss_ecdd6305787505f177ddaad39139c8a05811ad15", "ss_b77f4af782c6bc8d874941831b62b5a2e31fcc71"]],
  [646570, "Slay the Spire", ["ss_c171816f7ecd35b5b46d2fa27532f4c5b8ca3cc5", "ss_01aa3e7759e457bfbf2422f31c325d7b3ba8a6eb", "ss_b757436d08ba08292796bfed9c60e7cc99d5f2c3", "ss_1299d7fe55771cf564848c5046fbef7936178440", "ss_8af73365121b1b1e2d8004fca2cbffb9b9f6d7a5", "ss_5b2b32f09da5a5bed99d5c5168b50fd681a4690c"]],
  [728880, "Overcooked! 2", ["ss_2f84a12e1fe82cca37848bf29d4b8b16e83db03b", "ss_7f290dccbdc3c0eb9ded951717bceba5d7455764", "ss_652d62549a8a5fdf4f0061e20b16a3cd9a19dc45", "ss_773917e64738bc879685cff49b8ac6eb4f15ab93", "ss_3728a182f291231c4713860611dd9292b8b4fd05", "ss_1ed2b6e65220555ab81f376b7a65424083c4cbb0", "ss_34974a4c2047b287a1f55802fde061fd7ee1a026"]],
  [285900, "Gang Beasts", ["ss_0476d6b0403313cb4fa727fd99146762eb80f611", "ss_0e7190e5cee562fa851f23bfeb65b336550a6d18", "ss_1778496dc8675159f7cb7ded7f6806ad4c1e2ccf", "ss_d10fe0c8d1bcf4f69317121e2ba3dc23f052e352", "ss_0717d70ae0ad852c0a17bd8eabb00c9d0159c6bc", "ss_c43fe05124ca430efa50929b242cd72add692106", "ss_04a8554f363fa2187a4f4f19c54482d7c47c954b"]],
  [327030, "Worms W.M.D", ["ss_5021cda9e53161b5144edefd9242e4c84fc46800", "ss_1730312f4dc95e0ef7223f61c3caebeca4010fc9", "ss_3c49d2df239cef058ede59d9889342c90a065d96", "ss_6bd2321df7ca8c57613bc54d41045879fb3a0171", "ss_2d215a9692c9bc25db621e124ca0491c4c1c6183", "ss_fac3d7c247f1d1bbd80fb4d67657c4c325e31354", "ss_a9181dbf7fc2a79394df08c2f3fbcb110ba8f0b6"]],
  [1782210, "Crab Game", ["ss_335391df766a29348223d1093551a52c0695b06c", "ss_fef8f54f0447e49d62564ca8f1cbfdb73801d2f2", "ss_68030009c572cb7a4f6824e18fcc56d9becb5b28", "ss_6fd12552e2216d1d02f9f82b97fb3c3f65106e81", "ss_fe41849b5606af46fb2748780860588af800955f", "ss_eeccaa822648c450ad432637c2ec1b4ae4052e67", "ss_3ca80115fe7e8d3ac3e98fef76917f822d05001d"]],
  [3164500, "Schedule I", ["ss_74961b6f52d7694b12c272c37d69551fc08a1ccb", "cf6f4630aec1f9065da3352532e5094613b35975/ss_cf6f4630aec1f9065da3352532e5094613b35975", "b63fe62bed217f2852a2e712b4c57faef67f6b19/ss_b63fe62bed217f2852a2e712b4c57faef67f6b19", "c5d4057a82c0a72092494e0e7ba3188e22dfe477/ss_c5d4057a82c0a72092494e0e7ba3188e22dfe477", "ss_a9b00612e3e3bbc111a6dc53a5a861d38b77c9df", "c792894199193adc8b04cf16b2fec45c5701b0f2/ss_c792894199193adc8b04cf16b2fec45c5701b0f2", "550e3601d7d6515670e82e474bb2a8375a54b361/ss_550e3601d7d6515670e82e474bb2a8375a54b361"]],
  [3241660, "R.E.P.O.", ["ss_e6babaab52581f81df91e50768cee6a9334ef6ec", "ss_af7d8d6302d543d89019bad49ea853a970bb82de", "ss_a66715d57329c456d91aeb11fbd406e7d8c5dbc7", "ss_cd332c2299810a65c6aee61c04750197a919692a", "ss_e4dc1bc0ada8fb7cb164b3ac37be82f51aae5627"]],
  [3527290, "PEAK", ["aa39b41b105aac51f2312a92979a3b9cb9909a46/ss_aa39b41b105aac51f2312a92979a3b9cb9909a46", "9c500124c060f162f111afa679bf5d3a32b3fb40/ss_9c500124c060f162f111afa679bf5d3a32b3fb40", "bac7b90dffb456afecc4517a3e1d69362b95d15b/ss_bac7b90dffb456afecc4517a3e1d69362b95d15b", "e5ba2eae76c253832acfcf4b73bc966a7e8b8984/ss_e5ba2eae76c253832acfcf4b73bc966a7e8b8984", "55365bfa09745df86bed72720a842f64d8724b9d/ss_55365bfa09745df86bed72720a842f64d8724b9d", "c673fede352b201b3f897521e4e6eb6814a38c50/ss_c673fede352b201b3f897521e4e6eb6814a38c50", "84436aac3675c39a9e21a14a4a9a3a8a7d9dea26/ss_84436aac3675c39a9e21a14a4a9a3a8a7d9dea26"]],
  [2001120, "Split Fiction", ["5e3f5393e455fad3b5fa3f2fe469d9ad6b519069/ss_5e3f5393e455fad3b5fa3f2fe469d9ad6b519069", "c631eecc779a528b0f5d5eb6c0400f700cc12a79/ss_c631eecc779a528b0f5d5eb6c0400f700cc12a79", "be41de926028f953325b2374fad06b9c8c7abb43/ss_be41de926028f953325b2374fad06b9c8c7abb43", "77070a9b5767e83d8482ab88b6ee7b881734ea8e/ss_77070a9b5767e83d8482ab88b6ee7b881734ea8e", "361876a377c0d42cad396ee08b84d753f28a217c/ss_361876a377c0d42cad396ee08b84d753f28a217c", "eeb30b45cb5f65286d3307b672313781294baed3/ss_eeb30b45cb5f65286d3307b672313781294baed3", "68558ed4d5bcc06d2e46f8fae7e9a3dde23b8170/ss_68558ed4d5bcc06d2e46f8fae7e9a3dde23b8170"]],
  [1903340, "Clair Obscur: Expedition 33", ["ss_483a27df5072beb3a4650634a764bda750fbcb82", "ss_e49800e906e8a0f00707458c836567c933603bac", "ss_b8089016095e6a16e324a59c45b2f24a439bd0b3", "ss_8439c07d7b1f2fcfc6449db5f051f8d0867f4785", "ss_9e050e6a61a4d9f4fe54bc62c8c73da38e9a63b0", "ss_d3a10809f5cc2a8df7773f41acd1493f4fb900ec", "ss_ec16f873c7d14fc4a4f17966b25f9712dc486b4a"]],
  [1771300, "Kingdom Come: Deliverance II", ["ss_935ddb59f90bc2c21c706132cb9b446fe7851c19", "ss_709f3329562cd2cfe6db70bac908b3e72eaef83b", "ss_27e006df1aef43380ae7db0d0b08538b26b49daa", "ss_5580d672302cdc5f8b7161dc94f266341e61a182", "b9bcd4b25618aca994d7b9a4707e33cd2822bf03/ss_b9bcd4b25618aca994d7b9a4707e33cd2822bf03", "ss_e9a693d1027ec19c4fdbe5156abc80adac7039f8", "ss_bd668f4d12300c019fa3fa73108aa62929fbf862"]],
  [2767030, "Marvel Rivals", ["2e330e5bf94dc550c6d9af845a52ab5ddd86609d/ss_2e330e5bf94dc550c6d9af845a52ab5ddd86609d", "c62930c07ace6ae0951756c0b5ebbd1f57cec16f/ss_c62930c07ace6ae0951756c0b5ebbd1f57cec16f", "ee1c702df9e455152172d1db35947628c4f41dcf/ss_ee1c702df9e455152172d1db35947628c4f41dcf", "5536c2488eac9c2e478e12ba98cdc252ff328b6e/ss_5536c2488eac9c2e478e12ba98cdc252ff328b6e", "9b190e394d86e797c183c0e3972717f1c7e6e1ad/ss_9b190e394d86e797c183c0e3972717f1c7e6e1ad", "4174c78ff09f2bab0582ede54bf8a5a83cc92097/ss_4174c78ff09f2bab0582ede54bf8a5a83cc92097", "6c0420edcebe1ebfcf4a66bd4611e8a9100ae7f7/ss_6c0420edcebe1ebfcf4a66bd4611e8a9100ae7f7"]],
  [2208920, "Assassin's Creed Valhalla", ["ss_103481084a59b34837113daf27c04679caf743f3", "ss_e7310b36689ec722d2ea4643efc15bd8fa720c67", "ss_c3bff917ead50268eb7708ef3bf30e07b58929e9", "ss_5e527e1e063ef041ca6680f503081274dcc5513a", "ss_83a5e49815eed62911f27240390c6735b898c13e"]],
  [552520, "Far Cry 5", ["8c2c63dfb8711e3bdaaeb2400668f690f24ab5b3/ss_8c2c63dfb8711e3bdaaeb2400668f690f24ab5b3", "93e1fad73390e7d7a73ab886300e7c26717a5c00/ss_93e1fad73390e7d7a73ab886300e7c26717a5c00", "7a3b7b4d6e56aa71b59367e4467cfc49715b6914/ss_7a3b7b4d6e56aa71b59367e4467cfc49715b6914", "c4a1822091beb6c0e8e18687e9d4f676878c1ffe/ss_c4a1822091beb6c0e8e18687e9d4f676878c1ffe", "af9896dcb2d21cc5fde7b708e29aa67a454ce260/ss_af9896dcb2d21cc5fde7b708e29aa67a454ce260", "651703215a2116d2cc7e5ef9491670cbde0cf7d4/ss_651703215a2116d2cc7e5ef9491670cbde0cf7d4"]],
  [750920, "Shadow of the Tomb Raider", ["ss_04b30aaa0ce083b1bcff63d06432707ab9c35c74", "ss_3f370f69eef0caeceb533d06925cc48f0f26c83c", "ss_3fcd62a2831bcc1e557a0fe2a061b6369ba030d1", "ss_06a2446b7ccef5eaac1ef4200acdb3f02dac9ae0", "ss_794a3ecd4ae51313f8cfffbc6b3d8b91c665b12b", "ss_8907e0a624a1113be01fa1b426d0e3ab0971e7d2"]],
  [2050650, "Resident Evil 4", ["ss_59d1b19964cc532213df92c8287b75a0bffeb33c", "ss_ab807f8ad9e968a620777caf483cb6020367b9ee", "ss_0442f7fb4327d79802c2db8ea8d23d228a28d896", "ss_69810f4cd155912fdfdd21da70181df7d454c874", "ss_0596bac955340495562f3ff2538756ebd9a7f073", "ss_0554b945aafc847d55f780f7968de00aafa968a3"]],
  [2561580, "Horizon Zero Dawn Remastered", ["ss_cf69250b6b7144244fe5ec715a82e9cf52398715", "ss_0e5d0eb8f55e5c201e5bfdaf605ecd20e568771e", "ss_eea08b3d6b4fe9c1d44d2c5aeb669cfaec8c0e46", "ss_434f39fa7e77ec6e7989acf60a8a5012e9a9c924", "ss_d10acc633e3125f9f7b1398f1d2ace380a30cc48", "ss_d82500307efed701e12e9b382462322655bb7fb5"]],
  [2215430, "Ghost of Tsushima", ["ss_51eb1a47a41271abb0aa781de576f704d95b601b", "ss_d60e16422fc1605181e0fedee3e2cfc1e02c750e", "ss_11409331d57966ef193d66ffcded569d02a4e034", "ss_bd593bab36968778b95ed4a1a12ec82d2350d351", "ss_63cc7ea967bf808c73129792d9ae8e3fdb2962bf", "ss_b94e296457324be29466facc1fd93a91b6189a9b"]],
  [1222140, "Detroit: Become Human", ["ss_9c900def2b1d9a003b7d3e202ea2a7556a36e081", "ss_3011c05e404043e3bfed1f6de7fe12ffd58ddc9b", "ss_9e6c271b6d11b1d0f35da336fb57b35fed0079d1", "ss_b1e2a185bea13cccfc662e1286912bcd6f4ee798", "ss_fbc13a0d5b5b784c053042eb4ea09a30de069b3a", "ss_b6dc18d77c4be0d851d1c26f1c352988ef5b07a2"]],
  [367520, "Hollow Knight", ["ss_5384f9f8b96a0b9934b2bc35a4058376211636d2", "ss_d5b6edd94e77ba6db31c44d8a3c09d807ab27751", "ss_a81e4231cc8d55f58b51a4a938898af46503cae5", "ss_62e10cf506d461e11e050457b08aa0e2a1c078d0", "ss_bd76bd88bc5334ee56ae3d5f0d8dec4455e8e3b8", "ss_33a645903d6dd9beec39f272a3daf57174a6cc26"]],
  [504230, "Celeste", ["ss_1ad297c2044cdcf450ee83e56350cafb590da755", "ss_03bfe6bd5ddac7f747c8d2aa1a4f82cfd53c6dcb", "ss_4b0f0222341b64a37114033aca9994551f27c161", "ss_1012b11ad364ad6c138a25a654108de28de56c5f", "ss_832ef0f27c3d6efdaa4b5d1cc896dce0999bc9e8", "ss_1098b655a622720cfd549b104736a4eca8948100"]],
  [391540, "Undertale", ["ss_6ded97a2c98473ac1e8a2b3c1419d93fb31b1186", "ss_b9018c41cea2bdfb150609bedfca99b16a5af02a", "ss_b9ec4c53a8ed37f764649c970757c0a1f4948ec1", "ss_edab41f7c9fa287b0d90ebfa3b9219fec6e1b3ed", "ss_a11393d4b437ca75c10521f6baf53fbba9006f0f", "ss_85d6f0db4b5d6207534120c4b51e37dfd2f8dd83"]],
  [1145360, "Hades", ["ss_c0fed447426b69981cf1721756acf75369801b31", "ss_175252bfff6624f6bf1abc302381ea222a33d699", "ss_68300459a8c3daacb2ec687adcdbf4442fcc4f47", "ss_bcb499a0dd001f4101823f99ec5094d2872ba6ee", "ss_8e07e477fa7ff2f88c8984bc89b9652a655da0e9", "ss_34e6660705cfe47d2b2f95189c37f7cb77f75ca6"]],
  [381210, "Dead by Daylight", ["5355ac410e985cac27f04b877280a984be4d28a6/ss_5355ac410e985cac27f04b877280a984be4d28a6", "76776660827b2b6b73afc4a506c1267462cc70ff/ss_76776660827b2b6b73afc4a506c1267462cc70ff", "141a099b39afb31b864e8eda9570c344ad0c70f5/ss_141a099b39afb31b864e8eda9570c344ad0c70f5", "30fa7d276001c8b33a60dc1cd8683c6aae5c20b6/ss_30fa7d276001c8b33a60dc1cd8683c6aae5c20b6", "49c6658339950517b19f36fb49e6922cfaec8ef0/ss_49c6658339950517b19f36fb49e6922cfaec8ef0", "7a898338890f6e0aabf1c8c424a4f33c56c4e1e1/ss_7a898338890f6e0aabf1c8c424a4f33c56c4e1e1"]],
  [359550, "Tom Clancy's Rainbow Six Siege", ["95f0d691f313ccd1b913c1e9c016ffaf89bcd8af/ss_95f0d691f313ccd1b913c1e9c016ffaf89bcd8af", "7886f2e5f4ee37f7ff86527fdfdf122c58babcc3/ss_7886f2e5f4ee37f7ff86527fdfdf122c58babcc3", "8bfb6b56f2b976bc50f8086424172156457f396a/ss_8bfb6b56f2b976bc50f8086424172156457f396a", "707f4f200fe1b17ffc10dc16f9d5388ba5788645/ss_707f4f200fe1b17ffc10dc16f9d5388ba5788645", "2afc182aa90a5d5fbb4da1694120a8f84c7a6554/ss_2afc182aa90a5d5fbb4da1694120a8f84c7a6554", "517198b7a8008635b6127d64e141b509719ff510/ss_517198b7a8008635b6127d64e141b509719ff510"]],
  [1085660, "Destiny 2", ["d7038cee22b9de60003e7bbc07d65069ad6044ab/ss_d7038cee22b9de60003e7bbc07d65069ad6044ab", "766aedcb8d2eb8fcb08002919ee10f5ac6c02d79/ss_766aedcb8d2eb8fcb08002919ee10f5ac6c02d79", "d3a51ac12ac9b30af96b7e7a5bcef8f56abf5ca4/ss_d3a51ac12ac9b30af96b7e7a5bcef8f56abf5ca4", "2349f3a573a24b1b655c6572cac875dc5b2a614b/ss_2349f3a573a24b1b655c6572cac875dc5b2a614b", "ee7a094acba3af1870aee7c8ed51aeaf64093450/ss_ee7a094acba3af1870aee7c8ed51aeaf64093450", "d01f2b8da7c45f28011349fe023ffad3cedfa7a1/ss_d01f2b8da7c45f28011349fe023ffad3cedfa7a1"]],
  [252490, "Rust", ["ss_271feae67943bdc141c1249aba116349397e9ba9", "ss_e825b087b95e51c3534383cfd75ad6e8038147c3", "ss_0e646f1a70e5cb8eed00efef8adb9579d40d5b2e", "69dc23d53163b755e809a562a377bd276154c70e/ss_69dc23d53163b755e809a562a377bd276154c70e", "ss_1c2d0d1eefee54f0c67626c74eb21699bbb0ef52", "ss_d0fdacaeef5a28a7cee525fd73376adfe083c964"]],
  [346110, "ARK: Survival Evolved", ["ss_2fd997a2f7151cb2187043a1f41589cc6a9ebf3a", "ss_01cbef83fe28d64ee5a3d39a86043fb1e49abd31", "ss_164a92a53f9bcbb728b391fc0719f9769c2e1249", "ss_46778c08a1a5ac5bdbaf8a5bf844fa666f66a14b", "ss_ffe9f0e2e23892f3bb6188e5a3eed0f60a08baf4", "ss_cada382a940c062a1a5244db8da1326de55ddeae"]],
  [892970, "Valheim", ["5a31353178f635b67f0c8720ebb8a1a95b637276/ss_5a31353178f635b67f0c8720ebb8a1a95b637276", "bc7c361dab1780543a3ceca50c8fba831e5bc8db/ss_bc7c361dab1780543a3ceca50c8fba831e5bc8db", "ss_a600a7d4ca954543e22f571a9629521a13f82143", "f7a47b4bd150ce1a2c6ec88f7d79fd57e7c538c8/ss_f7a47b4bd150ce1a2c6ec88f7d79fd57e7c538c8", "ss_cd0262c5abf8a90ee5e1059acafc5a92b6be0e73", "ss_3db385fc1223914dadb199ac8682683a8c59454e"]],
  [264710, "Subnautica", ["ss_e182b6b20bb797500f9f63c561586d920d44e37c", "ss_970a13f246e33e0df26d93baf9f8e975732adb4b", "ss_5f2f2ea498cdc632cbffd6cf37c1a09670eb3272", "ss_cebc378d2f7bc78978c21db4e3c5e12ccd067349", "ss_0ace7f8b4350b8fbdd16345a76bc30545256e918", "ss_f0eeabe108c2bc2b3e370b9828fb280035b50db2"]],
  [242760, "The Forest", ["ss_8ccb821c4df3fafdf4161d77f38635441a8157f2", "ss_53c615d49c4777144ed7359e4bf7c9eb6838cc8e", "ss_772eebf0ce7bdb51546055a36185e8ee46e8acac", "ss_d03a261fecab226a0ecac5746225c2a50d65c670", "ss_d77d402c78451a04b5c370e81ff7767c4008343c", "ss_a37e6873baf869be91010b20c30a7e61e4b82cc1"]],
  [1326470, "Sons Of The Forest", ["ss_e6e3ab1badfb287a77fb6eef7b1589a35371496b", "ss_4fa5d260318f0aa37754b00c5dc10d1b7b9b9b1d", "ss_2b67491ca913adea6953429e1a567824aaa0ed54", "ss_ba2c1f6e69c6c7d69f7965cbd4b78da59ec59d55", "ss_2c537a8c689dd6b21643b8054a64646334ef7391", "ss_b05310f659a67129e9089fbb22e445b0998d6d1d"]],
  [648800, "Raft", ["ss_c22b2ff5ba5609f74e61b5feaa5b7a1d7fd1dbd3", "ss_2adb248f4d501cf58344d9af1d8a9e56c74647ee", "ss_56914c026da8c8411974bd0e2e8cb81a0331ba99", "ss_ef26440dc87e4d571139f5c64a22035d86723442", "ss_dddecb78ba5ae9eecbe17a22f09f5281609d63a0", "ss_594b5fab052123e5f96088df3ec3c9b7cec62e88"]],
  [1222700, "A Way Out", ["ss_a7f52388d8d64bf56170baf5bd223fbbb1d9a94a", "ss_55237e6d80cf3f9e2f3f0fa41d710a7ea35b022b", "ss_666b409c3d07150ef0ddccb179a25d44fb62c937", "ss_7348bdffb1dd4418175bcb91149f3b7daf30ecf8", "ss_106cea596e17899b75cc76901d6f67afa11d6fd3"]],
  [1172620, "Sea of Thieves", ["ss_ec623c77d75dfa098c622b547b1ab21ad4cae0a8", "275d2128c1f2c285341b2915c8d2b6d1a9a2ee4c/ss_275d2128c1f2c285341b2915c8d2b6d1a9a2ee4c", "ef387b7eec7008a3706e8bb254a025680cbfb54d/ss_ef387b7eec7008a3706e8bb254a025680cbfb54d", "de2eb59caf773847bb3906602295ce5c180879f7/ss_de2eb59caf773847bb3906602295ce5c180879f7", "769ebfa9403815905c8d5a8b2a5cb83ea277dca1/ss_769ebfa9403815905c8d5a8b2a5cb83ea277dca1", "ss_1d1989435afbc1ff8d8ec4d61283e41a30208337"]],
  [275850, "No Man's Sky", ["7d45478fbac8b1a41172adf8e598784a7d04b41d/ss_7d45478fbac8b1a41172adf8e598784a7d04b41d", "53afb343452e839000d5eab38d0656fcdad9547b/ss_53afb343452e839000d5eab38d0656fcdad9547b", "6c2ddcffe192b0e155a69aa2a1dd3f33b863033d/ss_6c2ddcffe192b0e155a69aa2a1dd3f33b863033d", "ss_d4884d4d208b3f6a3ecef898559da7a36102fc70", "e9a343b9aaa51b91e14d1cbdf4b8dd11305f1377/ss_e9a343b9aaa51b91e14d1cbdf4b8dd11305f1377", "cad26f1dc67d28327ccdabeecb68d5006ad5639b/ss_cad26f1dc67d28327ccdabeecb68d5006ad5639b"]],
  [433340, "Slime Rancher", ["ss_5339a74c4563d40a1d8a5638db2a9ed59c5b883b", "ss_d0e6a30325a9f7ff4fb3d6ba344c4131bb5f98cb", "ss_58bea16c1d3147c47b0b36cef82008b949c18d97", "ss_e03a3526536a7da15dc1b89dc4e6285a87e8e2db", "ss_d923566424cee1c6d82ccde7336b02057d3409fc", "ss_633faaacb74e2da5baa356e0f18f9f73e777c4d2"]],
  [553850, "Helldivers 2", ["aed08979e15f54798f287dd8820fb5838476b5fa/ss_aed08979e15f54798f287dd8820fb5838476b5fa", "71ef7c65fcf63ff974ce42150190c0420c66c72b/ss_71ef7c65fcf63ff974ce42150190c0420c66c72b", "6c8b61a7c63479b6f526d285af6687a362d5d7ae/ss_6c8b61a7c63479b6f526d285af6687a362d5d7ae", "ss_0c79f56fc7be1bd0102f2ca1c92c8f0900daf4fb", "ss_33e684e9cb2517af1599f0ca2b57d65ee82c2e51", "ss_8949ed7dd24a02d5ea13b08fc5c04fab400dc4bd"]],
  [2358720, "Black Myth: Wukong", ["ss_86c4b7462bba219a0d0b89931a35812b9f188976", "ss_d9391ab31a4d15dddf7ba4949bfa44f5d9170580", "ss_524a39da392ee83dde091033562bc719d46b5838", "ss_968bbc9caceb7d798bd0c393e1e9b4c44ed6d835", "ss_415397426d4c939ebb8a93ac66831f28ee7199be", "ss_63477e8ce2c0582b81c6ed576377d78e692b5642"]],
  [813780, "Age of Empires II: Definitive Edition", ["ss_ab2692aa33171bc61378dd59efa89e2ff86e02a6", "ss_1033024a26f0a7ed277865201aed9bb471b54320", "ss_83253675c7af3ad5f3f2c1dc2c43c667000e0c4a", "ss_ea0429a12f9d65f3e6b5384e0117fceef2109e45", "ss_c13d14fd11f3deb2fa5f592cceb98db3d48ef10b", "ss_e2fc6cfd934c8150cf751955d44deb688ab3c7d0"]],
  [289070, "Sid Meier’s Civilization VI", ["ss_12cc6e1f4084de5bc0f66bfdbe3aaf3e59388b53", "ss_6c4a3cfb61f1a9677cf2ac549c2816a4e651f741", "ss_b2bf12299c38214fe520af0f724a6349d17ed330", "ss_7f598198526afc260d939a98af4d76d95f5349e4", "ss_7ca34ff8ae81fb10ddc540187e2e21d1b8e1dfe9", "ss_36c63ebeb006b246cb740fdafeb41bb20e3b330d"]],
  [255710, "Cities: Skylines", ["ss_0754001c88ad4dbfff92faf9a97e8d87cf3f8840", "ss_e0f842c9327df9defabf120b6c59e1ba42f54a75", "ss_b5a4b72062b8c4ad677b242963e88c2e624cb1f9", "ss_39f74526167020dfae4156945f24e7e49d5eedf8", "ss_a4ebf2b3ad46e620d99fa471708d68b28ea4d7d1", "ss_013b26f27484941d4edbd406f8df5b5238f120df"]],
  [916440, "Anno 1800", ["ecebd0ae477a204c46e3998be53fdd854cf3b089/ss_ecebd0ae477a204c46e3998be53fdd854cf3b089", "fb5d030510fe4418f8ba5578927c025d5eb59839/ss_fb5d030510fe4418f8ba5578927c025d5eb59839", "957eb75b4ed13d3d313e0cda02b2486c99207f3b/ss_957eb75b4ed13d3d313e0cda02b2486c99207f3b", "3bb87e7ce3b311a6558a351d73a9c5bf7a877e09/ss_3bb87e7ce3b311a6558a351d73a9c5bf7a877e09", "8fa91f099e9f4ae991827c8186edc2d2094df37d/ss_8fa91f099e9f4ae991827c8186edc2d2094df37d", "fee031d95d4ac1249be849f1662b5531ad75d861/ss_fee031d95d4ac1249be849f1662b5531ad75d861"]],
  [447040, "Watch_Dogs 2", ["ss_8071f719fea2d45baa805449ec550395db700118", "ss_b93d600b2a0372d6b5a5d191b46654ba489819d1", "ss_6eb9108a5ac2f33942d15ebf0801f0e69373d4f8", "ss_3466ea1a9e73594961b9f73fd560f379f7f49870", "ss_a3787b7673e663ef78a59397eaf6b50a61ef70ff"]],
  [1030840, "Mafia: Definitive Edition", ["ss_f531c551d9794deafc1e45421b70e8d4c254aaca", "ss_c767fdc53c38f3a33214d27157aff6025bf38e58", "ss_53523304d2d0f9846c9c27059334629e8a83144e", "ss_010d8fc827531edf76010106acb78a75188db373", "ss_b78562d5fd27b42dc22b49c03c4d0bb5c0a2f043", "ss_26c3a97744cc90ee306b367ebd941146057c5893"]],
  [1659040, "Hitman", ["73e4c1ba6f4153fb1f8d3c6895229d0c4887479c/ss_73e4c1ba6f4153fb1f8d3c6895229d0c4887479c", "b09a7fd5b01f0beab4848783d54465d6178a5400/ss_b09a7fd5b01f0beab4848783d54465d6178a5400", "ss_f3a815f62dea7af43eebff863b49ded1bcf8098e", "ss_271349780bd2aab343e3f705ba5244a0956314f5", "ss_691a534e333e33a4d6b994c9d63be26c83a687d7", "ss_33965f74f31503257ea4e4af3d31b10faedd5250"]],
  [225540, "Just Cause 3", ["ss_3f7f935e42ab9a7816a6e0f9442da5a5a6362789", "ss_ae30914f50d33b12e5c1d65426cc94ed4e497bfa", "ss_d23bcbb686ed6327782ef7fadb1e9477883c56b0", "ss_f8158239f6386689730677bdc4f40c797d0fbbaf", "ss_de2dc07d91b51447cd26f01870eb1ff14d0b4ec4", "ss_7ea2465254fcbd03eb88802a48edd7069ac91848"]],
  [976730, "Halo: The Master Chief Collection", ["ss_ce40a85f9f7f3fa0f620a87f8919f3212ab8e46e", "ss_62bbd86f4735893ef6cd53206cf8c93f87eb86ec", "ss_fdaf8ebd7f3c62e08398f39c9bfa486294ea5a0a", "ss_85da13aef2acd210f95f4b43540967f24d7bed6a", "ss_3a4d84cdabf7e015e4409b4218bcd00ba6aa730f", "ss_25d03817a7e55b9b1c12b835af457e827ee8a246"]],
  [782330, "Doom Eternal", ["ss_4f93a7c5003d49cb32f6c0c6e547452b284580a0", "ss_7e6a2148321c8024285e3924903d8897cac95358", "ss_af3b43c4be0029b52ceefaf55ebe1918e2cb3471", "ss_ebd31ded4723e991446ededa9e65c980f988567d", "ss_c836f889d696fa2b81d5fe9f20f75dd925c1b499", "ss_1fcebe3689c6a941257509a2ac4b2fdfb1344730"]],
  [8870, "BioShock Infinite", ["ss_26e2d983948edfb911db3e0d2c3679900b4ef9fa", "ss_c6f3fbf3e9f4cb1777462150203a7174608dfcd9", "ss_dc76723504ce89c1ed1f66fd468682ba76548c32", "ss_37f25110f8d76335ddbc29a381bc6961e209acf6", "ss_d45294620026ff41f7e6b8610c6d60e13645fbf3", "ss_fd6f5de55332f6c3cd119a01a9e017e840765c0e"]],
  [1328670, "Mass Effect Legendary Edition", ["ss_3cfdbd8a5d94f9005d33ba17bb6b163dc458ddf7", "ss_4e226eb092381ba6c4ea9c164a1d18574c993a8a", "ss_8994024759b1e6afb09a99381637c8b6fb4e4075", "ss_4b2b412307b72a21f68148c32fab7a278875d139", "ss_9ecf8386f29c5e3ef066d7591816add13a98d2b0", "ss_9e91250917cdf701007d623387a65c1119b038fe"]],
  [814380, "Sekiro: Shadows Die Twice", ["ss_0f7b0f8ed9ffc49aba26f9328caa9a1d59ad60f0", "ss_2685dd844a2a523b6c7ec207d46a538db6a908cd", "ss_15f0e9982621aed44900215ad283811af0779b1d", "ss_1e6f5540866a5564d65df915c22fe1e57e336a6f", "ss_3d6b38c382c0eafb02dc90d22f33fd292e4e5cf3"]],
  [374320, "Dark Souls III", ["ss_5efd318b85a3917d1c6e717f4cb813b47547cd6f", "ss_1c0fa39091901496d77cf4cecfea4ffb056d6452", "ss_1318a04ef11d87f38aebe6d47a96124f8f888ca8", "ss_61524dee9ebf72d462638f21adbbbea4c93d791d", "ss_fe1dc6761a9004aa39c2e6e62181593b7263edf9", "ss_27397db724cfd5648655c1056ff5d184147a4c50"]],
  [218620, "PAYDAY 2", ["ss_67979091e0441e3df7aa885eaa107e2032973869", "ss_b26f1852b68ab0af7fdd4932b1c9f78dc87a0325", "ss_2799a1fde932e739138de91f0910ada013ddfca3", "ss_34fae5a836f589c13d08262657b292f028cd87b1", "ss_01fdd60d88bc24f48f688b6624dc42ce493bd76a", "ss_368c3d770ff6949226420cbcb47a599979302bfc", "ss_a907ef769cf2b1c02075401e215b635f2cf247c2"]],
  [400, "Portal", ["0000002582", "0000002583", "0000002584", "0000002585", "0000002586", "0000002587", "0000002588"]],
  [620980, "Beat Saber", ["e5e2344643343855c85cf74bb9641a21eb4f20de/ss_e5e2344643343855c85cf74bb9641a21eb4f20de", "6204b8e313db035cbcaf30ad02ed8ee7cbdcfb18/ss_6204b8e313db035cbcaf30ad02ed8ee7cbdcfb18", "ss_7df971fd7781d69dc455b15a400a6973ed7d3f36", "ss_e1b161014deff483fa6bd8147a102b83b053e201", "ss_b39d40cd4c53c9fd737ffde535cfdffc17662862", "ss_1881ae4f153faf0d1ccecca60fbdac5b43ad57eb", "ss_114dc9a9f27666b2d56801ba49a1db8fa202b6ee"]],
  [448280, "Job Simulator", ["ss_ff7151cab14752f2b6501c31c3c79235b79cc45a", "ss_a1cd6f60b87da82ac6e92dee02dcb0b3aa8f5919", "ss_9e1beefe47e4950f97a8f917ae856f983795102b", "ss_711e504b52d3cb37db9fdb7d572f3994424963c7", "ss_2598b244c665edaee010ec853ba88e806e8d2017", "ss_8f66ed76e8841d1dcdff6efdbae1e0ccc0c47954", "ss_4194c9a11c4a5923727155bd33932982b6a9e6cf"]],
  [1817190, "Marvel’s Spider-Man: Miles Morales", ["ss_a240e0c6f37569493ed749d9317718d8ce9f5d18", "ss_02bb2ac97c3ce854344a537d9ed89c70ba45c3d3", "ss_616a0e2ab905281a483d99d0e1f07fc0749770d2", "ss_1950c472438a5ccde0f9e7c112dceaddd7cd52f1", "ss_4198c024c13b1477240cf043cd4f7867913f77e1", "ss_971beba92204ad268878b23aa5288cc4f2118788", "ss_beff0e42c05657a30af3adfdc61499e836b8830e"]],
  [1145350, "Hades II", ["ss_ef0f63061d0a0a9a7e46f3b84f125d25330e8f19", "ss_85658df77edd57c4d3fa41de6daa6399c922da0a", "ss_b88cb7b48a86f07a7288bf37141f6558279f9bfc", "ss_c8d2b18451a2cc4d5b4fdd78ed84a5e64e051eac", "ss_f366f20f4fb699f6735581e04c7c45a1ef7bd1b8", "ss_47e14ed55ac7f1bf9266b2cd5b3e4d9eae0ca54c", "ss_3808109c252bcb566e0a0700bb1901e5375f44df"]],
  [2246340, "Monster Hunter Wilds", ["ss_31b5597fecf2d9a2904bc9bbf8011aacb18143db", "ss_9245c1ede8c3fc2cd65e4890a74a01ef50b726da", "ss_c722e74607ffda9a1472093ccc934f1bdde10ab8", "ss_d439e321350c004c4d866c248019aefdc6a50600", "ss_fa2361b39da8e8bde3cbc282879de97f2f3e57af", "ss_c1dd8c8af4e0fd3bb233888b4155d94f7988debd", "ss_c1c31d5252307bd9e331f21509c8fd8dc39c2d61"]],
  [304390, "For Honor", ["b44e9cec8aad36fbda39c5fc8ff31dd265aac213/ss_b44e9cec8aad36fbda39c5fc8ff31dd265aac213", "37c713982e81b3a94152f75ac4a645749e56787a/ss_37c713982e81b3a94152f75ac4a645749e56787a", "83da0e7bb47a3330b9802f043793ad50bde51f94/ss_83da0e7bb47a3330b9802f043793ad50bde51f94", "ss_4d71d0150ad7e55b8d3883dba083dc187a7ebfae", "ss_f999b373cb537dce1313fc5cb35f53ca1bcf6820", "15af9bb15d5e353136c58dbc654977ed9fb9aeef/ss_15af9bb15d5e353136c58dbc654977ed9fb9aeef", "ss_d35e5f034b82e70bdf8c30956530bd033ce428d6"]],
  [48700, "Mount & Blade: Warband", ["ss_de13e2b4dd97032ab54e0c1c687c80f2e5145a59", "ss_90c40b92912c02e8189d7eec53e4152dac97262b", "ss_1cacf74a86f893b485b276d3ae1ead43a777b17d", "ss_6e7c486fab917852cd314db8f93e6ffb71e40631", "ss_ffe04ce60a5fc514af0d3da008c0ca6248f7c449", "ss_e8086d9514f786cf38ed50a6d61298857e49848c", "ss_c9f7534e557049bfc21b82c6fea0e578b462250c"]],
  [1449850, "Yu-Gi-Oh! Master Duel", ["ss_f4e2257edc1cb8093f1f0b40d7daf96211405f90", "ss_6501d1b0e2dc14a5e1031d5e02456d9b72912a0b", "ss_e568cc7bd1896039e2383f48488a262d873fbf20", "ss_7de501a6f2c485aef22eed9c3b79e761c26c4d1a", "ss_4974fad247b8d5e1b3fa2320ccd8c04cdd7fcacc", "ss_175c4b63e376b95d5028833ef1a98facb1ebdeec", "ss_99bc3cba3ae6c64d125700017aa4e890cff3a4f8"]],
  [870780, "Control", ["ss_8376498631b089e52fb5c75ffe119e0de5e6aed1", "ss_5a16ce565951479e142c56a23f19d88333d84945", "ss_c038bb7b20d72ba5d33cc95f7235aefa0b84a706", "ss_949cf39deee737fec3aadff903ec5311dd22bdab", "ss_455ab81ea90f5668ff384d60d68baef1e2e74e55", "ss_165fb4ca28f4db79b878e8c56ba6502e782c0bb2", "ss_06b7e4baac0ac7f2ecfcc8d3198f707339c6296f"]],
  [1158310, "Crusader Kings III", ["5a5cc7c6cb732c954fb004bc13f5f82d99653825/ss_5a5cc7c6cb732c954fb004bc13f5f82d99653825", "dfd4b10facb1199ce544cfddb2f0465d588d38b6/ss_dfd4b10facb1199ce544cfddb2f0465d588d38b6", "2876207d25b4061a0ffd31deae7e80b6b8dc511f/ss_2876207d25b4061a0ffd31deae7e80b6b8dc511f", "a561e2e3d5f9a861f50fd27ada7840892a3c09a0/ss_a561e2e3d5f9a861f50fd27ada7840892a3c09a0", "48698af2050fdfd8a1fde045e55a009e72af244d/ss_48698af2050fdfd8a1fde045e55a009e72af244d", "6ebda65d44c09d5f2c5db0e0a86663fc669713e5/ss_6ebda65d44c09d5f2c5db0e0a86663fc669713e5", "ba7f77f7eb96d48f267e970583ddaa32b3b5eb98/ss_ba7f77f7eb96d48f267e970583ddaa32b3b5eb98"]],
  [582010, "Monster Hunter: World", ["ss_a262c53b8629de7c6547933dc0b49d31f4e1b1f1", "ss_6b4986a37c7b5c185a796085c002febcdd5357b5", "ss_0dfb20f6f09c196bfc317bd517dc430ed6e6a2a4", "ss_25902a9ae6977d6d10ebff20b87e8739e51c5b8b", "ss_681cc5358ec55a997aee9f757ffe8b418dc79a32", "ss_ce69dc57e6e442c73d874f1b701f2e4af405fb19"]],
  [1364780, "Street Fighter 6", ["ss_387137f8cccb048c35a8685634372e97785d40aa", "ss_a381f1b3b450c18900d47b991ce8e7456e9cdba5", "ss_f62ce93269a6d8e0027853358af4d6368e2c4b93", "ss_d186566a92ada8cdb08b04769a8c95cd1e380006", "ss_ed46aaa9ed94dd6f35a703070f8df16cee5aef61", "ss_10191fb5ab48cee99d7a43e636db9202938f143e"]],
  [1778820, "Tekken 8", ["ss_62e6ec252bc1a641e8e42dba07f23631d5da85e6", "ss_99dabe34abc0f92adc39d7099908c9540be7eb3f", "ss_bbd38a5fe748ec966cbc85ffcd4931f0f2da8ffd", "ss_7c55021d3ba8e4f14c6d9dbea9f19d9b7665d5f0", "ss_3128df5768cf9fe7ea7b21096cddaf07279ba0bd", "ss_5115ee8e47dda957a648a1fedb5325c7b49ec898"]],
  [976310, "Mortal Kombat 11", ["ss_e5cd8debd74027dbfafd9729fc32986a63393333", "ss_4fa4fd2ea1b7ff6c6b699dc9eb717986f80845a4", "ss_aa70f659fe14e3c07033474249096b60c17021b3", "ss_b0e8bcfcebf910a6606a7903d2e23ec589c0c45b", "ss_ecddafdaee86bfb66b0a7290dda445f43195b48d", "ss_4a9c1909083a75dcf684d79806afd9d9b46e432a"]],
  [1003590, "Tetris Effect: Connected", ["ss_8ba09dc00d14f6a454c5bd62e0166cd56176841a", "ss_b0ea46ab638043942f74f165a8f75ecd4a6a4a11", "ss_f0bf29b1f32dc996dc069981e4d8ec20f4de5604", "ss_fae1b2cc73ee2fe88009624cc3aeb7d095fcddfb", "ss_84450b142fa7680b267f00c90f5bdcfef92a6ecc", "ss_5b8b182a538c785e635797df65807228a71122e4"]],
  [1313140, "Cult of the Lamb", ["ss_3bda2c2e740660fcde8c42eafab4cb7574ab54e6", "ss_805babf3c8dec217798c836daea48a63b47c192b", "ss_b26625d6f64a739ed1ddf832a5d26b665ab0619f", "ss_90f238e89ab4c4500d3baee273419bd23f8e5f84", "ss_f4ca3fd0416c3f41c57bc3809bb45f8f20e684ec", "ss_566aecf445ab0448191f1996600fd7ec80d0a0d7"]],
  [1794680, "Vampire Survivors", ["ss_6c55afe36be2a7784bf18cb9b3218321ae2d10e5", "ss_6105ad3d6af52593c31d915bf39e91512611ea8e", "ss_054159adc52856d066d48bda02866da524c43439", "ss_01ec75b8055dbaa6895a0be127508ff569917a1e", "ss_bf22b444801d96026863fcf284f9f93441354035", "ss_bea7831ae00c044d9cd31c3f8e0fee766b4fe1c6"]],
  [2379780, "Balatro", ["96208723dbedef49d71bf1b0a74aee1689018c50/ss_96208723dbedef49d71bf1b0a74aee1689018c50", "ss_4862112e5030f74a5818cd4c31347d699ac5adf3", "ss_3be65a7dd3be072d567e11883d208861a7e959fa", "ss_e32ac94d7d1d6be7dd015d78f2b52aeb4cc282ed", "ss_b8455573ec1fd2c9412f22bd8df05f2d8027a95b", "ss_075cb45cbfa97d8139fb11f21667d6e35f908640"]],
  [1332010, "Stray", ["ss_88e209a90c2039fa76bca6fa08c641365be38d50", "ss_e8f0cbd5efdba352e89c4cfcee3fe991a1e1be8a", "ss_2221af260c64362fdc835a9dca65f6f1d1192b25", "ss_3fdd04a5418293864bf82d33c75f833121e63804", "ss_90f8a99d0d1454bc77f46542f00f9ae5043c4268", "ss_a697971e484b3deef50153a13f2afd0539347d23"]],
  [424840, "Little Nightmares", ["8942672a817424d426e65ade0253e428a3f449ee/ss_8942672a817424d426e65ade0253e428a3f449ee", "659c0e9407e6886ed3e27320db598274c0e352a2/ss_659c0e9407e6886ed3e27320db598274c0e352a2", "24d7518ab72df4608de04f4ad4bc04ee479e3911/ss_24d7518ab72df4608de04f4ad4bc04ee479e3911", "351e2a93274cadae4952a1d05847c9a4ea723129/ss_351e2a93274cadae4952a1d05847c9a4ea723129", "f44ce606d6d5cb2c2d04c32488c3c751bfb3747c/ss_f44ce606d6d5cb2c2d04c32488c3c751bfb3747c", "9e419d670f0e7887e06180f5333e3582b3b41c8e/ss_9e419d670f0e7887e06180f5333e3582b3b41c8e"]],
  [1135690, "Unpacking", ["ss_b32bfdd3f68e1f9e264bd37e10a464629ca034f8", "ss_9b358510285a4b70e446237de5996bc434415c01", "ss_8ad1858b98d2a04212a44b65ce2ae199e02a87cd", "ss_e0be82259f402c277973c5d0c4f2a22d01d9b1c2", "ss_e63c93af0d56632ed0c6ddb0e566725dbb0e9f3a", "ss_2066e90763952aac24e03657038977abcf1f7453"]],
  [535930, "Two Point Hospital", ["ss_513fe00a570aae8aa17f0c7c34441d900ecea67d", "ss_239c16a6a0faf1463d043503a828a1e443bd8d70", "ss_37b485ac8c86b35d0d28afbb9d2f8370db45c87c", "ss_d4eb2054ed07876863d049c741afe9c0c4b4b23d", "ss_05a652fdf6590b3225194cf00c31da1d21045175", "ss_0ce23e37ac9871bad50afbd3766e1a4c00361aad"]],
  [493340, "Planet Coaster", ["ss_e3661fafe7f2e701ef91528e7b803857a418f6dd", "ss_a8e5a30dec8285b1d461d2b3d3b3870dfbc1c4d0", "ss_3622fa354b6700fff396a302ff76322d4595ae82", "ss_b69df02e9c0ef568218fbf0b1b61f5dfa429cdfc", "ss_848aa7a653d107895fe2eea95a2d9a4c5bd2b1e7", "ss_81f9b81c1174606e0eb7903d69e5234a9c6ad822"]],
  [526870, "Satisfactory", ["ss_9083ccf8fbb22c4068a6e233e3de343f815f9dc1", "ss_6f456011887f970dc230af5e1720065ca3430aae", "ss_b1104309f1c22c85de6ad6c401e6d889411c14d2", "ss_3f47e401fc3e09fd86500d2026da954de08a015b", "ss_077e7ea98621faeb5b4a73ea0aaa91f41c6f66c9", "ss_cff8791f06839134d09f4c865758193a7023b92f"]],
  [427520, "Factorio", ["ss_36e4d8e5540805f5ed492d24d784ed9ba661752b", "ss_171f398a8e347fad650a9c1b6c3b77c612781510", "ss_0bf814493f247b6baa093511b46c352cf9e98435", "ss_2533e54b0bd90a29adbedb60108ed277536ad445", "ss_192864c00fc38b5ef97b97ca7fa655a9aed7c0da", "ss_e301bde0fc0e996ba93e92639cd49dd90ae47b36"]],
  [294100, "RimWorld", ["80e383ef19353058791efe17a6485849246c9c17/ss_80e383ef19353058791efe17a6485849246c9c17", "a6158c5cef23ac8157b37dd3eb17f3c2d2649e93/ss_a6158c5cef23ac8157b37dd3eb17f3c2d2649e93", "cccfece4c643fd32d438642fbea1b980bc519a48/ss_cccfece4c643fd32d438642fbea1b980bc519a48", "57c3e8d556d47bb5ad048699643528aefc652aa6/ss_57c3e8d556d47bb5ad048699643528aefc652aa6", "59a1400eff99e2b620d623d3d76a02c1592a72e7/ss_59a1400eff99e2b620d623d3d76a02c1592a72e7", "1e3a2734b23daaa4eb60ea33dd87806aa65e0c8f/ss_1e3a2734b23daaa4eb60ea33dd87806aa65e0c8f"]],
  [322330, "Don't Starve Together", ["ss_d053a7220a03ab689da9312c6d15fe8211401f55", "ss_37e30c4cf8c945f1958890c8fa7346af6bea547d", "ss_f863729856b94b3485ee80e6fd11289595f6634c", "ss_92f4145bd510f66d63028e1cdf27eb30bd44cea1", "ss_9a7730946f2e060457b5c19ac2d870a78ab0f20b", "ss_7f2ad9be835040a8995cd3653cd521553ef776cf"]],
  [304430, "Inside", ["ss_d23769199f1e3d498f8293892f0456696458c717", "ss_b15d0a5c037198b5b9db6a82fedf5018f1b43de5", "ss_ebeba62a8d2141b4fd36760500529fb2d9a29190", "ss_8b67b9a40e620c7316df60cb5a783820f77b935c", "ss_82584c66b8ff7d935481e753596ab36d9b5e9fb7", "ss_5fa85af6a5041f4671ce148cf3d768d5bfbd51b7"]],
  [48000, "Limbo", ["ss_d33513ed37acf1073ea92f182b76e165101bfdac", "ss_402b32434e4bb1a8445397aa24b1b893fe3d257f", "ss_a62bc173abb93fbc12dbb6b8d366524a43c1356f", "ss_a9d219f68ed392daba5e848c55dd9814ee3483b2", "ss_4fd6a8dfb40b1a061dec596bfafea10063e70ea0", "ss_312f9cbb367362a246a5bbfc8f4911b904eb2ba1"]],
  [261570, "Ori and the Blind Forest", ["ss_c617379b9d195eed0342f3ecf86898513e702b96", "ss_a4dbe240c363fe04e39a13c9bd78c88c026f3c50", "ss_38552fb1001c03b5ccce2e3979270b2ecfd944c2", "ss_85f66e8586a70b4fea5602a9d82ef2bf42c633b6", "ss_3b56520665b8fe3bba8df7e4cd239273c7156ab1", "ss_9b1e2d00b8582547070a8aab136372f75ffb4024"]],
  [383870, "Firewatch", ["ss_80432f2d4f4192017115c23e7dff090df95b204a", "ss_c7e16bc8d5a6d40ab1f7c339395d26d8f6eb57ff", "ss_570bc87288b5ab4e235ba270e1d2ae30312d5b82", "ss_eb64648f294463df89e55f9363cdf159aebcf11e", "ss_4b9d67ae2af0da570d03731d93b095d0203b973d", "ss_634d9b9352169125aec4cbf8b7834a18f9992eeb"]],
  [501300, "What Remains of Edith Finch", ["ss_5e17b98cf2effabcb74aedc537ef3d68578b5c66", "ss_b33a742463deb8564a382e1744febceaa91a5bab", "ss_cc50bb10f1858d16a4df684f4dd264bda5d432ba", "ss_77ebb61562a25dbcd0c4cc1c5090b76a76a055b2", "ss_7a68ff5a7b3e6c85ab89f9bbf549a0232281bd19"]],
  [322500, "Superhot", ["ss_ae4a994de7b15e3cec3e56ae714cf7a44c7188cf", "ss_1e3ef7d9d9654c6189e6680502a0ce3068d1aef7", "ss_fbd718c60719f045e4e4ee1d23d159ecabb3a171", "ss_7d2f3db42595a665912155fa44a9b65f807fd483", "ss_82e641a68d684effec7b1c9ad5d17a70f9cb82ea", "ss_98b769b11caf672fda92891b325c9a3525bff2d7"]],
  [239030, "Papers, Please", ["ss_4cd77e3ef5b147b011a5cf8f96b8bcbcd79b3e15", "ss_a1d08145ac2d3e85e8db440ccfeb7f7ad3c8247a", "ss_4b50458fbc4afe2917803b59a35afb3e5d61c960", "ss_958285f31774906eb4def9d98a83e7926ceb3be2", "ss_d24155eecb65aaff7367b791bc7d4910fe59b303", "ss_6c095a8ff86f9ebf8f796d23b1186c176fd21991"]],
  [753640, "Outer Wilds", ["ss_ec95a283483f0438be40d033f08b9d956e748d54", "ss_09f0fa8d9b8d7da1408cf4e03303d896cbd9be18", "ss_c624a6b8edca0d451605592edd927dbcc14917a8", "ss_8683942f8d09eec32daeebe94867287424968f97", "ss_fe4a6504c49efa6e7cb9ecda7aeddb6f7451a2cc"]],
  [632470, "Disco Elysium", ["ss_b3694e99ffdb686d1bbbbe16a540d3d2ccd509c4", "ss_9125a718ee9ba85386ae5d4eb820f3266073fc97", "ss_4f5fdc3cf42feca8dafb1f7d2910ef96e62708a2", "ss_fc6969799ebf19fd2a2c8a986c9419e053606a17", "ss_dec29c440fab2f7817d68c1380c019290eb1755e", "ss_ab38615b3a1d0d4309f06772db4bd9db5c250ef7"]],
  [220200, "Kerbal Space Program", ["ss_44f586b0c58ed455c309efd87ce15f46e072242b", "ss_d393792997ca01960a6843a5f6eb381895866662", "ss_25cce0f89404bb3ddc4028644a040784082b0763", "ss_dcfe84a90aba509e459d1e7d119aa7d365faf34a", "ss_395fa5eeac33f83a3f80cfabfe221899d41e21d0", "ss_04fade61dd5ebce0f8cec9efe67e6e9d23d3b9a7"]],
  [590380, "Into the Breach", ["ss_f0c54748f1be0928c8513b4c1ed33370f6d51ca7", "ss_edda6b3f35d7e03bc66cea0ea7d778e79c299c0f", "ss_80de97c9058481762ada10f955f379c314c53850", "ss_7af849863d362bf77473f135a6b461906d30784f", "ss_ec7756b50637ef7f852be6893c7907ab751a2af8", "ss_76ef1f8f2bdb01f6c7ac9e6fc23be36f0ffaac84"]]
].map(([app, name, bilder]) => [app, name, bilder.map(b => `${b}.1920x1080.jpg`)]);

/* ————— Wofür? Gegenstand (Name, Zweck, Bild direkt von Wikimedia Commons, gesammelt geprüft), bekannteste zuerst ————— */
const WOFUER = [
  ["Knoblauchpresse", "Knoblauch zerdrücken", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Knoblauchpresse.jpg/960px-Knoblauchpresse.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eierschneider", "Gekochte Eier in Scheiben schneiden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Eierschneider.jpg/960px-Eierschneider.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Nussknacker", "Nüsse knacken", "https://upload.wikimedia.org/wikipedia/commons/3/39/Benutzung_eines_Nussknackers.gif?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Korkenzieher", "Korken aus Weinflaschen ziehen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Korkenzieher.jpg/960px-Korkenzieher.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Schneebesen", "Sahne oder Eiweiß aufschlagen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Balloon_spiral_ball_whisks.jpg/960px-Balloon_spiral_ball_whisks.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Kartoffelstampfer", "Kartoffelbrei stampfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Kartoffelstampfer_2015.jpg/960px-Kartoffelstampfer_2015.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Nudelholz", "Teig ausrollen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Nudelholz_Porzellan.jpg/960px-Nudelholz_Porzellan.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Trichter", "Flüssigkeit in enge Öffnungen füllen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Kitchen_Funnel.jpg/960px-Kitchen_Funnel.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Zitronenpresse", "Saft aus Zitronen pressen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/LemonSqueezer.jpg/960px-LemonSqueezer.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Schuhlöffel", "In enge Schuhe schlüpfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Schuhl%C3%B6ffel.jpg/960px-Schuhl%C3%B6ffel.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Gießkanne", "Pflanzen gießen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Gie%C3%9Fkanne.jpg/960px-Gie%C3%9Fkanne.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Pizzaschneider", "Pizza schneiden", "https://upload.wikimedia.org/wikipedia/commons/1/19/Pizzamesser.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Küchenreibe", "Käse oder Gemüse reiben", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/K%C3%BCchenreibe_2.jpg/960px-K%C3%BCchenreibe_2.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Wäscheklammer", "Wäsche an der Leine festmachen", "https://upload.wikimedia.org/wikipedia/commons/f/fc/Klammern_%2838205708%29.jpeg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Bügeleisen", "Kleidung glätten", "https://upload.wikimedia.org/wikipedia/commons/f/f0/Electric_iron_stand.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Schubkarre", "Erde, Sand oder Steine transportieren", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Moderne_Schubkarre.jpg/960px-Moderne_Schubkarre.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Stabmixer", "Suppen und Soßen pürieren", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/P%C3%BCrierstab-1.jpg/960px-P%C3%BCrierstab-1.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Schöpflöffel", "Suppe schöpfen", "https://upload.wikimedia.org/wikipedia/commons/5/56/Schoepfkelle.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Pfannenwender", "Pfannkuchen oder Fleisch in der Pfanne wenden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Pfannenwender-1.jpg/960px-Pfannenwender-1.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eieruhr", "Beim Kochen die Zeit stoppen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/%C3%84ggklocka_Nilsjohan.jpg/960px-%C3%84ggklocka_Nilsjohan.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Messbecher", "Zutaten abmessen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Messbecher_%28fcm%29.jpg/960px-Messbecher_%28fcm%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Akkuschrauber", "Schrauben eindrehen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/US_Navy_061125-N-6889J-033_Builder_3rd_Class_Mathew_Speece_of_Naval_Mobile_Construction_Battalion_Seven_Four_%28NMCB-74%29_secures_the_frame_of_a_wall_at_Camp_Ramadi.jpg/960px-thumbnail.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Gliedermaßstab", "Längen messen (Zollstock)", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Gliederma%C3%9Fst%C3%A4be.jpg/960px-Gliederma%C3%9Fst%C3%A4be.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Maßband", "Umfang und Längen messen", "https://upload.wikimedia.org/wikipedia/commons/f/f7/Massband.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Spaten", "Den Boden umgraben", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Grabe-_und_Bauspaten.JPG/960px-Grabe-_und_Bauspaten.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Heckenschere", "Hecken schneiden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Heckenschere%2C_Geschmiedet%2C_um_1900.jpg/960px-Heckenschere%2C_Geschmiedet%2C_um_1900.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Rasenmäher", "Gras kürzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Rasenmaeher.jpg/960px-Rasenmaeher.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Laubbläser", "Laub wegpusten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Leaf_blower%2C_Homewood_Cemetery.jpg/960px-Leaf_blower%2C_Homewood_Cemetery.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Sense", "Gras und Getreide mähen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Sense_%28Werkzeug%29.jpg/960px-Sense_%28Werkzeug%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Feuerlöscher", "Brände löschen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/ISO_7010_F001.svg/960px-ISO_7010_F001.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Rettungsring", "Menschen vor dem Ertrinken retten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Rettungsring_11.jpg/960px-Rettungsring_11.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Fieberthermometer", "Die Körpertemperatur messen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Fieberthermometer_infrarotmessung_am_tommelfell.jpg/960px-Fieberthermometer_infrarotmessung_am_tommelfell.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Defibrillator", "Das Herz mit Strom wieder in den Takt bringen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Defibrillator_Monitor.jpg/960px-Defibrillator_Monitor.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Salatschleuder", "Gewaschenen Salat trocken schleudern", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Salatschleuder_geschlossen.jpg/960px-Salatschleuder_geschlossen.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Saugglocke", "Verstopften Abfluss frei pumpen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Plopper.jpg/960px-Plopper.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Wasserwaage", "Prüfen, ob etwas gerade (waagerecht) ist", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/DetalleNivelDeBurbuja.jpg/960px-DetalleNivelDeBurbuja.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Kompass", "Himmelsrichtung bestimmen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/Compass_in_a_wooden_frame.png/960px-Compass_in_a_wooden_frame.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Stethoskop", "Herz und Lunge abhören", "https://upload.wikimedia.org/wikipedia/commons/d/d2/Stethoscope-2.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Mausefalle", "Mäuse fangen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/MausInFalle.JPG/960px-MausInFalle.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Dosenöffner", "Konservendosen öffnen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Dosenoeffner.silber1.png/960px-Dosenoeffner.silber1.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Sparschäler", "Kartoffeln und Gemüse schälen", "https://upload.wikimedia.org/wikipedia/commons/7/7c/Sparschaeler.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Eisportionierer", "Eiskugeln formen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Kitchen-Scooper-Small.jpg/960px-Kitchen-Scooper-Small.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Wiegemesser", "Kräuter fein hacken", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Wiegemesser_mit_Brett.JPG/960px-Wiegemesser_mit_Brett.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Fleischwolf", "Fleisch zu Hackfleisch zerkleinern", "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Fleischwolf-zerlegt.jpg/960px-Fleischwolf-zerlegt.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Fleischklopfer", "Fleisch flach klopfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Fleischklopfer-1.jpg/960px-Fleischklopfer-1.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Fingerhut", "Den Finger beim Nähen schützen", "https://upload.wikimedia.org/wikipedia/commons/a/a4/Fingerhut.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Teppichklopfer", "Staub aus Teppichen klopfen", "https://upload.wikimedia.org/wikipedia/commons/2/2e/Teppichklopfer.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Wärmflasche", "Bett oder Bauch wärmen", "https://upload.wikimedia.org/wikipedia/commons/4/4b/W%C3%A4rmflasche1.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Rasierpinsel", "Rasierschaum aufschlagen und auftragen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Shaving-Brush.jpg/960px-Shaving-Brush.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Pinzette", "Winzige Dinge greifen, z. B. Splitter", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Pinzetten_gr.jpg/960px-Pinzetten_gr.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Locher", "Löcher ins Papier stanzen", "https://upload.wikimedia.org/wikipedia/commons/0/07/Locher-w050-h050.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Enthefter", "Heftklammern entfernen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Staple_remover.jpg/960px-Staple_remover.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Geodreieck", "Winkel messen und Linien zeichnen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Set_square_Geodreieck.svg/960px-Set_square_Geodreieck.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Nagelknipser", "Fingernägel kürzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Nail-clippers-variety.jpg/960px-Nail-clippers-variety.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Epiliergerät", "Haare samt Wurzel ausreißen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Epileertoestel_dichtbij.JPG/960px-Epileertoestel_dichtbij.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Schnorchel", "Unter Wasser atmen", "https://upload.wikimedia.org/wikipedia/commons/4/49/Snorkel.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Steigeisen", "Auf Eis und Gletschern klettern", "https://upload.wikimedia.org/wikipedia/commons/2/28/Ski_boot_crampons.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Schneeschuh", "Über Tiefschnee laufen, ohne einzusinken", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Schneeschuhe_auf_dem_Simplonpass.jpg/960px-Schneeschuhe_auf_dem_Simplonpass.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Kescher", "Fische aus dem Wasser holen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/FraserRiverSalmonFishing.jpg/960px-FraserRiverSalmonFishing.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Amboss", "Heißes Metall darauf schmieden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/12_%D0%BC%D0%B5%D0%B6%D0%B4%D1%83%D0%BD%D0%B0%D1%80%D0%BE%D0%B4%D0%BD%D1%8B%D0%B9_%D0%BA%D1%83%D0%B7%D0%BD%D0%B5%D1%87%D0%BD%D1%8B%D0%B9_%D1%84%D0%B5%D1%81%D1%82%D0%B8%D0%B2%D0%B0%D0%BB%D1%8C_%D0%B2_%D0%94%D0%BE%D0%BD%D0%B5%D1%86%D0%BA%D0%B5_064.jpg/960px-12_%D0%BC%D0%B5%D0%B6%D0%B4%D1%83%D0%BD%D0%B0%D1%80%D0%BE%D0%B4%D0%BD%D1%8B%D0%B9_%D0%BA%D1%83%D0%B7%D0%BD%D0%B5%D1%87%D0%BD%D1%8B%D0%B9_%D1%84%D0%B5%D1%81%D1%82%D0%B8%D0%B2%D0%B0%D0%BB%D1%8C_%D0%B2_%D0%94%D0%BE%D0%BD%D0%B5%D1%86%D0%BA%D0%B5_064.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Messschieber", "Kleine Maße auf Zehntelmillimeter genau messen", "https://upload.wikimedia.org/wikipedia/commons/f/f6/Using_the_caliper_new.gif?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Bleistiftspitzer", "Stifte spitzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Sharpener_with_Pencil.jpg/960px-Sharpener_with_Pencil.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Zirkel", "Kreise zeichnen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/01_Kollabierender_Zirkel-2.svg/960px-01_Kollabierender_Zirkel-2.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Sicherheitsnadel", "Stoff zusammenhalten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Safety_pin3.jpg/960px-Safety_pin3.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Webstuhl", "Stoffe weben", "https://upload.wikimedia.org/wikipedia/commons/1/1b/BN-weaver.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Töpferscheibe", "Gefäße aus Ton formen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Pottery_museum_B%C3%BCrgel_1.JPG/960px-Pottery_museum_B%C3%BCrgel_1.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Geigerzähler", "Radioaktivität messen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/Geiger_counter.jpg/960px-Geiger_counter.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Hygrometer", "Die Luftfeuchtigkeit messen", "https://upload.wikimedia.org/wikipedia/commons/e/e9/Haar-Hygrometer.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Mikroskop", "Winziges groß sehen", "https://upload.wikimedia.org/wikipedia/commons/c/c5/Electron_Microscope.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Teleskop", "Sterne und Planeten beobachten", "https://upload.wikimedia.org/wikipedia/commons/e/eb/Warszawskie_Obserwatorium_Po%C5%82udniowe_Teleskop.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Sonnenuhr", "Die Uhrzeit am Schatten ablesen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/BadLiebenzellSonnenuhr_P1120632.jpg/960px-BadLiebenzellSonnenuhr_P1120632.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Flaschenzug", "Schwere Lasten mit wenig Kraft heben", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/Palans.jpg/960px-Palans.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Parkkralle", "Falschparker am Wegfahren hindern", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Anti-theft_Device.jpg/960px-Anti-theft_Device.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Theodolit", "Winkel im Gelände messen (Vermessung)", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Theodolit_Hassler.jpg/960px-Theodolit_Hassler.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Lupe", "Dinge vergrößert ansehen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Magnifying_glass2.jpg/960px-Magnifying_glass2.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Metronom", "Den Takt beim Musizieren vorgeben", "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Taktell_Piccolo_Metronoom.jpg/960px-Taktell_Piccolo_Metronoom.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Stimmgabel", "Einen Ton zum Stimmen angeben", "https://upload.wikimedia.org/wikipedia/commons/b/b2/TuningFork659Hz.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Eiskratzer", "Eis von der Autoscheibe kratzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Eiskratzer.jpg/960px-Eiskratzer.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Wagenheber", "Das Auto anheben, z. B. zum Reifenwechsel", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Wagenheber_ausgefahren.jpg/960px-Wagenheber_ausgefahren.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Schraubzwinge", "Werkstücke zusammenpressen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Lijmklem.jpg/960px-Lijmklem.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Abisolierzange", "Die Isolierung von Kabeln entfernen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Abisolierzange.jpg/960px-Abisolierzange.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Lötkolben", "Metallteile mit Lötzinn verbinden", "https://upload.wikimedia.org/wikipedia/commons/8/87/Electric_soldering_iron.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Hobel", "Holz glatt abhobeln", "https://upload.wikimedia.org/wikipedia/commons/4/4e/Hoevl.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Unkrautstecher", "Unkraut mit Wurzel ausstechen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Unkrautstecher.jpg/960px-Unkrautstecher.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Sichel", "Getreide oder Gras schneiden", "https://upload.wikimedia.org/wikipedia/commons/f/ff/Hasiya_krish.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Hufeisen", "Pferdehufe schützen", "https://upload.wikimedia.org/wikipedia/commons/0/0f/Meyers_b8_s0761_b2.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Steigbügel", "Den Fuß beim Reiten abstützen", "https://upload.wikimedia.org/wikipedia/commons/8/82/EnduranceStirrup.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Waschbrett", "Wäsche von Hand schrubben", "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Au%C3%9Fervillgraten_-_Wurzerhof_-_30_-_Waschrumpel.jpg/960px-Au%C3%9Fervillgraten_-_Wurzerhof_-_30_-_Waschrumpel.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Butterfass", "Aus Sahne Butter schlagen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Ma%C5%9Bniczka.svg/960px-Ma%C5%9Bniczka.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Spinnrad", "Wolle zu Garn spinnen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Elderlyspinnera.jpg/960px-Elderlyspinnera.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Dreschflegel", "Getreide dreschen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Dreschflegel.jpg/960px-Dreschflegel.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Zestenreißer", "Feine Streifen Zitronenschale abziehen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Juliennejern.JPG/960px-Juliennejern.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Apfelentkerner", "Das Kerngehäuse aus Äpfeln stechen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Plastic-Apple-Corer.jpg/960px-Plastic-Apple-Corer.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Kirschentkerner", "Kerne aus Kirschen drücken", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Entsteiner2.jpg/960px-Entsteiner2.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Teigrädchen", "Teig mit Zackenrand schneiden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Jagging_wheels_%28whalebone%29_-_Old_State_House_Museum%2C_Boston%2C_MA_-_IMG_6778.JPG/960px-Jagging_wheels_%28whalebone%29_-_Old_State_House_Museum%2C_Boston%2C_MA_-_IMG_6778.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Zuckerzange", "Zuckerwürfel greifen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Zuckerzange-DSCF1426.jpg/960px-Zuckerzange-DSCF1426.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Espressokocher", "Espresso auf dem Herd kochen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Moka_Pot.jpeg/960px-Moka_Pot.jpeg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Samowar", "Wasser für Tee heiß halten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Fomin_samovar.jpg/960px-Fomin_samovar.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Tajine", "Gerichte im Ofen oder auf Glut schmoren", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Marrakech_012.JPG/960px-Marrakech_012.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Mörser", "Gewürze zerstoßen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/White-Mortar-and-Pestle.jpg/960px-White-Mortar-and-Pestle.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Stopfpilz", "Socken stopfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Stopfpilz.jpg/960px-Stopfpilz.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Bettpfanne", "Im Bett auf Toilette gehen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Different_Types_of_Bedpans.png/960px-Different_Types_of_Bedpans.png?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Seismograph", "Erdbeben aufzeichnen", "https://upload.wikimedia.org/wikipedia/commons/b/b7/Seismograph_Pinatubo.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Skalpell", "Bei Operationen schneiden", "https://upload.wikimedia.org/wikipedia/commons/9/92/Various_scalpels.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Pressstempelkanne", "Kaffee kochen (French Press)", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/French_press_2020.jpg/960px-French_press_2020.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Tätowiermaschine", "Tattoos stechen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Tattoo_MKG_Hamburg_2015.jpg/960px-Tattoo_MKG_Hamburg_2015.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Kuhglocke", "Tiere auf der Weide wiederfinden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/F%C3%AAte_f%C3%A9d%C3%A9rale_des_sonneurs_de_cloches_-_Scheller_und_Trychler_-_3_septembre_2011_%C3%A0_Bulle_%286109259299%29.jpg/960px-F%C3%AAte_f%C3%A9d%C3%A9rale_des_sonneurs_de_cloches_-_Scheller_und_Trychler_-_3_septembre_2011_%C3%A0_Bulle_%286109259299%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Hundepfeife", "Hunde mit sehr hohen Tönen rufen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Hundepfeife01.JPG/960px-Hundepfeife01.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Dreschmaschine", "Körner aus dem Getreide holen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Dreschmaschine-2.jpg/960px-Dreschmaschine-2.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Melkschemel", "Beim Kühemelken sitzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Melkschemel_19.Jahrhundert_Rum%C3%A4nien.jpeg/960px-Melkschemel_19.Jahrhundert_Rum%C3%A4nien.jpeg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Zigarrenschneider", "Zigarren anschneiden", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Cigar_tube_and_cutter.jpg/960px-Cigar_tube_and_cutter.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Brieföffner", "Briefe aufschlitzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Briefoeffner_mit_kuvert_und_hand_%28fcm%29.jpg/960px-Briefoeffner_mit_kuvert_und_hand_%28fcm%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Sackkarre", "Schwere Kisten rollen", "https://upload.wikimedia.org/wikipedia/commons/7/79/Stairclimber.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Dampfkochtopf", "Essen unter Druck schneller garen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Olla_a_presion.jpg/960px-Olla_a_presion.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Wok", "Asiatisch bei großer Hitze braten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Wok_cooking.jpg/960px-Wok_cooking.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Römertopf", "Fleisch und Gemüse im Ofen im eigenen Saft garen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Roemertopf-r-.jpg/960px-Roemertopf-r-.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Gemüsehobel", "Gemüse in dünne Scheiben hobeln", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Cooking_Mandolin_with_Carrot.jpg/960px-Cooking_Mandolin_with_Carrot.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Schuhspanner", "Schuhe in Form halten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Verschiedene_Strecker.jpg/960px-Verschiedene_Strecker.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Pfeifenstopfer", "Tabak in der Pfeife andrücken", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Tasses_braises.jpg/960px-Tasses_braises.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Otoskop", "Ins Ohr schauen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Ototskop_mit_Ohrtrichtern.jpg/960px-Ototskop_mit_Ohrtrichtern.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Reflexhammer", "Reflexe testen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Percussionshammer.jpg/960px-Percussionshammer.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Zungenspatel", "Die Zunge herunterdrücken, um in den Hals zu sehen", "https://upload.wikimedia.org/wikipedia/commons/a/ae/Holzmundspatel.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Pipette", "Kleine Flüssigkeitsmengen abmessen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Pipette_gallery.jpg/960px-Pipette_gallery.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Bunsenbrenner", "Im Labor mit Gasflamme erhitzen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Mechero_Bunsen.jpg/960px-Mechero_Bunsen.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Petrischale", "Bakterien oder Zellen züchten", "https://upload.wikimedia.org/wikipedia/commons/9/93/Agar_plate_with_colonies.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Abakus", "Rechnen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Abacus_%28PSF%29.png/960px-Abacus_%28PSF%29.png?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Sextant", "Auf See die Position über Gestirne bestimmen", "https://upload.wikimedia.org/wikipedia/commons/1/1c/Modern_drum_sextant.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Astrolabium", "Sternpositionen und Uhrzeit bestimmen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Astrolabium_des_al-Sahl_al-Nisaburi.jpg/960px-Astrolabium_des_al-Sahl_al-Nisaburi.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Monokel", "Sehhilfe für ein Auge", "https://upload.wikimedia.org/wikipedia/commons/9/90/Chamberlain.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Lorgnette", "Brille mit Stiel zum Vorhalten", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Springlorgnet_van_zilverkleurig_metaal%2C_kort_driehoekig_handvat_met_Art_Deco_decoratie_met_grijsgroene_bekleding%2C_objectnr_71168.JPG/960px-Springlorgnet_van_zilverkleurig_metaal%2C_kort_driehoekig_handvat_met_Art_Deco_decoratie_met_grijsgroene_bekleding%2C_objectnr_71168.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Petschaft", "Ein Siegel in Wachs drücken", "https://upload.wikimedia.org/wikipedia/commons/2/2a/Petschaft_AvMB.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Löschwiege", "Frische Tinte trocken tupfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Suszka_ko%C5%82yskowa_z_biurka_Rubinsteina_w_pa%C5%82acu_Izraela_Pozna%C5%84skiego.jpg/960px-Suszka_ko%C5%82yskowa_z_biurka_Rubinsteina_w_pa%C5%82acu_Izraela_Pozna%C5%84skiego.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Diaprojektor", "Dias an die Wand werfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Lanterna_magica_2.jpg/960px-Lanterna_magica_2.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Overheadprojektor", "Folien an die Wand werfen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/OHP-sch.JPG/960px-OHP-sch.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Körner", "Bohrstellen in Metall markieren", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/K%C3%B6rner.jpg/960px-K%C3%B6rner.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ahle", "Löcher in Leder stechen", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/7alenebott.png/960px-7alenebott.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"]
];

/* ————— Preis raten: Was, Richtpreis, Währung, Bild. Richtwerte Stand 2025/26, günstig und bekannt zuerst ————— */
const PREISE = [
  ["Ein Big Mac", 6, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Big_Mac_hamburger.jpg/960px-Big_Mac_hamburger.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Döner", 7.5, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/D%C3%B6ner_Kebab_in_Istanbul.jpg/960px-D%C3%B6ner_Kebab_in_Istanbul.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Glas Nutella (450 g)", 4, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Nutella_for_breakfast_-_Flickr_-_love.jsc.jpg/960px-Nutella_for_breakfast_-_Flickr_-_love.jsc.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine Brezel vom Bäcker", 1, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Kampsbrezel.jpg/960px-Kampsbrezel.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Überraschungsei", 1, "Euro"],
  ["Eine Tafel Milka (100 g)", 2, "Euro"],
  ["Ein Liter Milch (Eigenmarke im Supermarkt)", 1, "Euro", "https://upload.wikimedia.org/wikipedia/commons/0/0e/Milk_glass.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Zehn Eier aus Bodenhaltung", 2, "Euro", "https://upload.wikimedia.org/wikipedia/commons/1/1b/White_chicken_egg_square.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Eine Tiefkühlpizza (Marke)", 3.5, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/Eq_it-na_pizza-margherita_sep2005_sml.jpg/960px-Eq_it-na_pizza-margherita_sep2005_sml.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine Currywurst mit Pommes", 8, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/2023-01-23_Currywurst_in_Berlin.jpg/960px-2023-01-23_Currywurst_in_Berlin.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine Schachtel Zigaretten (20 Stück)", 9, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Chesterfield_cigarettes.JPG/960px-Chesterfield_cigarettes.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Kasten Bier (20 × 0,5 l, Marke)", 18, "Euro"],
  ["Der Rundfunkbeitrag pro Monat", 18.36, "Euro"],
  ["Netflix Premium pro Monat", 20, "Euro"],
  ["Spotify Premium für eine Person pro Monat", 13, "Euro"],
  ["Amazon Prime pro Jahr", 90, "Euro"],
  ["Das Deutschlandticket pro Monat (2026)", 63, "Euro"],
  ["Ein deutscher Reisepass (ab 24 Jahren)", 70, "Euro"],
  ["Ein Paar Crocs (Classic Clog)", 50, "Euro"],
  ["Ein Paar Adidas Samba", 120, "Euro"],
  ["Eine Levi’s 501", 110, "Euro"],
  ["Ein Kånken-Rucksack von Fjällräven", 105, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Kanken_Ukraine.png/960px-Kanken_Ukraine.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine Ray-Ban Wayfarer", 165, "Euro"],
  ["Apple AirPods Pro (Neupreis)", 249, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/AirPods.jpg/960px-AirPods.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Trikot der deutschen Nationalmannschaft (Fan-Version)", 100, "Euro"],
  ["Eine Kugel Eis in der Eisdiele", 2, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Ice_Cream_dessert_02.jpg/960px-Ice_Cream_dessert_02.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Kilo Bananen im Supermarkt", 1.6, "Euro", "https://upload.wikimedia.org/wikipedia/commons/d/de/Bananavarieties.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Briefmarke für einen Standardbrief", 0.95, "Euro", "https://upload.wikimedia.org/wikipedia/commons/b/b6/Nicaragua1_1913.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Eine Maß Bier auf dem Oktoberfest 2025", 15.5, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Masskrug_neutral.jpg/960px-Masskrug_neutral.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Monopoly Classic (Brettspiel)", 30, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Monopoly_board_on_white_bg.jpg/960px-Monopoly_board_on_white_bg.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein original Rubik’s Cube", 12, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Rubik%27s_cube_resolved%2C_solo.svg/960px-Rubik%27s_cube_resolved%2C_solo.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine Barbie-Puppe", 15, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Barbie_Logo.svg/960px-Barbie_Logo.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Der Rechtschreib-Duden", 30, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Duden_woerterbuch_iii.jpg/960px-Duden_woerterbuch_iii.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Xbox Series X (Neupreis)", 600, "Euro"],
  ["Steam Deck OLED (512 GB)", 569, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Steam_Deck_%28front%29.png/960px-Steam_Deck_%28front%29.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Lego Millennium Falcon (das größte Set)", 850, "Euro"],
  ["Ein KitchenAid-Mixer „Artisan“", 550, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Kitchen-Aid.jpg/960px-Kitchen-Aid.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Dyson Airwrap (Neupreis)", 500, "Euro"],
  ["Ein Autoführerschein (Klasse B, Durchschnitt)", 3400, "Euro", "https://upload.wikimedia.org/wikipedia/commons/3/3f/A_Licence_2013_Front.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Eine Canada-Goose-Winterjacke (Expedition Parka)", 1400, "Euro"],
  ["Eine Louis-Vuitton-Tasche „Neverfull“", 1600, "Euro"],
  ["Eine Birkin Bag von Hermès (neu in der Boutique)", 10000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Pink_Birkin_bag.jpg/960px-Pink_Birkin_bag.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Dacia Sandero (Grundausstattung)", 12500, "Euro"],
  ["Tesla Model Y (Grundausstattung)", 45000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Tesla_Model_Y_1X7A6211.jpg/960px-Tesla_Model_Y_1X7A6211.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine neue Mercedes S-Klasse", 120000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Mercedes-Benz_W223_IMG_6663.jpg/960px-Mercedes-Benz_W223_IMG_6663.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Ferrari Purosangue", 390000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Ferrari_Purosangue_DSC_7007.jpg/960px-Ferrari_Purosangue_DSC_7007.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Rolls-Royce Phantom", 550000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Rolls-Royce_Phantom_VIII_Genf_2018.jpg/960px-Rolls-Royce_Phantom_VIII_Genf_2018.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["30 Sekunden Werbung beim Super Bowl 2025", 8000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/DHS_Agencies_Support_Super_Bowl_LIX_Security_February_2025_-_108.jpg/960px-DHS_Agencies_Support_Super_Bowl_LIX_Security_February_2025_-_108.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Produktionskosten des Films „Titanic“ (1997)", 200000000, "US-Dollar"],
  ["Ablöse für Cristiano Ronaldo zu Real Madrid (2009)", 94000000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/Cristiano_Ronaldo_Croatia_v_Portugal_2_July_2026-075_%28cropped%29.jpg/960px-Cristiano_Ronaldo_Croatia_v_Portugal_2_July_2026-075_%28cropped%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ablöse für Neymar zu Paris Saint-Germain (2017)", 222000000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Neymar_Junior_Brazil_V_Morocco_13_June_2026-40.jpg/960px-Neymar_Junior_Brazil_V_Morocco_13_June_2026-40.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Paar Nike Air Force 1", 120, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Nike_air_Force_1_white_on_white.jpg/960px-Nike_air_Force_1_white_on_white.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein Paar Converse Chucks", 80, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Black_Converse_sneakers.JPG/960px-Black_Converse_sneakers.JPG?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Birkenstock-Sandalen „Arizona“", 105, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Birkenstock_Arizona_ESD.jpg/960px-Birkenstock_Arizona_ESD.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["PlayStation 5 Pro (Neupreis)", 800, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Black_and_white_Playstation_5_base_edition_with_controller.png/960px-Black_and_white_Playstation_5_base_edition_with_controller.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Nintendo Switch 2 (Neupreis)", 470, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Nintendo_Switch_2_logo.svg/960px-Nintendo_Switch_2_logo.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["iPhone 17 Pro (Neupreis)", 1299, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/IPhone_17_Pro_Vector.svg/960px-IPhone_17_Pro_Vector.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Thermomix TM7", 1549, "Euro", "https://upload.wikimedia.org/wikipedia/commons/2/20/Logo_Thermomix_wiki.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Apple Vision Pro (Neupreis)", 3999, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Apple_Vision_Pro_in_Apple_Store_Nagoya_-_4.jpg/960px-Apple_Vision_Pro_in_Apple_Store_Nagoya_-_4.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine neue Vespa Primavera 125", 5000, "Euro", "https://upload.wikimedia.org/wikipedia/commons/e/ec/Vespaprimavera.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Neuer VW Golf (Grundausstattung)", 28000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Volkswagen_Golf_VIII_IMG_9737.jpg/960px-Volkswagen_Golf_VIII_IMG_9737.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ein neuer Tesla Model 3", 40000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Tesla_Model_3_%282023%29_Autofr%C3%BChling_Ulm_IMG_9282.jpg/960px-Tesla_Model_3_%282023%29_Autofr%C3%BChling_Ulm_IMG_9282.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Ablöse für Harry Kane zum FC Bayern (2023, ohne Boni)", 95000000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/Harry_Kane_England_v_Ghana_23_June_2026-219_%28cropped%29.jpg/960px-Harry_Kane_England_v_Ghana_23_June_2026-219_%28cropped%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["„Salvator mundi“, das teuerste Gemälde der Welt (2017 versteigert)", 450000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/Leonardo_da_Vinci_or_Boltraffio_%28attrib%29_Salvator_Mundi_circa_1500.jpg/960px-Leonardo_da_Vinci_or_Boltraffio_%28attrib%29_Salvator_Mundi_circa_1500.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Bau der Allianz Arena in München", 340000000, "Euro"],
  ["Bau der Elbphilharmonie in Hamburg", 866000000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Elbphilharmonie%2C_Hamburg.jpg/960px-Elbphilharmonie%2C_Hamburg.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Bau des Burj Khalifa in Dubai", 1500000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/de/thumb/9/93/Burj_Khalifa.jpg/960px-Burj_Khalifa.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Instagram, als Facebook es 2012 kaufte", 1000000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Instagram_logo_2022.svg/960px-Instagram_logo_2022.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["WhatsApp, als Facebook es 2014 kaufte", 19000000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/WhatsApp_Logo_green.svg/960px-WhatsApp_Logo_green.svg.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Twitter, als Elon Musk es 2022 kaufte", 44000000000, "US-Dollar"],
  ["Das James-Webb-Weltraumteleskop", 10000000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/James_Webb_Space_Telescope_2009_top.jpg/960px-James_Webb_Space_Telescope_2009_top.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Der Flugzeugträger USS Gerald R. Ford", 13000000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/USS_Gerald_R._Ford_%28CVN-78%29_underway_in_the_Atlantic_Ocean_on_9_October_2022_%28221009-N-TL968-1248%29.JPG/960px-USS_Gerald_R._Ford_%28CVN-78%29_underway_in_the_Atlantic_Ocean_on_9_October_2022_%28221009-N-TL968-1248%29.JPG?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Die Stradivari „Lady Blunt“ (2011 versteigert)", 15900000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Lady_Blunt_top.jpg/960px-Lady_Blunt_top.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Der geschredderte Banksy „Love is in the Bin“ (2021 versteigert)", 18600000, "Pfund"],
  ["Ein Sitzplatz im SpaceX-Dragon zur ISS (laut NASA)", 55000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Crew_Dragon_at_the_ISS_for_Demo_Mission_1_%28cropped%29.jpg/960px-Crew_Dragon_at_the_ISS_for_Demo_Mission_1_%28cropped%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Neuer Porsche 911 Carrera", 125000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Porsche_911_2.0_Coupe_IMG_0819.jpg/960px-Porsche_911_2.0_Coupe_IMG_0819.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Eine neue Mercedes G-Klasse (G 500)", 150000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Mercedes-Benz_W460_Classic-Gala_2021_1X7A0301.jpg/960px-Mercedes-Benz_W460_Classic-Gala_2021_1X7A0301.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Rolex Submariner (neu beim Händler)", 10500, "Euro", "https://upload.wikimedia.org/wikipedia/commons/c/cd/Rolex-Submariner.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail_unscaled"],
  ["Ein Lamborghini Revuelto", 500000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Lamborghini_Revuelto_DSC_6985_%28cropped%29.jpg/960px-Lamborghini_Revuelto_DSC_6985_%28cropped%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Steinway-Konzertflügel Modell D", 200000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/Steinway_%26_Sons_concert_grand_piano%2C_model_D-274%2C_manufactured_at_Steinway%27s_factory_in_Hamburg%2C_Germany.png/960px-Steinway_%26_Sons_concert_grand_piano%2C_model_D-274%2C_manufactured_at_Steinway%27s_factory_in_Hamburg%2C_Germany.png?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Bugatti Chiron (neu)", 2500000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/FoS20162016_0624_132444AA_%2827785299372%29.jpg/960px-FoS20162016_0624_132444AA_%2827785299372%29.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Airbus A380 (Listenpreis)", 400000000, "Euro", "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Airbus_A380_overfly_crop.jpg/960px-Airbus_A380_overfly_crop.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"],
  ["Die ISS (gesamte Baukosten)", 150000000000, "US-Dollar", "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/The_station_pictured_from_the_SpaceX_Crew_Dragon_1.jpg/960px-The_station_pictured_from_the_SpaceX_Crew_Dragon_1.jpg?utm_source=de.wikipedia.org&utm_campaign=api&utm_content=thumbnail"]
];
const PREIS_PROZENT = [20, 18, 16, 14, 12, 11, 10, 10];
const geld = (n, waehrung) => {
  const z = n >= 1e9 ? `${zahlDE(n / 1e9)} Mrd.` : n >= 1e6 ? `${zahlDE(n / 1e6)} Mio.` : zahlDE(n, 2);
  return waehrung === 'Euro' ? `${z} €` : `${z} ${waehrung}`;
};

/* ————— Phobien: Fachbegriff und wovor man Angst hat, verständliche Wortstämme zuerst ————— */
const PHOBIEN = [
  'Arachnophobie|Spinnen',
  'Klaustrophobie|engen, geschlossenen Räumen',
  'Akrophobie|Höhe',
  'Aviophobie|dem Fliegen',
  'Hydrophobie|Wasser',
  'Nyktophobie|Dunkelheit',
  'Pyrophobie|Feuer',
  'Coulrophobie|Clowns',
  'Triskaidekaphobie|der Zahl 13',
  'Nomophobie|dem Leben ohne Handy',
  'Technophobie|Technik',
  'Zoophobie|Tieren',
  'Xenophobie|Fremden und Fremdem',
  'Neophobie|Neuem',
  'Phonophobie|lauten Geräuschen',
  'Photophobie|Licht',
  'Dendrophobie|Bäumen',
  'Anthropophobie|Menschen',
  'Thalassophobie|dem tiefen, offenen Meer',
  'Agoraphobie|weiten Plätzen und Menschenmengen',
  'Ophidiophobie|Schlangen',
  'Kynophobie|Hunden',
  'Ailurophobie|Katzen',
  'Hämatophobie|Blut',
  'Thanatophobie|dem Tod',
  'Phasmophobie|Geistern',
  'Glossophobie|dem Sprechen vor Publikum',
  'Entomophobie|Insekten',
  'Ornithophobie|Vögeln',
  'Ichthyophobie|Fischen',
  'Odontophobie|dem Zahnarzt',
  'Musophobie|Mäusen',
  'Apiphobie|Bienen',
  'Galeophobie|Haien',
  'Emetophobie|dem Erbrechen',
  'Mysophobie|Schmutz und Keimen',
  'Trypanophobie|Spritzen',
  'Trypophobie|Mustern aus vielen kleinen Löchern',
  'Selenophobie|dem Mond',
  'Heliophobie|Sonnenlicht',
  'Chionophobie|Schnee',
  'Monophobie|dem Alleinsein',
  'Ochlophobie|Menschenmengen',
  'Gamophobie|dem Heiraten',
  'Philophobie|dem Verlieben',
  'Bibliophobie|Büchern',
  'Arithmophobie|Zahlen',
  'Globophobie|Luftballons',
  'Koumpounophobie|Knöpfen',
  'Pogonophobie|Bärten',
  'Omphalophobie|Bauchnabeln',
  'Katoptrophobie|Spiegeln',
  'Somniphobie|dem Einschlafen',
  'Ergophobie|der Arbeit',
  'Didaskaleinophobie|der Schule',
  'Gephyrophobie|Brücken',
  'Amaxophobie|dem Autofahren',
  'Siderodromophobie|dem Zugfahren',
  'Astraphobie|Blitz und Donner',
  'Ombrophobie|Regen',
  'Anemophobie|Wind',
  'Nephophobie|Wolken',
  'Lilapsophobie|Tornados und Wirbelstürmen',
  'Kymophobie|Wellen',
  'Potamophobie|Flüssen',
  'Bathophobie|der Tiefe',
  'Alektorophobie|Hühnern',
  'Batrachophobie|Fröschen',
  'Herpetophobie|Reptilien',
  'Lepidopterophobie|Schmetterlingen und Motten',
  'Myrmekophobie|Ameisen',
  'Hippophobie|Pferden',
  'Turophobie|Käse',
  'Lachanophobie|Gemüse',
  'Xanthophobie|der Farbe Gelb',
  'Chrometophobie|Geld',
  'Ablutophobie|dem Waschen und Baden',
  'Chronophobie|der Zeit',
  'Kleptophobie|Diebstahl',
  'Atychiphobie|dem Versagen',
  'Deipnophobie|Tischgesprächen beim Essen',
  'Phobophobie|der Angst selbst',
  'Anuptaphobie|dem Singlebleiben',
  'Pentheraphobie|der Schwiegermutter',
  'Barophobie|der Schwerkraft',
  'Ouranophobie|dem Himmel',
  'Arachibutyrophobie|Erdnussbutter, die am Gaumen kleben bleibt',
  'Hippopotomonstrosesquippedaliophobie|langen Wörtern',
  'Hexakosioihexekontahexaphobie|der Zahl 666',
  'Paraskavedekatriaphobie|Freitag, dem 13.',
  'Pediophobie|Puppen',
  'Automatonophobie|menschenähnlichen Figuren',
  'Iatrophobie|Ärzten',
  'Nosokomephobie|Krankenhäusern',
  'Nekrophobie|Leichen',
  'Algophobie|Schmerzen',
  'Pharmakophobie|Medikamenten',
  'Mageirokophobie|dem Kochen',
  'Sitophobie|dem Essen',
  'Kenophobie|Leere',
  'Ephebiphobie|Jugendlichen',
  'Gerontophobie|dem Altwerden'
].map(s => s.split('|'));

/* ————— Hunderassen (Bilder von dog.ceo, jedes Mal ein anderes Foto) ————— */
const HUNDE = [
  ['labrador', 'Labrador Retriever'], ['retriever/golden', 'Golden Retriever'], ['german/shepherd', 'Deutscher Schäferhund'], ['dachshund', 'Dackel'],
  ['pug', 'Mops'], ['dalmatian', 'Dalmatiner'], ['husky', 'Husky'], ['chihuahua', 'Chihuahua'], ['poodle/standard', 'Pudel'],
  ['bulldog/french', 'Französische Bulldogge'], ['beagle', 'Beagle'], ['boxer', 'Boxer'], ['rottweiler', 'Rottweiler'], ['doberman', 'Dobermann'],
  ['stbernard', 'Bernhardiner'], ['collie/border', 'Border Collie'], ['mountain/bernese', 'Berner Sennenhund'], ['dane/great', 'Deutsche Dogge'],
  ['terrier/yorkshire', 'Yorkshire Terrier'], ['bulldog/english', 'Englische Bulldogge'], ['maltese', 'Malteser'], ['pomeranian', 'Zwergspitz (Pomeranian)'],
  ['shihtzu', 'Shih Tzu'], ['pembroke', 'Corgi'], ['schnauzer/miniature', 'Zwergschnauzer'], ['spaniel/cocker', 'Cocker Spaniel'],
  ['malamute', 'Alaskan Malamute'], ['samoyed', 'Samojede'], ['akita', 'Akita'], ['shiba', 'Shiba Inu'], ['hound/basset', 'Basset'],
  ['newfoundland', 'Neufundländer'], ['terrier/westhighland', 'West Highland White Terrier'], ['terrier/russell', 'Jack Russell Terrier'],
  ['pitbull', 'Pitbull'], ['chow', 'Chow-Chow'], ['sharpei', 'Shar-Pei'], ['labradoodle', 'Labradoodle'], ['australian/shepherd', 'Australian Shepherd'],
  ['whippet', 'Whippet'], ['greyhound/italian', 'Italienisches Windspiel'], ['hound/afghan', 'Afghanischer Windhund'], ['hound/blood', 'Bluthund'],
  ['pekinese', 'Pekinese'], ['weimaraner', 'Weimaraner'], ['vizsla', 'Magyar Vizsla'], ['setter/irish', 'Irish Setter'],
  ['pointer/german', 'Deutsch Kurzhaar'], ['leonberg', 'Leonberger'], ['ridgeback/rhodesian', 'Rhodesian Ridgeback'], ['malinois', 'Malinois'],
  ['sheepdog/english', 'Bobtail'], ['sheepdog/shetland', 'Sheltie'], ['mastiff/english', 'Mastiff'], ['mastiff/bull', 'Bullmastiff'],
  ['bullterrier/staffordshire', 'Staffordshire Bullterrier'], ['terrier/scottish', 'Scottish Terrier'], ['terrier/fox', 'Foxterrier'],
  ['papillon', 'Papillon'], ['havanese', 'Havaneser'], ['frise/bichon', 'Bichon Frisé'], ['lhasa', 'Lhasa Apso'], ['pyrenees', 'Pyrenäenberghund'],
  ['schnauzer/giant', 'Riesenschnauzer'], ['wolfhound/irish', 'Irischer Wolfshund'], ['borzoi', 'Barsoi'], ['saluki', 'Saluki'],
  ['basenji', 'Basenji'], ['airedale', 'Airedale Terrier'], ['cattledog/australian', 'Australian Cattle Dog'], ['springer/english', 'English Springer Spaniel'],
  ['retriever/flatcoated', 'Flat Coated Retriever'], ['keeshond', 'Wolfsspitz (Keeshond)'], ['pinscher/miniature', 'Zwergpinscher'],
  ['affenpinscher', 'Affenpinscher'], ['schipperke', 'Schipperke'], ['entlebucher', 'Entlebucher Sennenhund'], ['appenzeller', 'Appenzeller Sennenhund'],
  ['mountain/swiss', 'Großer Schweizer Sennenhund'], ['mexicanhairless', 'Mexikanischer Nackthund'], ['komondor', 'Komondor'], ['kuvasz', 'Kuvasz'],
  ['briard', 'Briard'], ['bouvier', 'Bouvier des Flandres'], ['deerhound/scottish', 'Deerhound'], ['setter/gordon', 'Gordon Setter'],
  ['setter/english', 'English Setter'], ['spaniel/brittany', 'Epagneul Breton'], ['retriever/chesapeake', 'Chesapeake Bay Retriever'],
  ['retriever/curly', 'Curly Coated Retriever'], ['terrier/bedlington', 'Bedlington Terrier'], ['terrier/kerryblue', 'Kerry Blue Terrier'],
  ['groenendael', 'Groenendael'], ['tervuren', 'Tervueren'], ['otterhound', 'Otterhund'], ['elkhound/norwegian', 'Norwegischer Elchhund'],
  ['ovcharka/caucasian', 'Kaukasischer Owtscharka'], ['mastiff/tibetan', 'Tibetmastiff'], ['terrier/tibetan', 'Tibet-Terrier'],
  ['cotondetulear', 'Coton de Tuléar'], ['waterdog/spanish', 'Spanischer Wasserhund'], ['finnish/lapphund', 'Finnischer Lapphund']
];

/* ————— Sprachen: zufälliger Wikipedia-Artikel in dieser Sprache, bekannteste zuerst ————— */
const SPRACHEN = [
  ['en', 'Englisch'], ['fr', 'Französisch'], ['es', 'Spanisch'], ['it', 'Italienisch'], ['nl', 'Niederländisch'], ['ru', 'Russisch'],
  ['tr', 'Türkisch'], ['ja', 'Japanisch'], ['zh', 'Chinesisch'], ['ar', 'Arabisch'], ['pt', 'Portugiesisch'], ['pl', 'Polnisch'],
  ['el', 'Griechisch'], ['sv', 'Schwedisch'], ['ko', 'Koreanisch'], ['da', 'Dänisch'], ['no', 'Norwegisch'], ['fi', 'Finnisch'],
  ['bar', 'Bairisch'], ['nds', 'Plattdeutsch'], ['als', 'Alemannisch (Schwyzerdütsch)'], ['lb', 'Luxemburgisch'], ['hu', 'Ungarisch'],
  ['cs', 'Tschechisch'], ['he', 'Hebräisch'], ['hi', 'Hindi'], ['th', 'Thailändisch'], ['uk', 'Ukrainisch'], ['la', 'Latein'],
  ['ro', 'Rumänisch'], ['hr', 'Kroatisch'], ['is', 'Isländisch'], ['ga', 'Irisch'], ['cy', 'Walisisch'], ['af', 'Afrikaans'],
  ['eo', 'Esperanto'], ['ca', 'Katalanisch'], ['vi', 'Vietnamesisch'], ['id', 'Indonesisch'], ['fa', 'Persisch'], ['sk', 'Slowakisch'],
  ['sl', 'Slowenisch'], ['sr', 'Serbisch'], ['bg', 'Bulgarisch'], ['sq', 'Albanisch'], ['et', 'Estnisch'], ['lv', 'Lettisch'],
  ['lt', 'Litauisch'], ['eu', 'Baskisch'], ['gl', 'Galicisch'], ['fy', 'Westfriesisch'], ['ka', 'Georgisch'], ['hy', 'Armenisch'],
  ['sw', 'Suaheli'], ['tl', 'Tagalog'], ['ms', 'Malaiisch'], ['ur', 'Urdu'], ['bn', 'Bengalisch'], ['ta', 'Tamil'], ['mk', 'Mazedonisch'],
  ['be', 'Belarussisch'], ['mt', 'Maltesisch'], ['gd', 'Schottisch-Gälisch'], ['br', 'Bretonisch'], ['rm', 'Rätoromanisch'],
  ['kk', 'Kasachisch'], ['az', 'Aserbaidschanisch'], ['mn', 'Mongolisch'], ['am', 'Amharisch'], ['ne', 'Nepali'], ['km', 'Khmer'],
  ['yo', 'Yoruba'], ['zu', 'Zulu'], ['so', 'Somali'], ['oc', 'Okzitanisch'], ['lo', 'Laotisch'], ['my', 'Birmanisch'], ['si', 'Singhalesisch'],
  ['te', 'Telugu'], ['pa', 'Panjabi'], ['gu', 'Gujarati']
];

/* ————— Deutsche Kfz-Kennzeichen, bekannteste zuerst ————— */
const KENNZEICHEN = [
  ['B', 'Berlin'], ['M', 'München'], ['HH', 'Hamburg'], ['K', 'Köln'], ['F', 'Frankfurt am Main'], ['S', 'Stuttgart'], ['D', 'Düsseldorf'],
  ['DO', 'Dortmund'], ['E', 'Essen'], ['HB', 'Bremen'], ['H', 'Hannover'], ['L', 'Leipzig'], ['DD', 'Dresden'], ['N', 'Nürnberg'],
  ['DU', 'Duisburg'], ['BO', 'Bochum'], ['W', 'Wuppertal'], ['BI', 'Bielefeld'], ['BN', 'Bonn'], ['MS', 'Münster'], ['KA', 'Karlsruhe'],
  ['MA', 'Mannheim'], ['A', 'Augsburg'], ['WI', 'Wiesbaden'], ['GE', 'Gelsenkirchen'], ['MG', 'Mönchengladbach'], ['BS', 'Braunschweig'],
  ['KI', 'Kiel'], ['C', 'Chemnitz'], ['AC', 'Aachen'], ['HL', 'Lübeck'], ['HAL', 'Halle (Saale)'], ['MD', 'Magdeburg'], ['FR', 'Freiburg im Breisgau'],
  ['KR', 'Krefeld'], ['OB', 'Oberhausen'], ['MZ', 'Mainz'], ['HRO', 'Rostock'], ['KS', 'Kassel'], ['HAM', 'Hamm'], ['SB', 'Saarbrücken'],
  ['P', 'Potsdam'], ['OL', 'Oldenburg'], ['LEV', 'Leverkusen'], ['OS', 'Osnabrück'], ['HD', 'Heidelberg'], ['DA', 'Darmstadt'],
  ['R', 'Regensburg'], ['IN', 'Ingolstadt'], ['WÜ', 'Würzburg'], ['UL', 'Ulm'], ['WOB', 'Wolfsburg'], ['GÖ', 'Göttingen'], ['TR', 'Trier'],
  ['J', 'Jena'], ['EF', 'Erfurt'], ['SN', 'Schwerin'], ['KO', 'Koblenz'], ['FL', 'Flensburg'], ['GAP', 'Garmisch-Partenkirchen'],
  ['MH', 'Mülheim an der Ruhr'], ['SG', 'Solingen'], ['PB', 'Paderborn'], ['ER', 'Erlangen'], ['HN', 'Heilbronn'], ['PF', 'Pforzheim'],
  ['BOT', 'Bottrop'], ['RE', 'Recklinghausen'], ['CB', 'Cottbus'], ['G', 'Gera'], ['WE', 'Weimar'], ['LU', 'Ludwigshafen'], ['OF', 'Offenbach'],
  ['HGW', 'Greifswald'], ['GT', 'Gütersloh'], ['HER', 'Herne'], ['SI', 'Siegen'], ['BAD', 'Baden-Baden'], ['KN', 'Konstanz'], ['TÜ', 'Tübingen'],
  ['BT', 'Bayreuth'], ['BA', 'Bamberg'], ['PA', 'Passau'], ['RO', 'Rosenheim'], ['FS', 'Freising'], ['DAH', 'Dachau'], ['STA', 'Starnberg'],
  ['FFB', 'Fürstenfeldbruck'], ['TÖL', 'Bad Tölz-Wolfratshausen'], ['BGL', 'Berchtesgadener Land'], ['LA', 'Landshut'], ['KE', 'Kempten'],
  ['NU', 'Neu-Ulm'], ['SW', 'Schweinfurt'], ['AB', 'Aschaffenburg'], ['FÜ', 'Fürth'], ['CO', 'Coburg'], ['HO', 'Hof'], ['ES', 'Esslingen'],
  ['LB', 'Ludwigsburg'], ['BB', 'Böblingen'], ['RT', 'Reutlingen'], ['RV', 'Ravensburg'], ['FN', 'Bodenseekreis (Friedrichshafen)'],
  ['LÖ', 'Lörrach'], ['OG', 'Ortenaukreis (Offenburg)'], ['VS', 'Schwarzwald-Baar-Kreis (Villingen-Schwenningen)'], ['NE', 'Rhein-Kreis Neuss'],
  ['ME', 'Mettmann'], ['SU', 'Rhein-Sieg-Kreis (Siegburg)'], ['EN', 'Ennepe-Ruhr-Kreis'], ['HSK', 'Hochsauerlandkreis'], ['BOR', 'Borken'],
  ['WAF', 'Warendorf'], ['MI', 'Minden-Lübbecke'], ['NF', 'Nordfriesland'], ['SL', 'Schleswig-Flensburg'], ['RD', 'Rendsburg-Eckernförde'],
  ['PI', 'Pinneberg'], ['OH', 'Ostholstein'], ['NMS', 'Neumünster'], ['CUX', 'Cuxhaven'], ['STD', 'Stade'], ['LG', 'Lüneburg'], ['CE', 'Celle'],
  ['SZ', 'Salzgitter'], ['GS', 'Goslar'], ['HI', 'Hildesheim'], ['AUR', 'Aurich'], ['EMD', 'Emden'], ['LER', 'Leer'], ['WHV', 'Wilhelmshaven'],
  ['DEL', 'Delmenhorst'], ['VEC', 'Vechta'], ['CLP', 'Cloppenburg'], ['EL', 'Emsland'], ['NOH', 'Grafschaft Bentheim (Nordhorn)'],
  ['COC', 'Cochem-Zell'], ['AW', 'Ahrweiler'], ['SÜW', 'Südliche Weinstraße'], ['LOS', 'Oder-Spree'], ['PLÖ', 'Plön'], ['OD', 'Stormarn (Bad Oldesloe)'],
  ['IZ', 'Steinburg (Itzehoe)'], ['HEI', 'Dithmarschen (Heide)'], ['RZ', 'Herzogtum Lauenburg (Ratzeburg)'], ['WL', 'Harburg (Winsen/Luhe)'],
  ['ROW', 'Rotenburg (Wümme)'], ['OHZ', 'Osterholz'], ['WST', 'Ammerland (Westerstede)'], ['BRA', 'Wesermarsch (Brake)'], ['FRI', 'Friesland'],
  ['MÜ', 'Mühldorf am Inn'], ['AÖ', 'Altötting'], ['TS', 'Traunstein'], ['MB', 'Miesbach'], ['WM', 'Weilheim-Schongau'], ['ED', 'Erding'],
  ['EBE', 'Ebersberg'], ['PAF', 'Pfaffenhofen an der Ilm'], ['ND', 'Neuburg-Schrobenhausen'], ['EI', 'Eichstätt'], ['KEH', 'Kelheim'],
  ['DEG', 'Deggendorf'], ['CHA', 'Cham'], ['SAD', 'Schwandorf'], ['AM', 'Amberg'], ['WEN', 'Weiden in der Oberpfalz'], ['AN', 'Ansbach'],
  ['WUG', 'Weißenburg-Gunzenhausen'], ['KG', 'Bad Kissingen'], ['NES', 'Rhön-Grabfeld (Bad Neustadt)'], ['DON', 'Donau-Ries (Donauwörth)'],
  ['GZ', 'Günzburg'], ['OA', 'Oberallgäu'], ['AA', 'Ostalbkreis (Aalen)'], ['SHA', 'Schwäbisch Hall'], ['GP', 'Göppingen']
];

// Karte beim Auflösen: Ort des Kennzeichens [Breite, Länge] (Wikidata; bei Landkreisen ohne Treffer der Mittelpunkt der Gemeinden)
const KZ_ORT = {
  B:[52.52,13.38], M:[48.14,11.58], HH:[53.55,10], K:[50.94,6.96], F:[50.11,8.68], S:[48.78,9.18], D:[51.23,6.78], DO:[51.51,7.47], E:[51.45,7.01], HB:[53.08,8.81],
  H:[52.37,9.74], L:[51.34,12.37], DD:[51.08,13.77], N:[49.45,11.08], DU:[51.43,6.76], BO:[51.48,7.22], W:[51.27,7.18], BI:[52.02,8.53], BN:[50.74,7.1], MS:[51.96,7.63],
  KA:[49.02,8.4], MA:[49.49,8.47], A:[48.37,10.9], WI:[50.08,8.24], GE:[51.51,7.09], MG:[51.2,6.43], BS:[52.27,10.52], KI:[54.32,10.14], C:[50.83,12.92], AC:[50.78,6.08],
  HL:[53.87,10.69], HAL:[51.48,11.97], MD:[52.13,11.64], FR:[48,7.85], KR:[51.33,6.57], OB:[51.47,6.85], MZ:[50,8.27], HRO:[54.08,12.13], KS:[51.32,9.5], HAM:[51.68,7.82],
  SB:[49.23,7], P:[52.4,13.07], OL:[53.14,8.21], LEV:[51.03,6.98], OS:[52.28,8.04], HD:[49.41,8.69], DA:[49.87,8.65], R:[49.02,12.08], IN:[48.76,11.43], "WÜ":[49.79,9.93],
  UL:[48.4,9.99], WOB:[52.42,10.79], "GÖ":[51.53,9.94], TR:[49.76,6.64], J:[50.93,11.59], EF:[50.98,11.03], SN:[53.63,11.42], KO:[50.36,7.6], FL:[54.78,9.44], GAP:[47.5,11.08],
  MH:[51.43,6.88], SG:[51.17,7.08], PB:[51.72,8.77], ER:[49.59,11.01], HN:[49.14,9.22], PF:[48.89,8.72], BOT:[51.52,6.93], RE:[51.62,7.2], CB:[51.76,14.33], G:[50.88,12.08],
  WE:[50.98,11.33], LU:[49.48,8.44], OF:[50.1,8.77], HGW:[54.08,13.38], GT:[51.9,8.38], HER:[51.54,7.22], SI:[50.88,8.02], BAD:[48.76,8.24], KN:[47.66,9.18], "TÜ":[48.52,9.06],
  BT:[49.95,11.58], BA:[49.89,10.89], PA:[48.57,13.46], RO:[47.86,12.13], FS:[48.4,11.75], DAH:[48.32,11.37], STA:[48,11.34], FFB:[48.18,11.2], "TÖL":[47.76,11.56], BGL:[47.63,13],
  LA:[48.54,12.15], KE:[47.73,10.32], NU:[48.38,10], SW:[50.05,10.23], AB:[49.97,9.15], "FÜ":[49.48,10.99], CO:[50.26,10.96], HO:[50.32,11.92], ES:[48.74,9.31], LB:[48.9,9.19],
  BB:[48.68,9], RT:[48.48,9.22], RV:[47.78,9.61], FN:[47.73,9.38], "LÖ":[47.68,7.77], OG:[48.42,8], VS:[48.02,8.43], NE:[51.17,6.67], ME:[51.25,6.97], SU:[50.75,7.25],
  EN:[51.35,7.31], HSK:[51.25,8.33], BOR:[51.84,6.86], WAF:[51.95,7.99], MI:[52.29,8.92], NF:[54.61,8.89], SL:[54.52,9.57], RD:[54.3,9.66], PI:[53.66,9.8], OH:[54.18,10.84],
  NMS:[54.07,9.99], CUX:[53.87,8.7], STD:[53.6,9.48], LG:[53.25,10.41], CE:[52.63,10.08], SZ:[52.15,10.36], GS:[51.91,10.43], HI:[52.15,9.95], AUR:[53.47,7.48], EMD:[53.37,7.21],
  LER:[53.23,7.45], WHV:[53.53,8.11], DEL:[53.05,8.63], VEC:[52.73,8.29], CLP:[52.85,8.04], EL:[52.76,7.45], NOH:[52.43,7.07], COC:[50.15,7.17], AW:[50.42,7.21], "SÜW":[49.18,8.05],
  LOS:[52.27,14.23], "PLÖ":[54.27,10.41], OD:[53.81,10.37], IZ:[53.93,9.52], HEI:[54.2,9.09], RZ:[53.7,10.76], WL:[53.37,10.22], ROW:[53.11,9.41], OHZ:[53.23,8.79], WST:[53.25,7.92],
  BRA:[53.33,8.48], FRI:[53.53,7.98], "MÜ":[48.24,12.37], "AÖ":[48.23,12.68], TS:[47.87,12.64], MB:[47.79,11.83], WM:[47.79,11.06], ED:[48.3,11.91], EBE:[48.08,11.97], PAF:[48.59,11.52],
  ND:[48.66,11.22], EI:[48.89,11.18], KEH:[48.92,11.89], DEG:[48.84,12.96], CHA:[49.22,12.67], SAD:[49.32,12.1], AM:[49.44,11.85], WEN:[49.67,12.17], AN:[49.3,10.58], WUG:[49.05,10.91],
  KG:[50.2,10.07], NES:[50.32,10.22], DON:[48.72,10.78], GZ:[48.45,10.27], OA:[47.61,10.27], AA:[48.87,10.1], SHA:[49.11,9.74], GP:[48.7,9.65]
};

/* ————— Chemische Elemente: Symbol, Name; bekannteste zuerst ————— */
const ELEMENTE = (
  'H Wasserstoff|O Sauerstoff|C Kohlenstoff|N Stickstoff|Fe Eisen|Au Gold|Ag Silber|Cu Kupfer|Na Natrium|Cl Chlor|He Helium|Ca Calcium|' +
  'K Kalium|Al Aluminium|Mg Magnesium|S Schwefel|Pb Blei|Zn Zink|Hg Quecksilber|U Uran|Si Silicium|P Phosphor|Ne Neon|Li Lithium|' +
  'Sn Zinn|Pt Platin|Ni Nickel|F Fluor|I Iod|Co Cobalt|Cr Chrom|Ti Titan|Ar Argon|W Wolfram|Mn Mangan|Pu Plutonium|Ra Radium|Br Brom|' +
  'B Bor|Ba Barium|Kr Krypton|Xe Xenon|Rn Radon|Be Beryllium|Cs Caesium|Sr Strontium|Bi Bismut|Sb Antimon|As Arsen|Se Selen|Ge Germanium|' +
  'Ga Gallium|Pd Palladium|Cd Cadmium|Ir Iridium|Os Osmium|Mo Molybdän|V Vanadium|Zr Zirconium|Nd Neodym|Po Polonium|In Indium|Tl Thallium|' +
  'Te Tellur|Rh Rhodium|Ru Ruthenium|Ta Tantal|Nb Niob|Hf Hafnium|Re Rhenium|Rb Rubidium|Fr Francium|At Astat|Sc Scandium|Y Yttrium|' +
  'La Lanthan|Ce Cer|Th Thorium|Am Americium|Es Einsteinium|No Nobelium|Cf Californium|Ds Darmstadtium|Cm Curium|Md Mendelevium|' +
  'Fm Fermium|Np Neptunium|Pa Protactinium|Ac Actinium|Tc Technetium|Eu Europium|Gd Gadolinium|Sm Samarium|Pr Praseodym|Pm Promethium|' +
  'Tb Terbium|Dy Dysprosium|Ho Holmium|Er Erbium|Tm Thulium|Yb Ytterbium|Lu Lutetium|Bk Berkelium|Lr Lawrencium|Rf Rutherfordium|' +
  'Db Dubnium|Sg Seaborgium|Bh Bohrium|Hs Hassium|Mt Meitnerium|Rg Roentgenium|Cn Copernicium|Nh Nihonium|Fl Flerovium|Mc Moscovium|' +
  'Lv Livermorium|Ts Tenness|Og Oganesson'
).split('|').map(e => e.split(' '));

/* ————— Abkürzungen, bekannteste zuerst ————— */
const ABKUERZUNGEN = [
  ['USA', 'United States of America'], ['EU', 'Europäische Union'], ['LKW', 'Lastkraftwagen'], ['PKW', 'Personenkraftwagen'], ['BMW', 'Bayerische Motoren Werke'],
  ['VW', 'Volkswagen'], ['ADAC', 'Allgemeiner Deutscher Automobil-Club'], ['TÜV', 'Technischer Überwachungsverein'], ['DB', 'Deutsche Bahn'],
  ['ICE', 'Intercity-Express'], ['ZDF', 'Zweites Deutsches Fernsehen'], ['DFB', 'Deutscher Fußball-Bund'], ['WLAN', 'Wireless Local Area Network'],
  ['SMS', 'Short Message Service'], ['GPS', 'Global Positioning System'], ['UFO', 'Unidentified Flying Object (unbekanntes Flugobjekt)'],
  ['KI', 'Künstliche Intelligenz'], ['DNA', 'Desoxyribonukleinsäure (englisch: deoxyribonucleic acid)'], ['PIN', 'Persönliche Identifikationsnummer'],
  ['WC', 'Water Closet'], ['PC', 'Personal Computer'], ['DJ', 'Disc Jockey'], ['WM', 'Weltmeisterschaft'], ['EM', 'Europameisterschaft'],
  ['WG', 'Wohngemeinschaft'], ['BH', 'Büstenhalter'], ['FKK', 'Freikörperkultur'], ['NRW', 'Nordrhein-Westfalen'],
  ['GZSZ', 'Gute Zeiten, schlechte Zeiten'], ['DSDS', 'Deutschland sucht den Superstar'], ['GNTM', 'Germany’s Next Topmodel'],
  ['ESC', 'Eurovision Song Contest'], ['IQ', 'Intelligenzquotient'], ['AGB', 'Allgemeine Geschäftsbedingungen'], ['AB', 'Anrufbeantworter'],
  ['LG', 'Liebe Grüße'], ['YOLO', 'You Only Live Once'], ['GOAT', 'Greatest Of All Time'], ['AfD', 'Alternative für Deutschland'],
  ['FSK', 'Freiwillige Selbstkontrolle (der Filmwirtschaft)'], ['RIP', 'Rest In Peace (Ruhe in Frieden)'],
  ['VIP', 'Very Important Person'], ['DIY', 'Do It Yourself'], ['LOL', 'Laughing Out Loud'], ['OMG', 'Oh My God'], ['BTW', 'By The Way'],
  ['MfG', 'Mit freundlichen Grüßen'], ['HDL', 'Hab dich lieb'], ['GmbH', 'Gesellschaft mit beschränkter Haftung'], ['AG', 'Aktiengesellschaft'],
  ['WWW', 'World Wide Web'], ['PDF', 'Portable Document Format'], ['USB', 'Universal Serial Bus'], ['CD', 'Compact Disc'], ['DVD', 'Digital Versatile Disc'],
  ['TV', 'Television'], ['NASA', 'National Aeronautics and Space Administration'], ['FIFA', 'Fédération Internationale de Football Association'],
  ['UNO', 'United Nations Organization (Vereinte Nationen)'], ['DDR', 'Deutsche Demokratische Republik'], ['BRD', 'Bundesrepublik Deutschland'],
  ['SPD', 'Sozialdemokratische Partei Deutschlands'], ['CDU', 'Christlich Demokratische Union Deutschlands'], ['FDP', 'Freie Demokratische Partei'],
  ['CSU', 'Christlich-Soziale Union in Bayern'], ['PLZ', 'Postleitzahl'], ['Hbf', 'Hauptbahnhof'], ['Kita', 'Kindertagesstätte'],
  ['Azubi', 'Auszubildende(r)'], ['ÖPNV', 'Öffentlicher Personennahverkehr'], ['Kfz', 'Kraftfahrzeug'], ['SUV', 'Sport Utility Vehicle'],
  ['ABS', 'Antiblockiersystem'], ['LED', 'Light-Emitting Diode (Leuchtdiode)'], ['FAQ', 'Frequently Asked Questions'], ['ASAP', 'As Soon As Possible'],
  ['AFK', 'Away From Keyboard'], ['IRL', 'In Real Life'], ['NPC', 'Non-Player Character'], ['GG', 'Good Game'], ['MVP', 'Most Valuable Player'],
  ['DLC', 'Downloadable Content'], ['RPG', 'Role-Playing Game'], ['FBI', 'Federal Bureau of Investigation'], ['CIA', 'Central Intelligence Agency'],
  ['NATO', 'North Atlantic Treaty Organization'], ['WHO', 'World Health Organization (Weltgesundheitsorganisation)'], ['BBC', 'British Broadcasting Corporation'],
  ['POV', 'Point of View'], ['FYI', 'For Your Information'], ['BFF', 'Best Friends Forever'], ['FOMO', 'Fear Of Missing Out'], ['WTF', 'What The Fuck'],
  ['GEZ', 'Gebühreneinzugszentrale'], ['SEK', 'Spezialeinsatzkommando'], ['StGB', 'Strafgesetzbuch'],
  ['VAR', 'Video Assistant Referee (Videoschiedsrichter)'], ['ISS', 'International Space Station'], ['MwSt.', 'Mehrwertsteuer'],
  ['U-Bahn', 'Untergrundbahn'], ['S-Bahn', 'Stadtschnellbahn'], ['TAN', 'Transaktionsnummer'], ['CSD', 'Christopher Street Day'],
  ['Stasi', 'Staatssicherheit (Ministerium für Staatssicherheit)'], ['bzw.', 'beziehungsweise'], ['ggf.', 'gegebenenfalls'],
  ['km/h', 'Kilometer pro Stunde (h: lateinisch hora, Stunde)'], ['LGBTQ', 'Lesbian, Gay, Bisexual, Transgender, Queer'], ['Milka', 'Milch und Kakao'],
  ['CNN', 'Cable News Network'], ['MTV', 'Music Television'], ['NBA', 'National Basketball Association'], ['NFL', 'National Football League'],
  ['UEFA', 'Union of European Football Associations'], ['BVB', 'Ballspielverein Borussia (Dortmund)'], ['HSV', 'Hamburger Sport-Verein'],
  ['VfB', 'Verein für Bewegungsspiele'], ['ARD', 'Arbeitsgemeinschaft der öffentlich-rechtlichen Rundfunkanstalten der Bundesrepublik Deutschland'],
  ['WDR', 'Westdeutscher Rundfunk'], ['IKEA', 'Ingvar Kamprad Elmtaryd Agunnaryd'], ['Haribo', 'Hans Riegel Bonn'], ['Hanuta', 'Haselnusstafel'],
  ['Adidas', 'Adi Dassler'], ['Aldi', 'Albrecht-Diskont'], ['H&M', 'Hennes & Mauritz'], ['HP', 'Hewlett-Packard'], ['IBM', 'International Business Machines'],
  ['RTL', 'Radio Télévision Luxembourg'], ['DHL', 'Dalsey, Hillblom und Lynn (die Gründer)'], ['Edeka', 'Einkaufsgenossenschaft der Kolonialwarenhändler'],
  ['MRT', 'Magnetresonanztomographie'], ['EKG', 'Elektrokardiogramm'], ['CT', 'Computertomographie'], ['HIV', 'Humanes Immundefizienz-Virus'],
  ['ADHS', 'Aufmerksamkeitsdefizit-/Hyperaktivitätsstörung'], ['BMI', 'Body-Mass-Index'], ['THC', 'Tetrahydrocannabinol'], ['AKW', 'Atomkraftwerk'],
  ['BWL', 'Betriebswirtschaftslehre'], ['VWL', 'Volkswirtschaftslehre'], ['BAföG', 'Bundesausbildungsförderungsgesetz'], ['BGB', 'Bürgerliches Gesetzbuch'],
  ['StVO', 'Straßenverkehrs-Ordnung'], ['BKA', 'Bundeskriminalamt'], ['BND', 'Bundesnachrichtendienst'], ['THW', 'Technisches Hilfswerk'],
  ['DRK', 'Deutsches Rotes Kreuz'], ['DLRG', 'Deutsche Lebens-Rettungs-Gesellschaft'], ['AOK', 'Allgemeine Ortskrankenkasse'], ['DAX', 'Deutscher Aktienindex'],
  ['EZB', 'Europäische Zentralbank'], ['BIP', 'Bruttoinlandsprodukt'], ['IBAN', 'International Bank Account Number'], ['SEPA', 'Single Euro Payments Area'],
  ['MEZ', 'Mitteleuropäische Zeit'], ['UTC', 'Coordinated Universal Time (koordinierte Weltzeit)'], ['DIN', 'Deutsches Institut für Normung'],
  ['ISBN', 'Internationale Standardbuchnummer'], ['HTML', 'Hypertext Markup Language'], ['URL', 'Uniform Resource Locator'], ['HTTP', 'Hypertext Transfer Protocol'],
  ['VPN', 'Virtual Private Network'], ['HDMI', 'High-Definition Multimedia Interface'], ['RAM', 'Random Access Memory'], ['CPU', 'Central Processing Unit'],
  ['SIM', 'Subscriber Identity Module'], ['NFC', 'Near Field Communication'], ['QR', 'Quick Response'], ['LTE', 'Long Term Evolution'],
  ['GIF', 'Graphics Interchange Format'], ['JPEG', 'Joint Photographic Experts Group'], ['MP3', 'MPEG-1 Audio Layer III'], ['RGB', 'Rot, Grün, Blau'],
  ['TBA', 'To Be Announced'], ['AKA', 'Also Known As'], ['IHK', 'Industrie- und Handelskammer'],
  ['NGO', 'Non-Governmental Organization (Nichtregierungsorganisation)'], ['DSGVO', 'Datenschutz-Grundverordnung'],
  ['EDV', 'Elektronische Datenverarbeitung'], ['PCR', 'Polymerase Chain Reaction (Polymerase-Kettenreaktion)'], ['dpa', 'Deutsche Presse-Agentur'],
  ['GSG 9', 'Grenzschutzgruppe 9'], ['Schufa', 'Schutzgemeinschaft für allgemeine Kreditsicherung'], ['Persil', 'Perborat und Silikat'],
  ['Fiat', 'Fabbrica Italiana Automobili Torino'], ['Seat', 'Sociedad Española de Automóviles de Turismo'],
  ['Rewe', 'Revisionsverband der Westkauf-Genossenschaften'], ['ASMR', 'Autonomous Sensory Meridian Response'],
  ['CEO', 'Chief Executive Officer'], ['HR', 'Human Resources'], ['UNESCO', 'United Nations Educational, Scientific and Cultural Organization'],
  ['UNICEF', 'United Nations International Children’s Emergency Fund'], ['IOC', 'International Olympic Committee'], ['ESA', 'European Space Agency'],
  ['CERN', 'Conseil Européen pour la Recherche Nucléaire'], ['OPEC', 'Organization of the Petroleum Exporting Countries'], ['IWF', 'Internationaler Währungsfonds'],
  ['UdSSR', 'Union der Sozialistischen Sowjetrepubliken'], ['KGB', 'Komitet gossudarstwennoi besopasnosti (Komitee für Staatssicherheit)'],
  ['GEMA', 'Gesellschaft für musikalische Aufführungs- und mechanische Vervielfältigungsrechte'], ['MIT', 'Massachusetts Institute of Technology'],
  ['HBO', 'Home Box Office'], ['NHL', 'National Hockey League'], ['WWE', 'World Wrestling Entertainment'], ['ASCII', 'American Standard Code for Information Interchange'],
  ['CMYK', 'Cyan, Magenta, Yellow, Key (Schwarz)'], ['PVC', 'Polyvinylchlorid'], ['TNT', 'Trinitrotoluol'], ['LSD', 'Lysergsäurediethylamid'],
  ['Laser', 'Light Amplification by Stimulated Emission of Radiation'], ['Radar', 'Radio Detection and Ranging'], ['Modem', 'Modulator-Demodulator'],
  ['Pixel', 'Picture Element'], ['u. A. w. g.', 'Um Antwort wird gebeten'], ['q. e. d.', 'quod erat demonstrandum (was zu beweisen war)'],
  ['e. V.', 'eingetragener Verein'], ['a. D.', 'außer Dienst'], ['i. A.', 'im Auftrag'], ['z. Hd.', 'zu Händen'], ['k. o.', 'knock-out'],
  ['o. B. d. A.', 'ohne Beschränkung der Allgemeinheit']
];

/* ————— Sprichwörter: Anfang | Ende, bekannteste zuerst ————— */
const SPRICHWOERTER = [
  'Wer anderen eine Grube gräbt|fällt selbst hinein', 'Morgenstund hat|Gold im Mund', 'Lügen haben|kurze Beine', 'Übung macht|den Meister',
  'Aller Anfang|ist schwer', 'Ohne Fleiß|kein Preis', 'Wer zuletzt lacht|lacht am besten', 'Reden ist Silber|Schweigen ist Gold',
  'Viele Köche|verderben den Brei', 'Der Apfel fällt nicht|weit vom Stamm', 'Was Hänschen nicht lernt|lernt Hans nimmermehr',
  'Hunde, die bellen|beißen nicht', 'Wo ein Wille ist|ist auch ein Weg', 'Ende gut|alles gut', 'Kommt Zeit|kommt Rat', 'Besser spät|als nie',
  'Wie der Vater|so der Sohn', 'Alte Liebe|rostet nicht', 'Aller guten Dinge|sind drei', 'Der Zweck|heiligt die Mittel', 'Die Hoffnung|stirbt zuletzt',
  'Harte Schale|weicher Kern', 'Wie du mir|so ich dir', 'Unkraut|vergeht nicht', 'Vertrauen ist gut|Kontrolle ist besser', 'Das Leben ist|kein Ponyhof',
  'Geld allein|macht nicht glücklich', 'Andere Mütter haben|auch schöne Söhne', 'Irren|ist menschlich', 'Liebe|macht blind', 'Abwarten und|Tee trinken',
  'Angriff ist|die beste Verteidigung', 'Wissen ist|Macht', 'Der Kunde|ist König', 'Lachen ist|die beste Medizin',
  'Je später der Abend|desto schöner die Gäste', 'Im Krieg und in der Liebe|ist alles erlaubt', 'Man soll aufhören|wenn es am schönsten ist',
  'Man muss die Feste feiern|wie sie fallen', 'Mitgefangen|mitgehangen', 'Was der Bauer nicht kennt|das frisst er nicht', 'Viel hilft|viel',
  'Von nichts|kommt nichts', 'Eigenlob|stinkt', 'Die Zeit heilt|alle Wunden', 'Der Appetit|kommt beim Essen', 'Auf Regen|folgt Sonnenschein',
  'Jeder Topf|findet seinen Deckel',
  'Wer A sagt|muss auch B sagen', 'Andere Länder|andere Sitten', 'Lieber den Spatz in der Hand|als die Taube auf dem Dach', 'Eile mit|Weile',
  'In der Kürze|liegt die Würze', 'Wer nicht wagt|der nicht gewinnt', 'Steter Tropfen|höhlt den Stein', 'Ein Unglück kommt|selten allein',
  'Kleider machen|Leute', 'Liebe geht|durch den Magen', 'Wer im Glashaus sitzt|sollte nicht mit Steinen werfen', 'Den Letzten|beißen die Hunde',
  'Es ist nicht alles Gold|was glänzt', 'Was du heute kannst besorgen|das verschiebe nicht auf morgen', 'Wie man in den Wald hineinruft|so schallt es heraus',
  'Der Klügere|gibt nach', 'Wer rastet|der rostet', 'Geteiltes Leid|ist halbes Leid', 'Der frühe Vogel|fängt den Wurm', 'Hochmut kommt|vor dem Fall',
  'Einem geschenkten Gaul|schaut man nicht ins Maul', 'Wenn zwei sich streiten|freut sich der Dritte', 'Die dümmsten Bauern|haben die dicksten Kartoffeln',
  'Ist die Katze aus dem Haus|tanzen die Mäuse auf dem Tisch', 'Man soll den Tag nicht|vor dem Abend loben', 'Unverhofft|kommt oft', 'Not macht|erfinderisch',
  'Gelegenheit macht|Diebe', 'Wer suchet|der findet', 'Eine Hand|wäscht die andere', 'Neue Besen|kehren gut', 'Stille Wasser|sind tief',
  'Bei Nacht sind|alle Katzen grau', 'Wer einmal lügt, dem glaubt man nicht|und wenn er auch die Wahrheit spricht',
  'Gegen Dummheit|ist kein Kraut gewachsen', 'Nach dem Essen sollst du ruhn|oder tausend Schritte tun', 'Hunger ist|der beste Koch',
  'Kein Rauch|ohne Feuer', 'Keine Rose|ohne Dornen', 'Wo Licht ist|ist auch Schatten', 'Papier|ist geduldig', 'Frisch gewagt|ist halb gewonnen',
  'Guter Rat|ist teuer', 'Blut ist|dicker als Wasser', 'Strafe|muss sein', 'Ehrlich|währt am längsten', 'Früh übt sich|wer ein Meister werden will',
  'Es wird nichts so heiß gegessen|wie es gekocht wird', 'Kinder und Betrunkene|sagen immer die Wahrheit', 'Trautes Heim|Glück allein',
  'Eine Schwalbe|macht noch keinen Sommer', 'Reisende|soll man nicht aufhalten', 'Was du nicht willst, das man dir tu|das füg auch keinem andern zu',
  'Der Fisch stinkt|vom Kopf her', 'Lieber ein Ende mit Schrecken|als ein Schrecken ohne Ende', 'Im Wein|liegt die Wahrheit',
  'Gebranntes Kind|scheut das Feuer', 'Schlafende Hunde|soll man nicht wecken', 'Wer austeilt|muss auch einstecken können',
  'Geteilte Freude|ist doppelte Freude',
  'Wer schön sein will|muss leiden', 'Wer nicht hören will|muss fühlen', 'Rom wurde auch nicht|an einem Tag erbaut', 'Alle Wege|führen nach Rom',
  'Der Ton|macht die Musik', 'Es ist noch kein Meister|vom Himmel gefallen', 'Morgen, morgen, nur nicht heute|sagen alle faulen Leute',
  'Was ich nicht weiß|macht mich nicht heiß', 'Pech im Spiel|Glück in der Liebe', 'Scherben|bringen Glück', 'Ein blindes Huhn|findet auch mal ein Korn',
  'Gleich und Gleich|gesellt sich gern', 'Wer zuerst kommt|mahlt zuerst', 'Jeder ist|seines Glückes Schmied', 'Was lange währt|wird endlich gut',
  'Probieren|geht über Studieren', 'Zeit ist|Geld', 'Erst die Arbeit|dann das Vergnügen', 'Aus den Augen|aus dem Sinn', 'Das Auge|isst mit',
  'Wer die Wahl hat|hat die Qual', 'Ein Bild sagt|mehr als tausend Worte', 'Der Weg ist|das Ziel', 'Man lernt nie|aus', 'Was sich liebt|das neckt sich',
  'Ordnung ist|das halbe Leben', 'Doppelt genäht|hält besser', 'Gut Ding|will Weile haben', 'Vorsicht ist|die Mutter der Porzellankiste',
  'Ausnahmen|bestätigen die Regel', 'Einmal ist|keinmal', 'Aufgeschoben|ist nicht aufgehoben', 'Wo gehobelt wird|da fallen Späne',
  'Lange Rede|kurzer Sinn', 'Kleinvieh|macht auch Mist', 'Mühsam|ernährt sich das Eichhörnchen', 'Man soll den Teufel nicht|an die Wand malen',
  'Totgesagte|leben länger', 'Der Teufel|steckt im Detail', 'Schadenfreude|ist die schönste Freude', 'Hinterher ist man|immer klüger',
  'Kindermund|tut Wahrheit kund', 'Selbst ist|der Mann', 'Kleine Geschenke|erhalten die Freundschaft', 'Dummheit und Stolz|wachsen auf einem Holz',
  'Wer Wind sät|wird Sturm ernten', 'Der Krug geht so lange zum Brunnen|bis er bricht', 'Spare in der Zeit|so hast du in der Not',
  'Müßiggang ist|aller Laster Anfang', 'Geben ist seliger|denn Nehmen', 'Jeder kehre|vor seiner eigenen Tür', 'Das Hemd ist mir näher|als der Rock',
  'Der Prophet gilt nichts|im eigenen Land', 'Wes das Herz voll ist|des geht der Mund über', 'Mit den Wölfen|muss man heulen',
  'Den Seinen|gibt’s der Herr im Schlaf', 'Wo man singt, da lass dich ruhig nieder|böse Menschen haben keine Lieder',
  'Quäle nie ein Tier zum Scherz|denn es fühlt wie du den Schmerz', 'Eigener Herd|ist Goldes wert', 'Nobel|geht die Welt zugrunde',
  'Kräht der Hahn auf dem Mist, ändert sich das Wetter|oder es bleibt, wie es ist', 'Gottes Mühlen|mahlen langsam',
  'Was dem einen sin Uhl|is dem andern sin Nachtigall',
  'Lehrjahre|sind keine Herrenjahre', 'Viele Hunde|sind des Hasen Tod', 'Getroffene Hunde|bellen', 'Wer den Pfennig nicht ehrt|ist des Talers nicht wert',
  'Handwerk hat|goldenen Boden', 'Schuster|bleib bei deinen Leisten', 'Die Axt im Haus|erspart den Zimmermann', 'Der Mensch denkt|Gott lenkt',
  'Gegensätze|ziehen sich an', 'Allzu viel|ist ungesund', 'Wer nichts wird|wird Wirt', 'Durch Schaden|wird man klug', 'In der Not|frisst der Teufel Fliegen',
  'Das Glück ist|mit den Tüchtigen', 'Not kennt|kein Gebot', 'Trau, schau|wem', 'Die Ratten|verlassen das sinkende Schiff', 'Wer hoch steigt|fällt tief',
  'Mit Speck|fängt man Mäuse', 'Viel Feind|viel Ehr', 'Undank ist|der Welten Lohn', 'Ein gutes Gewissen|ist ein sanftes Ruhekissen',
  'Wes Brot ich ess|des Lied ich sing', 'Wer sich in Gefahr begibt|kommt darin um', 'Auf einem Bein|kann man nicht stehen', 'Gut gekaut|ist halb verdaut',
  'Wer gut schmiert|der gut fährt', 'Bescheidenheit ist eine Zier|doch weiter kommt man ohne ihr', 'Ein Esel schimpft den anderen|Langohr',
  'Wer den Schaden hat|braucht für den Spott nicht zu sorgen', 'Dem Glücklichen|schlägt keine Stunde'
].map(s => s.split('|'));

/* ————— Zahlenreihen: je Stufe ein paar Bauarten, alle zufällig ————— */
const reihe = (n, start, schritt) => Array.from({ length: n }, (_, i) => start + i * schritt);
const ZAHLENREIHEN = [
  [() => { const f = zufall(2, 3), s = f === 2 ? zufall(3, 12) : zufall(1, 4); return Array.from({ length: 6 }, (_, i) => s * f ** i); },
   () => { const s = zufall(1, 9); return Array.from({ length: 6 }, (_, i) => (s + i) ** 2); },
   () => reihe(6, zufall(130, 250), -zufall(12, 19))],
  [() => { const a = zufall(3, 9), b = zufall(1, a - 1); let x = zufall(5, 30); return Array.from({ length: 7 }, (_, i) => i ? (x += i % 2 ? a : -b) : x); },
   () => { let x = zufall(1, 10), d = zufall(1, 3); return Array.from({ length: 6 }, (_, i) => i ? (x += d * i) : x); }],
  [() => { let x = zufall(1, 12); return Array.from({ length: 6 }, (_, i) => i ? (x = x * 2 + 1) : x); },
   () => { let x = zufall(2, 9), d = zufall(1, 4), dd = zufall(1, 3); return Array.from({ length: 6 }, (_, i) => i ? (x += d + dd * (i - 1)) : x); }],
  [() => { const r = [zufall(1, 6), zufall(1, 6)]; while (r.length < 7) r.push(r.at(-1) + r.at(-2)); return r; },
   () => { const a = zufall(2, 9), b = zufall(50, 90); return Array.from({ length: 8 }, (_, i) => i % 2 ? b - (i >> 1) * 3 : a + (i >> 1) * a); }],
  [() => { const s = zufall(1, 6); return Array.from({ length: 6 }, (_, i) => (s + i) ** 3); },
   () => { let x = zufall(3, 6), f = zufall(2, 3), k = zufall(1, 2); return Array.from({ length: 6 }, (_, i) => i ? (x = x * f - k) : x); }],
  [() => { const p = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61], s = zufall(0, 10); return p.slice(s, s + 6); },
   () => { let x = zufall(1, 4); return Array.from({ length: 6 }, (_, i) => i ? (x = x * (i + 1)) : x); },
   () => { const s = zufall(1, 7); return Array.from({ length: 6 }, (_, i) => (s + i) ** 2 + (s + i)); }],
  [() => { let x = zufall(2, 6), k = zufall(1, 5); return Array.from({ length: 7 }, (_, i) => i ? (x = i % 2 ? x * 2 : x + k) : x); }, // abwechselnd mal 2 und plus k
   () => { let x = zufall(1, 20); return Array.from({ length: 6 }, (_, i) => i ? (x += i * i) : x); }], // Abstände sind Quadratzahlen
  [() => { const r = [zufall(1, 4), zufall(1, 4), zufall(1, 4)]; while (r.length < 7) r.push(r.at(-1) + r.at(-2) + r.at(-3)); return r; },
   () => { const s = zufall(1, 5), k = zufall(1, 3); return Array.from({ length: 6 }, (_, i) => (s + i) ** 3 - k); }]
];

/* ————— Fragen aus fragen.json (gleiche Datei wie „Der Dümmste fliegt“) ————— */
let fragenDB = null;
const holeFragen = () => fragenDB ??= holeJSON('fragen.json').catch(e => { fragenDB = null; throw e; });
// Je Stufe: 0 = einfach, 1 = mittel, 2 = schwer; 1,2 heißt mittel, aber jede fünfte Frage schwer
const QUIZ_STUFEN = [0, .4, 1, 1.2, 1.4, 1.7, 2, 2];
const QUIZ_AUFFUELLEN = { einfach: 'mittel', mittel: 'schwer', schwer: 'mittel' }; // falls eine Stufe zu wenig Fragen hat
// themen: Themen aus fragen.json, die diese Kategorie zusammenfasst; info: wofür sie steht (Erklärung im Setup)
function quizKategorie(id, themen, name, emoji, info) {
  return {
    id, name, emoji, extra: true, quiz: true, erklaerung: `Wissensfragen aus „Der Dümmste fliegt“: ${info}.`,
    async frage(stufe, nimm) {
      const db = (await holeFragen()).fragen;
      const s = ['einfach', 'mittel', 'schwer'][ganz(wert(QUIZ_STUFEN, stufe))];
      let pool = db[s].filter(f => themen.includes(f.t));
      if (pool.length < MIN_FRAGEN) pool = pool.concat(db[QUIZ_AUFFUELLEN[s]].filter(f => themen.includes(f.t)));
      const f = nimm(pool);
      return { q: f.q, a: f.a };
    }
  };
}
/* ————— Serien (TVmaze-Nummer, Name, Szenenbilder), bekannteste zuerst. Bilder gesichtet: ohne Titel, Schrift und Verwechslungsgefahr ————— */
const SERIEN = [
  [83, 'Die Simpsons', '489/1223230 42/107163 69/173429 69/173090 69/173034 69/172992 69/172932 69/172871 33/83938 172/431071 367/918314 548/1372226'],
  [713, 'SpongeBob Schwammkopf', '533/1333274 510/1277273 518/1297165 529/1323952 531/1328587 538/1347252 589/1474479 207/518664 207/518661 207/518644 265/663330'],
  [66, 'The Big Bang Theory', '4/12460 4/12362 4/12484 4/12339 4/12295 4/12499 4/12116 8/22442 43/109341 96/241037 142/356979 180/450967'],
  [82, 'Game of Thrones', '478/1195107 478/1195102 478/1195123 478/1195038 478/1195044 478/1195072 478/1195079 478/1195085 56/142372 61/153044 123/307677'],
  [169, 'Breaking Bad', '405/1012683 405/1012709 405/1012714 405/1012720 405/1012736 405/1012741 405/1012751 405/1012756 405/1012761 405/1012777 405/1012782 405/1012787'],
  [431, 'Friends', '23/59027 23/59132 45/114557 45/114598 45/114643 46/115065 154/386755 156/391290 159/398878 193/484427 195/489975 197/492527'],
  [171, 'How I Met Your Mother', '374/935733 95/238855 96/240332 97/243659 98/245194 98/246018 98/247085 99/248998 100/250723'],
  [2993, 'Stranger Things', '342/855787 342/855794 342/855799 399/998472 204/510100 204/510103 410/1025650 410/1026087 414/1036275 600/1501460 605/1513119'],
  [43687, 'Squid Game', '357/894856 357/894858 357/894860 357/894862 357/894864 549/1372948 549/1372949 549/1372951 549/1372953 576/1440318 576/1440322'],
  [27436, 'Haus des Geldes', '442/1105760 442/1105764 442/1105767 142/355018 205/513921 205/513925 249/624324 249/624328 353/884766'],
  [1719, 'Mr. Bean', '302/756280 302/756284 302/756285 302/756287 302/756288 302/756289 302/756291 302/756292'],
  [53647, 'Wednesday', '433/1082584 433/1082586 433/1082587 433/1082588 433/1082589 581/1453678 581/1453680 585/1464969 585/1464971'],
  [130, 'Two and a Half Men', '204/510486 204/510741 204/510790 204/510819 204/510872 204/510894 207/518015 207/518037 207/518342 5/14057'],
  [73, 'The Walking Dead', '1/3430 9/24246 51/127564 102/255064 148/371804 185/462807 244/610831 349/872701 424/1061208'],
  [590, 'Pokémon', '25/63958 31/79703 188/472175 248/621296 248/622386 249/623804 249/624266 249/624404'],
  [112, 'South Park', '75/188946 75/188921 75/188894 75/188657 58/146775 75/188549 75/188524 75/188149 36/91091 174/437057'],
  [84, 'Family Guy', '89/224061 89/224121 89/224181 89/224288 89/224332 89/224494 10/26852 187/468544 296/742122 571/1427946'],
  [118, 'Dr. House', '601/1504959 57/144589 57/144604 57/144656 57/144670 57/144685 601/1504922 601/1504936'],
  [67, 'Grey’s Anatomy', '15/39254 15/39134 15/39079 15/38943 46/116076 128/321390 455/1139649 596/1492114'],
  [335, 'Sherlock', '432/1082205 432/1082206 234/587221 234/587220 234/587219 234/587218 234/587217 234/587215 234/587213'],
  [541, 'Prison Break', '51/129055 51/129070 51/129079 51/129103 51/129110 51/129123 51/129130 51/129137 566/1417287'],
  [123, 'Lost', '67/168647 67/169634 72/180556 72/180600 72/180610 72/180620 72/180725 72/180735 72/180745'],
  [568, 'Malcolm mittendrin', '197/493044 197/493056 197/493070 197/493357 197/493371 197/493438 197/493461 328/821861'],
  [552, 'King of Queens', '235/588932 236/591749 236/591774 236/592070 236/592100 236/592119 297/743304 236/592171 236/592192 236/592209'],
  [532, 'Scrubs – Die Anfänger', '167/418823 193/483918 193/484291 193/484865 193/484882 193/484920 194/485148 194/485162'],
  [538, 'Futurama', '478/1195030 478/1195143 477/1193977 478/1195420 478/1195481 478/1195497 478/1195530 478/1195639 473/1183164 537/1343814 637/1593008'],
  [2103, 'Dragon Ball Z', '569/1422609 569/1422585 569/1422633 569/1422904 569/1422972 569/1423077 569/1423775 569/1423740 569/1423408 569/1423464 574/1435556 574/1435897'],
  [1505, 'One Piece', '293/734144 293/734399 293/734404 293/734421 293/734789 293/734838'],
  [495, 'Naruto', '407/1019360 476/1190890 477/1193257 478/1196600 480/1201628 482/1207047 484/1210559 485/1214785 486/1216317 487/1217938'],
  [848, 'ALF', '549/1373774 590/1475102 121/303335 310/775208 310/775216 310/775222 310/776057 121/303500 121/303722 121/303730'],
  [1251, 'Full House', '188/470775 188/470796 188/470812 188/470853 188/470869 188/470932 188/470996'],
  [526, 'The Office', '51/127912 194/486433 194/486873 194/486891 194/486908 194/486928 194/486944 194/486961 195/487692 195/488766 195/488784'],
  [29, 'Vikings', '363/907717 44/111367 44/111374 45/112972 49/123323 96/241720 141/353094 229/574381 238/597193 291/728252'],
  [269, 'Peaky Blinders', '399/999233 399/999236 399/999239 399/999242 399/999246 399/999249 399/999252 399/999265 399/999261 398/996942 401/1004124'],
  [17861, 'Dark', '408/1020107 408/1020109 408/1020112 408/1020115 408/1020117 408/1020122 408/1020124 263/657781 263/657783 263/657785 263/657787'],
  [216, 'Rick and Morty', '15/37915 15/37923 68/171026 125/314281 354/887285 484/1211100 568/1422042 631/1578426'],
  [582, 'Der Prinz von Bel-Air', '523/1307813 523/1307816 523/1307819 523/1307821 523/1307824 523/1307827 523/1307830 523/1307833 523/1307837 523/1307839 523/1307848'],
  [161, 'Dexter', '566/1415814 197/494672 197/494680 566/1415788 566/1415792 197/494071 197/494080 566/1415803 566/1415820 566/1415824 566/1415839'],
  [550, 'Desperate Housewives', '216/541158 216/541192 217/542656 217/542671 216/542197 216/542209 216/542492 217/542507 217/542640 217/542673'],
  [430, 'Akte X', '37/94274 42/106837 141/352878 62/155091 71/178169 71/178429 71/178535'],
  [466, 'Columbo', '513/1282999 350/877186 342/857435 345/864605 346/866007 350/877186 352/882024 354/887192'],
  [427, 'Buffy – Im Bann der Dämonen', '392/981357 392/981611 392/981632 14/37364 14/37376 14/37399 392/981896'],
  [506, 'Charmed – Zauberhafte Hexen', '181/452991 181/453543 181/453565 182/455185 198/495368 198/495396 198/495432'],
  [525, 'Gilmore Girls', '87/217574 87/217607 87/217674 306/766126 306/766139 306/766153 306/766179'],
  [172, 'Suits', '418/1046847 418/1046912 72/181059 42/106354 73/182761 154/385510 168/421031 208/520497'],
  [1070, 'Baywatch', '310/777135 310/777153 310/777178 310/777199 310/777218 310/777238 310/777279'],
  [38963, 'The Mandalorian', '222/556622 230/575424 232/580313 280/701346 283/708359 285/713639 289/723954 449/1124532 454/1135762 455/1138682 456/1141378'],
  [46562, 'The Last of Us', '442/1106184 451/1128834 567/1417701 567/1417702 568/1420124 569/1423340'],
  [28276, 'The Witcher', '384/960695 384/960697 466/1167096 466/1167099 470/1176138 595/1488335 595/1488338 595/1488340'],
  [15299, 'The Boys', '206/515781 206/515901 271/678566 272/681739 411/1027564 413/1034375 523/1308399 527/1319934 621/1554162 624/1562375'],
  [44778, 'House of the Dragon', '420/1050933 421/1054698 423/1058596 425/1064476 427/1069380 527/1318505 529/1323520 630/1577018 632/1582428 634/1587129'],
  [42966, 'Bridgerton', '290/726547 290/726550 401/1003172 401/1003175 401/1003177 519/1298700 523/1308395 523/1308397 610/1527492 615/1538846 615/1538848'],
  [1859, 'Lucifer', '551/1379615 551/1379643 551/1379656 551/1379664 551/1379672 269/672683'],
  [5262, 'Riverdale', '361/904754 361/904743 361/904732 361/904708 361/904695 361/904681 379/949066 409/1022628 456/1142020'],
  [567, 'Gossip Girl', '180/451830 180/451840 180/451850 180/451875 180/451914 180/451924 180/451968 180/451978 180/451988 180/452016 180/452026 180/452050'],
  [63, 'Vampire Diaries', '25/63810 26/65417 31/78099 35/89208 37/92858 83/208428 83/208408 7/19694 93/234771'],
  [676, 'Sex and the City', '122/306761 122/306747 122/306826 122/306903 122/307226 122/307338 122/307449 123/307724 123/308853 123/309022'],
  [1119, 'Die Nanny', '237/592598 237/592678 237/592702 237/592728 237/592740 237/592752 237/592765 237/592777 237/592797'],
  [80, 'Modern Family', '551/1379687 551/1379707 551/1379728 551/1379748 551/1379770 551/1379791 551/1379813 551/1379857 551/1379877 551/1379893 551/1379905'],
  [49, 'Brooklyn Nine-Nine', '406/1015863 406/1015889 406/1015918 406/1015932 406/1015954 406/1015960 188/470166 242/606740 350/875540'],
  [41469, 'Demon Slayer', '539/1347582 539/1347648 539/1348225 539/1348315 539/1348596 539/1348765 539/1349079 539/1349545 540/1350898 523/1309662'],
  [919, 'Attack on Titan', '543/1357583 543/1357836 104/262363 114/285044 543/1359137 543/1359579 543/1359840 298/746022 545/1362642'],
  [672, 'Phineas und Ferb', '307/769879 307/769953 307/769971 307/769990 308/770008 308/770027'],
  [777, 'Hannah Montana', '317/792718 317/792726 317/792734 317/792742 317/792767 317/792784 317/792792 317/792800 317/792807'],
  [5557, 'Miraculous', '215/538633 215/538645 215/538657 367/918598 413/1033196 413/1033204 413/1033215 413/1033866 413/1033876 413/1033889'],
  [710, 'Micky Maus Wunderhaus', '316/792471 316/792481 316/792491 317/792501 317/792512 317/792522 317/792542 317/792553 317/792563 317/792573 317/792583'],
  [555, 'Avatar – Der Herr der Elemente', '574/1435708 199/499720 199/499768 200/501210 200/501249 200/502467 200/502486 201/502906'],
  [5476, 'Sailor Moon', '291/728747 291/728763 291/728873 291/729198 291/729215 334/836741 334/836758 246/617040 247/617562 247/617582 247/617603 247/617621'],
  [544, 'Hör mal, wer da hämmert', '81/203470 343/858405 83/208475 78/195441 91/229820 77/193245 78/196154 79/198581 80/200147'],
  [499, 'Eine schrecklich nette Familie', '87/219719 91/228554 118/295272 118/295295 129/323850 132/330063'],
  [821, 'MacGyver', '495/1239518 495/1239530 495/1239541 495/1239553 495/1239565 495/1239576 495/1239588 495/1239600 495/1239613 495/1239626'],
  [1058, 'Das A-Team', '59/149146 59/149152 59/149177 440/1100752 59/149958 59/149962 59/149966'],
  [491, 'Star Trek – Das nächste Jahrhundert', '496/1242175 496/1242190 496/1242205 496/1242252 496/1242313 496/1242329 496/1242344'],
  [210, 'Doctor Who', '14/36844 122/306267 141/354650 14/36753 14/36735 114/285038 244/610380'],
  [2705, 'Narcos', '16/41473 16/41475 16/41478 73/182778 73/182784 126/317072 126/315938 132/330755 126/317021'],
  [170, 'Orange Is the New Black', '554/1385287 554/1385295 554/1385302 554/1385318 554/1385325 554/1385333 554/1385341 554/1385347 554/1385356 206/515729 206/515737'],
  [3594, 'The Crown', '283/708012 283/708020 224/561071 224/561076 283/708001 283/708006 435/1089972 487/1217558'],
  [618, 'Better Call Saul', '399/998489 399/998506 399/998512 399/998517 170/426447 252/631632 409/1022730 417/1044637'],
  [527, 'Die Sopranos', '201/504285 201/504294 201/504299 201/504307 201/504316 201/504327 201/504334 201/504341 201/504348 201/504357 201/504364 201/504371'],
  [41632, 'Emily in Paris', '276/690389 276/690393 385/964058 385/964062 436/1090471 531/1328751 535/1337988 535/1337992 604/1510333'],
  [28826, 'Euphoria', '388/972301 388/972303 388/972306 388/972309 392/980425 395/988190 397/992622 623/1557575 623/1557573 624/1561202'],
  [36795, 'Sex Education', '179/449175 179/449177 236/590715 236/590717 357/894840 357/894843 357/894845 477/1194398 477/1194401 477/1194403'],
  [37854, 'Élite', '401/1003657 210/525631 210/525637 330/825819 330/825824 403/1009119 434/1085283 482/1205241 528/1322244'],
  [26856, 'You – Du wirst mich lieben', '375/938937 233/582520 233/582528 366/916880 366/916885 446/1115465 451/1128161 565/1413183 565/1413187'],
  [7194, 'Tote Mädchen lügen nicht', '401/1003894 401/1003898 401/1003905 401/1003909 208/521961 208/521965 208/521969 260/650472 260/650476'],
  [177, 'Pretty Little Liars', '71/179286 71/179302 71/179317 71/179411 565/1414911 565/1414925 565/1414947 565/1414958 565/1414989 566/1415002'],
  [40, 'Death Note', '535/1338373 535/1338616 535/1339308 535/1339555 536/1341932 537/1342661 537/1342681 537/1342938 537/1342979 537/1343139'],
  [55138, 'Arcane', '373/933222 373/933224 375/938099 375/938101 376/941882 376/941884 543/1357689 543/1357691 544/1360445 544/1360447 545/1362773 545/1362776'],
  [41428, 'Das Damengambit', '279/698826 279/698828 279/698829 279/698830'],
  [30960, 'Cobra Kai', '421/1053858 421/1053864 421/1053869 291/728906 291/728911 387/968531 421/1053836 421/1053842 527/1319885 543/1359887 555/1389389'],
  [30770, 'Chernobyl', '194/485593 195/487666 196/491554 197/492747 198/496912'],
  [25245, 'Babylon Berlin', '173/434168 401/1004897 173/434175 173/434179 401/1004907 401/1004911 401/1004915 425/1063815 428/1071075 640/1602365'],
  [28240, '4 Blocks', '144/361945 144/361947 144/361950 190/475526 190/475527 190/475530 223/559423 227/568939 229/572896 231/578562'],
  [39319, 'How to Sell Drugs Online (Fast)', '200/500029 200/500031 200/500033 467/1168649 344/860134 344/860137 344/860141 562/1407472 562/1407474 562/1407476'],
  [63973, 'Maxton Hall', '518/1295741 518/1295743 518/1295744 518/1295745 596/1492082 596/1492083 596/1492084 599/1499040 600/1502024 656/1642158 658/1645784 658/1645785'],
  [19, 'Supernatural', '5/12877 44/110631 229/574740 88/220731 144/361498'],
  [576, 'CSI: Miami', '41/104047 41/104008 41/104039 41/104049 41/104059 41/104120'],
  [60, 'Navy CIS', '130/325488 74/187207 74/186721 99/248842 179/448858 300/750297 452/1130046 601/1504000'],
  [81, 'Criminal Minds', '14/35579 260/650671 14/35560 14/35528 79/199611 142/356877 238/596902 572/1430738'],
  [65, 'Bones – Die Knochenjägerin', '13/34108 13/34093 13/34081 13/33993 13/33968 13/33790 25/63200 93/232637'],
  [543, 'Monk', '423/1058658 424/1062129 558/1396475 569/1424602 590/1475810 603/1507592 610/1527453 627/1569213 635/1588960 646/1615463'],
  [68, 'Castle', '13/34582 8/22471 10/26370 11/29105 52/130929 13/33818 13/34744 5/13639 51/128573 52/130890'],
  [116, 'The Mentalist', '182/455512 182/456264 182/456739 183/457633 183/458138 183/459437 184/460225 184/462089 189/473946 190/475156 190/477245 192/481009'],
  [396, 'Willkommen in Gravity Falls', '551/1379086 551/1379090 15/37881 551/1379100 551/1379104 551/1379112 551/1379124 551/1379117 551/1379120 551/1379122'],
  [215, 'American Dad', '86/216273 86/216990 86/216946 9/23495 88/222315 186/466305 261/652519 346/866813 461/1153713 558/1395814'],
  [48450, 'Jujutsu Kaisen', '288/721556 542/1356172 290/727177 318/797103 318/797119 487/1218800 487/1218805 497/1242986 611/1527643 617/1543860'],
  [776, 'O.C., California', '300/750361 300/750860 300/750867 302/757081 302/757089 302/757097'],
  [818, 'Beverly Hills, 90210', '403/1007937 403/1007960 403/1008017 403/1008041 403/1008064 403/1008089 403/1008113 403/1008138 403/1008200 403/1008215 403/1008251 403/1008277'],
  [251, 'Downton Abbey', '14/36970 14/36974 14/36978 14/36982 14/36997 14/36990 14/36986 14/36966 14/36962 24/61473 465/1162695'],
  [49041, 'Fallout', '513/1283686 513/1283688 513/1283693 513/1283689 513/1283691 603/1509910 607/1517749 608/1521153 610/1527093 612/1530063'],
  [41007, 'Loki', '327/817543 329/823863 332/831232 334/836858 339/849919 480/1202264 483/1208748 484/1212376'],
  [41748, 'WandaVision', '293/732523 293/732526 293/734670 294/736835 295/738949 296/741091 297/743268 298/745654 298/747449'],
  [956, 'Magnum', '27/69842 27/69897 27/69933 27/69948 27/69991 28/70004'],
  [27848, 'Yellowstone', '163/409689 204/512059 207/518944 262/655878 266/666022 269/674031 379/947675 386/965296 431/1078783 439/1097531 546/1365480']
].map(([id, name, bilder]) => [id, name, bilder.split(' ')]);

/* ————— Logos (Kurzname bei Simple Icons, Name), bekannteste zuerst. Nur Zeichen, auf denen der Name nicht steht ————— */
// Version fest, damit sich Zeichen nicht unbemerkt ändern oder verschwinden
const LOGO_BILD = 'https://cdn.jsdelivr.net/npm/simple-icons@16.41.0/icons/';
const LOGOS = [
  ['apple', 'Apple'], ['mcdonalds', 'McDonald’s'], ['whatsapp', 'WhatsApp'], ['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'],
  ['spotify', 'Spotify'], ['facebook', 'Facebook'], ['nike', 'Nike'], ['adidas', 'Adidas'], ['puma', 'Puma'], ['netflix', 'Netflix'],
  ['google', 'Google'], ['snapchat', 'Snapchat'], ['audi', 'Audi'], ['ferrari', 'Ferrari'], ['starbucks', 'Starbucks'], ['playstation', 'PlayStation'],
  ['twitch', 'Twitch'], ['redbull', 'Red Bull'], ['tesla', 'Tesla'], ['lamborghini', 'Lamborghini'], ['shell', 'Shell'],
  ['googlechrome', 'Google Chrome'], ['android', 'Android'], ['lufthansa', 'Lufthansa'], ['deutschepost', 'Deutsche Post'], ['sparkasse', 'Sparkasse'],
  ['deutschetelekom', 'Telekom'], ['pinterest', 'Pinterest'], ['paypal', 'PayPal'], ['vodafone', 'Vodafone'], ['zalando', 'Zalando'],
  ['airbnb', 'Airbnb'], ['mitsubishi', 'Mitsubishi'], ['renault', 'Renault'], ['opel', 'Opel'], ['toyota', 'Toyota'], ['reddit', 'Reddit'],
  ['discord', 'Discord'], ['telegram', 'Telegram'], ['firefoxbrowser', 'Firefox'], ['safari', 'Safari'], ['bluetooth', 'Bluetooth'],
  ['tinder', 'Tinder'], ['wikipedia', 'Wikipedia'], ['jordan', 'Air Jordan'], ['prosieben', 'ProSieben'], ['daserste', 'Das Erste (ARD)'],
  ['steam', 'Steam'], ['mastercard', 'Mastercard'], ['kaufland', 'Kaufland'], ['googlemaps', 'Google Maps'], ['gmail', 'Gmail'],
  ['googledrive', 'Google Drive'], ['googleplay', 'Google Play'], ['appstore', 'App Store'], ['applemusic', 'Apple Music'], ['bitcoin', 'Bitcoin'],
  ['duolingo', 'Duolingo'], ['messenger', 'Facebook Messenger'], ['citroen', 'Citroën'], ['mazda', 'Mazda'], ['hyundai', 'Hyundai'], ['honda', 'Honda'],
  ['skoda', 'Škoda'], ['seat', 'Seat'], ['suzuki', 'Suzuki'], ['sat1', 'Sat.1'], ['fortnite', 'Fortnite'], ['linux', 'Linux'],
  ['deutschebank', 'Deutsche Bank'], ['underarmour', 'Under Armour'], ['huawei', 'Huawei'], ['shazam', 'Shazam'], ['tripadvisor', 'Tripadvisor'],
  ['klarna', 'Klarna'], ['threads', 'Threads'], ['roblox', 'Roblox'], ['leagueoflegends', 'League of Legends'], ['maserati', 'Maserati'],
  ['bentley', 'Bentley'], ['rollsroyce', 'Rolls-Royce'], ['chevrolet', 'Chevrolet'], ['bugatti', 'Bugatti'], ['dacia', 'Dacia'], ['subaru', 'Subaru'],
  ['smart', 'Smart'], ['commerzbank', 'Commerzbank'], ['reebok', 'Reebok'], ['newbalance', 'New Balance'], ['nvidia', 'Nvidia'],
  ['rockstargames', 'Rockstar Games'], ['ubisoft', 'Ubisoft'], ['beatsbydre', 'Beats'], ['kleinanzeigen', 'Kleinanzeigen'], ['trivago', 'Trivago'],
  ['youtubemusic', 'YouTube Music'], ['github', 'GitHub'], ['wordpress', 'WordPress'], ['signal', 'Signal'], ['soundcloud', 'SoundCloud'],
  ['vlcmediaplayer', 'VLC Media Player'], ['bosch', 'Bosch'], ['premierleague', 'Premier League'], ['nba', 'NBA'], ['hellofresh', 'HelloFresh'],
  ['vinted', 'Vinted'], ['ethereum', 'Ethereum'], ['dropbox', 'Dropbox'], ['meta', 'Meta'], ['paramountplus', 'Paramount+'], ['tui', 'TUI'],
  ['ryanair', 'Ryanair'], ['turkishairlines', 'Turkish Airlines'], ['tacobell', 'Taco Bell'], ['cadillac', 'Cadillac'], ['sega', 'Sega'],
  ['motorola', 'Motorola'], ['opera', 'Opera'], ['googlephotos', 'Google Photos'], ['googleearth', 'Google Earth'], ['evernote', 'Evernote'],
  ['trello', 'Trello'], ['audible', 'Audible'], ['deezer', 'Deezer'], ['crunchyroll', 'Crunchyroll'], ['valorant', 'Valorant'],
  ['counterstrike', 'Counter-Strike'], ['unity', 'Unity'], ['blender', 'Blender'], ['python', 'Python'], ['strava', 'Strava'], ['komoot', 'Komoot'],
  ['xing', 'Xing'], ['onlyfans', 'OnlyFans'], ['dpd', 'DPD'], ['hermes', 'Hermes'], ['justeat', 'Lieferando (Just Eat)'], ['deliveroo', 'Deliveroo'],
  ['tumblr', 'Tumblr'], ['figma', 'Figma'], ['spacex', 'SpaceX'], ['startrek', 'Star Trek'], ['atari', 'Atari'], ['claude', 'Claude'],
  ['googlegemini', 'Google Gemini'], ['bluesky', 'Bluesky'], ['quora', 'Quora'], ['shopify', 'Shopify'], ['etsy', 'Etsy'], ['razer', 'Razer'],
  ['corsair', 'Corsair'], ['msi', 'MSI'], ['battledotnet', 'Battle.net'], ['riotgames', 'Riot Games'], ['squareenix', 'Square Enix'],
  ['dota2', 'Dota 2'], ['googleassistant', 'Google Assistant'], ['teamviewer', 'TeamViewer'], ['bookingdotcom', 'Booking.com'],
  ['polestar', 'Polestar'], ['infiniti', 'Infiniti'], ['acura', 'Acura'], ['lucid', 'Lucid'], ['lada', 'Lada'], ['tata', 'Tata'], ['scania', 'Scania'],
  ['johndeere', 'John Deere'], ['hsbc', 'HSBC'], ['airfrance', 'Air France'], ['britishairways', 'British Airways'], ['qatarairways', 'Qatar Airways'],
  ['expedia', 'Expedia'], ['boeing', 'Boeing'], ['worldhealthorganization', 'Weltgesundheitsorganisation (WHO)'], ['atandt', 'AT&T'],
  ['patreon', 'Patreon'], ['kickstarter', 'Kickstarter'], ['vimeo', 'Vimeo'], ['letterboxd', 'Letterboxd'], ['goodreads', 'Goodreads'],
  ['alibabadotcom', 'Alibaba'], ['unilever', 'Unilever'], ['nordvpn', 'NordVPN'], ['1password', '1Password'], ['bitwarden', 'Bitwarden'],
  ['norton', 'Norton'], ['avast', 'Avast'], ['thunderbird', 'Thunderbird'], ['html5', 'HTML5'], ['fandom', 'Fandom'], ['lastdotfm', 'Last.fm'],
  ['genius', 'Genius'], ['bandcamp', 'Bandcamp'], ['pandora', 'Pandora'], ['stadia', 'Stadia'], ['oculus', 'Oculus'], ['marriott', 'Marriott'],
  ['viber', 'Viber'], ['wechat', 'WeChat'], ['icq', 'ICQ'], ['sinaweibo', 'Sina Weibo'], ['mastodon', 'Mastodon'], ['wattpad', 'Wattpad'],
  ['internetarchive', 'Internet Archive'], ['react', 'React'], ['swift', 'Swift'], ['redhat', 'Red Hat'], ['mailchimp', 'Mailchimp'],
  ['gitlab', 'GitLab'], ['stackoverflow', 'Stack Overflow'], ['raspberrypi', 'Raspberry Pi'], ['arduino', 'Arduino'], ['docker', 'Docker'],
  ['unrealengine', 'Unreal Engine'], ['obsstudio', 'OBS Studio'], ['duckduckgo', 'DuckDuckGo'], ['torbrowser', 'Tor Browser'], ['brave', 'Brave'],
  ['ubuntu', 'Ubuntu'], ['perplexity', 'Perplexity'], ['mistralai', 'Mistral AI'], ['anthropic', 'Anthropic'], ['fitbit', 'Fitbit'],
  ['dailymotion', 'Dailymotion'], ['giphy', 'Giphy'], ['mcafee', 'McAfee'], ['dogecoin', 'Dogecoin'], ['revolut', 'Revolut'], ['tidal', 'Tidal'],
  ['notion', 'Notion']
];

/* ————— Geschwärzt: Anfang eines Wikipedia-Artikels, der gesuchte Name ist unkenntlich ————— */
// Je Art: Artikeltitel oder „Titel|Antwort“, bekannteste zuerst. Dazu kommen Personen, Tiere und Orte von oben.
const DINGE = {
  'ein Essen oder Getränk': 'Pizza;Currywurst;Döner_Kebab;Sushi;Schokolade;Ketchup;Nutella;Coca-Cola;Kaffee;Bier;Honig;Käse;Popcorn;Kartoffel;Dessertbanane|Banane;Ananas;Brezel;Kaugummi;Lakritz;Sauerkraut;Weißwurst;Marzipan;Speiseeis;Croissant;Avocado;Kokosnuss;Tofu;Gummibär;Erdnussbutter;Glühwein;Champagner;Tomate;Knoblauch;Zuckerwatte;Hamburger;Pommes_frites;Lasagne',
  'ein Gegenstand': 'Fahrrad;Regenschirm;Zahnbürste;Kühlschrank;Toilettenpapier;Gitarre;Klavier;Smartphone;Hubschrauber;U-Boot;Heißluftballon;Kondom;Zauberwürfel;Brille;Mikrowellenherd;Jeans;Bikini;Krawatte;Gummistiefel;Rollstuhl;Fallschirm;Trampolin;Schlagzeug;Bumerang;Hängematte;Achterbahn;Ampel;Spiegel;Gartenzwerg;Teddybär;Lippenstift;Büroklammer;Skateboard',
  'etwas aus Natur oder Weltall': 'Regenbogen;Vulkan;Sonne;Mars_(Planet);Schwarzes_Loch;Erdbeben;Tsunami;Dinosaurier;Polarlicht;Diamant;Gold;Fliegenpilz;Bambus;Saturn_(Planet);Tyrannosaurus;Blitz;Schnee;Stalaktit;Lawine',
  'ein Film oder eine Serie': 'Titanic_(1997);Star_Wars;Der_König_der_Löwen_(1994);Die_Simpsons;SpongeBob_Schwammkopf;Game_of_Thrones;Breaking_Bad;Tatort_(Fernsehreihe);Der_weiße_Hai;Jurassic_Park;Findet_Nemo;Matrix_(Film);Forrest_Gump;Stranger_Things;Squid_Game;Kevin_–_Allein_zu_Haus;Avatar_–_Aufbruch_nach_Pandora;Shrek_–_Der_tollkühne_Held;Dirty_Dancing;Haus_des_Geldes;Friends;Die_Sendung_mit_der_Maus;Wetten,_dass..?;Wer_wird_Millionär?;Ich_bin_ein_Star_–_Holt_mich_hier_raus!',
  'ein Spiel': 'Minecraft;Tetris;Fortnite;Monopoly;Schach;Skat;Poker;Mensch_ärgere_Dich_nicht;Uno_(Kartenspiel);Pac-Man;Grand_Theft_Auto_V;Scrabble;Die_Siedler_von_Catan;Angry_Birds;Jenga;Bingo;Twister_(Spiel);Pokémon_Go;Roulette;Darts',
  'eine Marke oder ein Unternehmen': 'Lego;Barbie;Playmobil;Ikea;Google;YouTube;Netflix;McDonald’s;Adidas;Nike_(Unternehmen);Apple;Instagram;TikTok;WhatsApp;Wikipedia;Amazon;Volkswagen;Haribo;Aldi;Deutsche_Bahn;Lufthansa;Red_Bull;Nintendo;Disney;Porsche;Ferrari;Tupperware;ADAC;Bild_(Zeitung)',
  'etwas aus dem Sport': 'Fußball;Basketball;Tischtennis;Golf_(Sport);Boxen;Formel_1;Olympische_Spiele;FC_Bayern_München;Borussia_Dortmund;Tennis;Judo;Eishockey;Biathlon;Sumō;Volleyball;Marathonlauf;Bobsport;Rugby;Tour_de_France',
  'ein Fest oder Brauch': 'Weihnachten;Ostern;Halloween;Silvester;Oktoberfest;Valentinstag;Geburtstag;Weihnachtsbaum;Adventskalender;Aprilscherz;Muttertag;Maibaum',
  'ein Land oder eine Stadt': 'Frankreich;Italien;Schweiz;Österreich;Japan;Ägypten;Brasilien;Australien;Island;Vatikanstadt;Berlin;Paris;London;New_York_City;Rom;Hamburg;München;Köln;Wien;Venedig;Las_Vegas;Dubai;Tokio;Griechenland;Spanien;Türkei;Norwegen;Indien;Mallorca',
  'eine Figur aus Film, Buch oder Märchen': 'Harry_Potter;Batman;Spider-Man;Superman;Micky_Maus;Donald_Duck;Asterix;Pippi_Langstrumpf;Sherlock_Holmes;James_Bond;Weihnachtsmann;Osterhase;Rotkäppchen;Schneewittchen;Hänsel_und_Gretel;Aschenputtel;Rapunzel;Frau_Holle;Robin_Hood;Pinocchio;Winnie_Puuh;Bibi_Blocksberg;Godzilla;Zorro;Die_Schlümpfe;Yeti;Vampir;Einhorn;Super_Mario;Pikachu',
  'etwas aus der Geschichte': 'Berliner_Mauer;Titanic_(Schiff);Wikinger;Ritter;Gladiator;Mondlandung;Mumie;Guillotine;Dampflokomotive;Trabant_601;Concorde;Steinzeit;Pest',
  'etwas rund um Mensch und Beruf': 'Herz;Gehirn;Zahn;Feuerwehr;Raumfahrer|Astronaut;Schluckauf;Schnarchen;Hebamme;Schornsteinfeger;Muskelkater;Sonnenbrand;Blinddarm;Schlafwandeln;Bauchnabel'
};
// Artikelanfänge, mit denen man nicht draufkommt („ist ein deutscher Komiker“)
const SCHWARZ_OHNE = 'Kim_Kardashian Mario_Barth Ryan_Reynolds Dagi_Bee Kurt_Krömer The_Weeknd Adam_Sandler Michael_Mittermeier Oliver_Pocher Elton_(Moderator) Kai_Pflaume Felix_Lobrecht Shirin_David Wincent_Weiss Weißstorch Siebenpunkt-Marienkäfer Grüner_Leguan Nacktnasenwombat Philippinen-Koboldmaki Karibik-Manati Helmkasuar Gemeiner_Regenwurm Gewöhnliches_Stachelschwein Gelbhaubenkakadu Deutsche_Wespe Spanische_Treppe Strokkur'.split(' ');
const GESCHWAERZT = [
  ...Object.entries(DINGE).map(([art, l]) => l.split(';').map(e => [...e.split('|'), art])),
  LEUTE.map(t => [t, 'eine Person']), TIERE.map(e => [...[].concat(e), 'ein Tier']), ORTE.map(e => [...[].concat(e), 'ein Bauwerk oder Naturwunder'])
].flatMap(l => l.map((e, i) => ({ titel: e[0], art: e.at(-1), name: (e[2] ? e[1] : e[0].replace(/ ?_?\(.*\)$/, '')).replace(/_/g, ' '), rang: i / l.length })))
  .filter(e => !SCHWARZ_OHNE.includes(e.titel)).sort((a, b) => a.rang - b.rang).map(({ rang, ...e }) => e);
const SCHWARZ_MAX = 380; // Zeichen, danach ist am nächsten Satzende Schluss
const glatt = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/th/g, 't');
// Schwärzt alle Wörter aus Titel, Antwort und den fett gedruckten Namen im Artikel, auch gebeugt und in Zusammensetzungen.
function schwaerzen(html, titel, name) {
  const klar = h => h.replace(/<(style|sup|math)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/[\u00ad\u200b]/g, '');
  const namen = [titel.replace(/_/g, ' ').replace(/ \(.*\)$/, ''), name.replace(/ \(.*\)$/, ''), ...[...html.matchAll(/<b>([\s\S]*?)<\/b>/g)].map(m => klar(m[1]))];
  const egal = /^(der|die|das|dem|den|des|ein|eine|und|oder|von|vom|zu|zum|zur|im|in|am|an|auf|aus|mit|the|and|of|for|la|le|el|de|da|du|bei|nach|deutsche[rs]?|grosse[rs]?|kleine[rs]?|gemeine[rs]?|europaische[rs]?|stadt|land|republik)$/;
  const staemme = [...new Set(namen.join(' ').split(/[^\p{L}\p{N}]+/u).map(glatt).filter(w => w.length > 1 && !egal.test(w))
    .map(w => w.length > 5 ? w.replace(/(en|er|es|e|n|s)$/, '') : w.length > 4 ? w.replace(/[ens]$/, '') : w))];
  let text = klar(html).replace(/\s+/g, ' ').trim();
  for (let vor; vor !== text;) { vor = text; text = text.replace(/\s*(\([^()]*\)|\[[^[\]]*\])/g, ''); } // Klammern: Aussprache, Lebensdaten, fremde Namen
  text = text.replace(/[\p{L}\p{N}]+/gu, w => { const g = glatt(w); return staemme.some(s => s.length > 3 ? g.includes(s) : g === s || g === s + 's') ? '█████' : w; })
    .replace(/█████(?:[-–’'.!?&]*\s?█████)+/g, '█████').replace(/\s+([,.;:])/g, '$1');
  // Satzenden, aber nicht hinter Zahlen („am 3. Mai“) und Abkürzungen („z. B.“, „ca.“)
  const enden = [...text.matchAll(/(?<=[\p{Ll}█“")]{3})[.!?](?=\s+[\p{Lu}„█]|$)/gu)].map(m => m.index + 1);
  const ende = enden.filter(i => i <= SCHWARZ_MAX).at(-1);
  return ende > 90 ? text.slice(0, ende) : text.length > SCHWARZ_MAX ? text.slice(0, SCHWARZ_MAX).replace(/\s+\S*$/, '') + ' …' : text;
}

/* ————— Bekannte Ereignisse (kurz, ohne Jahreszahl im Text), bekannteste zuerst ————— */
const EREIGNISSE = [
  'Mauerfall in Berlin|1989', 'Deutsche Wiedervereinigung|1990', 'Erste Mondlandung|1969', 'Anschläge auf das World Trade Center|2001',
  'Untergang der Titanic|1912', 'Erster Corona-Lockdown in Deutschland|2020', 'Euro-Bargeld kommt|2002', 'Das erste iPhone wird vorgestellt|2007',
  'Deutschland wird in Brasilien Weltmeister|2014', 'Sommermärchen: Fußball-WM in Deutschland|2006', 'Russland greift die ganze Ukraine an|2022',
  'Queen Elizabeth II. stirbt|2022', 'Ende des Zweiten Weltkriegs|1945', 'Beginn des Zweiten Weltkriegs|1939', 'Beginn des Ersten Weltkriegs|1914',
  'Bau der Berliner Mauer|1961', 'Angela Merkel wird Kanzlerin|2005', 'Barack Obama wird zum US-Präsidenten gewählt|2008',
  'Donald Trump wird zum ersten Mal US-Präsident gewählt|2016', 'Michael Jackson stirbt|2009', 'Prinzessin Diana stirbt|1997',
  'Kevin – Allein zu Haus kommt in den USA ins Kino|1990', 'Jurassic Park kommt ins Kino|1993', 'Findet Nemo kommt ins Kino|2003',
  'Conchita Wurst gewinnt den ESC|2014', 'Flutkatastrophe im Ahrtal|2021', 'Sturm auf das Kapitol in Washington|2021',
  'Das 9-Euro-Ticket gilt einen Sommer lang|2022', 'Barbie und Oppenheimer starten am selben Tag im Kino|2023', 'Squid Game startet auf Netflix|2021',
  'Stranger Things startet auf Netflix|2016', 'Argentinien wird mit Messi Weltmeister|2022', 'Die PlayStation 5 erscheint|2020',
  'Das erste iPad erscheint|2010', 'Twitter heißt jetzt X|2023', 'Erste Folge „Wer wird Millionär?“ in Deutschland|1999',
  'Erste Staffel „Germany’s Next Topmodel“|2006', 'Erstes Dschungelcamp im deutschen Fernsehen|2004', 'Shrek kommt ins Kino|2001',
  '„Der Schuh des Manitu“ kommt ins Kino|2001', 'Der erste „Fack ju Göhte“-Film kommt ins Kino|2013', 'Olympische Sommerspiele in Paris|2024',
  'Das Deutschlandticket startet|2023',
  'Kolumbus erreicht Amerika|1492', 'Brexit-Abstimmung in Großbritannien|2016', 'Reaktorunglück von Tschernobyl|1986',
  'Reaktorunglück von Fukushima|2011', 'ChatGPT wird veröffentlicht|2022', 'Facebook wird gegründet|2004', 'YouTube geht online|2005',
  'Der erste Harry-Potter-Band erscheint|1997', 'Der erste Harry-Potter-Film kommt ins Kino|2001', 'Pokémon Go erscheint|2016',
  'Die Nintendo Switch erscheint|2017', 'Fortnite Battle Royale erscheint|2017', 'GTA V erscheint|2013', 'Minecraft erscheint in der Vollversion|2011',
  'Lena gewinnt den ESC|2010', 'WhatsApp startet|2009', 'Instagram startet|2010', 'Google wird gegründet|1998', 'Fußball-WM in Katar|2022',
  'Heim-EM in Deutschland, Leverkusen ungeschlagen Meister|2024', 'Olaf Scholz wird Bundeskanzler|2021', 'Friedrich Merz wird Bundeskanzler|2025',
  'Joe Biden wird zum US-Präsidenten gewählt|2020', 'Notre-Dame in Paris brennt|2019', 'Steve Jobs stirbt|2011', 'Prinz William heiratet Kate|2011',
  'Harry und Meghan heiraten|2018', 'Charles III. wird gekrönt|2023', 'Die letzten deutschen Atomkraftwerke gehen vom Netz|2023',
  'Gangnam Style wird ein Welthit|2012', 'Despacito erscheint|2017', 'Bayern holt zum ersten Mal das Triple|2013', 'Tsunami im Indischen Ozean|2004',
  'Ermordung von John F. Kennedy|1963', 'Erster Star-Wars-Film kommt ins Kino|1977', 'Titanic (der Film) kommt ins Kino|1997',
  'Der König der Löwen kommt ins Kino|1994', 'Avatar kommt ins Kino|2009', 'Die Eiskönigin kommt ins Kino|2013', 'Toy Story kommt ins Kino|1995',
  'Gründung der Bundesrepublik|1949', 'Sturm auf die Bastille|1789', 'Unabhängigkeitserklärung der USA|1776', 'Luther veröffentlicht seine 95 Thesen|1517',
  'Die ersten Pokémon-Spiele erscheinen|1996', 'Die erste PlayStation erscheint|1994', 'Der Game Boy erscheint|1989', 'Super Mario Bros. erscheint|1985',
  'Die Wii erscheint|2006', 'Die erste Xbox erscheint|2001', 'Pac-Man erscheint|1980', 'Wikipedia geht online|2001', 'Amazon wird gegründet|1994',
  'Der erste „Herr der Ringe“-Film kommt ins Kino|2001', 'Matrix kommt ins Kino|1999', 'Forrest Gump kommt ins Kino|1994',
  'Die erste Folge „Game of Thrones“ läuft|2011', 'Die letzte Folge „Game of Thrones“ läuft|2019', 'Erste Folge „Friends“ in den USA|1994',
  'Erste Folge „Gute Zeiten, schlechte Zeiten“|1992', 'Snapchat startet|2011', 'Aus Musical.ly wird TikTok|2018', 'Die PlayStation 2 erscheint|2000',
  'Das Nintendo DS erscheint|2004', 'World of Warcraft erscheint|2004', 'GTA San Andreas erscheint|2004',
  'Spanien wird zum ersten Mal Fußball-Weltmeister|2010', 'Frankreich wird zum ersten Mal Fußball-Weltmeister|1998',
  'Deutschland wird in England Fußball-Europameister|1996', 'Deutschland verliert das WM-Finale gegen Brasilien|2002',
  'Griechenland wird überraschend Fußball-Europameister|2004', 'Olympische Sommerspiele in London mit Bolt und James Bond|2012',
  'Olympische Sommerspiele in Rio de Janeiro|2016', 'Die deutschen Basketballer werden Weltmeister|2023',
  'Dirk Nowitzki wird mit Dallas NBA-Meister|2011', 'Sebastian Vettel wird zum ersten Mal Formel-1-Weltmeister|2010', 'Amy Winehouse stirbt|2011',
  'Whitney Houston stirbt|2012', 'Avicii stirbt|2018', 'Karl Lagerfeld stirbt|2019', 'Franz Beckenbauer stirbt|2024', 'Tina Turner stirbt|2023',
  'Germanwings-Absturz in den französischen Alpen|2015', 'Flug MH370 verschwindet|2014', 'Die Costa Concordia läuft auf Grund|2012',
  'Vulkan Eyjafjallajökull legt den Flugverkehr lahm|2010', 'Die „Ever Given“ blockiert den Suezkanal|2021', 'Loveparade-Unglück in Duisburg|2010',
  'Der VW-Abgasskandal fliegt auf|2015', '„Wir schaffen das“: Angela Merkels berühmter Satz|2015', 'Cannabis wird in Deutschland teilweise legal|2024',
  'Papst Leo XIV. wird gewählt|2025',
  'Apple wird gegründet|1976', 'Microsoft wird gegründet|1975', 'Twitter startet|2006', 'Spotify startet|2008', 'Netflix startet in Deutschland|2014',
  'Die erste SMS wird verschickt|1992', 'Bitcoin startet|2009', 'Finanzkrise: Lehman Brothers geht pleite|2008', 'Wir sind Papst: Benedikt XVI. gewählt|2005',
  'Papst Franziskus wird gewählt|2013', 'Elvis Presley stirbt|1977', 'John Lennon wird erschossen|1980', 'Die Beatles trennen sich|1970',
  'Woodstock-Festival|1969', 'Queen spielt bei Live Aid|1985', 'Kurt Cobain stirbt|1994', 'ABBA gewinnt den ESC mit Waterloo|1974',
  'Nicole gewinnt den ESC mit „Ein bisschen Frieden“|1982', 'Erste Folge von „Wetten, dass..?“|1981', 'Erste Staffel „Big Brother“ in Deutschland|2000',
  'Erste Staffel „Deutschland sucht den Superstar“|2002', 'Erste Folge der Simpsons|1989', 'Erster James-Bond-Film im Kino|1962',
  'Michael Schumacher wird zum ersten Mal Weltmeister|1994', 'Michael Schumachers Skiunfall|2013', 'Usain Bolt läuft 100 m in 9,58 Sekunden|2009',
  'Boris Becker gewinnt mit 17 Wimbledon|1985', 'Wunder von Bern: Deutschland erstmals Weltmeister|1954', 'Deutschland wird in Italien Weltmeister|1990',
  'Olympia-Attentat von München|1972', 'Olympische Sommerspiele in Peking|2008', 'Leicester City wird englischer Meister|2016',
  'Juri Gagarin fliegt als erster Mensch ins All|1961', 'Nelson Mandela kommt frei|1990', 'Nelson Mandela wird Präsident Südafrikas|1994',
  'Ende der Sowjetunion|1991', 'Osama bin Laden wird getötet|2011', 'Beginn des Irakkriegs|2003', 'Greta Thunberg beginnt ihren Schulstreik|2018',
  'Mindestlohn in Deutschland eingeführt|2015', 'Ehe für alle in Deutschland|2017', 'Der Flughafen BER eröffnet|2020', 'Die Elbphilharmonie eröffnet|2017',
  'Der Burj Khalifa eröffnet|2010', 'Der Eurotunnel unter dem Ärmelkanal eröffnet|1994', 'Der Eiffelturm wird eröffnet|1889',
  'Napoleon verliert bei Waterloo|1815', 'Erstes Foto eines Schwarzen Lochs|2019', 'Rover Curiosity landet auf dem Mars|2012', 'Klonschaf Dolly wird geboren|1996',
  'Explosion der Raumfähre Challenger|1986', 'Erste Herztransplantation|1967', 'Martin Luther King: „I have a dream“|1963', 'Martin Luther King wird ermordet|1968',
  'Kubakrise|1962', 'Atombombe auf Hiroshima|1945', 'Hitler wird Reichskanzler|1933', 'Börsencrash in New York, Weltwirtschaftskrise|1929',
  'Willy Brandts Kniefall in Warschau|1970', 'Helmut Kohl wird Bundeskanzler|1982', 'Gerhard Schröder wird Bundeskanzler|1998', 'Gründung der DDR|1949',
  'Volksaufstand in der DDR|1953', 'Berliner Luftbrücke beginnt|1948', 'Die D-Mark wird eingeführt|1948', 'Autofreie Sonntage wegen der Ölkrise|1973',
  'Fünfstellige Postleitzahlen kommen|1993', 'Die Wehrpflicht wird ausgesetzt|2011', 'Frauen wählen in Deutschland zum ersten Mal|1919',
  'Papst Johannes Paul II. stirbt|2005', 'Der Gletschermann „Ötzi“ wird gefunden|1991', 'Das Wrack der Titanic wird entdeckt|1985',
  'Der Zauberwürfel wird erfunden|1974', 'Eine Concorde stürzt bei Paris ab|2000', 'ICE-Unglück von Eschede|1998', 'Geiseldrama von Gladbeck|1988',
  'Mathias Rust landet auf dem Roten Platz in Moskau|1987', 'Pluto ist kein Planet mehr|2006', 'Kroatien führt den Euro ein|2023',
  'Ende des Ersten Weltkriegs|1918', 'Höhepunkt der Hyperinflation|1923', 'Novemberpogrome gegen Juden|1938', 'Gründung der Vereinten Nationen|1945',
  'Indien wird unabhängig|1947', 'Gründung Israels|1948', 'Fall von Saigon, Ende des Vietnamkriegs|1975', 'Apollo 13 muss umkehren|1970',
  'Erster Disney-Langfilm: Schneewittchen|1937', 'Micky Maus hat ihren ersten Auftritt|1928', 'Erste Tagesschau|1952', 'Erster Tatort|1970',
  'Erste „Sendung mit der Maus“|1971', 'Tetris wird erfunden|1984', 'Der LEGO-Stein wird patentiert|1958', 'Die erste Barbie kommt auf den Markt|1959',
  'Haribo erfindet die Gummibärchen|1922', 'Coca-Cola wird erfunden|1886', 'Carl Benz meldet sein Auto zum Patent an|1886', 'Erster Motorflug der Brüder Wright|1903',
  'Absturz des Zeppelins Hindenburg|1937', 'Die Golden Gate Bridge eröffnet|1937', 'Das Opernhaus in Sydney eröffnet|1973', 'Die Freiheitsstatue wird eingeweiht|1886',
  'Der Kölner Dom wird fertig|1880', 'Untergang der Lusitania|1915', 'Erste Olympische Spiele der Neuzeit in Athen|1896', 'Erste Fußball-WM in Uruguay|1930',
  'Erstbesteigung des Mount Everest|1953', 'Amundsen erreicht den Südpol|1911', 'Lindbergh fliegt allein über den Atlantik|1927', 'Penicillin wird entdeckt|1928',
  'Röntgen entdeckt die Röntgenstrahlen|1895', 'Bell meldet das Telefon zum Patent an|1876', 'Einstein veröffentlicht die Relativitätstheorie|1905',
  'Darwin veröffentlicht seine Evolutionstheorie|1859', 'Elizabeth II. wird gekrönt|1953', 'Erdbeben zerstört San Francisco|1906', 'Großer Brand von London|1666',
  'Gründung des Deutschen Kaiserreichs|1871', 'Oktoberrevolution in Russland|1917', 'Ende des amerikanischen Bürgerkriegs|1865', 'Römische Verträge: Gründung der EWG|1957',
  'Sputnik, der erste Satellit|1957', 'Ende des Dreißigjährigen Kriegs|1648', 'Fall von Konstantinopel|1453', 'Karl der Große wird zum Kaiser gekrönt|800',
  'Der Vesuv verschüttet Pompeji|79'
].map(e => { const [text, jahr] = e.split('|'); return { text, year: +jahr }; });
const ZUERST_ABSTAND = [[40, 1e4], [20, 60], [12, 30], [7, 15], [4, 9], [2, 5], [1, 3], [1, 2]]; // Jahre zwischen beiden, je Stufe
const NAH = TIERE.map(wikiEintrag).flatMap((t, i) => ORTE[i] ? [t, ORTE[i]] : [t]); // Tiere und Orte abwechselnd

const JAHR_TOLERANZ = [5, 4, 3, 3, 2, 2, 1, 1];
const SCHAETZ_PROZENT = [25, 22, 18, 15, 12, 10, 7, 5];

/* ————— Kategorien ————— */

const KATEGORIEN = [
  {
    id: 'pokemon', name: 'Wer ist das Pokémon?', emoji: '⚡',
    async frage(stufe, nimm, schwer) {
      const id = nimm(fenster(POKEMON, stufe, schwer));
      const d = await holeJSON(`https://pokeapi.co/api/v2/pokemon-species/${id}`);
      return {
        q: 'Wer ist das Pokémon?',
        a: d.names.find(n => n.language.name === 'de')?.name || d.name,
        bild: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
        silhouette: true, info: `Pokédex Nr. ${id}`
      };
    }
  },
  listenKategorie('flaggen', 'Flaggen', '🏳️', LAENDER, ([code, land]) =>
    ({ q: 'Welches Land hat diese Flagge?', a: land, bild: `https://flagcdn.com/w640/${code}.png`, karte: landKarte(code) })),
  listenKategorie('umrisse', 'Länder-Umrisse', '🗺️', LAENDER.filter(l => !OHNE_UMRISS.includes(l[0])), ([code, land]) =>
    ({ q: 'Welches Land hat diese Form?', a: land, bild: `https://raw.githubusercontent.com/djaiss/mapsicon/master/all/${code}/512.png`, silhouette: true, karte: landKarte(code) })),
  // Andersrum nur, wenn der Stadtname das Land nicht verrät (Mexiko-Stadt, Andorra la Vella …)
  listenKategorie('hauptstaedte', 'Hauptstädte', '🏙️', LAENDER.filter(l => !STADTSTAATEN.includes(l[0])), ([code, land, stadt, info]) =>
    ({ ...Math.random() < .5 && !stadt.includes(land.split(' ')[0])
      ? { q: `${stadt} ist die Hauptstadt von welchem Land?`, a: land, info }
      : { q: `Wie heißt die Hauptstadt von ${land}?`, a: stadt, info }, karte: landKarte(code, true) })),
  { ...listenKategorie('songs', 'Hör mal!', '🎧', SONGS, async suche => {
    const p = new URLSearchParams({ term: suche, entity: 'song', country: 'DE', limit: '10' });
    const klein = t => t.toLowerCase().replace(/[^a-z0-9äöüß]/g, '');
    const titel = r => r.trackName.replace(/\s*[([].*?[)\]]/g, '');
    const treffer = (await holeJSON(`https://itunes.apple.com/search?${p}`)).results
      .filter(r => r.previewUrl && klein(suche).includes(klein(titel(r))));
    // Originale vor Live-, Instrumental-, Karaoke- und Remix-Fassungen
    const s = treffer.find(r => !/live|instrumental|karaoke|remix|acoustic|mix\b|version/i.test(r.trackName + r.collectionName)) || treffer[0];
    if (!s) throw new Error(`Kein Song gefunden: ${suche}`);
    return {
      q: 'Wie heißt der Song und von wem ist er?', sub: 'Titel oder Interpret reicht nicht, beides muss stimmen.',
      a: `${s.trackName.replace(/\s*[([].*?[)\]]/g, '')} – ${s.artistName}`, info: s.trackName, audio: s.previewUrl,
      loesungsbild: s.artworkUrl100?.replace('100x100', '600x600')
    };
  }), timer: 0 }, // kein Timer: der GM spielt den Ausschnitt so lange ab, wie er will
  listenKategorie('leute', 'Wer ist das?', '🕵️', LEUTE, async titel => {
    const d = await holeJSON(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titel)}`);
    const bild = passend(d.originalimage, d.thumbnail?.source, 960);
    if (!bild) throw new Error(`Kein Bild bei ${titel}`);
    return { q: 'Wer ist das?', a: d.title, bild, info: d.description };
  }),
  listenKategorie('emoji', 'Emoji-Rätsel', '🍿', EMOJIS, ([emojis, titel]) => ({ q: emojis, a: titel, sub: 'Film, Serie, Show, Spiel oder Märchen' })),
  listenKategorie('buchstaben', 'Buchstabensalat', '🔤', WOERTER, wort => {
    let salat;
    do salat = [...wort].sort(() => Math.random() - .5).join(''); while (salat === wort);
    return { q: salat.split('').join(' '), a: wort, sub: 'Welches Wort steckt dahinter? (AE = Ä, OE = Ö, UE = Ü, SS = ß)' };
  }),
  {
    id: 'wetter', name: 'Wetterfrosch (live)', emoji: '🌡️',
    async frage(stufe, nimm) {
      const grad = Math.round(wert(WETTER_TOLERANZ, stufe) * 2) / 2; // auf halbe Grad
      const [stadt, lat, lon] = nimm(STAEDTE);
      const d = await holeJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&timezone=auto`);
      return {
        q: `Wie warm ist es gerade in ${stadt}?`, sub: `Zählt, wenn höchstens ${zahlDE(grad)} °C daneben.`,
        a: `${zahlDE(d.current.temperature_2m)} °C`, info: `Ortszeit ${d.current.time.slice(11)} · Quelle: Open-Meteo`
      };
    }
  },
  {
    id: 'jahr', name: 'Welches Jahr?', emoji: '📅',
    async frage(stufe, nimm, schwer) {
      const toleranz = Math.round(wert(JAHR_TOLERANZ, stufe));
      const e = nimm(fenster(EREIGNISSE, stufe, schwer));
      return {
        q: e.text, sub: `In welchem Jahr war das? Zählt, wenn höchstens ${jahre(toleranz)} daneben.`,
        a: String(e.year), info: `Richtig von ${e.year - toleranz} bis ${e.year + toleranz}`
      };
    }
  },
  {
    id: 'kopfrechnen', name: 'Kopfrechnen', emoji: '🧮', timer: 15,
    async frage(stufe) {
      // Ohne Zahlen, die geschenkt sind: Vielfache von 5 und 11
      const krumm = (von, bis) => { let n; do n = zufall(von, bis); while (n % 5 === 0 || n % 11 === 0); return n; };
      const mal = (a, b) => [`${a} × ${b}`, a * b];
      const malMinus = (a, b, c) => [`${a} × ${b} − ${c}`, a * b - c];
      const aufgaben = [
        () => { let a, b; do { a = krumm(120, 480); b = krumm(120, 299); } while (a % 10 + b % 10 < 11); return [`${a} + ${b}`, a + b]; }, // immer mit Übertrag
        () => { const a = krumm(34, 89), b = krumm(6, 9); return Math.random() < .5 ? mal(a, b) : [`${a * b} : ${b}`, a]; },
        () => malMinus(krumm(34, 89), krumm(6, 9), krumm(47, 189)),
        () => mal(krumm(16, 29), krumm(16, 29)),
        () => mal(krumm(23, 49), krumm(16, 34)),
        () => malMinus(krumm(23, 49), krumm(17, 39), krumm(120, 380)),
        () => mal(krumm(36, 79), krumm(23, 49)),
        () => malMinus(krumm(36, 79), krumm(23, 49), krumm(120, 780))
      ];
      const [rechnung, ergebnis] = aufgaben[ganz(stufe) - 1]();
      return { q: `${rechnung} = ?`, a: zahlDE(ergebnis), sub: 'Ohne Taschenrechner!' };
    }
  },
  {
    id: 'zuerst', name: 'Was war zuerst?', emoji: '⏳', joker: false,
    async frage(stufe, nimm, schwer) {
      const [min, max] = ZUERST_ABSTAND[ganz(stufe) - 1];
      const ev = EREIGNISSE.slice(0, schwer ? 100 + stufe * 12 : 110); // oben bekannte, im Schwer-Modus auch ältere Sachen
      const paare = ev.flatMap(a => ev.filter(b => b.year - a.year >= min && b.year - a.year <= max).map(b => [a, b]));
      const [frueh, spaet] = nimm(paare);
      const aZuerst = Math.random() < .5, [a, b] = aZuerst ? [frueh, spaet] : [spaet, frueh];
      return {
        q: `Was war zuerst?\nA: ${a.text}\nB: ${b.text}`,
        a: `${aZuerst ? 'A' : 'B'} (${frueh.year}), ${aZuerst ? 'B' : 'A'} erst ${spaet.year}`
      };
    }
  },
  listenKategorie('tiere', 'Welches Tier?', '🦒', TIERE.map(wikiEintrag), async ([titel, name]) =>
    ({ q: 'Welches Tier ist das?', a: name, bild: await wikiBild(titel) })),
  listenKategorie('hunde', 'Hunderassen', '🐕', HUNDE, async ([rasse, name]) =>
    ({ q: 'Welche Hunderasse ist das?', a: name, bild: (await holeJSON(`https://dog.ceo/api/breed/${rasse}/images/random`)).message })),
  listenKategorie('orte', 'Wo ist das?', '🗽', ORTE, async ([titel, name]) =>
    ({ q: 'Was ist das?', sub: 'Der Name reicht.', a: name, bild: await wikiBild(titel) })),
  listenKategorie('nah', 'Ganz nah dran', '🔍', NAH, async ([titel, name], stufe) => {
    const { gross: bild, klein } = await wikiBilder(titel), zoom = wert([4, 5, 6, 7, 8, 9, 10, 12], stufe);
    const o = await guteStelle(klein, zoom).catch(() => undefined); // klappt das nicht, wählt abraeumen.html zufällig
    return { q: 'Was ist das?', sub: 'Ein Tier oder ein berühmter Ort, ganz nah herangezoomt.', a: name, bild, zoom, o };
  }),
  // Wie „Ganz nah dran“, aber das Bild zoomt langsam heraus und alle Teams dürfen: wer zuerst buzzert oder reinruft
  { ...listenKategorie('zoomduell', 'Zoom-Duell', '🔎', NAH, async ([titel, name], stufe) => {
    const { gross: bild, klein } = await wikiBilder(titel), zoom = wert([8, 10, 12, 14, 16, 18, 20, 24], stufe);
    const o = await guteStelle(klein, zoom).catch(() => undefined);
    return { q: 'Was ist das?', sub: 'Das Bild zoomt heraus. Wer es zuerst erkennt, buzzert oder ruft rein.', a: name, bild, zoom, o };
  }), duell: true, timer: 0, joker: false },
  listenKategorie('spiele', 'Videospiele', '🎮', VIDEOSPIELE, ([app, name, bilder]) =>
    ({ q: 'Aus welchem Videospiel ist dieses Bild?', a: name, bild: `${STEAM_BILD}${app}/${bilder[zufall(0, bilder.length - 1)]}` })),
  listenKategorie('serien', 'Welche Serie?', '📺', SERIEN, ([id, name, bilder]) =>
    ({ q: 'Aus welcher Serie ist dieses Bild?', a: name, bild: `https://static.tvmaze.com/uploads/images/original_untouched/${bilder[zufall(0, bilder.length - 1)]}.jpg`,
      quelle: [['Bild über TVmaze', `https://www.tvmaze.com/shows/${id}`], ['Datenbank: CC BY-SA 4.0', CC_BY_SA], ['Bildrechte: Sender bzw. Studio']] }), .65),
  listenKategorie('logos', 'Logos', '🔖', LOGOS, ([kurz, name]) =>
    ({ q: 'Wessen Logo ist das?', a: name, bild: `${LOGO_BILD}${kurz}.svg`,
      quelle: [['Logo: Simple Icons', 'https://simpleicons.org'], ...(kurz === 'android' ? [['Android-Roboter: Google', 'https://developer.android.com/distribute/marketing-tools/brand-guidelines'], ['CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/deed.de']] : []), ['Marke gehört dem Inhaber, keine Verbindung']] })),
  listenKategorie('geschwaerzt', 'Geschwärzt', '⬛', GESCHWAERZT, async ({ titel, name, art }) => {
    const p = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, redirects: 1, prop: 'extracts', exintro: 1, origin: '*', titles: titel });
    const d = (await holeJSON(`https://de.wikipedia.org/w/api.php?${p}`)).query?.pages?.[0];
    const text = d?.extract && schwaerzen(d.extract, d.title, name);
    if (!text || text.replace(/█/g, '').length < 60) throw new Error(`Kein brauchbarer Text bei ${titel}`);
    return { q: text, sub: `Wer oder was ist hier geschwärzt? Gesucht: ${art}.`, a: name, quelle: wikiQuelle(d.title, 'gekürzt und geschwärzt') };
  }),
  listenKategorie('sprachen', 'Welche Sprache?', '🗣️', SPRACHEN, async ([code, sprache]) => {
    // Zufälliger Artikel; Klammern fliegen raus, da stehen oft Aussprache und Übersetzungen
    for (let i = 0; i < 4; i++) {
      const d = await holeJSON(`https://${code}.wikipedia.org/api/rest_v1/page/random/summary`);
      const text = (d.extract || '').replace(/\s*[([（][^)\]）]*[)\]）]/g, '').replace(/\s+/g, ' ').trim();
      if (d.type !== 'standard' || text.length < 60) continue;
      const max = /\s/.test(text.slice(0, 60)) ? 180 : 70; // Schriften ohne Leerzeichen sind dichter
      return { q: text.length > max ? text.slice(0, max).replace(/\s+\S*$/, '') + ' …' : text, sub: 'Welche Sprache ist das?', a: sprache, info: d.title, quelle: wikiQuelle(d.title, 'gekürzt', code) };
    }
    throw new Error(`Kein passender Text auf ${code}.wikipedia.org`);
  }),
  listenKategorie('kennzeichen', 'Kennzeichen', '🚗', KENNZEICHEN, ([kz, ort]) => {
    const B = 'ABCDEFGHJKLMNPRSTUVXYZ', b = () => B[zufall(0, B.length - 1)];
    return { q: `${kz}-${b()}${Math.random() < .5 ? b() : ''} ${zufall(1, 999)}`, schild: true, sub: 'Für welche Stadt oder welchen Landkreis steht das Kennzeichen?', a: ort, karte: KZ_ORT[kz] && [...KZ_ORT[kz], 6] };
  }),
  listenKategorie('elemente', 'Chemische Elemente', '⚗️', ELEMENTE, ([zeichen, name]) =>
    Math.random() < .5 ? { q: `Welches Element hat das Zeichen ${zeichen}?`, a: name } : { q: `Welches chemische Zeichen hat ${name}?`, a: zeichen }),
  listenKategorie('abk', 'Abkürzungen', '🔠', ABKUERZUNGEN, ([abk, lang]) => ({ q: abk, sub: 'Wofür steht diese Abkürzung?', a: lang })),
  listenKategorie('wofuer', 'Wofür ist das?', '🧰', WOFUER, ([name, zweck, bild]) =>
    ({ q: 'Wofür benutzt man das?', a: zweck, info: name, bild }), .65),
  { ...listenKategorie('preis', 'Preis raten', '🏷️', PREISE, ([was, preis, waehrung, bild], stufe) => {
    const p = Math.round(wert(PREIS_PROZENT, stufe));
    return { q: was, sub: `Was kostet das ungefähr? Zählt, wenn höchstens ${p} % daneben.`, a: `ca. ${geld(preis, waehrung)}`,
      info: `Richtig von ${geld(Math.round(preis * (1 - p / 100) * 100) / 100, waehrung)} bis ${geld(Math.round(preis * (1 + p / 100) * 100) / 100, waehrung)}`, bild };
  }, .9), joker: false },
  listenKategorie('phobien', 'Phobien', '😱', PHOBIEN, ([wort, angst]) =>
    ({ q: wort, sub: 'Wovor hat man bei dieser Phobie Angst?', a: `Angst vor ${angst}` })),
  listenKategorie('sprichwort', 'Sprichwörter', '💬', SPRICHWOERTER, ([anfang, ende]) =>
    ({ q: `${anfang} …`, sub: 'Wie geht das Sprichwort weiter?', a: `… ${ende}` })),
  {
    id: 'reihen', name: 'Zahlenreihen', emoji: '🔢', timer: 10,
    async frage(stufe) {
      const bauarten = ZAHLENREIHEN[ganz(stufe) - 1], r = bauarten[zufall(0, bauarten.length - 1)]();
      return { q: `${r.slice(0, -1).join(', ')}, ?`, sub: 'Welche Zahl kommt als Nächstes?', a: String(r.at(-1)) };
    }
  },
  {
    id: 'schaetzen', name: 'Schätz mal', emoji: '🎯', extra: true,
    async frage(stufe, nimm) {
      const f = nimm((await holeFragen()).schaetzfragen);
      const p = Math.round(wert(SCHAETZ_PROZENT, stufe));
      const jahr = /in welchem jahr/i.test(f.q); // Jahreszahlen: Prozent wären zu großzügig
      const spanne = jahr ? Math.round(wert(JAHR_TOLERANZ, stufe)) : Math.abs(f.a) * p / 100;
      return {
        q: f.q,
        sub: jahr ? `Zählt, wenn höchstens ${jahre(spanne)} daneben.` : `Zählt, wenn höchstens ${p} % daneben.`,
        a: `${zahlDE(f.a, 2)} ${f.unit || ''}`.trim(),
        info: spanne ? `Richtig von ${zahlDE(f.a - spanne, 2)} bis ${zahlDE(f.a + spanne, 2)}` : ''
      };
    }
  },
  quizKategorie('wissen', ['geo', 'gesch', 'wiss', 'kunst'], 'Allgemeinwissen', '🧠', 'Geografie, Geschichte, Wissenschaft, Kunst und Literatur'),
  quizKategorie('popsport', ['pop', 'sport'], 'Pop & Sport', '🎬', 'Filme, Musik, Promis und Sport'),
  quizKategorie('alltag', ['alltag', 'essen', 'marken'], 'Alltag & Genuss', '🍕', 'Alltag, Essen und Trinken, Marken')
];

const ERKLAERUNGEN = {
  pokemon: 'Ein Pokémon als schwarzer Schatten: Wer ist es? Die ersten 151 und die bekanntesten späteren.',
  flaggen: 'Eine Flagge: Welches Land ist das?',
  umrisse: 'Nur der Umriss eines Landes: Welches ist es?',
  hauptstaedte: 'Die Hauptstadt zum Land nennen oder andersrum das Land zur Hauptstadt.',
  songs: 'Ein kurzer Ausschnitt läuft (startet erst auf Knopfdruck): Titel und Interpret nennen.',
  leute: 'Foto einer bekannten Person: Wer ist das?',
  emoji: 'Ein paar Emojis beschreiben einen Film, eine Serie, eine Show, ein Spiel oder ein Märchen.',
  serien: 'Ein Szenenbild aus einer bekannten Serie: Welche ist es?',
  logos: 'Das Zeichen einer bekannten Marke in Schwarz, ohne Namen: Zu wem gehört es?',
  geschwaerzt: 'Der Anfang eines Wikipedia-Artikels, nur der Name ist geschwärzt: Wer oder was wird gesucht?',
  buchstaben: 'Die Buchstaben eines Worts sind durcheinander: Welches Wort steckt dahinter?',
  wetter: 'Wie warm ist es gerade in einer Stadt irgendwo auf der Welt? Live-Wetter, je mehr Punkte, desto genauer.',
  jahr: 'Ein bekanntes Ereignis: In welchem Jahr war das? Ein paar Jahre daneben zählen noch.',
  kopfrechnen: 'Eine Rechenaufgabe ohne Taschenrechner, mit mehr Punkten schwerer. Nur 15 Sekunden Zeit.',
  zuerst: 'Zwei bekannte Ereignisse: Welches war früher? Je mehr Punkte, desto enger liegen sie beieinander.',
  tiere: 'Foto eines Tiers: Welches ist es?',
  hunde: 'Foto eines Hundes: Welche Rasse ist das?',
  orte: 'Foto eines Bauwerks oder Naturwunders: Was ist das?',
  nah: 'Ein Tier oder berühmter Ort, stark herangezoomt. Beim Auflösen zoomt das Bild heraus.',
  zoomduell: 'Ein Bild zoomt langsam heraus. Alle Teams spielen mit: Wer es zuerst erkennt, buzzert (online) oder ruft rein.',
  spiele: 'Ein Screenshot aus einem bekannten Videospiel: Welches ist es?',
  wofuer: 'Foto von einem Gegenstand: Wofür benutzt man ihn? Der Zweck reicht, der Name nicht.',
  preis: 'Foto und Name von etwas: Was kostet es ungefähr? Ein Stück daneben zählt noch.',
  phobien: 'Der Fachbegriff einer Phobie: Wovor hat man dabei Angst?',
  sprachen: 'Ein kurzer Wikipedia-Text: In welcher Sprache ist er geschrieben?',
  kennzeichen: 'Ein deutsches Autokennzeichen: Für welche Stadt oder welchen Landkreis steht es?',
  elemente: 'Das chemische Zeichen zum Element nennen oder andersrum.',
  abk: 'Eine Abkürzung: Wofür steht sie?',
  sprichwort: 'Der Anfang eines Sprichworts: Wie geht es weiter?',
  reihen: 'Eine Zahlenreihe: Welche Zahl kommt als Nächstes? Immer nur 10 Sekunden Zeit.',
  schaetzen: 'Eine Schätzfrage: Wer nah genug dran ist, liegt richtig. Aus „Der Dümmste fliegt“.'
};
KATEGORIEN.forEach(k => { k.erklaerung ??= ERKLAERUNGEN[k.id]; });

// Aufklappbare Themen im Setup. Was hier fehlt, landet in der ersten Gruppe.
const GRUPPEN = [
  { id: 'wissen', name: 'Allgemeinwissen', emoji: '🧠', kats: ['wissen', 'alltag', 'elemente', 'phobien'] },
  { id: 'zahlen', name: 'Zahlen & Jahre', emoji: '🔢', kats: ['kopfrechnen', 'reihen', 'jahr', 'zuerst', 'preis', 'wetter', 'schaetzen'] },
  { id: 'welt', name: 'Länder & Orte', emoji: '🌍', kats: ['flaggen', 'umrisse', 'hauptstaedte', 'orte', 'kennzeichen'] },
  { id: 'bilder', name: 'Tiere & Bilderrätsel', emoji: '🖼️', kats: ['tiere', 'hunde', 'nah', 'wofuer', 'logos'] },
  { id: 'pop', name: 'Musik, Film & Games', emoji: '🎬', kats: ['songs', 'leute', 'emoji', 'serien', 'spiele', 'pokemon', 'popsport'] },
  { id: 'sprache', name: 'Wörter & Sprache', emoji: '💬', kats: ['buchstaben', 'sprichwort', 'abk', 'geschwaerzt', 'sprachen'] }
];
KATEGORIEN.forEach(k => { k.gruppe = (GRUPPEN.find(g => g.kats.includes(k.id)) || GRUPPEN[0]).id; });
