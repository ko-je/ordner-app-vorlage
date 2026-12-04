/**
 * Plugin: Aufgaben – Beispielmodul. Schreibt nur in seinen eigenen Ordner und liest das Modul Kontakte mit.
 * Fehlt der Ordner Kontakte auf diesem Rechner, arbeitet es trotzdem: Der Kontakt wird dann als Text eingegeben.
 */
import { useMemo, useState } from "react";
import { personenMitRolle, rollenTitel } from "@core/konfig";
import { binde, type PluginManifest } from "@core/plugin";
import { Aenderungsvermerk, Auswahl, Dialog, Feld, Hinweis, Knopf, Leer, Marke, Mehrzeilig, SeitenKopf, Tabelle, Verknuepfungen } from "@renderer/bausteine";
import { datum, heute } from "@renderer/format";
import { useSitzung, useVaultStand, type PluginSeiteProps, type RendererPlugin } from "@renderer/plugin-api";
import { useKontakte } from "../kontakte";
import { alsAufgabe, felderVon, filtere, istOffen, istUeberfaellig, type Aufgabe, type AufgabenStatus, type Filter } from "./logik";

const manifest: PluginManifest = {
  id: "aufgaben",
  titel: "Aufgaben",
  navLabel: "Aufgaben",
  reihenfolge: 30,
  beschreibung: "Aufgaben mit Rolle, Frist und verknüpftem Kontakt.",
  entitaeten: [{ typ: "aufgabe", label: "Aufgabe" }],
};
const DEF = binde(manifest, "aufgabe");

function useAufgaben(): Aufgabe[] {
  const { vault } = useSitzung();
  const stand = useVaultStand(vault);
  return useMemo(() => vault.alle("aufgabe").map(alsAufgabe), [vault, stand]);
}

function StatusAnzeige({ a }: { a: Aufgabe }) {
  if (a.status === "erledigt") return <Marke ton="fertig">Erledigt</Marke>;
  if (istUeberfaellig(a, heute())) return <Marke ton="warnung">Überfällig</Marke>;
  return <Marke ton="offen">Offen</Marke>;
}

interface Entwurf {
  pfad?: string;
  id?: string;
  titel: string;
  rolle: string;
  frist: string;
  status: AufgabenStatus;
  kontakt: string | null;
  notiz: string;
  extra: Record<string, unknown>;
}

const alsEntwurf = (a: Aufgabe): Entwurf => {
  const { rolle: _r, frist: _f, status: _s, kontakt: _k, ...extra } = a.d.felder;
  return { pfad: a.d.pfad, id: a.d.id, titel: a.titel, rolle: a.rolle, frist: a.frist, status: a.status, kontakt: a.kontakt, notiz: a.d.inhalt, extra };
};

function AufgabeDialog({ start, onClose }: { start: Entwurf; onClose: () => void }) {
  const { vault, konfig, ich, melde } = useSitzung();
  const kontakte = useKontakte();
  const [e, setE] = useState(start);
  const [fehler, setFehler] = useState<{ titel?: string; speichern?: string }>({});
  const neu = !start.pfad;
  const bearbeitbar = vault.istSchreibbar(DEF.modul);
  const kontakteDa = vault.hatZugriff("kontakte");
  const datensatz = start.pfad ? vault.nachPfad(start.pfad) : undefined;

  const speichern = async () => {
    if (!e.titel.trim()) return setFehler({ titel: "Bitte beschreibe die Aufgabe in ein paar Worten." });
    try {
      await vault.speichere(DEF, { pfad: e.pfad, id: e.id, titel: e.titel.trim(), felder: felderVon(e, e.extra), inhalt: e.notiz }, ich.id);
      melde(neu ? "Aufgabe angelegt" : "Aufgabe gespeichert");
      onClose();
    } catch (err) {
      setFehler({ speichern: err instanceof Error ? err.message : String(err) });
    }
  };

  const rollen = [
    ...(e.rolle && !konfig.rollen.some((r) => r.id === e.rolle) ? [{ wert: e.rolle, label: `${e.rolle} (Rolle nicht mehr vorhanden)` }] : []),
    { wert: "", label: "keine" },
    ...konfig.rollen.map((r) => ({ wert: r.id, label: `${r.titel} (${personenMitRolle(konfig, r.id).map((p) => p.name).join(", ") || "niemand"})` })),
  ];

  return (
    <Dialog titel={neu ? "Aufgabe anlegen" : "Aufgabe"} onClose={onClose}
      fuss={bearbeitbar ? <><Knopf variante="leise" onClick={onClose}>Abbrechen</Knopf><Knopf onClick={() => void speichern()}>{neu ? "Anlegen" : "Speichern"}</Knopf></> : <Knopf variante="zweit" onClick={onClose}>Schließen</Knopf>}>
      <Feld id="a-titel" label="Aufgabe" value={e.titel} fehler={fehler.titel} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, titel: ev.target.value })} />
      <div className="raster-2">
        <Auswahl id="a-rolle" label="Verantwortlich" value={e.rolle} optionen={rollen} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, rolle: ev.target.value })} />
        <Feld id="a-frist" label="Frist" type="date" value={e.frist} disabled={!bearbeitbar} onChange={(ev) => setE({ ...e, frist: ev.target.value })} />
      </div>
      <div className="raster-2">
        <Auswahl id="a-status" label="Status" value={e.status} disabled={!bearbeitbar} optionen={[{ wert: "offen", label: "Offen" }, { wert: "erledigt", label: "Erledigt" }]}
          onChange={(ev) => setE({ ...e, status: ev.target.value as AufgabenStatus })} />
        {kontakteDa ? (
          <Auswahl id="a-kontakt" label="Kontakt" value={e.kontakt ?? ""} disabled={!bearbeitbar}
            optionen={[{ wert: "", label: "keiner" }, ...(e.kontakt && !kontakte.some((k) => k.ziel === e.kontakt) ? [{ wert: e.kontakt, label: `${e.kontakt} (nicht gefunden)` }] : []), ...kontakte.map((k) => ({ wert: k.ziel, label: k.name }))]}
            onChange={(ev) => setE({ ...e, kontakt: ev.target.value || null })} />
        ) : (
          <Feld id="a-kontakt" label="Kontakt" value={e.kontakt ?? ""} disabled={!bearbeitbar} hinweis="Der Ordner Kontakte ist auf diesem Rechner nicht freigegeben. Name als Text eingeben."
            onChange={(ev) => setE({ ...e, kontakt: ev.target.value || null })} />
        )}
      </div>
      <Mehrzeilig id="a-notiz" label="Notiz" value={e.notiz} disabled={!bearbeitbar} hinweis="Markdown; mit [[Name]] verknüpfst du andere Einträge." onChange={(ev) => setE({ ...e, notiz: ev.target.value })} />
      {fehler.speichern && <p className="feld__fehler">{fehler.speichern}</p>}
      {datensatz && <Verknuepfungen d={datensatz} />}
      {datensatz && <Aenderungsvermerk d={datensatz} />}
    </Dialog>
  );
}

function Seite({ fokus }: PluginSeiteProps) {
  const { vault, ich, konfig, melde } = useSitzung();
  const aufgaben = useAufgaben();
  const [filter, setFilter] = useState<Filter>("meine");
  const [dialog, setDialog] = useState<Entwurf | null>(() => {
    const a = fokus ? aufgaben.find((x) => x.d.pfad === fokus) : undefined;
    return a ? alsEntwurf(a) : null;
  });
  const h = heute();
  const schreibbar = vault.istSchreibbar(DEF.modul);
  const liste = filtere(aufgaben, filter, ich.rollen, h);
  const anzahl = (f: Filter) => filtere(aufgaben, f, ich.rollen, h).length;

  const umschalten = async (a: Aufgabe) => {
    const e = alsEntwurf(a);
    const status: AufgabenStatus = a.status === "erledigt" ? "offen" : "erledigt";
    await vault.speichere(DEF, { pfad: e.pfad, id: e.id, titel: e.titel, felder: felderVon({ ...e, status }, e.extra), inhalt: e.notiz }, ich.id);
    melde(status === "erledigt" ? "Als erledigt markiert" : "Wieder geöffnet");
  };

  const filterNamen: [Filter, string][] = [["meine", "Meine offenen"], ["offen", "Alle offenen"], ["ueberfaellig", "Überfällig"], ["erledigt", "Erledigt"]];

  return (
    <>
      <SeitenKopf titel="Aufgaben" beschreibung="Jede Aufgabe ist eine Markdown-Datei im Ordner dieses Moduls."
        aktionen={schreibbar && <Knopf onClick={() => setDialog({ titel: "", rolle: ich.rollen[0] ?? "", frist: "", status: "offen", kontakt: null, notiz: "", extra: {} })}>Aufgabe anlegen</Knopf>} />
      {!vault.hatZugriff("kontakte") && <Hinweis titel="Kontakte nicht verfügbar">Der Ordner Kontakte ist auf diesem Rechner nicht freigegeben. Verknüpfte Kontakte erscheinen nur als Name.</Hinweis>}
      <div className="filter" role="group" aria-label="Filter">
        {filterNamen.map(([f, label]) => (
          <Knopf key={f} klein variante="zweit" aria-pressed={filter === f} onClick={() => setFilter(f)}>{label} ({anzahl(f)})</Knopf>
        ))}
      </div>
      {liste.length ? (
        <Tabelle
          spalten={[{ key: "aufgabe", kopf: "Aufgabe" }, { key: "rolle", kopf: "Verantwortlich" }, { key: "frist", kopf: "Frist" }, { key: "status", kopf: "Status" }, { key: "aktion", kopf: "", rechts: true }]}
          zeilen={liste.map((a) => ({
            _key: a.d.pfad,
            aufgabe: (
              <span className="zelle-titel">
                <button type="button" className="textknopf" onClick={() => setDialog(alsEntwurf(a))}>{a.titel}</button>
                {a.kontakt && <span className="klein leise">Kontakt: {a.kontakt}</span>}
              </span>
            ),
            rolle: a.rolle ? rollenTitel(konfig, a.rolle) : "–",
            frist: datum(a.frist) || "–",
            status: <StatusAnzeige a={a} />,
            aktion: schreibbar && <Knopf klein variante="zweit" onClick={() => void umschalten(a)}>{istOffen(a) ? "Erledigt" : "Öffnen"}</Knopf>,
          }))}
        />
      ) : (
        <Leer titel="Nichts in diesem Filter" />
      )}
      {dialog && <AufgabeDialog start={dialog} onClose={() => setDialog(null)} />}
    </>
  );
}

function Kachel() {
  const { ich, oeffne } = useSitzung();
  const meine = filtere(useAufgaben(), "meine", ich.rollen, heute());
  if (!meine.length) return <Leer titel="Alles erledigt">Deinen Rollen ist gerade keine offene Aufgabe zugewiesen.</Leer>;
  return (
    <ul className="liste">
      {meine.slice(0, 5).map((a) => (
        <li key={a.d.pfad}>
          <button type="button" className="textknopf" onClick={() => oeffne("aufgaben", a.d.pfad)}>{a.titel}</button>
          <StatusAnzeige a={a} />
        </li>
      ))}
    </ul>
  );
}

export const aufgabenPlugin: RendererPlugin = {
  ...manifest,
  seite: Seite,
  kachel: { titel: "Meine offenen Aufgaben", reihenfolge: 10, komponente: Kachel },
};
