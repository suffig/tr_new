import { useEffect, useState } from 'react';
import toast, { ToastBar, Toaster, useToasterStore } from 'react-hot-toast';
import { ueberholte } from '../utils/meldungsplatz';

/** Wie viel die Bildschirmtastatur unten verdeckt. Das iPhone verkleinert die Seite dafür nicht. */
function useTastatur() {
  const [hoehe, setHoehe] = useState(0);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return undefined;
    const messen = () => {
      // Hineingezoomt ist die Sicht ebenfalls kleiner, aber ohne Tastatur.
      const verdeckt = v.scale > 1.05 ? 0 : window.innerHeight - v.height - v.offsetTop;
      setHoehe(verdeckt > 80 ? Math.round(verdeckt) : 0);
    };
    messen();
    v.addEventListener('resize', messen);
    v.addEventListener('scroll', messen);
    return () => { v.removeEventListener('resize', messen); v.removeEventListener('scroll', messen); };
  }, []);
  return hoehe;
}

/** Neue Meldungen ersetzen alte, statt sich zu stapeln. Die Regeln stehen in utils/meldungsplatz.js. */
function usePlatz() {
  const { toasts } = useToasterStore();
  useEffect(() => { ueberholte(toasts).forEach((id) => toast.dismiss(id)); }, [toasts]);
}

/**
 * Kurze Meldungen, unten über der Navigation. Oben verdeckten sie Kopfzeile
 * und Seitentitel, und der Daumen kam nicht an „Rückgängig". Ein Tipp auf die Meldung schließt sie.
 *
 * @param ueberLeiste Platz für die untere Leiste lassen (nicht beim Anmelden).
 */
export default function Meldungen({ ueberLeiste = false }) {
  const tastatur = useTastatur();
  usePlatz();
  const bottom = tastatur
    ? tastatur + 12
    : `calc(max(env(safe-area-inset-bottom, 0px), 10px) + ${ueberLeiste ? '4.5rem' : '0.75rem'})`;
  return (
    <Toaster
      position="bottom-center"
      containerStyle={{ zIndex: 9999, bottom }}
      gutter={6}
      toastOptions={{
        duration: 3500,
        removeDelay: 200,
        style: {
          // bg-elevated ist leicht durchsichtig, der Text darunter schien durch.
          background: 'linear-gradient(var(--bg-elevated), var(--bg-elevated)), var(--bg-primary)',
          color: 'var(--text-primary)',
          borderRadius: '12px',
          padding: '0.375rem 0.75rem',
          fontSize: '0.875rem',
          lineHeight: 1.3,
          boxShadow: 'var(--shadow-lg)',
          border: '1px solid var(--border-light)',
        },
        success: { iconTheme: { primary: 'var(--system-green)', secondary: 'var(--bg-elevated)' } },
        error: { iconTheme: { primary: 'var(--system-red)', secondary: 'var(--bg-elevated)' } },
        loading: { iconTheme: { primary: 'var(--text-tertiary)', secondary: 'var(--bg-elevated)' } },
      }}
    >
      {(t) => (
        <div onClick={(e) => { if (!e.target.closest('button')) toast.dismiss(t.id); }}>
          <ToastBar toast={t} />
        </div>
      )}
    </Toaster>
  );
}
