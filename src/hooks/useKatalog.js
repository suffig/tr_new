import { useEffect, useState } from 'react';
import { getCatalog, holeKatalog, KATALOG_EVENT } from '../utils/fc26Catalog';

/** Der Team-Katalog, immer aktuell: auch nach Aenderungen an anderer Stelle. */
export function useKatalog() {
  const [katalog, setKatalog] = useState(getCatalog);
  useEffect(() => {
    const neu = () => setKatalog(getCatalog());
    window.addEventListener(KATALOG_EVENT, neu);
    holeKatalog();
    return () => window.removeEventListener(KATALOG_EVENT, neu);
  }, []);
  return katalog;
}
