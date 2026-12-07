// Kategorien für „Abräumen“ (abraeumen.html).
//
// Jede Kategorie ist ein Eintrag in KATEGORIEN:
//    { id:'xyz', name:'Name', emoji:'🎲', async frage(stufe, nimm) { … return { q, a, … }; } }
//    stufe: 1–5 = 100–500 (Runde 1), 6–8 = 1000/1500/2000 (Runde 2). Je höher, desto schwerer.
//    nimm(liste): zufälliges Element, das in diesem Spiel noch nicht dran war (und möglichst auch in
//    früheren Spielen nicht, das merkt sich der Browser).
//    extra: true  → steht im Setup unter „Erweitert“ und wird nicht zufällig gewählt.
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
//    schild       true: Frage als Autokennzeichen darstellen

const MIN_FRAGEN = 30;
const holeJSON = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} bei ${new URL(url, location.href).hostname}`);
  return r.json();
};
const bereich = (von, bis) => Array.from({ length: bis - von + 1 }, (_, i) => von + i);
const zahlDE = (n, stellen = 1) => n.toLocaleString('de-DE', { maximumFractionDigits: stellen });
const zufall = (von, bis) => von + Math.floor(Math.random() * (bis - von + 1));
const jahre = n => `${n} ${n === 1 ? 'Jahr' : 'Jahre'}`;

// Fenster einer sortierten Liste für eine Stufe (1–8), mindestens MIN_FRAGEN groß
function fenster(liste, stufe) {
  const g = Math.min(Math.max(MIN_FRAGEN, Math.ceil(liste.length / 4)), liste.length);
  const start = Math.round((stufe - 1) * (liste.length - g) / 7);
  return liste.slice(start, start + g);
}
const listenKategorie = (id, name, emoji, liste, machFrage) =>
  ({ id, name, emoji, frage: async (stufe, nimm) => machFrage(nimm(fenster(liste, stufe)), stufe) });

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
  'Brad_Pitt', 'Angelina_Jolie', 'Mark_Zuckerberg', 'Bill_Gates', 'Steve_Jobs', 'Manuel_Neuer', 'Dieter_Bohlen', 'Günther_Jauch',
  'Stefan_Raab', 'Jan_Böhmermann', 'Joko_Winterscheidt', 'Klaas_Heufer-Umlauf', 'Bill_Kaulitz', 'Sebastian_Vettel', 'Dirk_Nowitzki', 'Friedrich_Merz',
  'Justin_Bieber', 'Ariana_Grande', 'Selena_Gomez', 'Bruno_Mars', 'Jennifer_Lopez', 'Elvis_Presley', 'Marilyn_Monroe', 'Charlie_Chaplin',
  'Mahatma_Gandhi', 'Martin_Luther_King', 'Nelson_Mandela', 'Elisabeth_II.', 'Charles_III.', 'Franziskus_(Papst)', 'Greta_Thunberg', 'Jeff_Bezos',
  'Tom_Hanks', 'Robert_Downey_Jr.', 'Chris_Hemsworth', 'Jennifer_Aniston', 'Matthias_Schweighöfer', 'Elyas_M’Barek', 'Barbara_Schöneberger', 'Thomas_Gottschalk',
  'Michael_Bully_Herbig', 'Otto_Waalkes', 'Hape_Kerkeling', 'Mario_Barth', 'Lena_Meyer-Landrut', 'Mark_Forster', 'Sido', 'MontanaBlack', 'Pietro_Lombardi_(Sänger)', 'Gronkh', 'Knossi', 'Julien_Bam', 'Daniela_Katzenberger', 'Bastian_Schweinsteiger', 'Oliver_Kahn', 'Philipp_Lahm',
  'Joshua_Kimmich', 'Neymar', 'Robert_Lewandowski', 'Harry_Kane', 'Rafael_Nadal', 'Novak_Djokovic', 'Muhammad_Ali', 'Michael_Jordan',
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
  'KATZE BLUME SONNE STERN APFEL PIZZA STUHL TISCH LAMPE KERZE WOLKE INSEL BIRNE GABEL ' +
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
  ['Seoul', 37.57, 126.98], ['Hongkong', 22.32, 114.17], ['Delhi', 28.61, 77.21], ['Honolulu', 21.31, -157.86],
  ['Helsinki', 60.17, 24.94], ['Wien', 48.21, 16.37], ['Zürich', 47.38, 8.54], ['Lissabon', 38.72, -9.14],
  ['Nuuk', 64.18, -51.69], ['Ushuaia', -54.8, -68.3], ['Las Vegas', 36.17, -115.14], ['Jakutsk', 62.03, 129.73]
];
const WETTER_TOLERANZ = 4; // °C, gilt für alle Punktwerte

/* ————— Wikipedia-Bilder: Titel des deutschen Artikels oder [Titel, Antwort], bekannteste zuerst ————— */
const wikiEintrag = e => Array.isArray(e) ? e : [e, e.replace(/_/g, ' ')];
async function wikiBild(titel) {
  const d = await holeJSON(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titel)}`);
  const bild = d.originalimage?.source || d.thumbnail?.source;
  if (!bild) throw new Error(`Kein Bild bei ${titel}`);
  return bild;
}
const TIERE = [
  'Löwe', 'Tiger', ['Afrikanischer_Elefant', 'Elefant'], ['Giraffen', 'Giraffe'], 'Eisbär', ['Großer_Panda', 'Panda'],
  ['Steppenzebra', 'Zebra'], 'Koala', ['Flusspferd', 'Nilpferd (Flusspferd)'], ['Hauskatze', 'Katze'], ['Hausschwein', 'Schwein'],
  ['Hauspferd', 'Pferd'], ['Hausschaf', 'Schaf'], ['Hausziege', 'Ziege'], ['Haushuhn', 'Huhn'], ['Hausrind', 'Kuh (Rind)'],
  'Wolf', 'Braunbär', ['Rotfuchs', 'Fuchs'], ['Feldhase', 'Hase'], ['Eurasisches_Eichhörnchen', 'Eichhörnchen'], ['Braunbrustigel', 'Igel'],
  ['Kaiserpinguin', 'Pinguin (Kaiserpinguin)'], ['Nilkrokodil', 'Krokodil'], ['Großer_Tümmler', 'Delfin'], ['Gemeiner_Schimpanse', 'Schimpanse'],
  ['Westlicher_Gorilla', 'Gorilla'], ['Östliches_Graues_Riesenkänguru', 'Känguru'], 'Erdmännchen', 'Waschbär', ['Lama_(Kamel)', 'Lama'], 'Alpaka', 'Dromedar',
  'Uhu', 'Weißkopfseeadler', ['Rosaflamingo', 'Flamingo'], ['Hellroter_Ara', 'Ara (Papagei)'], ['Blauer_Pfau', 'Pfau'],
  ['Afrikanischer_Strauß', 'Strauß'], ['Weißstorch', 'Storch'], ['Höckerschwan', 'Schwan'], ['Stockente', 'Ente (Stockente)'],
  ['Siebenpunkt-Marienkäfer', 'Marienkäfer'], ['Westliche_Honigbiene', 'Biene'], ['Gewöhnlicher_Krake', 'Krake (Oktopus)'], 'Weißer_Hai',
  ['Buckelwal', 'Wal (Buckelwal)'], ['Schwertwal', 'Orca (Schwertwal)'], 'Seehund', 'Walross', ['Breitmaulnashorn', 'Nashorn'], 'Gepard',
  'Leopard', 'Jaguar', 'Puma', ['Eurasischer_Luchs', 'Luchs'], 'Schneeleopard', ['Orang-Utans', 'Orang-Utan'], ['Europäischer_Biber', 'Biber'],
  ['Eurasischer_Fischotter', 'Fischotter'], 'Seepferdchen', ['Grüne_Meeresschildkröte', 'Meeresschildkröte'], ['Pantherchamäleon', 'Chamäleon'],
  ['Grüner_Leguan', 'Leguan'], 'Komodowaran', 'Axolotl', ['Europäischer_Laubfrosch', 'Laubfrosch'], ['Tagpfauenauge', 'Tagpfauenauge (Schmetterling)'],
  ['Europäische_Gottesanbeterin', 'Gottesanbeterin'], ['Kolkrabe', 'Rabe (Kolkrabe)'], 'Elster', 'Rotkehlchen', 'Amsel', 'Kohlmeise', ['Haussperling', 'Spatz (Haussperling)'],
  ['Buntspecht', 'Specht (Buntspecht)'], ['Riesentukan', 'Tukan'], 'Rentier', 'Elch', 'Rothirsch', 'Reh', 'Wildschwein',
  ['Alpensteinbock', 'Steinbock'], 'Gämse', ['Alpenmurmeltier', 'Murmeltier'], ['Amerikanischer_Bison', 'Bison'], 'Wisent', 'Yak',
  'Moschusochse', 'Narwal', ['Weißwal', 'Beluga (Weißwal)'], 'Pottwal', ['Mantarochen', 'Mantarochen'], ['Hammerhaie', 'Hammerhai'],
  'Königskobra', ['Große_Anakonda', 'Anakonda'], 'Fennek', 'Polarfuchs', ['Tüpfelhyäne', 'Hyäne'], 'Warzenschwein', ['Streifengnu', 'Gnu'],
  'Springbock', 'Okapi', ['Flachlandtapir', 'Tapir'], ['Großer_Ameisenbär', 'Ameisenbär'], ['Braunkehl-Faultier', 'Faultier'],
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
const GEMAELDE = [
  ['Mona_Lisa', 'Mona Lisa – Leonardo da Vinci'], ['Der_Schrei', 'Der Schrei – Edvard Munch'],
  ['Das_Mädchen_mit_dem_Perlenohrgehänge', 'Das Mädchen mit dem Perlenohrgehänge – Jan Vermeer'], ['Die_Geburt_der_Venus_(Botticelli)', 'Die Geburt der Venus – Sandro Botticelli'],
  ['Das_Abendmahl_(Leonardo_da_Vinci)', 'Das Abendmahl – Leonardo da Vinci'], ['Die_Erschaffung_Adams', 'Die Erschaffung Adams – Michelangelo'],
  ['Der_Kuss_(Klimt)', 'Der Kuss – Gustav Klimt'], ['Die_große_Welle_vor_Kanagawa', 'Die große Welle vor Kanagawa – Hokusai'],
  ['Der_Wanderer_über_dem_Nebelmeer', 'Der Wanderer über dem Nebelmeer – Caspar David Friedrich'], ['Die_Nachtwache', 'Die Nachtwache – Rembrandt'], ['American_Gothic', 'American Gothic – Grant Wood'], ['Der_arme_Poet', 'Der arme Poet – Carl Spitzweg'],
  ['Das_Floß_der_Medusa', 'Das Floß der Medusa – Théodore Géricault'], ['Die_Freiheit_führt_das_Volk', 'Die Freiheit führt das Volk – Eugène Delacroix'],
  ['Die_Jäger_im_Schnee', 'Die Jäger im Schnee – Pieter Bruegel d. Ä.'],
  ['Ein_Sonntagnachmittag_auf_der_Insel_La_Grande_Jatte', 'Ein Sonntagnachmittag auf der Insel La Grande Jatte – Georges Seurat'],
  ['Las_Meninas', 'Las Meninas – Diego Velázquez'], ['Die_Schule_von_Athen', 'Die Schule von Athen – Raffael'], ['Die_Kartoffelesser', 'Die Kartoffelesser – Vincent van Gogh'],
  ['Caféterrasse_am_Abend', 'Caféterrasse am Abend – Vincent van Gogh'], ['Kreidefelsen_auf_Rügen', 'Kreidefelsen auf Rügen – Caspar David Friedrich'], ['Die_Toteninsel', 'Die Toteninsel – Arnold Böcklin'],
  ['Das_Eismeer', 'Das Eismeer – Caspar David Friedrich'], ['Der_Mönch_am_Meer', 'Der Mönch am Meer – Caspar David Friedrich'],
  ['Der_Tod_des_Marat', 'Der Tod des Marat – Jacques-Louis David'], ['Die_Erschießung_der_Aufständischen', 'Der 3. Mai 1808 – Francisco de Goya'],
  ['Arnolfini-Hochzeit', 'Die Arnolfini-Hochzeit – Jan van Eyck'],
  ['Genter_Altar', 'Genter Altar – Jan van Eyck'], ['Die_Gesandten', 'Die Gesandten – Hans Holbein d. J.'],
  ['Selbstbildnis_im_Pelzrock', 'Selbstbildnis im Pelzrock – Albrecht Dürer'], ['Feldhase_(Dürer)', 'Feldhase – Albrecht Dürer'],
  ['Betende_Hände', 'Betende Hände – Albrecht Dürer'], ['Melencolia_I', 'Melencolia I – Albrecht Dürer'],
  ['Die_Dame_mit_dem_Hermelin', 'Die Dame mit dem Hermelin – Leonardo da Vinci'], ['Bal_du_moulin_de_la_Galette', 'Bal du moulin de la Galette – Pierre-Auguste Renoir'], ['Das_Frühstück_der_Ruderer', 'Das Frühstück der Ruderer – Pierre-Auguste Renoir'],
  ['Whistlers_Mutter', 'Whistlers Mutter – James McNeill Whistler'], ['Die_Kartenspieler', 'Die Kartenspieler – Paul Cézanne'],
  ['Woher_kommen_wir?_Wer_sind_wir?_Wohin_gehen_wir?', 'Woher kommen wir? Wer sind wir? Wohin gehen wir? – Paul Gauguin'],
  ['Die_schlafende_Zigeunerin', 'Die schlafende Zigeunerin – Henri Rousseau'], ['Der_Heuwagen', 'Der Heuwagen – John Constable'],
  ['The_Fighting_Temeraire', 'Die letzte Fahrt der Temeraire – William Turner'], ['Regen,_Dampf_und_Geschwindigkeit', 'Regen, Dampf und Geschwindigkeit – William Turner'],
  ['Ophelia_(Millais)', 'Ophelia – John Everett Millais'], ['Die_Malkunst', 'Die Malkunst – Jan Vermeer'], ['Ansicht_von_Delft', 'Ansicht von Delft – Jan Vermeer'],
  ['Die_Anatomie_des_Dr._Tulp', 'Die Anatomie des Dr. Tulp – Rembrandt'], ['Die_Judenbraut', 'Die Judenbraut – Rembrandt'],
  ['Der_Mann_mit_dem_Goldhelm', 'Der Mann mit dem Goldhelm – Rembrandt-Umkreis'], ['Sixtinische_Madonna', 'Sixtinische Madonna – Raffael'],
  ['Venus_von_Urbino', 'Venus von Urbino – Tizian'], ['Primavera_(Botticelli)', 'Primavera – Sandro Botticelli'],
  ['Blaues_Pferd_I', 'Blaues Pferd I – Franz Marc'],
  ['Tierschicksale', 'Tierschicksale – Franz Marc'], ['Der_Bücherwurm', 'Der Bücherwurm – Carl Spitzweg']
];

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
  'Wer A sagt|muss auch B sagen', 'Andere Länder|andere Sitten', 'Lieber den Spatz in der Hand|als die Taube auf dem Dach', 'Eile mit|Weile',
  'In der Kürze|liegt die Würze', 'Wer nicht wagt|der nicht gewinnt', 'Steter Tropfen|höhlt den Stein', 'Ein Unglück kommt|selten allein',
  'Kleider machen|Leute', 'Liebe geht|durch den Magen', 'Wer im Glashaus sitzt|sollte nicht mit Steinen werfen', 'Den Letzten|beißen die Hunde',
  'Es ist nicht alles Gold|was glänzt', 'Was du heute kannst besorgen|das verschiebe nicht auf morgen', 'Wie man in den Wald hineinruft|so schallt es heraus',
  'Der Klügere|gibt nach', 'Wer rastet|der rostet', 'Geteiltes Leid|ist halbes Leid', 'Der frühe Vogel|fängt den Wurm', 'Hochmut kommt|vor dem Fall',
  'Einem geschenkten Gaul|schaut man nicht ins Maul', 'Wenn zwei sich streiten|freut sich der Dritte', 'Die dümmsten Bauern|haben die dicksten Kartoffeln',
  'Ist die Katze aus dem Haus|tanzen die Mäuse auf dem Tisch', 'Man soll den Tag nicht|vor dem Abend loben', 'Unverhofft|kommt oft', 'Not macht|erfinderisch',
  'Gelegenheit macht|Diebe', 'Wer suchet|der findet', 'Eine Hand|wäscht die andere', 'Neue Besen|kehren gut', 'Stille Wasser|sind tief',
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
  [() => reihe(6, zufall(1, 9), zufall(2, 10)), () => reihe(6, zufall(5, 20) * 5, 5)],
  [() => reihe(6, zufall(60, 99), -zufall(3, 9)), () => reihe(6, zufall(1, 20), zufall(11, 25))],
  [() => { const f = zufall(2, 3), s = zufall(1, 4); return Array.from({ length: 6 }, (_, i) => s * f ** i); },
   () => { const s = zufall(1, 9); return Array.from({ length: 6 }, (_, i) => (s + i) ** 2); }],
  [() => { const a = zufall(3, 9), b = zufall(1, a - 1); let x = zufall(5, 30); return Array.from({ length: 7 }, (_, i) => i ? (x += i % 2 ? a : -b) : x); },
   () => { let x = zufall(1, 10), d = zufall(1, 3); return Array.from({ length: 6 }, (_, i) => i ? (x += d * i) : x); }],
  [() => { let x = zufall(1, 5); return Array.from({ length: 6 }, (_, i) => i ? (x = x * 2 + 1) : x); },
   () => { let x = zufall(2, 9), d = zufall(1, 4), dd = zufall(1, 3); return Array.from({ length: 6 }, (_, i) => i ? (x += d + dd * (i - 1)) : x); }],
  [() => { const r = [zufall(1, 6), zufall(1, 6)]; while (r.length < 7) r.push(r.at(-1) + r.at(-2)); return r; },
   () => { const a = zufall(2, 9), b = zufall(50, 90); return Array.from({ length: 8 }, (_, i) => i % 2 ? b - (i >> 1) * 3 : a + (i >> 1) * a); }],
  [() => { const s = zufall(1, 6); return Array.from({ length: 6 }, (_, i) => (s + i) ** 3); },
   () => { let x = zufall(3, 6), f = zufall(2, 3), k = zufall(1, 2); return Array.from({ length: 6 }, (_, i) => i ? (x = x * f - k) : x); }],
  [() => { const p = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61], s = zufall(0, 10); return p.slice(s, s + 6); },
   () => { let x = zufall(1, 4); return Array.from({ length: 6 }, (_, i) => i ? (x = x * (i + 1)) : x); },
   () => { const s = zufall(1, 7); return Array.from({ length: 6 }, (_, i) => (s + i) ** 2 + (s + i)); }]
];

/* ————— Fragen aus fragen.json (gleiche Datei wie „Der Dümmste fliegt“) ————— */
let fragenDB = null;
const holeFragen = () => fragenDB ??= holeJSON('fragen.json').catch(e => { fragenDB = null; throw e; });
const QUIZ_STUFEN = { 1: ['einfach'], 2: ['einfach'], 3: ['mittel'], 4: ['mittel'], 5: ['mittel'], 6: ['mittel', 'schwer'], 7: ['schwer'], 8: ['schwer'] };
const QUIZ_AUFFUELLEN = { einfach: 'mittel', mittel: 'schwer', schwer: 'mittel' }; // falls eine Stufe zu wenig Fragen hat
function quizKategorie(id, thema, name, emoji) {
  return {
    id, name, emoji, extra: true, erklaerung: `Wissensfragen zum Thema ${name}, aus „Der Dümmste fliegt“.`,
    async frage(stufe, nimm) {
      const db = (await holeFragen()).fragen;
      const stufen = QUIZ_STUFEN[stufe];
      let pool = stufen.flatMap(s => db[s].filter(f => f.t === thema));
      if (pool.length < MIN_FRAGEN) pool = pool.concat(db[QUIZ_AUFFUELLEN[stufen[0]]].filter(f => f.t === thema));
      const f = nimm(pool);
      return { q: f.q, a: f.a };
    }
  };
}
// Ereignisse eines zufälligen Kalendertags (Wikipedia „Was geschah am …“), ohne die, deren Text die Jahreszahl verrät
async function ereignisse() {
  const tag = new Date(2024, 0, zufall(1, 366)); // Schaltjahr, damit auch der 29.2. vorkommt
  const mm = String(tag.getMonth() + 1).padStart(2, '0'), dd = String(tag.getDate()).padStart(2, '0');
  const d = await holeJSON(`https://api.wikimedia.org/feed/v1/wikipedia/de/onthisday/events/${mm}/${dd}`);
  const ev = (d.events || []).filter(e => e.year > 0 && !e.text.includes(String(e.year))).map(({ text, year }) => ({ text, year }));
  return { ev, datum: `${tag.getDate()}. ${tag.toLocaleString('de-DE', { month: 'long' })}` };
}
const ZUERST_ABSTAND = [[100, 1e4], [50, 150], [25, 70], [12, 35], [6, 18], [3, 9], [1, 4], [1, 2]]; // Jahre zwischen beiden, je Stufe
const NAH = TIERE.map(wikiEintrag).flatMap((t, i) => ORTE[i] ? [t, ORTE[i]] : [t]); // Tiere und Orte abwechselnd

const SCHAETZ_PROZENT = [50, 40, 30, 25, 20, 15, 10, 5];

/* ————— Kategorien ————— */

const KATEGORIEN = [
  {
    id: 'pokemon', name: 'Wer ist das Pokémon?', emoji: '⚡',
    async frage(stufe, nimm) {
      const id = nimm(fenster(POKEMON, stufe));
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
    ({ q: 'Welches Land hat diese Flagge?', a: land, bild: `https://flagcdn.com/w640/${code}.png` })),
  listenKategorie('umrisse', 'Länder-Umrisse', '🗺️', LAENDER.filter(l => !OHNE_UMRISS.includes(l[0])), ([code, land]) =>
    ({ q: 'Welches Land hat diese Form?', a: land, bild: `https://raw.githubusercontent.com/djaiss/mapsicon/master/all/${code}/512.png`, silhouette: true })),
  // Andersrum nur, wenn der Stadtname das Land nicht verrät (Mexiko-Stadt, Andorra la Vella …)
  listenKategorie('hauptstaedte', 'Hauptstädte', '🏙️', LAENDER.filter(l => !STADTSTAATEN.includes(l[0])), ([, land, stadt, info]) =>
    Math.random() < .5 && !stadt.includes(land.split(' ')[0])
      ? { q: `${stadt} ist die Hauptstadt von welchem Land?`, a: land, info }
      : { q: `Wie heißt die Hauptstadt von ${land}?`, a: stadt, info }),
  listenKategorie('songs', 'Hör mal!', '🎧', SONGS, async suche => {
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
  }),
  listenKategorie('leute', 'Wer ist das?', '🕵️', LEUTE, async titel => {
    const d = await holeJSON(`https://de.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titel)}`);
    const bild = d.originalimage?.source || d.thumbnail?.source;
    if (!bild) throw new Error(`Kein Bild bei ${titel}`);
    return { q: 'Wer ist das?', a: d.title, bild, info: d.description };
  }),
  listenKategorie('emoji', 'Emoji-Rätsel', '🍿', EMOJIS, ([emojis, titel]) => ({ q: emojis, a: titel, sub: 'Film, Serie, Spiel oder Märchen' })),
  listenKategorie('buchstaben', 'Buchstabensalat', '🔤', WOERTER, wort => {
    let salat;
    do salat = [...wort].sort(() => Math.random() - .5).join(''); while (salat === wort);
    return { q: salat.split('').join(' '), a: wort, sub: 'Welches Wort steckt dahinter? (AE = Ä, OE = Ö, UE = Ü, SS = ß)' };
  }),
  {
    id: 'wetter', name: 'Wetterfrosch (live)', emoji: '🌡️',
    async frage(stufe, nimm) {
      const [stadt, lat, lon] = nimm(STAEDTE);
      const d = await holeJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m&timezone=auto`);
      return {
        q: `Wie warm ist es gerade in ${stadt}?`, sub: `Zählt, wenn höchstens ${WETTER_TOLERANZ} °C daneben.`,
        a: `${zahlDE(d.current.temperature_2m)} °C`, info: `Ortszeit ${d.current.time.slice(11)} · Quelle: Open-Meteo`
      };
    }
  },
  {
    id: 'jahr', name: 'Welches Jahr?', emoji: '📅',
    async frage(stufe, nimm) {
      const toleranz = [30, 20, 10, 5, 3, 2, 1, 0][stufe - 1];
      const { ev, datum } = await ereignisse();
      if (ev.length < 3) throw new Error('Zu wenige Ereignisse für diesen Tag');
      const e = nimm(ev);
      return {
        q: `In welchem Jahr? ${e.text}`,
        sub: toleranz ? `Zählt, wenn höchstens ${jahre(toleranz)} daneben.` : 'Das Jahr muss genau stimmen.',
        a: String(e.year), info: `am ${datum} · Quelle: Wikipedia`
      };
    }
  },
  {
    id: 'kopfrechnen', name: 'Kopfrechnen', emoji: '🧮',
    async frage(stufe) {
      const aufgaben = [
        () => { const a = zufall(3, 30), b = zufall(3, 30); return [`${a} + ${b}`, a + b]; },
        () => { const a = zufall(3, 10), b = zufall(3, 10); return [`${a} × ${b}`, a * b]; },
        () => { const a = zufall(20, 99), b = zufall(10, 99), c = zufall(5, 50); return [`${a} + ${b} − ${c}`, a + b - c]; },
        () => { const a = zufall(11, 19), b = zufall(3, 9); return [`${a} × ${b}`, a * b]; },
        () => { const b = zufall(3, 12), e = zufall(6, 25); return [`${b * e} : ${b}`, e]; },
        () => { const a = zufall(21, 49), b = zufall(6, 9); return [`${a} × ${b}`, a * b]; },
        () => { const a = zufall(12, 29), b = zufall(12, 29); return [`${a} × ${b}`, a * b]; },
        () => { const a = zufall(13, 25), b = zufall(13, 25), c = zufall(50, 300); return [`${a} × ${b} − ${c}`, a * b - c]; }
      ];
      const [rechnung, ergebnis] = aufgaben[stufe - 1]();
      return { q: `${rechnung} = ?`, a: zahlDE(ergebnis), sub: 'Ohne Taschenrechner!' };
    }
  },
  {
    id: 'zuerst', name: 'Was war zuerst?', emoji: '⏳', joker: false,
    async frage(stufe, nimm) {
      const [min, max] = ZUERST_ABSTAND[stufe - 1];
      const { ev, datum } = await ereignisse();
      const paare = ev.flatMap(a => ev.filter(b => b.year - a.year >= min && b.year - a.year <= max).map(b => [a, b]));
      if (!paare.length) throw new Error('Kein passendes Paar für diesen Tag');
      const [frueh, spaet] = nimm(paare);
      const aZuerst = Math.random() < .5, [a, b] = aZuerst ? [frueh, spaet] : [spaet, frueh];
      return {
        q: `Was war zuerst?\nA: ${a.text}\nB: ${b.text}`, sub: `Beides geschah an einem ${datum}.`,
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
  listenKategorie('nah', 'Ganz nah dran', '🔍', NAH, async ([titel, name], stufe) =>
    ({ q: 'Was ist das?', sub: 'Ein Tier oder ein berühmter Ort, ganz nah herangezoomt.', a: name, bild: await wikiBild(titel), zoom: [4, 5, 6, 7, 8, 9, 10, 12][stufe - 1] })),
  listenKategorie('gemaelde', 'Berühmte Gemälde', '🖼️', GEMAELDE, async ([titel, name]) =>
    ({ q: 'Wie heißt das Gemälde?', sub: 'Titel oder Maler reicht.', a: name, bild: await wikiBild(titel) })),
  listenKategorie('sprachen', 'Welche Sprache?', '🗣️', SPRACHEN, async ([code, sprache]) => {
    // Zufälliger Artikel; Klammern fliegen raus, da stehen oft Aussprache und Übersetzungen
    for (let i = 0; i < 4; i++) {
      const d = await holeJSON(`https://${code}.wikipedia.org/api/rest_v1/page/random/summary`);
      const text = (d.extract || '').replace(/\s*[([（][^)\]）]*[)\]）]/g, '').replace(/\s+/g, ' ').trim();
      if (d.type !== 'standard' || text.length < 60) continue;
      const max = /\s/.test(text.slice(0, 60)) ? 180 : 70; // Schriften ohne Leerzeichen sind dichter
      return { q: text.length > max ? text.slice(0, max).replace(/\s+\S*$/, '') + ' …' : text, sub: 'Welche Sprache ist das?', a: sprache, info: d.title };
    }
    throw new Error(`Kein passender Text auf ${code}.wikipedia.org`);
  }),
  listenKategorie('kennzeichen', 'Kennzeichen', '🚗', KENNZEICHEN, ([kz, ort]) => {
    const B = 'ABCDEFGHJKLMNPRSTUVXYZ', b = () => B[zufall(0, B.length - 1)];
    return { q: `${kz}-${b()}${Math.random() < .5 ? b() : ''} ${zufall(1, 999)}`, schild: true, sub: 'Für welche Stadt oder welchen Landkreis steht das Kennzeichen?', a: ort };
  }),
  listenKategorie('elemente', 'Chemische Elemente', '⚗️', ELEMENTE, ([zeichen, name]) =>
    Math.random() < .5 ? { q: `Welches Element hat das Zeichen ${zeichen}?`, a: name } : { q: `Welches chemische Zeichen hat ${name}?`, a: zeichen }),
  listenKategorie('abk', 'Abkürzungen', '🔠', ABKUERZUNGEN, ([abk, lang]) => ({ q: abk, sub: 'Wofür steht diese Abkürzung?', a: lang })),
  listenKategorie('sprichwort', 'Sprichwörter', '💬', SPRICHWOERTER, ([anfang, ende]) =>
    ({ q: `${anfang} …`, sub: 'Wie geht das Sprichwort weiter?', a: `… ${ende}` })),
  {
    id: 'reihen', name: 'Zahlenreihen', emoji: '🔢',
    async frage(stufe) {
      const bauarten = ZAHLENREIHEN[stufe - 1], r = bauarten[zufall(0, bauarten.length - 1)]();
      return { q: `${r.slice(0, -1).join(', ')}, ?`, sub: 'Welche Zahl kommt als Nächstes?', a: String(r.at(-1)) };
    }
  },
  {
    id: 'schaetzen', name: 'Schätz mal', emoji: '🎯', extra: true,
    async frage(stufe, nimm) {
      const f = nimm((await holeFragen()).schaetzfragen);
      const p = SCHAETZ_PROZENT[stufe - 1];
      const jahr = /in welchem jahr/i.test(f.q); // Jahreszahlen: Prozent wären zu großzügig
      const spanne = jahr ? Math.max(0, 8 - stufe) : Math.abs(f.a) * p / 100;
      return {
        q: f.q,
        sub: jahr ? (spanne ? `Zählt, wenn höchstens ${jahre(spanne)} daneben.` : 'Muss genau stimmen.') : `Zählt, wenn höchstens ${p} % daneben.`,
        a: `${zahlDE(f.a, 2)} ${f.unit || ''}`.trim(),
        info: spanne ? `Richtig von ${zahlDE(f.a - spanne, 2)} bis ${zahlDE(f.a + spanne, 2)}` : ''
      };
    }
  },
  quizKategorie('geo', 'geo', 'Geografie', '🌍'),
  quizKategorie('gesch', 'gesch', 'Geschichte', '🏛️'),
  quizKategorie('wiss', 'wiss', 'Wissenschaft & Natur', '🔬'),
  quizKategorie('kunst', 'kunst', 'Kunst & Literatur', '🎨'),
  quizKategorie('pop', 'pop', 'Popkultur', '🎬'),
  quizKategorie('sport', 'sport', 'Sport', '⚽'),
  quizKategorie('essen', 'essen', 'Essen & Trinken', '🍕'),
  quizKategorie('marken', 'marken', 'Marken', '🏷️'),
  quizKategorie('alltag', 'alltag', 'Alltag', '🏠')
];

const ERKLAERUNGEN = {
  pokemon: 'Ein Pokémon als schwarzer Schatten: Wer ist es? Je mehr Punkte, desto neuer die Generation.',
  flaggen: 'Eine Flagge: Welches Land ist das?',
  umrisse: 'Nur der Umriss eines Landes: Welches ist es?',
  hauptstaedte: 'Die Hauptstadt zum Land nennen oder andersrum das Land zur Hauptstadt.',
  songs: 'Ein kurzer Ausschnitt läuft (startet erst auf Knopfdruck): Titel und Interpret nennen.',
  leute: 'Foto einer bekannten Person: Wer ist das?',
  emoji: 'Ein paar Emojis beschreiben einen Film, eine Serie, ein Spiel oder ein Märchen.',
  buchstaben: 'Die Buchstaben eines Worts sind durcheinander: Welches Wort steckt dahinter?',
  wetter: 'Wie warm ist es gerade in einer Stadt irgendwo auf der Welt? Live-Wetter, ±4 °C zählt.',
  jahr: 'Ein Ereignis aus der Geschichte: In welchem Jahr war das? Je mehr Punkte, desto genauer.',
  kopfrechnen: 'Eine Rechenaufgabe ohne Taschenrechner, mit mehr Punkten schwerer.',
  zuerst: 'Zwei Ereignisse vom selben Kalendertag: Welches war früher? Je mehr Punkte, desto enger liegen sie beieinander.',
  tiere: 'Foto eines Tiers: Welches ist es?',
  hunde: 'Foto eines Hundes: Welche Rasse ist das?',
  orte: 'Foto eines Bauwerks oder Naturwunders: Was ist das?',
  nah: 'Ein Tier oder berühmter Ort, stark herangezoomt. Beim Auflösen zoomt das Bild heraus.',
  gemaelde: 'Ein berühmtes Gemälde: Wie heißt es, oder wer hat es gemalt?',
  sprachen: 'Ein kurzer Wikipedia-Text: In welcher Sprache ist er geschrieben?',
  kennzeichen: 'Ein deutsches Autokennzeichen: Für welche Stadt oder welchen Landkreis steht es?',
  elemente: 'Das chemische Zeichen zum Element nennen oder andersrum.',
  abk: 'Eine Abkürzung: Wofür steht sie?',
  sprichwort: 'Der Anfang eines Sprichworts: Wie geht es weiter?',
  reihen: 'Eine Zahlenreihe: Welche Zahl kommt als Nächstes?',
  schaetzen: 'Eine Schätzfrage: Wer nah genug dran ist, liegt richtig. Aus „Der Dümmste fliegt“.'
};
KATEGORIEN.forEach(k => { k.erklaerung ??= ERKLAERUNGEN[k.id]; });
