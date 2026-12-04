/**
 * Konfiguration des Arbeitsbereichs (Konfiguration/bereich.json): Personen mit Rollen und Module mit eigenem Ordner
 * und Freigabe-Profil. Enthält die Prüfungen des Einrichtungsassistenten und die Freigabe-Checkliste.
 */
import { katalogEintrag, MODULKATALOG } from "./modulkatalog";

export interface Rolle {
  id: string;
  titel: string;
}

export interface Person {
  id: string;
  name: string;
  email?: string;
  /** IDs der Rollen dieser Person. */
  rollen: string[];
}

export interface ModulEinstellung {
  id: string;
  aktiv: boolean;
  /** Name des Modulordners beim Einrichten (Vorschlag für andere Rechner). */
  ordner: string;
  /** Freigabe-Profil: wer den Ordner im Cloud-Dienst freigegeben bekommen soll. */
  zugriff: "alle" | string[];
}

export interface Konfig {
  version: 1;
  /** Zufällige Kennung; verbindet die Modulordner (Kennungsdatei) mit diesem Arbeitsbereich. */
  bereichId: string;
  /** Name des Arbeitsbereichs, z. B. „Werkstatt Nord“. */
  name: string;
  rollen: Rolle[];
  personen: Person[];
  module: ModulEinstellung[];
  /** Gemeinsame Einstellungen der Module, je Modul-ID. Der Kern schaut nicht hinein. */
  einstellungen: Record<string, unknown>;
}

export const STANDARD_ROLLEN: Rolle[] = [
  { id: "leitung", titel: "Leitung" },
  { id: "mitarbeit", titel: "Mitarbeit" },
];

export function zufallsId(praefix: string): string {
  const z = "abcdefghijkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 10; i++) s += z[Math.floor(Math.random() * z.length)];
  return `${praefix}-${s}`;
}

/** Aus einem Titel eine lesbare ID machen: „Erste Hilfe“ → „erste-hilfe“. */
export function lesbareId(titel: string, vorhanden: string[], standard = "rolle"): string {
  const basis =
    titel
      .toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || standard;
  let id = basis;
  for (let n = 2; vorhanden.includes(id); n++) id = `${basis}-${n}`;
  return id;
}

/** Module für eine neue Konfiguration: alle aus dem Katalog, Zugriff nach Vorschlag. */
function standardModule(personen: Person[]): ModulEinstellung[] {
  return MODULKATALOG.map((m) => ({
    id: m.id,
    aktiv: true,
    ordner: m.standardOrdner,
    zugriff: m.vorschlagZugriff === "alle" ? "alle" : personen.filter((p) => p.rollen.some((r) => (m.vorschlagZugriff as string[]).includes(r))).map((p) => p.id),
  }));
}

/** Leere Konfiguration für den Assistenten: Standardrollen, je Rolle eine noch unbenannte Person. */
export function neueKonfig(name = ""): Konfig {
  const personen: Person[] = STANDARD_ROLLEN.map((r) => ({ id: zufallsId("per"), name: "", rollen: [r.id] }));
  return {
    version: 1,
    bereichId: zufallsId("ber"),
    name,
    rollen: STANDARD_ROLLEN.map((r) => ({ ...r })),
    personen,
    module: standardModule(personen),
    einstellungen: {},
  };
}

/**
 * Liest die Konfigurationsdatei. Ändert sich das Format, bekommt es eine neue Version und hier eine Umstellung
 * (alte Version lesen, neue zurückgeben). Module, die neu in den Katalog kommen, werden als inaktiv ergänzt.
 */
export function leseKonfig(json: string): Konfig {
  const roh = JSON.parse(json) as Partial<Konfig> & { version?: number };
  if (roh.version !== 1) throw new Error(`Unbekannte Konfigurationsversion: ${String(roh.version)}`);
  const k: Konfig = {
    version: 1,
    bereichId: roh.bereichId ?? "",
    name: roh.name ?? "",
    rollen: roh.rollen ?? [],
    personen: (roh.personen ?? []).map((p) => ({ ...p, rollen: p.rollen ?? [] })),
    module: roh.module ?? [],
    einstellungen: roh.einstellungen ?? {},
  };
  for (const m of MODULKATALOG) if (!k.module.some((x) => x.id === m.id)) k.module.push({ id: m.id, aktiv: false, ordner: m.standardOrdner, zugriff: "alle" });
  return k;
}

/* ---------- Abfragen ---------- */

export const rollenTitel = (k: Konfig, id: string) => k.rollen.find((r) => r.id === id)?.titel ?? id;
export const personenMitRolle = (k: Konfig, rolle: string) => k.personen.filter((p) => p.rollen.includes(rolle));
export const rollenVon = (k: Konfig, p: Person) => p.rollen.map((r) => rollenTitel(k, r)).join(", ");
export const modulTitel = (id: string) => katalogEintrag(id)?.titel ?? id;

/** Personen mit Zugriff auf ein Modul laut Freigabe-Profil. */
export function personenMitZugriff(k: Konfig, m: ModulEinstellung): Person[] {
  return m.zugriff === "alle" ? k.personen.filter((p) => p.name.trim()) : k.personen.filter((p) => (m.zugriff as string[]).includes(p.id));
}

/* ---------- Prüfungen des Assistenten ---------- */

/** Ungültiger Ordnername (leer, Pfadzeichen, versteckt) → Fehlertext, sonst null. */
export function ordnernameFehler(name: string): string | null {
  const n = name.trim();
  if (!n) return "Der Ordnername darf nicht leer sein.";
  if (/[\\/:*?"<>|]/.test(n)) return "Der Ordnername darf keines dieser Zeichen enthalten: \\ / : * ? \" < > |";
  if (n.startsWith(".")) return "Der Ordnername darf nicht mit einem Punkt beginnen.";
  return null;
}

export interface Befund {
  /** „fehler“ hält den Assistenten an, „hinweis“ wird nur angezeigt. */
  art: "fehler" | "hinweis";
  text: string;
  /** Bezug für die Anzeige am Feld, z. B. „person:per-abc“. */
  bezug?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function pruefeAllgemein(k: Konfig): Befund[] {
  return k.name.trim() ? [] : [{ art: "fehler", text: "Bitte gib einen Namen ein.", bezug: "name" }];
}

export function pruefePersonen(k: Konfig): Befund[] {
  const b: Befund[] = [];
  const benannt = k.personen.filter((p) => p.name.trim());
  if (!benannt.length) b.push({ art: "fehler", text: "Bitte trage mindestens eine Person mit Namen ein." });
  for (const p of k.personen) {
    if (!p.name.trim() && p.email?.trim()) b.push({ art: "fehler", text: "Bei einer Person fehlt der Name.", bezug: `person:${p.id}` });
    if (p.email?.trim() && !EMAIL.test(p.email.trim())) b.push({ art: "fehler", text: `Die E-Mail-Adresse von ${p.name || "dieser Person"} sieht nicht vollständig aus.`, bezug: `person:${p.id}` });
  }
  const namen = new Map<string, number>();
  for (const p of benannt) namen.set(p.name.trim().toLowerCase(), (namen.get(p.name.trim().toLowerCase()) ?? 0) + 1);
  for (const [n, anzahl] of namen)
    if (anzahl > 1) {
      const name = benannt.find((p) => p.name.trim().toLowerCase() === n)!.name.trim();
      b.push({ art: "fehler", text: `${name} steht ${anzahl}-mal in der Liste. Wer mehrere Rollen hat, bekommt eine Person mit mehreren Häkchen.` });
    }
  for (const r of k.rollen) {
    if (!r.titel.trim()) b.push({ art: "fehler", text: "Eine Rolle hat keine Bezeichnung." });
    else if (!benannt.some((p) => p.rollen.includes(r.id))) b.push({ art: "hinweis", text: `Die Rolle „${r.titel}“ hat niemand.`, bezug: `rolle:${r.id}` });
  }
  return b;
}

export function pruefeModule(k: Konfig): Befund[] {
  const b: Befund[] = [];
  const aktive = k.module.filter((m) => m.aktiv);
  if (!aktive.length) b.push({ art: "fehler", text: "Bitte wähle mindestens ein Modul." });
  const namen = new Set<string>();
  for (const m of aktive) {
    const titel = modulTitel(m.id);
    if (!personenMitZugriff(k, m).length) b.push({ art: "fehler", text: `${titel}: Bitte mindestens eine Person mit Zugriff auswählen.`, bezug: `modul:${m.id}` });
    const n = m.ordner.trim().toLowerCase();
    if (ordnernameFehler(m.ordner)) b.push({ art: "fehler", text: `${titel}: Der Ordnername ist ungültig.`, bezug: `modul:${m.id}` });
    else if (namen.has(n)) b.push({ art: "fehler", text: `${titel}: Der Ordnername ist schon vergeben.`, bezug: `modul:${m.id}` });
    namen.add(n);
  }
  return b;
}

/** Vollständig = keine Fehler. Sonst startet der Assistent beim Öffnen. */
export function istVollstaendig(k: Konfig): boolean {
  return ![...pruefeAllgemein(k), ...pruefePersonen(k), ...pruefeModule(k)].some((b) => b.art === "fehler");
}

/** Entfernt Personen ohne Namen vor dem Speichern und räumt Leerzeichen auf. */
export function bereinige(k: Konfig): Konfig {
  const personen = k.personen.filter((p) => p.name.trim()).map((p) => ({ ...p, name: p.name.trim(), email: p.email?.trim() || undefined }));
  const ids = new Set(personen.map((p) => p.id));
  return {
    ...k,
    name: k.name.trim(),
    personen,
    module: k.module.map((m) => ({ ...m, ordner: m.ordner.trim(), zugriff: m.zugriff === "alle" ? "alle" : m.zugriff.filter((id) => ids.has(id)) })),
  };
}

/* ---------- Freigabe-Checkliste ---------- */

export interface Freigabe {
  modul: string;
  titel: string;
  ordner: string;
  personen: Person[];
  /** Nur bei Änderungen: neu hinzuzufügen bzw. zu entfernen. */
  hinzu?: Person[];
  entfernen?: Person[];
}

/** Schlüssel des Konfigurationsordners in der Checkliste. */
export const KONFIG_EINTRAG = "konfig";

/** Checkliste für den Konfigurationsordner und alle aktiven Modulordner. */
export function freigabeListe(k: Konfig, konfigOrdner: string): Freigabe[] {
  const alle = k.personen.filter((p) => p.name.trim());
  return [
    { modul: KONFIG_EINTRAG, titel: "Konfiguration", ordner: konfigOrdner, personen: alle },
    ...k.module.filter((m) => m.aktiv).map((m) => ({ modul: m.id, titel: modulTitel(m.id), ordner: m.ordner, personen: personenMitZugriff(k, m) })),
  ];
}

/** Nur die Änderungen zwischen zwei Ständen, z. B. wenn jemand dazukommt. */
export function freigabeAenderungen(alt: Konfig, neu: Konfig, konfigOrdner: string): Freigabe[] {
  const vorher = new Map(freigabeListe(alt, konfigOrdner).map((f) => [f.modul, f]));
  const ergebnis: Freigabe[] = [];
  for (const f of freigabeListe(neu, konfigOrdner)) {
    const v = vorher.get(f.modul);
    const altIds = new Set(v?.personen.map((p) => p.id) ?? []);
    const neuIds = new Set(f.personen.map((p) => p.id));
    const hinzu = f.personen.filter((p) => !altIds.has(p.id));
    const entfernen = (v?.personen ?? []).filter((p) => !neuIds.has(p.id));
    if (hinzu.length || entfernen.length) ergebnis.push({ ...f, hinzu, entfernen });
  }
  for (const [id, v] of vorher) if (id !== KONFIG_EINTRAG && !neu.module.some((m) => m.id === id && m.aktiv)) ergebnis.push({ ...v, hinzu: [], entfernen: v.personen });
  return ergebnis;
}

/** Text der Checkliste zum Kopieren. */
export function freigabeText(liste: Freigabe[]): string {
  return liste
    .map((f) => {
      if (f.hinzu || f.entfernen) {
        const z: string[] = [];
        if (f.hinzu?.length) z.push(`  freigeben für: ${f.hinzu.map((p) => p.name).join(", ")}`);
        if (f.entfernen?.length) z.push(`  Freigabe entfernen für: ${f.entfernen.map((p) => p.name).join(", ")}`);
        return `Ordner „${f.ordner}“ (${f.titel})\n${z.join("\n")}`;
      }
      return `Ordner „${f.ordner}“ (${f.titel}): ${f.personen.map((p) => p.name).join(", ")}`;
    })
    .join("\n");
}
