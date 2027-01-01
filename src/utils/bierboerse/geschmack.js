import { mittel, notenVon, schnittNote } from './bewertung';
import { KATEGORIE_KATALOG, kategorie } from './kategorien';

/**
 * Wie weit Alexander und Philip auseinanderliegen.
 *
 * Zaehlt NUR Verkostungen, die beide bewertet haben — bei einer einseitigen
 * Note gibt es keine Abweichung zu messen, und sie wuerde den Schnitt in die
 * Richtung dessen ziehen, der fleissiger bewertet.
 */
export function geschmacksDuell(verkostungen, katalog) {
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));
  const beide = (verkostungen || []).filter((v) => v.note_aek != null && v.note_real != null);

  const paare = beide.map((v) => ({
    verkostung: v,
    bier: nachId.get(v.bier_id) || null,
    aek: Number(v.note_aek),
    real: Number(v.note_real),
    abstand: Math.abs(Number(v.note_aek) - Number(v.note_real)),
  }));

  // "Einig" heisst hoechstens einen ganzen Punkt auseinander. Auf exakte
  // Gleichheit zu pruefen sagt nichts: mit Kategorien sind die Gesamtnoten
  // gemittelt und krumm (7,7 gegen 7,3). Und die Grenze muss den Abstand 1
  // einschliessen — bei ganzzahligen Noten ist "8 gegen 9" der haeufigste
  // Fall ueberhaupt. Mit `< 1` kamen im Test 0 % Einigkeit heraus, obwohl
  // drei von vier Bieren nur einen Punkt auseinanderlagen.
  const einig = paare.filter((p) => p.abstand <= 1);
  const sortiert = [...paare].sort((a, b) => b.abstand - a.abstand);

  // Ueber alle Kategorien, zu denen es Noten gibt — nicht nur die gerade
  // eingeschalteten. Sonst verschwaende eine abgewaehlte Kategorie rueckwirkend
  // die Bewertungen, die man mit ihr vergeben hat.
  const proKategorie = KATEGORIE_KATALOG.map((k) => {
    const zeilen = (verkostungen || []).filter((v) => {
      const a = notenVon(v, 'aek')[k.id], r = notenVon(v, 'real')[k.id];
      return a != null && r != null;
    });
    return {
      ...k,
      anzahl: zeilen.length,
      aek: mittel(zeilen.map((v) => Number(notenVon(v, 'aek')[k.id]))),
      real: mittel(zeilen.map((v) => Number(notenVon(v, 'real')[k.id]))),
      abstand: mittel(zeilen.map(
        (v) => Math.abs(Number(notenVon(v, 'aek')[k.id]) - Number(notenVon(v, 'real')[k.id])))),
    };
  }).filter((k) => k.anzahl > 0);

  const schnittAek = mittel(paare.map((p) => p.aek));
  const schnittReal = mittel(paare.map((p) => p.real));

  return {
    anzahl: paare.length,
    einig: einig.length,
    einigkeit: paare.length ? (einig.length / paare.length) * 100 : null,
    abstandSchnitt: mittel(paare.map((p) => p.abstand)),
    streit: sortiert[0]?.abstand > 0 ? sortiert[0] : null,
    einigkeitsbier: einig.length ? [...einig].sort((a, b) => (b.aek + b.real) - (a.aek + a.real))[0] : null,
    schnittAek,
    schnittReal,
    // Wer im Mittel niedriger benotet, ist der strengere. Bei Gleichstand
    // niemand — eine Differenz von 0,0 zum "Strengeren" zu erklaeren waere
    // eine Aussage ueber Rundung, nicht ueber Geschmack.
    strenger: schnittAek == null || schnittReal == null || Math.abs(schnittAek - schnittReal) < 0.05
      ? null : (schnittAek < schnittReal ? 'AEK' : 'Real'),
    proKategorie,
  };
}

/* ===========================================================================
   Wo die Strenge sitzt, und wer welche Sorte mag
   =========================================================================== */

/**
 * Welche Kategorie zieht die Note nach unten?
 *
 * Je Kategorie der Abstand zur Gesamtnote derselben Bewertung. "Preis-Leistung
 * liegt 1,2 Punkte unter der Gesamtnote" heisst: ihr findet die Biere gut,
 * aber zu teuer. Ein Schnitt allein sagt das nicht — der haengt daran, welche
 * Biere ihr getrunken habt, nicht daran, wie ihr sie einordnet.
 *
 * Bewusst der Abstand und keine Korrelation: bei einer Handvoll Bieren ist ein
 * Korrelationswert reines Rauschen, waehrend "im Schnitt 1,2 drunter" auch bei
 * fuenf Bewertungen stimmt.
 */
export function kategorienProfil(verkostungen) {
  const treffer = new Map();
  for (const v of verkostungen || []) {
    for (const key of ['aek', 'real']) {
      const gesamt = key === 'aek' ? v.note_aek : v.note_real;
      if (gesamt == null) continue;
      const noten = notenVon(v, key);
      for (const [id, wert] of Object.entries(noten)) {
        if (wert == null) continue;
        const e = treffer.get(id) || { id, werte: [], abstaende: [] };
        e.werte.push(Number(wert));
        e.abstaende.push(Number(wert) - Number(gesamt));
        treffer.set(id, e);
      }
    }
  }
  return KATEGORIE_KATALOG
    .filter((k) => treffer.has(k.id))
    .map((k) => {
      const e = treffer.get(k.id);
      return {
        ...k,
        anzahl: e.werte.length,
        schnitt: mittel(e.werte),
        abstand: mittel(e.abstaende),
      };
    })
    .sort((a, b) => a.abstand - b.abstand);
}

/**
 * Wer mag welche Sorte?
 *
 * Je Sorte der Schnitt getrennt nach Person. Die vorhandene
 * `sortenVerteilung` zaehlt Glaeser und mittelt ueber beide zusammen — damit
 * laesst sich nicht sagen, ob einer von euch Weizen mag und der andere es nur
 * mittrinkt.
 *
 * Sorten mit einer einzigen Bewertung fliegen raus: ein einzelnes Bier ist
 * keine Vorliebe.
 */
export function sortenVorliebe(verkostungen, katalog, mindestens = 2) {
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));
  const proSorte = new Map();

  for (const v of verkostungen || []) {
    const art = nachId.get(v.bier_id)?.art;
    if (!art) continue;
    const e = proSorte.get(art) || { art, aek: [], real: [], glaeser: 0 };
    if (v.note_aek != null) e.aek.push(Number(v.note_aek));
    if (v.note_real != null) e.real.push(Number(v.note_real));
    e.glaeser += (v.anzahl_aek || 0) + (v.anzahl_real || 0);
    proSorte.set(art, e);
  }

  const liste = [...proSorte.values()]
    .map((e) => ({
      art: e.art,
      glaeser: e.glaeser,
      anzahl: Math.max(e.aek.length, e.real.length),
      aek: e.aek.length ? mittel(e.aek) : null,
      real: e.real.length ? mittel(e.real) : null,
    }))
    .filter((e) => e.anzahl >= mindestens && (e.aek != null || e.real != null))
    .sort((a, b) => Math.max(b.aek ?? 0, b.real ?? 0) - Math.max(a.aek ?? 0, a.real ?? 0));

  const bestesVon = (feld) => liste.filter((e) => e[feld] != null)
    .sort((a, b) => b[feld] - a[feld])[0] || null;

  return {
    sorten: liste,
    lieblingAek: bestesVon('aek'),
    lieblingReal: bestesVon('real'),
  };
}

/* ===========================================================================
   Bier-Zwilling, Anti-Rekorde, Abend-Vergleich
   =========================================================================== */

/**
 * Das Kategorie-Profil eines Biers: je Kategorie der Schnitt über beide
 * Personen und alle Verkostungen.
 */
function profilVon(bierId, verkostungen) {
  const werte = {};
  for (const v of verkostungen || []) {
    if (v.bier_id !== bierId) continue;
    for (const key of ['aek', 'real']) {
      for (const [id, n] of Object.entries(notenVon(v, key))) {
        // Schluessel, die der Katalog nicht (mehr) kennt, ueberspringen. Sonst
        // stuende im Vergleich "am deutlichsten bei undefined" — die Noten
        // liegen im JSONB und ueberleben das Entfernen einer Kategorie aus
        // dem Katalog.
        if (n == null || !kategorie(id)) continue;
        (werte[id] = werte[id] || []).push(Number(n));
      }
    }
  }
  const raus = {};
  for (const [id, liste] of Object.entries(werte)) raus[id] = mittel(liste);
  return raus;
}

/**
 * Das Bier mit dem ähnlichsten Kategorie-Profil.
 *
 * "Ähnlich" heisst: über die Kategorien, die BEIDE Biere haben, ist der
 * mittlere Abstand am kleinsten. Nur die gemeinsamen zu vergleichen ist
 * wichtig — sonst gilt ein Bier, das nur nach Geschmack bewertet wurde,
 * automatisch als aehnlich zu allem.
 *
 * Mindestens zwei gemeinsame Kategorien, sonst ist es keine Aussage, sondern
 * Zufall: bei einer einzigen gemeinsamen Kategorie waeren zwei Biere mit je
 * einer 7 "identisch".
 */
export function bierZwilling(bierId, verkostungen, katalog, mindestGemeinsam = 2) {
  const eigenes = profilVon(bierId, verkostungen);
  const eigeneIds = Object.keys(eigenes);
  if (eigeneIds.length < mindestGemeinsam) return null;

  const andere = [...new Set((verkostungen || []).map((v) => v.bier_id))].filter((id) => id !== bierId);
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));

  const kandidaten = andere.map((id) => {
    const p = profilVon(id, verkostungen);
    const gemeinsam = eigeneIds.filter((k) => p[k] != null);
    if (gemeinsam.length < mindestGemeinsam) return null;
    return {
      bier: nachId.get(id) || null,
      gemeinsam: gemeinsam.length,
      abstand: mittel(gemeinsam.map((k) => Math.abs(eigenes[k] - p[k]))),
      // Wo sie sich am staerksten unterscheiden — das ist der interessante Teil.
      groessterUnterschied: gemeinsam
        .map((k) => ({ ...kategorie(k), differenz: eigenes[k] - p[k] }))
        .sort((a, b) => Math.abs(b.differenz) - Math.abs(a.differenz))[0] || null,
    };
  }).filter((k) => k && k.bier);

  if (!kandidaten.length) return null;
  return kandidaten.sort((a, b) => a.abstand - b.abstand)[0];
}

/**
 * Wo die Erinnerung trügt: das Bier, das beim zweiten Mal am stärksten
 * abgefallen ist — und das, das am meisten dazugewonnen hat.
 *
 * Verglichen werden die erste und die letzte Verkostung nach Datum der Börse.
 * Nicht der Schnitt gegen die einzelne Bewertung: der Schnitt enthaelt die
 * Bewertung selbst und daempft den Unterschied genau dann, wenn er
 * interessant wird.
 */
export function antiRekorde(verkostungen, boersen, katalog) {
  const nachBoerse = new Map((boersen || []).map((b) => [b.id, b]));
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));
  const proBier = new Map();

  for (const v of verkostungen || []) {
    const note = schnittNote(v);
    if (note == null) continue;
    const boerse = nachBoerse.get(v.boerse_id);
    if (!boerse) continue;
    if (!proBier.has(v.bier_id)) proBier.set(v.bier_id, []);
    proBier.get(v.bier_id).push({ note: Number(note), boerse, datum: String(boerse.datum || '') });
  }

  const veraenderungen = [...proBier.entries()]
    .map(([bierId, liste]) => {
      if (liste.length < 2) return null;
      const sortiert = [...liste].sort((a, b) => a.datum.localeCompare(b.datum));
      const erste = sortiert[0];
      const letzte = sortiert[sortiert.length - 1];
      return {
        bier: nachId.get(bierId) || null,
        erste, letzte,
        anzahl: sortiert.length,
        differenz: letzte.note - erste.note,
      };
    })
    .filter((e) => e && e.bier && Math.abs(e.differenz) >= 0.5);

  const absturz = [...veraenderungen].sort((a, b) => a.differenz - b.differenz)[0] || null;
  const aufsteiger = [...veraenderungen].sort((a, b) => b.differenz - a.differenz)[0] || null;

  return {
    absturz: absturz && absturz.differenz < 0 ? absturz : null,
    aufsteiger: aufsteiger && aufsteiger.differenz > 0 ? aufsteiger : null,
    alle: veraenderungen.sort((a, b) => a.differenz - b.differenz),
  };
}

/* ===========================================================================
   Nochmal kaufen?
   =========================================================================== */

/** Der Daumen einer Person zu einer Verkostung: true, false oder null. */
export const wiederVon = (v, personKey) =>
  v?.[personKey === 'aek' ? 'wieder_aek' : 'wieder_real'] ?? null;

/**
 * Wer würde was nochmal kaufen — und wo seid ihr euch einig?
 *
 * Gezählt wird nur, was auch beantwortet wurde. Ein nicht gesetzter Daumen
 * ist kein "nein"; würde man ihn mitzählen, sänke jede Quote einfach dadurch,
 * dass jemand das Feld übersprungen hat.
 *
 * `einig` sind die Biere, bei denen BEIDE ja gesagt haben — das ist die
 * Einkaufsliste. `strittig` sind die mit genau einem Ja: die interessanteren,
 * weil dort der Geschmack auseinandergeht.
 */
export function wiederkauf(verkostungen, katalog) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const quote = { aek: { ja: 0, nein: 0 }, real: { ja: 0, nein: 0 } };
  const einig = [];
  const strittig = [];

  for (const v of verkostungen || []) {
    const a = wiederVon(v, 'aek');
    const r = wiederVon(v, 'real');
    if (a === true) quote.aek.ja += 1; else if (a === false) quote.aek.nein += 1;
    if (r === true) quote.real.ja += 1; else if (r === false) quote.real.nein += 1;

    // Uneinigkeit lässt sich nur feststellen, wenn beide geantwortet haben.
    if (a == null || r == null) continue;
    const bier = bierVon.get(v.bier_id) || null;
    if (a && r) einig.push({ verkostung: v, bier });
    else if (a !== r) strittig.push({ verkostung: v, bier, dafuer: a ? 'aek' : 'real' });
  }

  // Je Bier nur einmal. Dasselbe Bier kann an mehreren Abenden vorkommen —
  // eine Einkaufsliste, die "Augustiner Helles" zweimal nennt, ist keine.
  // Es gilt die JUENGSTE Verkostung: wenn ihr eure Meinung geaendert habt,
  // zaehlt die letzte.
  const jeBier = (liste) => {
    const raus = new Map();
    for (const e of liste) {
      const vorhanden = raus.get(e.verkostung.bier_id);
      if (!vorhanden || e.verkostung.id > vorhanden.verkostung.id) {
        raus.set(e.verkostung.bier_id, e);
      }
    }
    return [...raus.values()];
  };

  const anteil = (q) => (q.ja + q.nein ? q.ja / (q.ja + q.nein) : null);
  return {
    quote,
    anteilAek: anteil(quote.aek),
    anteilReal: anteil(quote.real),
    einig: jeBier(einig),
    strittig: jeBier(strittig),
    beantwortet: quote.aek.ja + quote.aek.nein + quote.real.ja + quote.real.nein,
  };
}

/* ===========================================================================
   Notendrift über den Abend
   =========================================================================== */

/**
 * Werden eure Noten im Lauf eines Abends milder oder strenger?
 *
 * Die Reihenfolge steht nirgends als Feld — sie steckt in der id, weil die
 * Verkostungen in der Reihenfolge angelegt werden, in der ihr trinkt. Genau
 * wie bei den Spielen eines Abends.
 *
 * Gemittelt wird über die POSITION, nicht über die Zeit: das erste Bier jedes
 * Abends bildet Position 1, das zweite Position 2 und so weiter. Anders ginge
 * es nicht — es gibt keine Uhrzeit je Verkostung.
 *
 * Zwei Vorbehalte, die das Ergebnis mitbestimmen und deshalb mitgeliefert
 * werden:
 *   - Späte Positionen kommen aus immer weniger Abenden. Position 9 kann aus
 *     einem einzigen stammen, und dann ist sie kein Trend, sondern ein Bier.
 *   - Ihr sucht euch die Reihenfolge selbst aus. Wer das Beste zum Schluss
 *     aufhebt, erzeugt einen Anstieg, der nichts mit Milde zu tun hat.
 */
export function notenDrift(verkostungen, boersen, mindestensAbende = 2) {
  const nachBoerse = new Map();
  for (const v of verkostungen || []) {
    if (!nachBoerse.has(v.boerse_id)) nachBoerse.set(v.boerse_id, []);
    nachBoerse.get(v.boerse_id).push(v);
  }

  const summe = new Map();  // Position -> { noten: [], abende: Set }
  for (const [boerseId, liste] of nachBoerse) {
    const chronologisch = [...liste].sort((a, b) => a.id - b.id);
    chronologisch.forEach((v, i) => {
      const note = schnittNote(v);
      if (note == null) return;
      const pos = i + 1;
      if (!summe.has(pos)) summe.set(pos, { noten: [], abende: new Set() });
      const eintrag = summe.get(pos);
      eintrag.noten.push(note);
      eintrag.abende.add(boerseId);
    });
  }

  const punkte = [...summe.entries()]
    .map(([position, e]) => ({
      position,
      schnitt: mittel(e.noten),
      anzahl: e.noten.length,
      abende: e.abende.size,
    }))
    .filter((p) => p.abende >= mindestensAbende)
    .sort((a, b) => a.position - b.position);

  if (punkte.length < 2) {
    return { punkte, richtung: null, unterschied: null, abende: nachBoerse.size };
  }

  // Erste gegen zweite Hälfte statt erster gegen letzter Punkt: ein einzelnes
  // Ausreißerbier am Anfang oder Ende würde die Aussage sonst allein tragen.
  const mitte = Math.floor(punkte.length / 2);
  const frueh = mittel(punkte.slice(0, mitte).map((p) => p.schnitt));
  const spaet = mittel(punkte.slice(punkte.length - mitte).map((p) => p.schnitt));
  const unterschied = (spaet ?? 0) - (frueh ?? 0);

  return {
    punkte,
    frueh,
    spaet,
    unterschied,
    // Unter einem Viertelpunkt ist das Rauschen, keine Richtung.
    richtung: Math.abs(unterschied) < 0.25 ? 'gleich' : (unterschied > 0 ? 'milder' : 'strenger'),
    abende: nachBoerse.size,
    boersen: (boersen || []).length,
  };
}
