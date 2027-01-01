import HorizontalNavigation from './HorizontalNavigation';
import Auswahlpille from './Auswahlpille';

/**
 * Gruppen als Leiste, die Ansichten der Gruppe als Menü daneben: eine Zeile.
 * Vorher waren es zwei bis drei Leisten übereinander, bevor Inhalt kam.
 *
 * @param gruppen [{ id, label, views: [{ id, label }] }]
 */
export default function Ansichtszeile({ gruppen, view, onView }) {
  const gruppe = gruppen.find((g) => g.views.some((v) => v.id === view)) || gruppen[0];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <HorizontalNavigation
        kompakt className="!mb-0 flex-auto"
        views={gruppen.map((g) => ({ id: g.id, label: g.label }))}
        selectedView={gruppe.id}
        onViewChange={(id) => { if (id !== gruppe.id) onView(gruppen.find((g) => g.id === id).views[0].id); }}
      />
      {gruppe.views.length > 1 && (
        <Auswahlpille name="Ansicht" optionen={gruppe.views} wert={view} onWahl={onView} className="flex-auto !h-[3.125rem]" />
      )}
    </div>
  );
}
