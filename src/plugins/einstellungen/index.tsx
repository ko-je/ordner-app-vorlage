/**
 * Plugin: Einstellungen – immer aktiv. Name, Personen und Module für alle bearbeiten,
 * Ordner auf diesem Rechner prüfen und die Freigabe-Checkliste anzeigen.
 */
import { useMemo, useState } from "react";
import { freigabeListe, modulTitel, pruefeAllgemein, pruefeModule, pruefePersonen, type Freigabe } from "@core/konfig";
import { Feld, Hinweis, Knopf, SeitenKopf, Tabelle } from "@renderer/bausteine";
import { useSitzung, useVaultStand, type RendererPlugin } from "@renderer/plugin-api";
import { Freigabeliste } from "@renderer/einrichtung/Freigabeliste";
import { ModulEditor } from "@renderer/einrichtung/ModulEditor";
import { PersonenEditor } from "@renderer/einrichtung/PersonenEditor";

const ordnername = (pfad: string) => pfad.split(/[\\/]/).filter(Boolean).pop() ?? pfad;

function Seite() {
  const { vault, konfig, konfigPfad, speichereKonfig, ordnerSuchen, melde } = useSitzung();
  useVaultStand(vault);
  const [k, setK] = useState(konfig);
  const [zeigeFehler, setZeigeFehler] = useState(false);
  const [ergebnis, setErgebnis] = useState<{ protokoll: string[]; aenderungen: Freigabe[] } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const befunde = useMemo(() => [...pruefeAllgemein(k), ...pruefePersonen(k), ...pruefeModule(k)], [k]);
  const fehlerListe = befunde.filter((b) => b.art === "fehler");
  const geaendert = JSON.stringify(k) !== JSON.stringify(konfig);

  const speichern = async () => {
    if (fehlerListe.length) return setZeigeFehler(true);
    setFehler(null);
    try {
      const r = await speichereKonfig(k);
      setErgebnis(r);
      setZeigeFehler(false);
      melde("Einstellungen gespeichert");
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <SeitenKopf titel="Einstellungen" beschreibung="Gilt für alle. Gespeichert wird in der Konfigurationsdatei, die an alle freigegeben ist."
        aktionen={<Knopf disabled={!geaendert} onClick={() => void speichern()}>Speichern</Knopf>} />
      {zeigeFehler && fehlerListe.length > 0 && (
        <Hinweis ton="warnung" titel="Bitte noch ergänzen"><ul className="protokoll">{fehlerListe.map((b) => <li key={b.text}>{b.text}</li>)}</ul></Hinweis>
      )}
      {fehler && <Hinweis ton="warnung" titel="Speichern fehlgeschlagen">{fehler}</Hinweis>}
      {ergebnis && (
        <section className="karte" style={{ marginBottom: "1.5rem" }}>
          <h2>Gespeichert</h2>
          <ul className="protokoll">{ergebnis.protokoll.map((z) => <li key={z}>{z}</li>)}</ul>
          <h3 style={{ marginTop: "1rem" }}>Freigaben anpassen</h3>
          <Freigabeliste liste={ergebnis.aenderungen} aenderungen />
        </section>
      )}

      <Feld id="e-name" label="Name" value={k.name} fehler={zeigeFehler ? fehlerListe.find((b) => b.bezug === "name")?.text : undefined} onChange={(e) => setK({ ...k, name: e.target.value })} />

      <section style={{ marginTop: "1.5rem" }}>
        <PersonenEditor konfig={k} onChange={setK} befunde={befunde} zeigeFehler={zeigeFehler} />
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2>Module</h2>
        <ModulEditor konfig={k} onChange={setK} befunde={befunde} zeigeFehler={zeigeFehler} ordnerAenderbar={false} />
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2>Ordner auf diesem Rechner</h2>
        <p className="leise klein">Eine Zuordnung von Hand gilt nur für diesen Rechner.</p>
        <Tabelle
          spalten={[{ key: "modul", kopf: "Modul" }, { key: "zustand", kopf: "Zustand" }, { key: "aktion", kopf: "", rechts: true }]}
          zeilen={konfig.module.filter((m) => m.aktiv).map((m) => {
            const s = vault.modulStatus(m.id);
            return {
              _key: m.id,
              modul: <span className="zelle-titel"><strong>{modulTitel(m.id)}</strong><code className="klein">{m.ordner}</code></span>,
              zustand: !s?.pfad ? "nicht gefunden" : s.schreibbar ? "eingebunden" : "nur lesen",
              aktion: s?.pfad
                ? <Knopf klein variante="zweit" onClick={() => void window.api.modulordnerZeigen(m.id)}>Im Ordner zeigen</Knopf>
                : <Knopf klein variante="zweit" onClick={() => void ordnerSuchen(m.id)}>Suchen</Knopf>,
            };
          })}
        />
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2>Freigabe-Checkliste</h2>
        <Freigabeliste liste={freigabeListe(konfig, ordnername(konfigPfad))} />
      </section>
    </>
  );
}

export const einstellungenPlugin: RendererPlugin = {
  id: "einstellungen",
  titel: "Einstellungen",
  navLabel: "Einstellungen",
  reihenfolge: 100,
  beschreibung: "Name, Personen, Module und Freigaben.",
  pflicht: true,
  seite: Seite,
};
