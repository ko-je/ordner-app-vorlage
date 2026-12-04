/** [[Ziel]], [[Ziel|Anzeigetext]] und [[Ziel#Abschnitt]] wie in Obsidian. */
const LINK = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|[^\]]*)?\]\]/g;

/** Findet alle Linkziele in einem Text; liefert sie ohne „.md“ und ohne Ordner-Präfix-Normalisierung. */
export function findeLinks(text: string): string[] {
  const ziele = new Set<string>();
  for (const t of text.matchAll(LINK)) {
    const ziel = (t[1] ?? "").trim().replace(/\.md$/i, "");
    if (ziel) ziele.add(ziel);
  }
  return [...ziele];
}

/** Sucht Links in allen Zeichenketten eines Frontmatter-Objekts (auch in Listen). */
export function findeLinksInDaten(daten: unknown): string[] {
  const ziele = new Set<string>();
  const besuche = (w: unknown) => {
    if (typeof w === "string") findeLinks(w).forEach((z) => ziele.add(z));
    else if (Array.isArray(w)) w.forEach(besuche);
    else if (w && typeof w === "object") Object.values(w).forEach(besuche);
  };
  besuche(daten);
  return [...ziele];
}

/** Linkname eines Pfads: Dateiname ohne Endung (so verlinkt Obsidian standardmäßig). */
export function linkName(pfad: string): string {
  return (pfad.split("/").pop() ?? pfad).replace(/\.md$/i, "");
}

/** Macht aus einem Titel einen sicheren Dateinamen (Umlaute bleiben, verbotene Zeichen fallen weg). */
export function dateiname(titel: string): string {
  const s = titel
    .replace(/[\\/:*?"<>|#^[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return s || "Ohne Titel";
}

/** Ein Eintrag, auf den man verlinken kann. */
export interface Linkkandidat {
  /** Linkziel (Dateiname ohne „.md“). */
  ziel: string;
  titel: string;
  art?: string;
}

const klein = (s: string) => s.toLocaleLowerCase("de-DE");

/**
 * Vorschläge für `[[…]]`: sucht im Titel und im Linkziel. Treffer am Anfang des Titels kommen zuerst,
 * dann Treffer am Wortanfang, dann alle übrigen; innerhalb gleicher Güte alphabetisch.
 */
export function sucheLinkziele<T extends Linkkandidat>(kandidaten: T[], suche: string, max = 20): T[] {
  const s = klein(suche.trim());
  const guete = (k: T): number => {
    if (!s) return 1;
    const titel = klein(k.titel);
    const ziel = klein(k.ziel);
    if (titel.startsWith(s) || ziel.startsWith(s)) return 3;
    if (new RegExp(`(^|[\\s(\\-–])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(`${titel} ${ziel}`)) return 2;
    return titel.includes(s) || ziel.includes(s) ? 1 : 0;
  };
  return kandidaten
    .map((k) => ({ k, g: guete(k) }))
    .filter((x) => x.g > 0)
    .sort((a, b) => b.g - a.g || a.k.titel.localeCompare(b.k.titel, "de-DE"))
    .slice(0, max)
    .map((x) => x.k);
}

/**
 * Macht aus `[[Ziel]]`, `[[Ziel|Anzeigetext]]` und `[[Ziel#Abschnitt]]` lesbaren Text, z. B. für E-Mails:
 * Anzeigetext, sonst der Titel des Ziels (`titelVon`), sonst das Ziel selbst.
 */
export function linksAlsText(text: string, titelVon: (ziel: string) => string | undefined): string {
  return text.replace(/\[\[([^\]|#\n]+)(?:#[^\]|\n]*)?(?:\|([^\]\n]*))?\]\]/g, (_, ziel: string, anzeige?: string) => {
    const z = ziel.trim().replace(/\.md$/i, "");
    return anzeige?.trim() || titelVon(z) || z;
  });
}
