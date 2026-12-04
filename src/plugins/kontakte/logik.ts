/** Fachlogik der Kontakte – ohne React, mit Vitest getestet. */
import { text } from "../../core/felder";
import { linkName } from "../../core/links";
import type { Datensatz } from "../../core/typen";

export interface Kontakt {
  d: Datensatz;
  name: string;
  firma: string;
  email: string;
  telefon: string;
  /** Linkziel für [[…]], z. B. „Anna Beispiel“. */
  ziel: string;
}

export function alsKontakt(d: Datensatz): Kontakt {
  const f = d.felder;
  return { d, name: d.titel, firma: text(f, "firma"), email: text(f, "email"), telefon: text(f, "telefon"), ziel: linkName(d.pfad) };
}

export const sortiere = (k: Kontakt[]) => [...k].sort((a, b) => a.name.localeCompare(b.name, "de"));

/** Sucht in Name, Firma und E-Mail, ohne Groß- und Kleinschreibung. */
export function suche(kontakte: Kontakt[], begriff: string): Kontakt[] {
  const s = begriff.trim().toLocaleLowerCase("de-DE");
  if (!s) return sortiere(kontakte);
  return sortiere(kontakte.filter((k) => [k.name, k.firma, k.email].some((x) => x.toLocaleLowerCase("de-DE").includes(s))));
}

/** Frontmatter-Felder für das Speichern; leere Felder entfallen. */
export function felderVon(e: { firma: string; email: string; telefon: string }, extra: Record<string, unknown> = {}) {
  return { ...extra, firma: e.firma.trim() || undefined, email: e.email.trim() || undefined, telefon: e.telefon.trim() || undefined };
}
