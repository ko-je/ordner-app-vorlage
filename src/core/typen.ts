/**
 * Gemeinsame Typen. Dieser Ordner (src/core) kennt weder Electron noch React
 * und ist dadurch mit Vitest direkt testbar.
 */

/** Ein Datensatz = eine Markdown-Datei in einem Modulordner. */
export interface Datensatz {
  /**
   * Virtueller Pfad: erster Teil ist die Modul-ID, danach der Pfad im Modulordner,
   * z. B. „aufgaben/Angebot einholen.md“. Wo der Modulordner auf der Platte liegt, weiß nur der Hauptprozess.
   */
  pfad: string;
  /** Datensatztyp aus dem Frontmatter, z. B. „aufgabe“. */
  typ: string;
  /** Stabile ID aus dem Frontmatter; bleibt beim Umbenennen der Datei erhalten. */
  id: string;
  /** Titel aus dem Frontmatter, sonst der Dateiname. */
  titel: string;
  /** Alle übrigen Frontmatter-Felder. */
  felder: Record<string, unknown>;
  /** Markdown-Text unter dem Frontmatter. */
  inhalt: string;
  /** Ziele aller [[Verknüpfungen]] in Frontmatter und Text, ohne Endung. */
  links: string[];
  /** Wer zuletzt geändert hat (Person-ID) und wann (Ortszeit). */
  geaendert?: { von: string; am: string };
  /** Lesefehler im Frontmatter (z. B. ungültiges YAML nach Bearbeitung von Hand). */
  fehler?: string;
}

/** Lokale, nicht synchronisierte Einstellungen dieses Rechners. */
export interface LokaleEinstellungen {
  version: 1;
  /** Pfad des zuletzt geöffneten Konfigurationsordners. */
  letzterBereich: string | null;
  /** Gewählte Person je Arbeitsbereich (bereichId → personId). */
  profile: Record<string, string>;
  /** Von Hand zugeordnete Modulordner je Arbeitsbereich (bereichId → modulId → absoluter Pfad). */
  ordner: Record<string, Record<string, string>>;
}

/** Zustand eines Modulordners auf diesem Rechner. */
export interface ModulStatus {
  id: string;
  /** Absoluter Pfad, wenn gefunden; null = auf diesem Rechner nicht freigegeben oder nicht gefunden. */
  pfad: string | null;
  /** false, wenn der Ordner nur lesend eingebunden ist. */
  schreibbar: boolean;
}

/** Was beim Öffnen eines Ordners erkannt wurde. */
export type OrdnerErkennung =
  | { art: "bereich"; konfigPfad: string }
  /** Bei einem schon befüllten Ordner schlägt die Erkennung einen Unterordner vor; „direkt“ ist der Konfigurationspfad ohne ihn. */
  | { art: "neu"; wurzel: string; konfigPfad: string; unterordner?: { name: string; direkt: string } };
