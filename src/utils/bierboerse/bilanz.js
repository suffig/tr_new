import { rechnung } from './abrechnung';
import { boersenStatistik, mittel, notenVon, schnittNote } from './bewertung';
import { PERSONEN } from './daten';

/**
 * Preis-Leistung über alle Börsen.
 *
 * Zwei Sieger, weil "Preis-Leistung" zwei verschiedene Dinge heissen kann:
 *
 *   gerechnet   Notenpunkte je Euro Literpreis. Rein objektiv, aus Note,
 *               Preis und Glasgroesse. Bevorzugt naturgemaess das Billige —
 *               genau das ist die Frage "was war am meisten fuers Geld".
 *   gefuehlt    Eure eigene Kategorie "Preis-Leistung", falls vergeben.
 *               Da steckt drin, was die Rechnung nicht weiss: dass fuer ein
 *               Salvator eben 5 € in Ordnung gehen.
 *
 * Die beiden auseinanderzuhalten ist wichtiger, als sie zu einer Zahl zu
 * verruehren — wenn sie auseinanderlaufen, ist das die interessante Aussage.
 *
 * Der Literpreis statt des Glaspreises, weil 0,3 l fuer 3,80 € und 0,5 l fuer
 * 4,50 € sonst nicht vergleichbar waeren.
 */
export function preisLeistung(verkostungen, katalog) {
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));

  // Je Bier zusammenfassen: dasselbe Bier auf zwei Abenden ist ein Bier.
  const proBier = new Map();
  for (const v of verkostungen || []) {
    const note = schnittNote(v);
    if (note == null || v.preis == null || !(v.groesse_ml > 0)) continue;
    const e = proBier.get(v.bier_id) || { bier_id: v.bier_id, noten: [], literpreise: [], glaeser: 0 };
    e.noten.push(Number(note));
    e.literpreise.push((Number(v.preis) / v.groesse_ml) * 1000);
    e.glaeser += (v.anzahl_aek || 0) + (v.anzahl_real || 0);
    proBier.set(v.bier_id, e);
  }

  const gerechnet = [...proBier.values()]
    .map((e) => {
      const note = mittel(e.noten);
      const literpreis = mittel(e.literpreise);
      return {
        bier: nachId.get(e.bier_id) || null,
        note,
        literpreis,
        glaeser: e.glaeser,
        // Punkte je Euro Literpreis. Ein Bier, das 8 Punkte holt und 4 € je
        // Liter kostet, bringt 2,0 Punkte pro Euro.
        punkteJeEuro: literpreis > 0 ? note / literpreis : null,
      };
    })
    .filter((e) => e.bier && e.punkteJeEuro != null)
    .sort((a, b) => b.punkteJeEuro - a.punkteJeEuro);

  // Gefuehlt: Schnitt der Kategorie "preisleistung" ueber beide Personen.
  const gefuehltMap = new Map();
  for (const v of verkostungen || []) {
    for (const key of ['aek', 'real']) {
      const n = notenVon(v, key).preisleistung;
      if (n == null) continue;
      const e = gefuehltMap.get(v.bier_id) || { bier_id: v.bier_id, werte: [] };
      e.werte.push(Number(n));
      gefuehltMap.set(v.bier_id, e);
    }
  }
  const gefuehlt = [...gefuehltMap.values()]
    .map((e) => ({ bier: nachId.get(e.bier_id) || null, note: mittel(e.werte), anzahl: e.werte.length }))
    .filter((e) => e.bier)
    .sort((a, b) => b.note - a.note);

  // "Geldverbrennung": teuer und trotzdem unter dem Schnitt. Nur melden, wenn
  // es wirklich einen Ausreisser gibt — sonst wird das teuerste Bier auch dann
  // angeprangert, wenn es gut war.
  const schnittAlle = mittel(gerechnet.map((e) => e.note));
  const teuerUndMau = [...gerechnet]
    .filter((e) => schnittAlle != null && e.note < schnittAlle)
    .sort((a, b) => b.literpreis - a.literpreis)[0] || null;

  return {
    gerechnet,
    gefuehlt,
    sieger: gerechnet[0] || null,
    schlusslicht: gerechnet.length > 1 ? gerechnet[gerechnet.length - 1] : null,
    gefuehlterSieger: gefuehlt[0] || null,
    teuerUndMau,
    // Laufen objektiver und gefuehlter Sieger auseinander? Das ist die
    // eigentliche Aussage der Karte.
    einig: !!(gerechnet[0] && gefuehlt[0] && gerechnet[0].bier?.id === gefuehlt[0].bier?.id),
  };
}

/* ===========================================================================
   Bilanz über alle Börsen
   =========================================================================== */

/**
 * Alles zusammengezaehlt.
 *
 * Bis hierher endete jede Auswertung an der Boersengrenze: die Karte zeigte
 * einen Abend, das Bier-Detail ein Bier. Wie viel ihr insgesamt getrunken,
 * ausgegeben und wie sich das ueber die Abende entwickelt hat, stand nirgends.
 */
export function gesamtBilanz(boersen, verkostungen, katalog) {
  const alle = verkostungen || [];
  const gesamt = boersenStatistik(alle, katalog);
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));

  // Je Boerse eine Zeile, aelteste zuerst — so liest sich der Verlauf von
  // links nach rechts wie eine Zeitachse.
  const proBoerse = (boersen || []).map((b) => {
    const eigene = alle.filter((v) => v.boerse_id === b.id);
    const s = boersenStatistik(eigene, katalog);
    const noten = eigene.map(schnittNote).filter((n) => n != null);
    return {
      boerse: b,
      biere: s.biere,
      glaeser: s.glaeser,
      liter: s.liter,
      ausgaben: s.ausgaben,
      schnitt: mittel(noten),
      proGlas: s.glaeser ? s.ausgaben / s.glaeser : null,
    };
  }).sort((a, b) => String(a.boerse.datum || '').localeCompare(String(b.boerse.datum || '')));

  const mitGlaesern = proBoerse.filter((e) => e.glaeser > 0);
  const bestesVon = (liste, feld) => liste.filter((e) => e[feld] != null)
    .sort((a, b) => b[feld] - a[feld])[0] || null;

  // Literpreis je Verkostung — die ehrlichste Preisangabe, weil sie 0,3 l
  // und 0,5 l vergleichbar macht.
  const literpreise = alle
    .filter((v) => v.preis != null && v.groesse_ml > 0)
    .map((v) => ({ v, bier: nachId.get(v.bier_id) || null, preis: (Number(v.preis) / v.groesse_ml) * 1000 }));

  return {
    boersen: (boersen || []).length,
    verschiedeneBiere: new Set(alle.map((v) => v.bier_id)).size,
    ...gesamt,
    proBoerse,
    rechnung: rechnung(alle),
    rekorde: {
      teuersterAbend: bestesVon(mitGlaesern, 'ausgaben'),
      groessterAbend: bestesVon(mitGlaesern, 'glaeser'),
      besterAbend: bestesVon(mitGlaesern, 'schnitt'),
      teuerstesGlas: literpreise.length ? [...literpreise].sort((a, b) => b.preis - a.preis)[0] : null,
      guenstigstesGlas: literpreise.length ? [...literpreise].sort((a, b) => a.preis - b.preis)[0] : null,
    },
  };
}

/* ===========================================================================
   Brauereien
   =========================================================================== */

/**
 * Was ihr von welcher Brauerei getrunken und wie ihr es bewertet habt.
 *
 * Die Angaben lagen längst im Katalog — ausgewertet wurde bisher nur die
 * Sorte. Dabei ist „von wem" beim Einkauf die nützlichere Frage: eine Sorte
 * sagt, was ihr mögt, eine Brauerei sagt, wo ihr es bekommt.
 *
 * `mindestens` filtert Zufallstreffer: bei EINEM Bier ist der Schnitt der
 * Brauerei die Note dieses einen Bieres und keine Aussage über die Brauerei.
 * Die Liste enthält sie trotzdem — nur die Bestenliste nicht.
 */
export function brauereiStatistik(verkostungen, katalog, mindestens = 2) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const nach = new Map();

  for (const v of verkostungen || []) {
    const bier = bierVon.get(v.bier_id);
    const name = bier?.brauerei;
    if (!name) continue;
    if (!nach.has(name)) {
      nach.set(name, { brauerei: name, biere: new Set(), glaeser: 0, ausgaben: 0, noten: [] });
    }
    const e = nach.get(name);
    e.biere.add(v.bier_id);
    const glaeser = (v.anzahl_aek || 0) + (v.anzahl_real || 0);
    e.glaeser += glaeser;
    // Preis ist der Preis EINES Glases — mal der Anzahl, sonst zählt eine
    // Runde für sechs so viel wie ein einzelnes Glas.
    e.ausgaben += (Number(v.preis) || 0) * glaeser;
    const n = schnittNote(v);
    if (n != null) e.noten.push(n);
  }

  const liste = [...nach.values()].map((e) => ({
    brauerei: e.brauerei,
    biere: e.biere.size,
    glaeser: e.glaeser,
    ausgaben: e.ausgaben,
    schnitt: e.noten.length ? mittel(e.noten) : null,
    bewertet: e.noten.length,
  }));

  return {
    // Nach Gläsern: „wovon habt ihr am meisten getrunken".
    liste: [...liste].sort((a, b) => b.glaeser - a.glaeser
      || String(a.brauerei).localeCompare(String(b.brauerei), 'de')),
    // Nach Note, aber erst ab genug Bewertungen.
    beste: [...liste]
      .filter((x) => x.schnitt != null && x.bewertet >= mindestens)
      .sort((a, b) => b.schnitt - a.schnitt),
    mindestens,
  };
}

/* ===========================================================================
   Herkunft, Stärke und Preis je 100 ml
   =========================================================================== */

/**
 * Woher eure Biere kommen.
 *
 * Das Land wird seit db-Anfang erfasst und war nie ausgewertet. Gezählt
 * werden GLÄSER, nicht Sorten: fünf deutsche Biere einmal probiert sagen etwas
 * anderes als ein belgisches, von dem ihr zehn getrunken habt.
 *
 * Biere ohne Landangabe kommen als eigene Zeile — verschweigen wäre schlimmer,
 * denn dann summierte sich die Verteilung nicht auf das, was ihr getrunken
 * habt.
 */
export function herkunftVerteilung(verkostungen, katalog) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const z = new Map();
  let ohneAngabe = 0, gesamt = 0;

  for (const v of verkostungen || []) {
    const glaeser = (v.anzahl_aek || 0) + (v.anzahl_real || 0);
    if (!glaeser) continue;
    gesamt += glaeser;
    const land = bierVon.get(v.bier_id)?.land;
    if (!land) { ohneAngabe += glaeser; continue; }
    z.set(land, (z.get(land) || 0) + glaeser);
  }

  return {
    liste: [...z.entries()]
      .map(([land, glaeser]) => ({ land, glaeser, anteil: gesamt ? glaeser / gesamt : 0 }))
      .sort((a, b) => b.glaeser - a.glaeser || String(a.land).localeCompare(String(b.land), 'de')),
    ohneAngabe, gesamt,
  };
}

/**
 * Wird es im Lauf des Abends stärker?
 *
 * Nach POSITION im Abend, wie bei der Notendrift — eine Uhrzeit je Bier gibt
 * es nicht. Gewichtet nach Gläsern: ein Doppelbock, von dem einer nippt,
 * verschiebt den Schnitt sonst so stark wie drei geteilte Halbe.
 *
 * Positionen aus weniger als zwei Abenden fallen raus: eine „Position 8" aus
 * einem einzigen Abend ist kein Trend, sondern ein Bier.
 */
export function alkoholVerlauf(verkostungen, katalog, mindestensAbende = 2) {
  // Der Alkoholgehalt haengt am BIER, nicht an der Verkostung — die Zeile
  // kennt nur Preis, Groesse, Anzahl und Noten.
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const nachBoerse = new Map();
  for (const v of verkostungen || []) {
    if (!nachBoerse.has(v.boerse_id)) nachBoerse.set(v.boerse_id, []);
    nachBoerse.get(v.boerse_id).push(v);
  }

  const summe = new Map();
  for (const [boerseId, liste] of nachBoerse) {
    [...liste].sort((a, b) => a.id - b.id).forEach((v, i) => {
      const prozent = Number(bierVon.get(v.bier_id)?.alkohol);
      if (!Number.isFinite(prozent)) return;
      const glaeser = (v.anzahl_aek || 0) + (v.anzahl_real || 0);
      if (!glaeser) return;
      const pos = i + 1;
      if (!summe.has(pos)) summe.set(pos, { gewicht: 0, produkt: 0, abende: new Set() });
      const e = summe.get(pos);
      e.gewicht += glaeser;
      e.produkt += prozent * glaeser;
      e.abende.add(boerseId);
    });
  }

  const punkte = [...summe.entries()]
    .map(([position, e]) => ({
      position,
      schnitt: e.gewicht ? Math.round((e.produkt / e.gewicht) * 10) / 10 : null,
      abende: e.abende.size,
    }))
    .filter((p) => p.schnitt != null && p.abende >= mindestensAbende)
    .sort((a, b) => a.position - b.position);

  if (punkte.length < 2) return { punkte, richtung: null, unterschied: null };

  const mitte = Math.floor(punkte.length / 2);
  const frueh = mittel(punkte.slice(0, mitte).map((p) => p.schnitt));
  const spaet = mittel(punkte.slice(punkte.length - mitte).map((p) => p.schnitt));
  const unterschied = (spaet ?? 0) - (frueh ?? 0);
  return {
    punkte, frueh, spaet, unterschied,
    // Unter 0,3 Prozentpunkten ist das Rauschen, keine Richtung.
    richtung: Math.abs(unterschied) < 0.3 ? 'gleich' : (unterschied > 0 ? 'stärker' : 'leichter'),
  };
}

/**
 * Preis je 100 ml — der ehrliche Vergleich zwischen 0,33 und 0,5.
 *
 * Der reine Glaspreis taeuscht: 4,00 € fuer eine Halbe ist guenstiger als
 * 3,20 € fuer eine 0,33. Bisher wurde das nur fuer ganze Abende gerechnet
 * ("guenstigster Liter"), nie je Bier.
 *
 * Nur Verkostungen mit Preis UND Groesse — ohne beides gibt es keinen
 * Vergleich, und ein geschaetzter waere schlimmer als keiner.
 */
export function preisJe100ml(verkostungen, katalog) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const z = new Map();

  for (const v of verkostungen || []) {
    const preis = Number(v.preis), ml = Number(v.groesse_ml);
    if (!Number.isFinite(preis) || !Number.isFinite(ml) || ml <= 0 || preis <= 0) continue;
    const bier = bierVon.get(v.bier_id);
    if (!bier) continue;
    const je100 = (preis / ml) * 100;
    // Mehrfach getrunken: der juengste Preis gilt — Preise aendern sich.
    const alt = z.get(bier.id);
    if (!alt || (v.id || 0) > alt.stand) {
      z.set(bier.id, { bier, je100, preis, ml, stand: v.id || 0 });
    }
  }

  const liste = [...z.values()]
    .map(({ bier, je100, preis, ml }) => ({
      bier, je100: Math.round(je100 * 100) / 100, preis, ml,
    }))
    .sort((a, b) => a.je100 - b.je100);

  return { liste, guenstigstes: liste[0] || null, teuerstes: liste[liste.length - 1] || null };
}

/**
 * Vollständige Übersicht über ein Listenfeld — Sorten, Länder, Brauereien.
 *
 * WARUM ES DAS ZUSÄTZLICH ZU sortenVorliebe/herkunftVerteilung GIBT
 * Jene beiden werten aus, was GETRUNKEN wurde: sie laufen über die
 * Verkostungen und kennen deshalb nur, was auch im Glas war. Wer in der
 * Verwaltung „Export" anlegt, sucht es danach in der Bilanz vergeblich — und
 * das sieht aus, als sei das Anlegen nicht angekommen.
 *
 * Diese Funktion kennt drei Quellen und hält sie auseinander:
 *   1. Werte aus Verkostungen  → mit Gläsern, Ausgaben, Schnitt
 *   2. Werte an Bieren im Katalog, die noch nie getrunken wurden
 *   3. Werte, die nur auf Vorrat angelegt sind (eigene_listen)
 *
 * Die Zahlen bleiben dabei ehrlich: ein nie getrunkener Wert bekommt keine
 * erfundene Null-Note, sondern `schnitt: null` und `getrunken: false`. Die
 * Anzeige kann das dann als „noch nicht getrunken" ausweisen, statt eine
 * Auswertung vorzutäuschen, die es nicht gibt.
 */
export function bestandNachFeld(feld, katalog, verkostungen, vorrat = []) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const nach = new Map();

  const eintrag = (wert) => {
    if (!nach.has(wert)) {
      nach.set(wert, { wert, biere: new Set(), glaeser: 0, ausgaben: 0, noten: [], verkostungen: 0 });
    }
    return nach.get(wert);
  };

  // 1. + Zahlen aus den Verkostungen
  for (const v of verkostungen || []) {
    const wert = bierVon.get(v.bier_id)?.[feld];
    if (!wert) continue;
    const e = eintrag(wert);
    e.biere.add(v.bier_id);
    e.verkostungen += 1;
    const glaeser = (v.anzahl_aek || 0) + (v.anzahl_real || 0);
    e.glaeser += glaeser;
    e.ausgaben += (Number(v.preis) || 0) * glaeser;
    const n = schnittNote(v);
    if (n != null) e.noten.push(n);
  }

  // 2. Biere im Katalog, die den Wert tragen — auch nie getrunkene. Sonst
  //    fehlte ein Bier, das jemand angelegt, aber noch nicht probiert hat.
  for (const b of katalog || []) {
    const wert = b?.[feld];
    if (!wert) continue;
    eintrag(wert).biere.add(b.id);
  }

  // 3. Reiner Vorrat: angelegt, aber noch an keinem Bier.
  for (const wert of vorrat || []) {
    if (wert) eintrag(wert);
  }

  return [...nach.values()]
    .map((e) => ({
      wert: e.wert,
      biere: e.biere.size,
      glaeser: e.glaeser,
      ausgaben: e.ausgaben,
      verkostungen: e.verkostungen,
      schnitt: e.noten.length ? mittel(e.noten) : null,
      bewertet: e.noten.length,
      getrunken: e.glaeser > 0,
    }))
    // Getrunkenes zuerst und darin nach Gläsern; der Rest alphabetisch
    // hinterher, damit die Liste nicht mit lauter Nullen anfängt.
    .sort((a, b) =>
      (b.getrunken - a.getrunken)
      || (b.glaeser - a.glaeser)
      || String(a.wert).localeCompare(String(b.wert), 'de'));
}

/**
 * Was dasselbe Bier über die Abende gekostet hat.
 *
 * NUR BIERE MIT MINDESTENS ZWEI PREISEN
 * Ein einzelner Preis ist keine Entwicklung. Und Verkostungen ohne Preis
 * fallen raus, statt als 0 € durchzugehen — ein nicht eingetragener Preis
 * ist kein geschenktes Bier.
 *
 * Sortiert wird nach Datum der Börse, nicht nach id: die Abende werden nicht
 * zwingend in der Reihenfolge eingetragen, in der sie stattgefunden haben.
 */
export function preisEntwicklungJeBier(verkostungen, boersen, katalog, mindestens = 2) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));
  const boerseVon = new Map((boersen || []).map((b) => [b.id, b]));
  const proBier = new Map();

  for (const v of verkostungen || []) {
    const preis = Number(v.preis);
    if (!Number.isFinite(preis) || v.preis == null) continue;
    const bier = bierVon.get(v.bier_id);
    if (!bier) continue;
    const datum = boerseVon.get(v.boerse_id)?.datum || null;
    if (!proBier.has(v.bier_id)) proBier.set(v.bier_id, { bier, punkte: [] });
    proBier.get(v.bier_id).punkte.push({
      datum, preis, ml: v.groesse_ml || null,
      // Preis je 100 ml macht 0,33-l- und 0,5-l-Glaeser vergleichbar.
      je100: v.groesse_ml ? (preis / v.groesse_ml) * 100 : null,
    });
  }

  return [...proBier.values()]
    .map((e) => {
      const punkte = e.punkte.sort((a, b) => String(a.datum || '').localeCompare(String(b.datum || '')));
      const erst = punkte[0], letzt = punkte.at(-1);
      return {
        bier: e.bier,
        punkte,
        erster: erst.preis,
        letzter: letzt.preis,
        differenz: letzt.preis - erst.preis,
        guenstigster: Math.min(...punkte.map((p) => p.preis)),
        teuerster: Math.max(...punkte.map((p) => p.preis)),
      };
    })
    .filter((e) => e.punkte.length >= mindestens)
    // Die groesste Veraenderung zuerst — egal in welche Richtung.
    .sort((a, b) => Math.abs(b.differenz) - Math.abs(a.differenz));
}

/**
 * Trinkprofil je Person über alle Abende.
 *
 * Die Einzelwerte gibt es je Abend; was fehlte, war die Gesamtsicht — wer
 * trinkt mehr, wer teurer, wer stärker, wer bewertet strenger.
 *
 * WAS HIER BEWUSST NICHT PASSIERT
 * Die Ausgaben sind das, was die getrunkenen Gläser GEKOSTET haben, nicht
 * das, was jemand bezahlt hat. Wer zahlt, steht in `bezahlt_von` und ist
 * eine andere Frage (die Abrechnung). Beides zu vermischen ergäbe eine Zahl,
 * die keine von beiden ist.
 */
export function trinkprofil(verkostungen, katalog) {
  const bierVon = new Map((katalog || []).map((b) => [b.id, b]));

  return PERSONEN.map((p) => {
    const feld = p.key === 'aek' ? 'anzahl_aek' : 'anzahl_real';
    const noteFeld = p.key === 'aek' ? 'note_aek' : 'note_real';
    let glaeser = 0, ml = 0, ausgaben = 0, alkoholMl = 0;
    const noten = [];
    const biere = new Set();
    const sorten = new Map();

    for (const v of verkostungen || []) {
      const n = Number(v[feld]) || 0;
      if (n > 0) {
        const bier = bierVon.get(v.bier_id);
        glaeser += n;
        ml += (v.groesse_ml || 0) * n;
        ausgaben += (Number(v.preis) || 0) * n;
        alkoholMl += (v.groesse_ml || 0) * n * ((Number(bier?.alkohol) || 0) / 100);
        biere.add(v.bier_id);
        if (bier?.art) sorten.set(bier.art, (sorten.get(bier.art) || 0) + n);
      }
      // Bewertet werden kann auch ohne eigenes Glas — der Schluck vom anderen.
      const note = v[noteFeld];
      if (note != null) noten.push(Number(note));
    }

    const liebling = [...sorten.entries()].sort((a, b) => b[1] - a[1])[0] || null;
    return {
      ...p,
      glaeser,
      liter: ml / 1000,
      ausgaben,
      biere: biere.size,
      proGlas: glaeser ? ausgaben / glaeser : null,
      // Durchschnittlicher Alkoholgehalt des Getrunkenen, nach Menge gewichtet:
      // ein Doppelbock, von dem nur genippt wurde, soll den Schnitt nicht so
      // heben wie drei Glaeser davon.
      staerke: ml ? (alkoholMl / ml) * 100 : null,
      standardglaeser: alkoholMl * 0.789 / 12,
      schnitt: noten.length ? mittel(noten) : null,
      bewertet: noten.length,
      lieblingssorte: liebling ? { art: liebling[0], glaeser: liebling[1] } : null,
    };
  });
}
