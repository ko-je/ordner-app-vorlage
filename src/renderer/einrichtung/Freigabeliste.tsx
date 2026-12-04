/** Checkliste: welcher Ordner im Cloud-Dienst für wen freigegeben werden muss – mit Kopier-Knopf und Kurzanleitung. */
import { useState } from "react";
import { APP } from "@core/app";
import { freigabeText, type Freigabe } from "@core/konfig";
import { Knopf, Marke, Tabelle } from "../bausteine";

const ANLEITUNG: { dienst: string; schritte: string }[] = [
  { dienst: "OneDrive", schritte: "Ordner im Finder/Explorer oder auf onedrive.com rechts anklicken → Teilen → Personen per E-Mail einladen, „Kann bearbeiten“ wählen. Die Eingeladenen fügen den Ordner mit „Verknüpfung zu Meine Dateien hinzufügen“ hinzu." },
  { dienst: "Synology Drive", schritte: "Ordner in Synology Drive rechts anklicken → Freigeben → Berechtigungen: Benutzer hinzufügen und „Bearbeiten“ wählen. Im Drive-Client erscheint er unter „Für mich freigegeben“ und lässt sich synchronisieren." },
  { dienst: "Nextcloud", schritte: "In der Weboberfläche beim Ordner auf das Teilen-Symbol → Benutzer eintragen, „Bearbeiten erlauben“ aktiv lassen. Der Ordner erscheint beim Empfänger und wird vom Desktop-Client synchronisiert." },
];

export function Freigabeliste({ liste, aenderungen }: { liste: Freigabe[]; aenderungen?: boolean }) {
  const [kopiert, setKopiert] = useState(false);
  const [anleitung, setAnleitung] = useState<string | null>(null);

  const kopieren = async () => {
    try {
      await navigator.clipboard.writeText(freigabeText(liste));
      setKopiert(true);
      setTimeout(() => setKopiert(false), 2000);
    } catch {
      setKopiert(false);
    }
  };

  if (!liste.length) return <p className="klein leise">Keine Änderungen an den Freigaben nötig.</p>;

  return (
    <div style={{ display: "grid", gap: "0.8rem" }}>
      <Tabelle
        spalten={[{ key: "ordner", kopf: "Ordner" }, { key: "personen", kopf: aenderungen ? "Änderung" : "Freigeben für" }]}
        zeilen={liste.map((f) => ({
          _key: f.modul,
          ordner: <span className="zelle-titel"><strong><code>{f.ordner}</code></strong><span className="klein leise">{f.titel}</span></span>,
          personen: aenderungen ? (
            <span className="zelle-titel">
              {!!f.hinzu?.length && <span><Marke ton="fertig">Freigeben</Marke> {f.hinzu.map((p) => p.name).join(", ")}</span>}
              {!!f.entfernen?.length && <span><Marke ton="warnung">Entfernen</Marke> {f.entfernen.map((p) => p.name).join(", ")}</span>}
            </span>
          ) : (
            f.personen.map((p) => p.name).join(", ")
          ),
        }))}
      />
      <div className="zeile">
        <Knopf klein variante="zweit" onClick={() => void kopieren()}>{kopiert ? "Kopiert" : "Liste kopieren"}</Knopf>
        <span className="klein leise">So geht’s bei:</span>
        {ANLEITUNG.map((a) => (
          <Knopf key={a.dienst} klein variante="leise" aria-pressed={anleitung === a.dienst} onClick={() => setAnleitung(anleitung === a.dienst ? null : a.dienst)}>{a.dienst}</Knopf>
        ))}
      </div>
      {anleitung && <p className="karte klein">{ANLEITUNG.find((a) => a.dienst === anleitung)!.schritte}</p>}
      <p className="klein leise">Die Modulordner liegen neben dem Ordner „{APP.konfigOrdner}“. Die App kann Freigaben nicht selbst setzen, sie erkennt aber, welche Ordner auf einem Rechner angekommen sind.</p>
    </div>
  );
}
