import { parse, stringify } from "yaml";

const MUSTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;

export interface Zerlegt {
  daten: Record<string, unknown>;
  inhalt: string;
  /** Gesetzt, wenn das Frontmatter kein gültiges YAML ist; die Datei wird dann als reiner Text gelesen. */
  fehler?: string;
}

/** Zerlegt eine Markdown-Datei in YAML-Frontmatter und Text. Ohne Frontmatter sind die Daten leer. */
export function zerlege(text: string): Zerlegt {
  const treffer = MUSTER.exec(text);
  if (!treffer) return { daten: {}, inhalt: text };
  let roh: unknown;
  try {
    roh = parse(treffer[1] ?? "");
  } catch (e) {
    return { daten: {}, inhalt: text, fehler: e instanceof Error ? e.message.split("\n")[0] : String(e) };
  }
  const daten = roh && typeof roh === "object" && !Array.isArray(roh) ? (roh as Record<string, unknown>) : {};
  return { daten, inhalt: text.slice(treffer[0].length) };
}

/** Setzt Frontmatter und Text wieder zu einer Datei zusammen. Leere Werte (undefined) entfallen. */
export function setzeZusammen(daten: Record<string, unknown>, inhalt: string): string {
  const sauber = Object.fromEntries(Object.entries(daten).filter(([, v]) => v !== undefined));
  const yaml = stringify(sauber, { lineWidth: 0 }).trimEnd();
  const text = inhalt.replace(/^\n+/, "");
  return `---\n${yaml}\n---\n${text ? "\n" + text : ""}${text.endsWith("\n") || !text ? "" : "\n"}`;
}
