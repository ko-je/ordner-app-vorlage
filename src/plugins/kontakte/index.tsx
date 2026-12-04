/** Plugin: Kontakte – Beispielmodul. Andere Module (Aufgaben) verweisen mit [[Name]] auf Kontakte. */
import { useMemo, useState } from "react";
import { binde, type PluginManifest } from "@core/plugin";
import { Aenderungsvermerk, Dialog, Feld, Knopf, Leer, Mehrzeilig, SeitenKopf, Tabelle, Verknuepfungen } from "@renderer/bausteine";
import { useSitzung, useVaultStand, type PluginSeiteProps, type RendererPlugin } from "@renderer/plugin-api";
import { alsKontakt, felderVon, suche, type Kontakt } from "./logik";

const manifest: PluginManifest = {
  id: "kontakte",
  titel: "Kontakte",
  navLabel: "Kontakte",
  reihenfolge: 20,
  beschreibung: "Personen und Firmen mit E-Mail und Telefon.",
  entitaeten: [{ typ: "kontakt", label: "Kontakt" }],
};
const DEF = binde(manifest, "kontakt");

/** Alle Kontakte; auch von anderen Modulen nutzbar, wenn der Ordner Kontakte eingebunden ist. */
export function useKontakte(): Kontakt[] {
  const { vault } = useSitzung();
  const stand = useVaultStand(vault);
  return useMemo(() => vault.alle("kontakt").map(alsKontakt), [vault, stand]);
}

interface Entwurf {
  pfad?: string;
  id?: string;
  name: string;
  firma: string;
  email: string;
  telefon: string;
  notiz: string;
  extra: Record<string, unknown>;
}

const alsEntwurf = (k: Kontakt): Entwurf => {
  const { firma: _f, email: _e, telefon: _t, ...extra } = k.d.felder;
  return { pfad: k.d.pfad, id: k.d.id, name: k.name, firma: k.firma, email: k.email, telefon: k.telefon, notiz: k.d.inhalt, extra };
};

function KontaktDialog({ start, onClose }: { start: Entwurf; onClose: () => void }) {
  const { vault, ich, melde } = useSitzung();
  const [e, setE] = useState(start);
  const [fehler, setFehler] = useState<{ name?: string; speichern?: string }>({});
  const neu = !start.pfad;
  const bearbeitbar = vault.istSchreibbar(DEF.modul);
  const datensatz = start.pfad ? vault.nachPfad(start.pfad) : undefined;

  const speichern = async () => {
    if (!e.name.trim()) return setFehler({ name: "Bitte gib einen Namen ein." });
    try {
      // Dateiname = Name; ändert sich der Name, benennt der Vault die Datei um und passt [[Verknüpfungen]] an
      await vault.speichere(DEF, { pfad: e.pfad, id: e.id, titel: e.name.trim(), dateiname: e.name.trim(), felder: felderVon(e, e.extra), inhalt: e.notiz }, ich.id);
      melde(neu ? "Kontakt angelegt" : "Kontakt gespeichert");
      onClose();
    } catch (err) {
      setFehler({ speichern: err instanceof Error ? err.message : String(err) });
    }
  };

  return (
    <Dialog titel={neu ? "Kontakt anlegen" : e.name || "Kontakt"} onClose={onClose}
      fuss={bearbeitbar ? <><Knopf variante="leise" onClick={onClose}>Abbrechen</Knopf><Knopf onClick={() => void speichern()}>{neu ? "Anlegen" : "Speichern"}</Knopf></> : <Knopf variante="zweit" onClick={onClose}>Schließen</Knopf>}>
      <Feld id="k-name" label="Name" value={e.name} fehler={fehler.name} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, name: ev.target.value })} />
      <Feld id="k-firma" label="Firma" value={e.firma} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, firma: ev.target.value })} />
      <div className="raster-2">
        <Feld id="k-email" label="E-Mail" type="email" value={e.email} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, email: ev.target.value })} />
        <Feld id="k-telefon" label="Telefon" value={e.telefon} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, telefon: ev.target.value })} />
      </div>
      <Mehrzeilig id="k-notiz" label="Notiz" value={e.notiz} disabled={!bearbeitbar} hinweis="Markdown; mit [[Name]] verknüpfst du andere Einträge." onChange={(ev) => setE({ ...e, notiz: ev.target.value })} />
      {fehler.speichern && <p className="feld__fehler">{fehler.speichern}</p>}
      {datensatz && <Verknuepfungen d={datensatz} />}
      {datensatz && <Aenderungsvermerk d={datensatz} />}
    </Dialog>
  );
}

function Seite({ fokus }: PluginSeiteProps) {
  const { vault } = useSitzung();
  const kontakte = useKontakte();
  const [begriff, setBegriff] = useState("");
  const [dialog, setDialog] = useState<Entwurf | null>(() => {
    const k = fokus ? kontakte.find((x) => x.d.pfad === fokus) : undefined;
    return k ? alsEntwurf(k) : null;
  });
  const liste = suche(kontakte, begriff);

  return (
    <>
      <SeitenKopf titel="Kontakte" beschreibung="Jeder Kontakt ist eine Markdown-Datei im Ordner dieses Moduls."
        aktionen={vault.istSchreibbar(DEF.modul) && <Knopf onClick={() => setDialog({ name: "", firma: "", email: "", telefon: "", notiz: "", extra: {} })}>Kontakt anlegen</Knopf>} />
      <div className="feld" style={{ maxWidth: 360 }}>
        <input className="eingabe" aria-label="Kontakte durchsuchen" placeholder="Suchen …" value={begriff} onChange={(e) => setBegriff(e.target.value)} />
      </div>
      {liste.length ? (
        <Tabelle
          spalten={[{ key: "name", kopf: "Name" }, { key: "firma", kopf: "Firma" }, { key: "email", kopf: "E-Mail" }, { key: "telefon", kopf: "Telefon" }]}
          zeilen={liste.map((k) => ({
            _key: k.d.pfad,
            name: <button type="button" className="textknopf" onClick={() => setDialog(alsEntwurf(k))}>{k.name}</button>,
            firma: k.firma,
            email: k.email && <a href={`mailto:${k.email}`}>{k.email}</a>,
            telefon: k.telefon,
          }))}
        />
      ) : (
        <Leer titel={begriff ? "Nichts gefunden" : "Noch keine Kontakte"} />
      )}
      {dialog && <KontaktDialog start={dialog} onClose={() => setDialog(null)} />}
    </>
  );
}

export const kontaktePlugin: RendererPlugin = { ...manifest, seite: Seite };
