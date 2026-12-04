/** Ein Datensatztyp, den ein Plugin in seinem Modulordner ablegt. */
export interface EntitaetDef {
  /** Wert von `typ:` im Frontmatter, z. B. „aufgabe“. */
  typ: string;
  /** Anzeigename, z. B. „Aufgabe“. */
  label: string;
  /** Optionaler Unterordner im Modulordner, z. B. „Vorlagen“. */
  unterordner?: string;
}

/** Entität mit dem Modul, zu dem sie gehört – so schreibt der Vault in den richtigen Ordner. */
export interface GebundeneEntitaet extends EntitaetDef {
  modul: string;
}

/**
 * Manifest eines Plugins – ohne React, damit Kern und Tests es lesen können.
 * Die ID ist zugleich die Modul-ID aus dem Modulkatalog und damit der Ordner, in dem es schreibt.
 * Zugriffsrechte gibt es in der App nicht: Wer den Modulordner im Cloud-Dienst freigegeben hat, darf alles darin.
 */
export interface PluginManifest {
  id: string;
  titel: string;
  navLabel: string;
  reihenfolge: number;
  beschreibung: string;
  /** Immer aktiv und ohne eigenen Ordner (Übersicht, Einstellungen). */
  pflicht?: boolean;
  entitaeten?: EntitaetDef[];
}

/** Virtueller Einhängepunkt des Konfigurationsordners; deshalb als Modul-ID verboten. */
export const KONFIG = "konfig";

export function binde(plugin: PluginManifest, typ: string): GebundeneEntitaet {
  const e = plugin.entitaeten?.find((x) => x.typ === typ);
  if (!e) throw new Error(`Plugin ${plugin.id} kennt den Typ ${typ} nicht`);
  return { ...e, modul: plugin.id };
}

export function pruefeManifeste(plugins: readonly PluginManifest[]): string[] {
  const fehler: string[] = [];
  const ids = new Set<string>();
  const typen = new Set<string>();
  for (const p of plugins) {
    if (p.id === KONFIG) fehler.push(`Plugin-ID „${KONFIG}“ ist für den Konfigurationsordner reserviert`);
    if (ids.has(p.id)) fehler.push(`Plugin-ID doppelt: ${p.id}`);
    ids.add(p.id);
    for (const e of p.entitaeten ?? []) {
      if (typen.has(e.typ)) fehler.push(`Datensatztyp doppelt: ${e.typ} (${p.id})`);
      typen.add(e.typ);
    }
  }
  return fehler;
}
