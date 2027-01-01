// Simple BAC visualization component
export default function PromilleKurve({ bac }) {
  const bacValue = parseFloat(bac);
  const maxDisplay = 2.0; // Maximum BAC to display on chart
  const percentage = Math.min((bacValue / maxDisplay) * 100, 100);
  
  const getColorClass = (bac) => {
    if (bac >= 1.0) return 'bg-system-red';
    if (bac >= 0.5) return 'bg-system-orange';
    if (bac >= 0.3) return 'bg-system-yellow';
    return 'bg-system-green';
  };

  return (
    <div className="mt-3">
      <div className="flex justify-between text-caption2 text-text-tertiary mb-1">
        <span>0 ‰</span>
        <span>2 ‰</span>
      </div>
      {/* Kein Wert im Balken: er steht darueber schon gross, und bei
          niedrigem Pegel stand weisse Schrift auf dem leeren, hellen
          Balken — gemessener Kontrastabstand 49. */}
      <div className="w-full bg-bg-tertiary rounded-full h-2.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${getColorClass(bacValue)}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      <div className="flex justify-between text-caption2 text-text-tertiary mt-1">
        <span>nüchtern</span>
        <span>betrunken</span>
      </div>
    </div>
  );
}
