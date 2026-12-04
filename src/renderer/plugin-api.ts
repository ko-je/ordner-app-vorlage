import { createContext, useContext, useSyncExternalStore, type ComponentType } from "react";
import type { Freigabe, Konfig, Person } from "@core/konfig";
import type { PluginManifest } from "@core/plugin";
import type { Vault } from "@core/vault";

/** Was jede Plugin-Seite und -Kachel über die laufende Sitzung weiß. */
export interface Sitzung {
  vault: Vault;
  konfig: Konfig;
  /** Absoluter Pfad des Konfigurationsordners auf diesem Rechner. */
  konfigPfad: string;
  /** Person, die an diesem Rechner arbeitet. */
  ich: Person;
  /** Aktive Plugins in Navigationsreihenfolge. */
  plugins: RendererPlugin[];
  /** Alle mitgelieferten Plugins, auch nicht aktive. */
  verfuegbar: RendererPlugin[];
  /** Zeigt eine kurze Bestätigung unten im Fenster. */
  melde(text: string): void;
  /** Öffnet ein Plugin, optional mit einem Datensatz im Fokus. */
  oeffne(pluginId: string, fokusPfad?: string): void;
  /** Lässt einen nicht gefundenen Modulordner von Hand zuordnen. */
  ordnerSuchen(modul: string): Promise<void>;
  /** Speichert eine geänderte Konfiguration, legt neue Modulordner an und liefert die Freigabe-Änderungen. */
  speichereKonfig(neu: Konfig): Promise<{ protokoll: string[]; aenderungen: Freigabe[] }>;
}

export interface PluginSeiteProps {
  /** Pfad eines Datensatzes, der beim Öffnen gezeigt werden soll (aus einer Verknüpfung). */
  fokus?: string;
}

/** Plugin für die Oberfläche: Manifest aus dem Kern plus Seite und optionale Kachel für die Übersicht. */
export interface RendererPlugin extends PluginManifest {
  seite: ComponentType<PluginSeiteProps>;
  kachel?: { titel: string; reihenfolge: number; komponente: ComponentType };
}

export const SitzungKontext = createContext<Sitzung | null>(null);

export function useSitzung(): Sitzung {
  const s = useContext(SitzungKontext);
  if (!s) throw new Error("useSitzung außerhalb der Sitzung verwendet");
  return s;
}

/** Rendert neu, sobald sich der Vault ändert (eigene Speicherung oder Sync von außen). */
export function useVaultStand(vault: Vault): number {
  return useSyncExternalStore(vault.abonniere, () => vault.version);
}
