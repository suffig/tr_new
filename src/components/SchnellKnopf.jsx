import Icon from './icons/Icon';

/**
 * Öffnet die Schnellerfassung über dem offenen Fenster. Gehört in dessen
 * Kopfzeile: als schwebender Knopf verdeckte er Felder und Knöpfe darunter.
 */
export default function SchnellKnopf() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event('schnellerfassung-oeffnen'))}
            aria-label="Schnell eintragen: Schnaps und Sperre"
            className="w-10 h-10 rounded-full bg-system-purple/12 text-system-purple flex items-center justify-center flex-shrink-0 active:scale-95 transition-transform">
      <Icon name="glass" size={19} strokeWidth={2.2} />
    </button>
  );
}
