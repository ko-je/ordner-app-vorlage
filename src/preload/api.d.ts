import type { LokaleEinstellungen, ModulStatus, OrdnerErkennung } from "../core/typen";

/** Schnittstelle, die der Preload unter `window.api` bereitstellt. Einzige Verbindung der Oberfläche zum System. */
export interface AppApi {
  /** Ordnerdialog; liefert den gewählten Pfad oder null. */
  ordnerWaehlen(titel: string): Promise<string | null>;
  /** Erkennt, ob ein Ordner schon eingerichtet oder neu ist. */
  ordnerErkennen(pfad: string): Promise<{ ok: true; erkennung: OrdnerErkennung } | { ok: false; fehler: string }>;
  /** Legt Konfigurations- und Modulordner an; liefert ein Protokoll. */
  einrichten(auftrag: { konfigPfad: string; konfigJson: string }): Promise<string[]>;
  /** Hängt den Konfigurationsordner ein (virtuell „konfig/…“) und beobachtet ihn. */
  bereichVerbinden(konfigPfad: string): Promise<{ ok: true } | { ok: false; fehler: string }>;
  /** Sucht die Modulordner, hängt gefundene ein und liefert ihren Status. */
  moduleEinbinden(konfigPfad: string, bereichId: string, module: { id: string; ordner: string }[], gemerkt: Record<string, string>): Promise<ModulStatus[]>;
  /** Lässt einen Modulordner von Hand wählen, prüft ihn und hängt ihn ein. */
  modulordnerZuordnen(bereichId: string, modul: string): Promise<{ ok: true; status: ModulStatus } | { ok: false; fehler: string } | null>;
  /** Öffnet den eingebundenen Modulordner im Finder bzw. Explorer. */
  modulordnerZeigen(modul: string): Promise<void>;
  /** Pfad des mitgelieferten Demo-Ordners (nur in der Entwicklung vorhanden). */
  demoPfad(): Promise<string | null>;
  liste(): Promise<string[]>;
  ordner(): Promise<string[]>;
  lese(pfad: string): Promise<string>;
  schreibe(pfad: string, inhalt: string): Promise<void>;
  entferne(pfad: string): Promise<void>;
  verschiebe(von: string, nach: string): Promise<void>;
  /** Meldet geänderte virtuelle Pfade (gesammelt), wenn Sync-Dienst oder andere Programme Dateien ändern. */
  beiAenderung(rueckruf: (pfade: string[]) => void): () => void;
  einstellungenLaden(): Promise<LokaleEinstellungen>;
  einstellungenSpeichern(e: LokaleEinstellungen): Promise<void>;
  plattform: string;
}

declare global {
  interface Window {
    api: AppApi;
  }
}
