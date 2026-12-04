/**
 * Alle Module der App mit ihrem Standard-Ordnernamen.
 * Jedes Modul hat einen eigenen obersten Ordner, der im Cloud-Dienst einzeln freigegeben wird.
 * Ein neues Modul wird hier eingetragen und unter src/plugins/<id> umgesetzt.
 */
import { APP } from "./app";

export interface ModulKatalogEintrag {
  id: string;
  titel: string;
  beschreibung: string;
  standardOrdner: string;
  /** Vorschlag beim Einrichten, wer Zugriff bekommt: alle oder nur Personen mit diesen Rollen. */
  vorschlagZugriff: "alle" | string[];
}

export const MODULKATALOG: readonly ModulKatalogEintrag[] = [
  { id: "kontakte", titel: "Kontakte", beschreibung: "Personen und Firmen mit E-Mail und Telefon.", standardOrdner: "Kontakte", vorschlagZugriff: ["leitung"] },
  { id: "aufgaben", titel: "Aufgaben", beschreibung: "Aufgaben mit Rolle, Frist und verknüpftem Kontakt.", standardOrdner: "Aufgaben", vorschlagZugriff: "alle" },
];

export const katalogEintrag = (id: string) => MODULKATALOG.find((m) => m.id === id);

/** Inhalt der Kennungsdatei in jedem Modulordner. */
export interface ModulMarker {
  app: string;
  bereichId: string;
  modul: string;
}

export const neuerMarker = (bereichId: string, modul: string): ModulMarker => ({ app: APP.id, bereichId, modul });

export function istMarker(x: unknown, bereichId: string, modul: string): boolean {
  const m = x as Partial<ModulMarker> | null;
  return !!m && m.app === APP.id && m.bereichId === bereichId && m.modul === modul;
}
