/** Fachlogik der Aufgaben – ohne React, mit Vitest getestet. */
import { ohneKlammern, text } from "../../core/felder";
import type { Datensatz } from "../../core/typen";

export type AufgabenStatus = "offen" | "erledigt";
export type Filter = "meine" | "offen" | "ueberfaellig" | "erledigt";

export interface Aufgabe {
  d: Datensatz;
  titel: string;
  /** Rollen-ID der verantwortlichen Rolle. */
  rolle: string;
  frist: string;
  status: AufgabenStatus;
  /** Linkziel des Kontakts, z. B. „Anna Beispiel“; liegt im Modul Kontakte. */
  kontakt: string | null;
}

export function alsAufgabe(d: Datensatz): Aufgabe {
  const f = d.felder;
  const kontakt = text(f, "kontakt");
  return {
    d,
    titel: d.titel,
    rolle: text(f, "rolle"),
    frist: text(f, "frist"),
    status: f.status === "erledigt" ? "erledigt" : "offen",
    kontakt: kontakt ? ohneKlammern(kontakt) : null,
  };
}

export const istOffen = (a: Aufgabe) => a.status !== "erledigt";
export const istUeberfaellig = (a: Aufgabe, heute: string) => istOffen(a) && !!a.frist && a.frist < heute;

/** `rollen`: Rollen der angemeldeten Person – „Meine“ umfasst alle ihre Rollen. */
export function filtere(aufgaben: Aufgabe[], filter: Filter, rollen: readonly string[], heute: string): Aufgabe[] {
  const f: Record<Filter, (a: Aufgabe) => boolean> = {
    meine: (a) => rollen.includes(a.rolle) && istOffen(a),
    offen: istOffen,
    ueberfaellig: (a) => istUeberfaellig(a, heute),
    erledigt: (a) => !istOffen(a),
  };
  return aufgaben.filter(f[filter]).sort((a, b) => (a.frist || "9999").localeCompare(b.frist || "9999") || a.titel.localeCompare(b.titel, "de"));
}

/** Frontmatter-Felder für das Speichern; der Kontakt wird als [[Verknüpfung]] abgelegt. */
export function felderVon(e: { rolle: string; frist: string; status: AufgabenStatus; kontakt: string | null }, extra: Record<string, unknown> = {}) {
  return { ...extra, rolle: e.rolle, frist: e.frist || undefined, status: e.status, kontakt: e.kontakt ? `[[${e.kontakt}]]` : undefined };
}
