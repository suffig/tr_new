import { useState, useEffect, useCallback, useRef, useId } from 'react';
import { supabaseDb, tabelleFehlt, usingFallback } from '../utils/supabase';
import { getCurrentFifaVersion, shouldFilterByFifaVersion } from '../utils/fifaVersionManager';
import { holeZwischenstand, merkeZwischenstand, meldeAusfall, meldeErfolg } from '../utils/zwischenstand';

const saisonVon = (table, opt) => (shouldFilterByFifaVersion(table) && !opt.skipFifaFilter ? getCurrentFifaVersion() : '');
const schluesselVon = (table, query, optionen, abhaengig, saison) => [table, query, optionen, abhaengig, saison].join('|');

/**
 * Was man zum Eintragen ohne Netz braucht, schon beim Start aufheben. Sonst
 * fehlt im Funkloch die Spielerliste, wenn man das Formular vorher nie offen
 * hatte. Muss zu den Abfragen in MatchesTab und AddMatchTab passen.
 */
export async function legeVorratAn() {
  if (usingFallback) return;
  const nachDatum = { order: { column: 'date', ascending: false } };
  for (const [table, opt] of [['players', {}], ['finances', {}], ['matches', nachDatum]]) {
    const schluessel = schluesselVon(table, '*', JSON.stringify(opt), '[]', saisonVon(table, opt));
    const { data, error } = await supabaseDb.select(table, '*', opt);
    if (error) return;
    await merkeZwischenstand(schluessel, data);
  }
}

export function useSupabaseQuery(table, query = '*', options = {}, dependencies = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abfrage = useId();
  const optionen = JSON.stringify(options);
  const abhaengig = JSON.stringify(dependencies);

  // Nur die juengste Antwort zaehlt. Wer schnell zwischen zwei Saisons
  // wechselt, bekam sonst die Zahlen der langsameren Abfrage zu sehen.
  const laufNr = useRef(0);
  const gezeigt = useRef({ schluessel: null, ts: null });

  const fetchData = useCallback(async () => {
    const opt = JSON.parse(optionen);
    const nr = ++laufNr.current;
    const schluessel = schluesselVon(table, query, optionen, abhaengig, saisonVon(table, opt));

    // Beim Auffrischen derselben Daten bleibt die Ansicht stehen, statt kurz
    // durch einen Ladekreis ersetzt zu werden und die Scrollposition zu verlieren.
    if (gezeigt.current.schluessel !== schluessel) setLoading(true);
    setError(null);

    const { data: zeilen, error: fehler } = await supabaseDb.select(table, query, opt);
    if (nr !== laufNr.current) return;

    if (!fehler) {
      gezeigt.current = { schluessel, ts: Date.now() };
      setData(zeilen || []);
      meldeErfolg(abfrage);
      if (!usingFallback) merkeZwischenstand(schluessel, zeilen || []);
    } else {
      console.error(`Laden von ${table}:`, fehler);
      if (gezeigt.current.schluessel !== schluessel) {
        const alt = tabelleFehlt(fehler) ? null : await holeZwischenstand(schluessel);
        if (nr !== laufNr.current) return;
        gezeigt.current = { schluessel: alt ? schluessel : null, ts: alt?.ts ?? null };
        setData(alt?.daten ?? []);
      }
      // Solange es etwas zu zeigen gibt, ist das kein Fehler der Ansicht — den
      // alten Stand nennt der Verbindungshinweis.
      if (gezeigt.current.schluessel !== schluessel) setError(fehler);
      // Eine Tabelle, die es nicht gibt, ist kein Ausfall: dann fehlt eine
      // Migration, und "neu laden" hilft nicht.
      if (!tabelleFehlt(fehler)) meldeAusfall(abfrage, gezeigt.current.ts);
    }
    setLoading(false);
  }, [table, query, optionen, abhaengig, abfrage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => () => { laufNr.current += 1; meldeErfolg(abfrage); }, [abfrage]);

  // Auffrischen auf Zuruf: nach dem Speichern, beim Herunterziehen, sobald das
  // Netz wieder da ist — und beim Saisonwechsel, denn die Saison steckt nicht
  // in den Abhaengigkeiten, sondern wird erst in supabaseDb.select gelesen.
  useEffect(() => {
    const wann = ['fusta-refresh', 'fifaVersionChanged', 'online'];
    wann.forEach((e) => window.addEventListener(e, fetchData));
    return () => wann.forEach((e) => window.removeEventListener(e, fetchData));
  }, [fetchData]);

  const refetch = useCallback(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch };
}

export function useSupabaseMutation(table) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const insert = useCallback(async (data) => {
    try {
      setLoading(true);
      setError(null);
      const result = await supabaseDb.insert(table, data);
      if (result.error) {
        throw result.error;
      }
      return result;
    } catch (err) {
      setError(err);
      // Log error for debugging but don't show user toast - let the component handle it
      console.error(`Insert operation failed for ${table}:`, err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [table]);

  const update = useCallback(async (data, id) => {
    try {
      setLoading(true);
      setError(null);
      const result = await supabaseDb.update(table, data, id);
      if (result.error) {
        throw result.error;
      }
      return result;
    } catch (err) {
      setError(err);
      // Log error for debugging but don't show user toast - let the component handle it
      console.error(`Update operation failed for ${table}:`, err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [table]);

  const remove = useCallback(async (id) => {
    try {
      setLoading(true);
      setError(null);
      const result = await supabaseDb.delete(table, id);
      if (result.error) {
        throw result.error;
      }
      return result;
    } catch (err) {
      setError(err);
      // Log error for debugging but don't show user toast - let the component handle it
      console.error(`Delete operation failed for ${table}:`, err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [table]);

  return { insert, update, remove, loading, error };
}