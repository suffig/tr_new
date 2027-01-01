import { supabaseDb } from '../supabase';

export const PERSONEN = [
  { key: 'aek', team: 'AEK', name: 'Alexander', farbe: 'text-system-blue', balken: 'bg-system-blue' },
  { key: 'real', team: 'Real', name: 'Philip', farbe: 'text-system-red', balken: 'bg-system-red' },
];

/** Gaengige Biersorten als Vorauswahl — Freitext bleibt trotzdem moeglich. */
export const BIERARTEN = [
  'Pils', 'Helles', 'Weizen', 'Kellerbier', 'Märzen', 'Bock', 'Doppelbock',
  'IPA', 'Pale Ale', 'Stout', 'Porter', 'Sauerbier', 'Radler', 'Alkoholfrei', 'Sonstiges',
];

/**
 * Gaengige Herkunftslaender als Vorauswahl.
 *
 * Nur ein Startpunkt: alles, was ihr selbst eintragt, steht danach ohnehin in
 * der Liste, weil sie aus dem Katalog ergaenzt wird.
 */
export const HERKUNFT = [
  'Deutschland', 'Belgien', 'Tschechien', 'Österreich', 'Niederlande',
  'Irland', 'England', 'Schottland', 'Dänemark', 'Polen', 'Italien',
  'Spanien', 'USA', 'Mexiko', 'Japan',
];

/** Bierbörsen, neueste zuerst. */
export async function ladeBoersen() {
  const { data, error } = await supabaseDb.select('bierboersen', '*', {
    order: { column: 'datum', ascending: false },
    skipFifaFilter: true,
  });
  if (error) throw error;
  return data || [];
}

/** Katalog, alphabetisch. */
export async function ladeKatalog() {
  const { data, error } = await supabaseDb.select('bier_katalog', '*', { skipFifaFilter: true });
  if (error) throw error;
  // Kopie vor dem Sortieren: sort() arbeitet in place und wuerde sonst die
  // Reihenfolge im Aufrufer mitverändern.
  return [...(data || [])].sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

/** Verkostungen — alle oder nur die einer Börse. */
export async function ladeVerkostungen(boerseId = null) {
  const optionen = { skipFifaFilter: true };
  if (boerseId) optionen.eq = { boerse_id: boerseId };
  const { data, error } = await supabaseDb.select('bier_verkostungen', '*', optionen);
  if (error) throw error;
  return data || [];
}

/**
 * Bier im Katalog finden oder anlegen.
 *
 * Der eindeutige Index laeuft ueber lower(name) + lower(brauerei); hier wird
 * genauso verglichen, damit "Augustiner Helles" nicht zweimal entsteht, nur
 * weil jemand es anders gross geschrieben hat.
 */
export async function findeOderLegeBierAn({ name, brauerei = null, art = null, alkohol = null, land = null, bierId = null }) {
  const sauber = String(name || '').trim();
  if (!sauber) throw new Error('Das Bier braucht einen Namen.');

  const katalog = await ladeKatalog();
  const felder = {
    name: sauber,
    brauerei: brauerei?.trim() || null,
    art: art || null,
    alkohol: alkohol == null || alkohol === '' ? null : Number(alkohol),
    land: land?.trim() || null,
  };

  // Wird eine BESTEHENDE Verkostung bearbeitet, ist das Bier bekannt — dann
  // wird genau diese Zeile geaendert.
  //
  // Vorher lief auch der Bearbeiten-Fall ueber die Suche unten, und die hat
  // zwei Dinge still falsch gemacht:
  //   - Sorte, Land oder Alkohol geaendert: der Treffer wurde gefunden und
  //     UNVERAENDERT zurueckgegeben. Die Aenderung fiel weg, ohne Meldung.
  //   - Brauerei geaendert: der Treffer griff nicht mehr (sie ist Teil des
  //     Suchschluessels), und es entstand ein ZWEITES Bier gleichen Namens.
  if (bierId != null) {
    const { error } = await supabaseDb.update('bier_katalog', felder, bierId);
    if (error) throw error;
    return { id: bierId, ...felder };
  }

  const treffer = katalog.find(
    (b) => b.name.trim().toLowerCase() === sauber.toLowerCase() &&
           String(b.brauerei || '').trim().toLowerCase() === String(brauerei || '').trim().toLowerCase()
  );
  if (treffer) {
    // Leere Felder auffuellen, ohne vorhandene zu ueberschreiben: wer ein Bier
    // zum zweiten Mal eintraegt und diesmal das Land angibt, soll es behalten
    // duerfen — aber eine bestehende Angabe nicht versehentlich ersetzen.
    const ergaenzung = {};
    for (const feld of ['brauerei', 'art', 'land', 'alkohol']) {
      if (!treffer[feld] && felder[feld] != null) ergaenzung[feld] = felder[feld];
    }
    if (Object.keys(ergaenzung).length) {
      const { error } = await supabaseDb.update('bier_katalog', ergaenzung, treffer.id);
      if (error) throw error;
      return { ...treffer, ...ergaenzung };
    }
    return treffer;
  }

  const { data, error } = await supabaseDb.insert('bier_katalog', felder);
  if (error) throw error;
  return data;
}

/** Ein Bier ändern — Name, Brauerei, Sorte, Land, Alkohol. */
export async function aendereBier(id, daten) {
  const sauber = {};
  for (const feld of ['name', 'brauerei', 'art', 'land']) {
    if (feld in daten) sauber[feld] = String(daten[feld] || '').trim() || null;
  }
  if ('alkohol' in daten) {
    const a = daten.alkohol;
    sauber.alkohol = a == null || a === '' ? null : Number(a);
  }
  if (!sauber.name && 'name' in sauber) throw new Error('Das Bier braucht einen Namen.');
  const { error } = await supabaseDb.update('bier_katalog', sauber, id);
  if (error) throw error;
}

/**
 * Ein Bier löschen — nur, wenn es nie getrunken wurde.
 *
 * bier_verkostungen.bier_id verweist mit `on delete restrict` auf den Katalog.
 * Ein Bier mit Verkostungen kann die Datenbank gar nicht löschen, und das ist
 * richtig: sonst verlöre eine Verkostung ihr Bier. Wir prüfen es vorher
 * selbst, damit statt einer Fremdschlüsselmeldung ein verständlicher Satz
 * herauskommt.
 */
export async function loescheBier(id, verkostungen) {
  const anzahl = (verkostungen || []).filter((v) => v.bier_id === id).length;
  if (anzahl > 0) {
    throw new Error(
      `Dieses Bier steht in ${anzahl} ${anzahl === 1 ? 'Verkostung' : 'Verkostungen'} — `
      + 'es lässt sich nicht löschen, ohne die Abende zu beschädigen.');
  }
  const { error } = await supabaseDb.delete('bier_katalog', id);
  if (error) throw error;
}
