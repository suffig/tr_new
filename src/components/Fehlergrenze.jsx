import { Component } from 'react';
import Icon from './icons/Icon';

const NEU_GELADEN = 'fusta_nach_update_geladen';

/** Nach einem Deploy heissen die Dateien anders; die offene App kennt nur die alten. */
const alteFassung = (e) =>
  /dynamically imported module|Importing a module script failed|Loading chunk|Unable to preload/i.test(e?.message || '');

/**
 * Faengt Fehler beim Zeichnen EINES Bereichs ab; der Rest bleibt bedienbar.
 *
 * Muss eine Klasse sein: nur die bekommt Renderfehler ueberhaupt zu sehen. Die
 * Funktion, die hier vorher stand, hoerte stattdessen auf window.onerror —
 * ein echter Absturz ergab eine weisse Seite, und ein harmloser Hinweis des
 * Browsers ("ResizeObserver loop …") raeumte die ganze App ab.
 */
export default class Fehlergrenze extends Component {
  state = { fehler: null };

  static getDerivedStateFromError(fehler) { return { fehler }; }

  componentDidCatch(fehler) {
    console.error('Bereich abgestürzt:', fehler);
    if (!alteFassung(fehler)) return;
    try {
      // Hoechstens einmal je Minute, sonst laedt eine App ohne Netz endlos neu.
      if (Date.now() - Number(sessionStorage.getItem(NEU_GELADEN) || 0) < 60_000) return;
      sessionStorage.setItem(NEU_GELADEN, String(Date.now()));
      window.location.reload();
    } catch { /* kein sessionStorage: dann bleibt der Knopf */ }
  }

  render() {
    const { fehler } = this.state;
    if (!fehler) return this.props.children;
    const alt = alteFassung(fehler);
    return (
      <div className="flex items-center justify-center min-h-[50vh] p-4">
        <div className="modern-card max-w-md text-center" role="alert">
          <div className="mb-3 flex justify-center text-system-orange" aria-hidden="true">
            <Icon name="warning" size={34} strokeWidth={1.8} />
          </div>
          <h2 className="karten-titel mb-2">
            {alt ? 'Dieser Bereich konnte nicht geladen werden' : 'Dieser Bereich ist abgestürzt'}
          </h2>
          <p className="text-footnote text-text-secondary mb-4">
            {alt
              ? 'Vermutlich gibt es eine neue Fassung der App, oder das Netz ist weg.'
              : 'Deine Einträge sind sicher. Die anderen Bereiche funktionieren weiter.'}
          </p>
          <div className="flex gap-2 justify-center">
            {!alt && (
              <button type="button" className="btn-secondary" onClick={() => this.setState({ fehler: null })}>
                Noch einmal versuchen
              </button>
            )}
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              Neu laden
            </button>
          </div>
        </div>
      </div>
    );
  }
}
