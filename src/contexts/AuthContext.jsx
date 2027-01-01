import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../utils/supabase';
import { loescheAbo } from '../utils/push';
import { leereZwischenstand } from '../utils/zwischenstand';

/**
 * Die angemeldete Person — einmal geladen, von allen gelesen.
 *
 * WARUM DAS NOETIG WAR
 * useAuth() war ein gewoehnlicher Haken mit eigenem useState. Jede
 * Komponente, die ihn aufrief, legte damit ihren EIGENEN Zustand an, startete
 * bei `user = null` und fragte die Sitzung selbst nach. Gemessen: allein das
 * Oeffnen des Benutzermenues loeste vier getSession()-Aufrufe und vier
 * Abonnements aus.
 *
 * Im Demo-Modus faellt das nicht auf, weil die Antwort sofort da ist. Gegen
 * die echte Datenbank kann dazwischen ein Token-Refresh ueber Netz liegen —
 * und in diesem Fenster rendert jede dieser Komponenten mit `user = null`:
 *
 *   - useIchBin haelt Philip dann fuer keinen Admin und nennt ihn Alexander
 *   - das Profil zeigt "—" statt E-Mail und "Mitglied seit —"
 *
 * Genau diese beiden Symptome traten gemeinsam auf. Mit einer Quelle gibt es
 * das Fenster nicht mehr: der Anbieter laedt einmal, und wer danach
 * dazukommt, bekommt das fertige Ergebnis.
 */

const AuthContext = createContext(null);

/** Was supabase-js auf diesem Geraet abgelegt hat — auch wenn der Token alt ist. */
function gespeicherteSitzung() {
  try {
    const key = supabase.auth.storageKey;
    const roh = key && JSON.parse(localStorage.getItem(key) || 'null');
    return roh?.user ? roh : null;
  } catch { return null; }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let weg = false;
    const setze = (sitzung) => {
      if (weg) return;
      setSession(sitzung);
      setUser((alt) => (alt && alt.id === sitzung?.user?.id ? alt : sitzung?.user ?? null));
      setLoading(false);
    };

    // Ohne Netz kann ein abgelaufener Token nicht erneuert werden. Das ist
    // keine Abmeldung: die Sitzung liegt noch auf dem Geraet, und die App soll
    // mit dem letzten bekannten Stand aufgehen statt mit dem Login.
    const notfalls = setTimeout(() => setze(gespeicherteSitzung()), 4000);
    supabase.auth.getSession()
      .then(({ data, error }) => setze(data?.session ?? (error ? gespeicherteSitzung() : null)))
      .catch(() => setze(gespeicherteSitzung()))
      .finally(() => clearTimeout(notfalls));

    const { data: { subscription } } = supabase.auth.onAuthStateChange((ereignis, sitzung) => {
      if (sitzung || ereignis === 'SIGNED_OUT') setze(sitzung);
      if (ereignis === 'SIGNED_OUT') leereZwischenstand();
    });

    return () => { weg = true; clearTimeout(notfalls); subscription.unsubscribe(); };
  }, []);

  const wert = useMemo(() => ({
    user, session, loading,
    signOut: async () => {
      // Sonst bekaeme dieses Geraet weiter Meldungen. Das Abmelden wartet
      // darauf hoechstens kurz.
      await Promise.race([loescheAbo(), new Promise((ok) => setTimeout(ok, 1500))]);
      return supabase.auth.signOut();
    },
  }), [user, session, loading]);

  return <AuthContext.Provider value={wert}>{children}</AuthContext.Provider>;
}

/**
 * Ohne Anbieter im Baum faellt das hier auf einen ruhenden Zustand zurueck
 * statt zu werfen: `loading: true` heisst "noch unbekannt", und darauf
 * reagieren die Aufrufer bereits richtig — sie behaupten dann nichts.
 */
export function useAuth() {
  return useContext(AuthContext) ?? {
    user: null, session: null, loading: true, signOut: () => {},
  };
}

export default AuthContext;
