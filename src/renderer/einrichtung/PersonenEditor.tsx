/** Rollen und Personen bearbeiten. Eine Person kann mehrere Rollen haben; Rollen dienen als Vorschlag für Freigaben. */
import { lesbareId, zufallsId, type Befund, type Konfig, type Person } from "@core/konfig";
import { Feld, Knopf } from "../bausteine";

interface Props {
  konfig: Konfig;
  onChange(k: Konfig): void;
  befunde: Befund[];
  zeigeFehler: boolean;
}

export function PersonenEditor({ konfig: k, onChange, befunde, zeigeFehler }: Props) {
  const setzePerson = (id: string, p: Partial<Person>) => onChange({ ...k, personen: k.personen.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const fehlerVon = (bezug: string) => (zeigeFehler ? befunde.find((b) => b.art === "fehler" && b.bezug === bezug)?.text : undefined);

  return (
    <>
      <h2>Rollen</h2>
      <p className="leise klein">Rollen beschreiben Aufgaben, z. B. „Leitung“ oder „Kasse“. Module schlagen anhand der Rollen vor, wer Zugriff bekommt.</p>
      {k.rollen.map((r, i) => (
        <div key={r.id} className="zeile" style={{ marginBottom: "0.5rem" }}>
          <input className="eingabe" aria-label={`Rolle ${i + 1}`} value={r.titel} onChange={(e) => onChange({ ...k, rollen: k.rollen.map((x) => (x.id === r.id ? { ...x, titel: e.target.value } : x)) })} />
          <Knopf klein variante="leise" onClick={() => onChange({ ...k, rollen: k.rollen.filter((x) => x.id !== r.id), personen: k.personen.map((p) => ({ ...p, rollen: p.rollen.filter((x) => x !== r.id) })) })}>Entfernen</Knopf>
        </div>
      ))}
      <Knopf klein variante="zweit" onClick={() => onChange({ ...k, rollen: [...k.rollen, { id: lesbareId("Neue Rolle", k.rollen.map((r) => r.id)), titel: "Neue Rolle" }] })}>Rolle hinzufügen</Knopf>

      <h2 style={{ marginTop: "1.6rem" }}>Personen</h2>
      <p className="leise klein">Alle, die mit der App arbeiten. Leere Zeilen werden beim Speichern weggelassen.</p>
      {k.personen.map((p, i) => (
        <div key={p.id} className="editor-zeile">
          <Feld id={`p-name-${p.id}`} label={`Name ${i + 1}`} value={p.name} fehler={fehlerVon(`person:${p.id}`)} onChange={(e) => setzePerson(p.id, { name: e.target.value })} />
          <Feld id={`p-mail-${p.id}`} label="E-Mail" type="email" value={p.email ?? ""} onChange={(e) => setzePerson(p.id, { email: e.target.value })} />
          <div className="haekchen" role="group" aria-label={`Rollen von ${p.name || `Person ${i + 1}`}`}>
            {k.rollen.map((r) => (
              <label key={r.id}>
                <input type="checkbox" checked={p.rollen.includes(r.id)}
                  onChange={(e) => setzePerson(p.id, { rollen: e.target.checked ? [...p.rollen, r.id] : p.rollen.filter((x) => x !== r.id) })} />
                {r.titel || "ohne Namen"}
              </label>
            ))}
          </div>
          <div style={{ paddingTop: "1.6rem" }}>
            <Knopf klein variante="leise" onClick={() => onChange({ ...k, personen: k.personen.filter((x) => x.id !== p.id) })}>Entfernen</Knopf>
          </div>
        </div>
      ))}
      <div style={{ marginTop: "0.8rem" }}>
        <Knopf klein variante="zweit" onClick={() => onChange({ ...k, personen: [...k.personen, { id: zufallsId("per"), name: "", rollen: [] }] })}>Person hinzufügen</Knopf>
      </div>
    </>
  );
}
