import toast from 'react-hot-toast';
import Icon from '../icons/Icon';

/** Ein gezeichnetes Bild teilen oder sichern. */
export default function BildKnoepfe({ canvasRef, datei, titel, gesperrt = false }) {
  const sichern = () => {
    const a = document.createElement('a');
    a.download = datei;
    a.href = canvasRef.current.toDataURL('image/png');
    a.click();
    toast.success('Als Bild gesichert');
  };
  const teilen = async () => {
    try {
      const blob = await new Promise((ok) => canvasRef.current.toBlob(ok, 'image/png'));
      const f = new File([blob], datei, { type: 'image/png' });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: titel });
      else sichern();
    } catch (e) {
      if (e?.name !== 'AbortError') toast.error('Konnte nicht geteilt werden.');
    }
  };
  return (
    <div className="flex gap-3">
      <button type="button" onClick={teilen} disabled={gesperrt} className="flex-1 btn-primary inline-flex items-center justify-center gap-2">
        <Icon name="share" size={16} strokeWidth={2.4} /> Teilen
      </button>
      <button type="button" onClick={sichern} disabled={gesperrt} className="flex-1 btn-secondary">Sichern</button>
    </div>
  );
}
