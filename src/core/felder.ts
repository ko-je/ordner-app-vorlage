/**
 * Robuste Zugriffe auf Frontmatter-Felder. Dateien können von Hand oder in Obsidian bearbeitet sein –
 * deshalb nie blind casten, sondern mit Standardwerten lesen.
 */
export function text(f: Record<string, unknown>, k: string, standard = ""): string {
  const v = f[k];
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return standard;
}

export function zahl(f: Record<string, unknown>, k: string, standard = 0): number {
  const v = f[k];
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(",", ".")) : NaN;
  return Number.isFinite(n) ? n : standard;
}

export function wahr(f: Record<string, unknown>, k: string): boolean {
  const v = f[k];
  return v === true || v === "ja" || v === "true";
}

export function textListe(f: Record<string, unknown>, k: string): string[] {
  const v = f[k];
  return Array.isArray(v) ? v.filter((x) => typeof x === "string" || typeof x === "number").map(String) : [];
}

export function objektListe(f: Record<string, unknown>, k: string): Record<string, unknown>[] {
  const v = f[k];
  return Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x)) : [];
}

/** „[[Ziel]]“ → „Ziel“; anderes bleibt, wie es ist. */
export function ohneKlammern(s: string): string {
  return s.replace(/^\[\[|\]\]$/g, "").replace(/\|.*$/, "");
}

export const alsLink = (ziel: string) => `[[${ziel}]]`;
