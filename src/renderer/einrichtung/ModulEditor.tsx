/** Module wählen, Ordnernamen festlegen und das Freigabe-Profil (wer bekommt den Ordner) bestimmen. */
import { modulTitel, type Befund, type Konfig, type ModulEinstellung } from "@core/konfig";
import { katalogEintrag } from "@core/modulkatalog";
import { Feld } from "../bausteine";

interface Props {
  konfig: Konfig;
  onChange(k: Konfig): void;
  befunde: Befund[];
  zeigeFehler: boolean;
  /** Nur beim Einrichten: Ordnernamen lassen sich ändern. Danach liegen die Ordner schon in der Cloud. */
  ordnerAenderbar: boolean;
}

export function ModulEditor({ konfig: k, onChange, befunde, zeigeFehler, ordnerAenderbar }: Props) {
  const setze = (id: string, m: Partial<ModulEinstellung>) => onChange({ ...k, module: k.module.map((x) => (x.id === id ? { ...x, ...m } : x)) });
  const benannt = k.personen.filter((p) => p.name.trim());

  return (
    <>
      <p className="leise">Jedes Modul bekommt einen eigenen Ordner. Wer ihn im Cloud-Dienst freigegeben bekommt, kann das Modul nutzen. In der App selbst gibt es keine Rechte.</p>
      {k.module.map((m) => {
        const fehler = zeigeFehler ? befunde.find((b) => b.art === "fehler" && b.bezug === `modul:${m.id}`)?.text : undefined;
        return (
          <div key={m.id} className="karte modul-karte">
            <div className="modul-karte__kopf">
              <label><input type="checkbox" checked={m.aktiv} onChange={(e) => setze(m.id, { aktiv: e.target.checked })} />{modulTitel(m.id)}</label>
              <span className="klein leise">{katalogEintrag(m.id)?.beschreibung}</span>
            </div>
            {m.aktiv && (
              <div className="raster-2" style={{ marginTop: "0.8rem" }}>
                {ordnerAenderbar ? (
                  <Feld id={`m-ordner-${m.id}`} label="Ordner" value={m.ordner} onChange={(e) => setze(m.id, { ordner: e.target.value })} />
                ) : (
                  <div className="feld"><label>Ordner</label><code>{m.ordner}</code></div>
                )}
                <div className="feld" role="group" aria-label={`Zugriff auf ${modulTitel(m.id)}`}>
                  <label>Freigeben für</label>
                  <div className="haekchen" style={{ paddingTop: 0 }}>
                    <label><input type="radio" name={`z-${m.id}`} checked={m.zugriff === "alle"} onChange={() => setze(m.id, { zugriff: "alle" })} />alle</label>
                    <label><input type="radio" name={`z-${m.id}`} checked={m.zugriff !== "alle"} onChange={() => setze(m.id, { zugriff: [] })} />bestimmte Personen</label>
                  </div>
                  {m.zugriff !== "alle" && (
                    <div className="haekchen" style={{ paddingTop: "0.3rem" }}>
                      {benannt.map((p) => {
                        const liste = m.zugriff as string[];
                        return (
                          <label key={p.id}>
                            <input type="checkbox" checked={liste.includes(p.id)} onChange={(e) => setze(m.id, { zugriff: e.target.checked ? [...liste, p.id] : liste.filter((x) => x !== p.id) })} />
                            {p.name}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
            {fehler && <p className="feld__fehler">{fehler}</p>}
          </div>
        );
      })}
    </>
  );
}
