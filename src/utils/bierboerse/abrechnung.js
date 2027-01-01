import { bestenListe, boersenStatistik, mittel, schnittNote } from './bewertung';
import { preisLeistung } from './bilanz';
import { PERSONEN } from './daten';
import { geschmacksDuell } from './geschmack';

/** Wer hat bezahlt — die drei Möglichkeiten. */
export const ZAHLER = [
  { id: 'AEK', label: 'Alexander', farbe: 'text-system-blue', balken: 'bg-system-blue' },
  { id: 'Real', label: 'Philip', farbe: 'text-system-red', balken: 'bg-system-red' },
  { id: 'geteilt', label: 'Geteilt', farbe: 'text-text-secondary', balken: 'bg-text-tertiary/50' },
];

/**
 * Wer hat an einem Abend wie viel bezahlt — und wie viel getrunken.
 *
 * Zwei verschiedene Zahlen: wer eine Runde ausgibt, hat sie bezahlt, aber
 * nicht unbedingt getrunken. Die Differenz ist am Ende die interessante.
 */
export function rechnung(verkostungen) {
  const raus = {
    AEK: { bezahlt: 0, getrunken: 0, runden: 0 },
    Real: { bezahlt: 0, getrunken: 0, runden: 0 },
    geteilt: { bezahlt: 0, runden: 0 },
    offen: 0,
    offeneRunden: 0,
  };
  // Der Ausgleich zaehlt NUR ueber zugeordnete Runden: > 0 heisst, Philip
  // schuldet Alexander. Nicht erfasste Biere duerfen hier nicht mitlaufen —
  // wer sie bezahlt hat, weiss niemand, und sie wuerden den Betrag je nach
  // Trinkmenge in die eine oder andere Richtung verschieben.
  let ausgleich = 0;
  for (const v of verkostungen || []) {
    const preis = Number(v.preis) || 0;
    const aek = v.anzahl_aek || 0;
    const real = v.anzahl_real || 0;
    const summe = preis * (aek + real);
    raus.AEK.getrunken += preis * aek;
    raus.Real.getrunken += preis * real;
    if (v.bezahlt_von === 'AEK') {
      raus.AEK.bezahlt += summe; raus.AEK.runden += 1;
      ausgleich += preis * real;              // Philip trank auf Alexanders Deckel
    } else if (v.bezahlt_von === 'Real') {
      raus.Real.bezahlt += summe; raus.Real.runden += 1;
      ausgleich -= preis * aek;
    } else if (v.bezahlt_von === 'geteilt') {
      raus.AEK.bezahlt += summe / 2; raus.Real.bezahlt += summe / 2;
      raus.geteilt.bezahlt += summe; raus.geteilt.runden += 1;
      // Jeder zahlt die Haelfte, getrunken hat aber selten jeder die Haelfte.
      ausgleich += summe / 2 - preis * aek;
    } else {
      raus.offen += summe;
      raus.offeneRunden += 1;
    }
  }
  // Wer mehr bezahlt hat, als er getrunken hat, liegt vorn.
  raus.saldo = {
    AEK: raus.AEK.bezahlt - raus.AEK.getrunken,
    Real: raus.Real.bezahlt - raus.Real.getrunken,
  };
  raus.ausgleich = ausgleich;
  raus.zugeordnet = raus.AEK.runden + raus.Real.runden + raus.geteilt.runden;
  return raus;
}

/** Kennzahlen einer Börse für den Vergleich zweier Abende. */
export function abendKennzahlen(boerse, verkostungen, katalog) {
  if (!boerse) return null;
  const eigene = (verkostungen || []).filter((v) => v.boerse_id === boerse.id);
  const stat = boersenStatistik(eigene, katalog);
  const beste = bestenListe(eigene, katalog);
  const noten = eigene.map(schnittNote).filter((n) => n != null);
  return {
    boerse,
    biere: stat.biere,
    glaeser: stat.glaeser,
    liter: stat.liter,
    ausgaben: stat.ausgaben,
    jeGlas: stat.glaeser ? stat.ausgaben / stat.glaeser : null,
    schnitt: mittel(noten),
    sieger: beste[0] || null,
    standardglaeser: stat.standardglaeser,
  };
}

/**
 * Ein Abend als Text zum Verschicken.
 *
 * Bewusst reiner Text und kein Bild: er landet in WhatsApp, wo Text zitierbar
 * und durchsuchbar ist, und er funktioniert auch, wenn jemand die App gar
 * nicht hat.
 *
 * Deutsche Zahlen, keine Emoji — dieselbe Sprache wie in der App. Leere
 * Abschnitte fallen weg, statt als "Sieger: —" dazustehen.
 */
export function abendText(boerse, verkostungen, katalog) {
  const eigene = (verkostungen || []).filter((v) => v.boerse_id === boerse.id);
  const stat = boersenStatistik(eigene, katalog);
  const beste = bestenListe(eigene, katalog);
  const kasse = rechnung(eigene);
  const duell = geschmacksDuell(eigene, katalog);
  const pl = preisLeistung(eigene, katalog);

  const zahl1 = (n) => n == null ? '—' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: 1 });
  // Noten immer mit einer Nachkommastelle, wie in der App. Sonst stand im
  // Text "Alexander 3, Philip 9" neben "Bestes Bier: Salvator (6,5)".
  const note1 = (n) => n == null ? '—'
    : Number(n).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const geld = (n) => `${Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const datumText = boerse.datum
    ? new Date(boerse.datum).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '';

  const zeilen = [];
  zeilen.push(boerse.name);
  zeilen.push([datumText, boerse.ort].filter(Boolean).join(' · '));
  zeilen.push('');
  zeilen.push([
    `${stat.biere} ${stat.biere === 1 ? 'Bier' : 'Biere'}`,
    `${stat.glaeser} ${stat.glaeser === 1 ? 'Glas' : 'Gläser'}`,
    `${zahl1(stat.liter)} l`,
    geld(stat.ausgaben),
  ].join(' · '));

  if (beste.length) {
    zeilen.push('');
    zeilen.push(`Bestes Bier: ${beste[0].bier?.name || 'Unbekannt'} (${note1(beste[0].note)})`);
    if (beste.length > 1) {
      const letztes = beste[beste.length - 1];
      zeilen.push(`Schlusslicht: ${letztes.bier?.name || 'Unbekannt'} (${note1(letztes.note)})`);
    }
  }
  if (pl.sieger) {
    zeilen.push(`Preis-Leistung: ${pl.sieger.bier.name} (${note1(pl.sieger.punkteJeEuro)} Punkte je Euro)`);
  }
  if (duell.streit && duell.streit.abstand >= 2) {
    zeilen.push(`Größter Streit: ${duell.streit.bier?.name || 'Unbekannt'} — `
      + `Alexander ${note1(duell.streit.aek)}, Philip ${note1(duell.streit.real)}`);
  }

  zeilen.push('');
  for (const person of PERSONEN) {
    const s = stat.proPerson[person.team];
    if (!s.glaeser && s.schnitt == null) continue;
    zeilen.push(`${person.name}: ${s.glaeser} ${s.glaeser === 1 ? 'Glas' : 'Gläser'}`
      + `, ${geld(s.ausgaben)}`
      + (s.schnitt == null ? '' : `, Ø ${note1(s.schnitt)}`));
  }

  if (kasse.zugeordnet > 0) {
    zeilen.push('');
    zeilen.push(Math.abs(kasse.ausgleich) < 0.01
      ? 'Rechnung: ausgeglichen.'
      : kasse.ausgleich > 0
        ? `Philip schuldet Alexander ${geld(kasse.ausgleich)}.`
        : `Alexander schuldet Philip ${geld(-kasse.ausgleich)}.`);
  }

  if (boerse.notiz) {
    zeilen.push('');
    zeilen.push(boerse.notiz);
  }

  return zeilen.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Verlauf über die Abende — was sich von Bierbörse zu Bierbörse verändert.
 *
 * Bisher gab es je Abend eine Zeile in der Bilanz. Eine Zeile sagt aber
 * nicht, ob es mehr wird: dafür muss man die Abende nebeneinanderlegen.
 *
 * ÄLTESTE ZUERST — eine Zeitachse liest man von links nach rechts. Die
 * Bilanz sortiert sonst neueste zuerst; hier wäre das rückwärts.
 *
 * Abende OHNE Verkostungen bleiben drin, mit ihren Nullen. Sie sind erfasst
 * worden, also haben sie stattgefunden; sie zu überspringen würde eine Lücke
 * im Verlauf zu einer geraden Linie glätten.
 */
export function abendVerlauf(boersen, verkostungen, katalog) {
  return [...(boersen || [])]
    .sort((a, b) => String(a.datum || '').localeCompare(String(b.datum || '')))
    .map((b) => {
      const eigene = (verkostungen || []).filter((v) => v.boerse_id === b.id);
      const s = boersenStatistik(eigene, katalog);
      const noten = eigene.map(schnittNote).filter((n) => n != null);
      return {
        boerse: b,
        datum: b.datum || null,
        biere: s.biere,
        glaeser: s.glaeser,
        liter: s.liter,
        ausgaben: s.ausgaben,
        standardglaeser: s.standardglaeser ?? null,
        schnitt: noten.length ? mittel(noten) : null,
        // Preis je Glas — die einzige Zahl, die zwei unterschiedlich lange
        // Abende vergleichbar macht.
        proGlas: s.glaeser ? s.ausgaben / s.glaeser : null,
      };
    });
}

/**
 * Der Verlauf INNERHALB eines Abends — wie sich das Trinken aufbaut.
 *
 * Aufsummiert in der Reihenfolge der Eintragung: nach dem dritten Bier steht
 * da, wie viel bis dahin zusammengekommen ist. Das ist die Frage am Abend
 * selbst („wie viel war das jetzt schon"), und sie ist mit den Einzelzeilen
 * nicht zu beantworten, ohne im Kopf zu addieren.
 *
 * Die REIHENFOLGE ist die der id, nicht die einer Uhrzeit: eine Uhrzeit wird
 * nicht erfasst. Das stimmt, solange man einträgt, während man trinkt — und
 * genau dafür ist die App gedacht.
 */
export function abendTrinkverlauf(verkostungen, katalog) {
  const nachId = new Map((katalog || []).map((b) => [b.id, b]));
  let glaeser = 0, ml = 0, ausgaben = 0, alkoholMl = 0;

  return [...(verkostungen || [])]
    .sort((a, b) => (a.id || 0) - (b.id || 0))
    .map((v) => {
      const bier = nachId.get(v.bier_id);
      const n = (v.anzahl_aek || 0) + (v.anzahl_real || 0);
      glaeser += n;
      ml += (v.groesse_ml || 0) * n;
      ausgaben += (Number(v.preis) || 0) * n;
      alkoholMl += (v.groesse_ml || 0) * n * ((Number(bier?.alkohol) || 0) / 100);
      return {
        id: v.id,
        name: bier?.name || '—',
        glaeser, liter: ml / 1000, ausgaben,
        // Standardglaeser: 12 g reiner Alkohol, Dichte 0,789 g/ml.
        standardglaeser: (alkoholMl * 0.789) / 12,
        note: schnittNote(v),
      };
    });
}
