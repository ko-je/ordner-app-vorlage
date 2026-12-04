/**
 * Konfliktkopien von Cloud-Sync-Diensten erkennen und zusammenführen.
 * Bekannte Muster (Dateiname vor „.md“):
 *   Nextcloud/ownCloud: „Name (conflicted copy 2026-11-30 181502)“
 *   Dropbox:            „Name (Annas MacBook in Konflikt stehende Kopie 2026-11-30)“ / „(… conflicted copy …)“
 *   Synology Drive:     „Name_Conflict_anna_20261130“ / „Name (Konflikt …)“
 *   OneDrive:           „Name-ANNAS-PC“ (Gerätename angehängt, nur mit Großbuchstaben erkannt)
 */
const MUSTER: RegExp[] = [
  /^(.*) \((?:[^()]*\s)?(?:conflicted copy|in Konflikt stehende Kopie|Konflikt)[^()]*\)$/i,
  /^(.*)_Conflict(?:_[^/]*)?$/,
  /^(.*?)-(?=[A-Z0-9-]*[A-Z])[A-Z0-9]{2,}(?:-[A-Z0-9]+)*$/,
];

export interface Konfliktkopie {
  kopie: string;
  original: string;
}

/**
 * Prüft, ob ein Pfad eine Konfliktkopie ist. `existiert` sagt, ob ein Original-Pfad im Vault liegt –
 * das verhindert Fehlalarme bei Dateinamen, die nur zufällig einem Muster ähneln.
 */
export function alsKonfliktkopie(pfad: string, existiert: (pfad: string) => boolean): Konfliktkopie | null {
  if (!pfad.toLowerCase().endsWith(".md")) return null;
  const ordner = pfad.includes("/") ? pfad.slice(0, pfad.lastIndexOf("/") + 1) : "";
  const name = pfad.slice(ordner.length, -3);
  for (const m of MUSTER) {
    const t = m.exec(name);
    if (t && t[1]) {
      const original = `${ordner}${t[1].trimEnd()}.md`;
      if (original !== pfad && existiert(original)) return { kopie: pfad, original };
    }
  }
  return null;
}

export interface Widerspruch {
  feld: string;
  original: unknown;
  kopie: unknown;
}

export interface Abgleich {
  /** Felder, die sich ohne Rückfrage zusammenführen lassen. */
  zusammengefuehrt: Record<string, unknown>;
  /** Felder, die in beiden Fassungen unterschiedlich gesetzt sind. */
  widersprueche: Widerspruch[];
}

const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Verwaltungsfelder, die keinen Widerspruch auslösen – sie werden beim Speichern neu gesetzt. */
const VERWALTUNG = new Set(["geaendert_von", "geaendert_am"]);

/**
 * Führt zwei Fassungen ohne gemeinsamen Vorgänger zusammen: Felder, die nur in einer Fassung stehen
 * oder in beiden gleich sind, werden übernommen. Unterschiedliche Werte sind Widersprüche für die Rückfrage.
 * Der Text unter dem Frontmatter läuft als Feld „inhalt“ mit.
 */
export function gleicheAb(original: Record<string, unknown>, kopie: Record<string, unknown>): Abgleich {
  const zusammengefuehrt: Record<string, unknown> = {};
  const widersprueche: Widerspruch[] = [];
  const felder = new Set([...Object.keys(original), ...Object.keys(kopie)]);
  for (const f of felder) {
    const a = original[f];
    const b = kopie[f];
    if (VERWALTUNG.has(f)) continue;
    if (a === undefined) zusammengefuehrt[f] = b;
    else if (b === undefined || gleich(a, b)) zusammengefuehrt[f] = a;
    else widersprueche.push({ feld: f, original: a, kopie: b });
  }
  return { zusammengefuehrt, widersprueche };
}
