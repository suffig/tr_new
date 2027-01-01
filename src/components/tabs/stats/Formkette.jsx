// Compact form pills (last N results, oldest → newest)
export default function Formkette({ form }) {
  return (
    <div className="flex items-center gap-1">
      {form.length === 0 ? (
        <span className="text-xs text-text-tertiary">—</span>
      ) : form.map((r, i) => (
        // 10px waren auf dem Handy kaum zu lesen — jetzt 12px in einer
        // groesseren Plakette. Unentschieden fehlte bisher ganz und wurde
        // faelschlich als Niederlage eingefaerbt.
        <span
          key={i}
          // Die Farbe liegt in der Flaeche, nicht in der Schrift. Gruen auf
          // Gruenstich und Rot auf Rotstich kamen im Hellmodus auf 3,7:1 und
          // 2,9:1 — bei 12px zu wenig. Welches Ergebnis es war, sagt die
          // Flaeche ohnehin schon; der Buchstabe muss nur lesbar sein.
          className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center ${
            r === 'W' ? 'bg-system-green/20 text-text-primary'
              : r === 'D' ? 'bg-bg-tertiary text-text-secondary'
              : 'bg-system-red/20 text-text-primary'
          }`}
        >
          {r === 'W' ? 'S' : r === 'D' ? 'U' : 'N'}
        </span>
      ))}
    </div>
  );
}
