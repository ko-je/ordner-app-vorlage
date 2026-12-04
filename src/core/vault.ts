import type { VaultDateisystem } from "./dateisystem";
import { setzeZusammen, zerlege } from "./frontmatter";
import { alsKonfliktkopie, type Konfliktkopie } from "./konflikte";
import { dateiname, findeLinks, findeLinksInDaten, linkName } from "./links";
import { APP } from "./app";
import { leseKonfig, type Konfig } from "./konfig";
import { KONFIG, type GebundeneEntitaet } from "./plugin";
import type { Datensatz, ModulStatus } from "./typen";

/** Virtueller Pfad der Konfigurationsdatei. Der Konfigurationsordner hängt unter „konfig“, Modulordner unter ihrer Modul-ID. */
export const KONFIG_PFAD = `${KONFIG}/${APP.konfigDatei}`;
const RESERVIERT = new Set(["typ", "id", "titel", "geaendert_von", "geaendert_am"]);

/** Liest eine Markdown-Datei als Datensatz. Dateien ohne `typ` sind normale Notizen (typ „notiz“). */
export function leseDatensatz(pfad: string, text: string): Datensatz {
  const { daten, inhalt, fehler } = zerlege(text);
  const felder: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(daten)) if (!RESERVIERT.has(k)) felder[k] = v;
  const von = daten.geaendert_von;
  const am = daten.geaendert_am;
  return {
    pfad,
    typ: typeof daten.typ === "string" ? daten.typ : "notiz",
    id: typeof daten.id === "string" ? daten.id : pfad,
    titel: typeof daten.titel === "string" ? daten.titel : linkName(pfad),
    felder,
    // Die Leerzeile nach dem Frontmatter gehört zum Dateiformat, nicht zum Text
    inhalt: inhalt.replace(/^(\r?\n)+/, ""),
    links: [...new Set([...findeLinksInDaten(felder), ...findeLinks(inhalt)])],
    geaendert: typeof von === "string" && typeof am === "string" ? { von, am } : undefined,
    fehler,
  };
}

export function schreibeDatensatz(d: Pick<Datensatz, "typ" | "id" | "titel" | "felder" | "inhalt" | "geaendert">): string {
  return setzeZusammen(
    { typ: d.typ, id: d.id, titel: d.titel, ...d.felder, geaendert_von: d.geaendert?.von, geaendert_am: d.geaendert?.am },
    d.inhalt
  );
}

/** Kurze, zufällige ID; reicht für einen Arbeitsbereich und ist in Dateien gut lesbar. */
export function neueId(praefix: string): string {
  const zeichen = "abcdefghijkmnpqrstuvwxyz23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += zeichen[Math.floor(Math.random() * zeichen.length)];
  return `${praefix}-${s}`;
}

/** Ortszeit als „2026-11-30T19:16:10“ – so lesen Menschen den Änderungsvermerk in der Datei. */
export function ortszeit(d: Date): string {
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
}

type Hoerer = () => void;

/**
 * Der Vault: der Konfigurationsordner plus je Modul ein eigener Ordner, die auf jedem Rechner
 * woanders liegen dürfen. Das Dateisystem bildet sie auf virtuelle Pfade ab („konfig/…“, „aufgaben/…“).
 * Alle Markdown-Dateien landen in einem Index im Speicher – nur ein Cache, jederzeit neu ladbar.
 */
export class Vault {
  private datensaetze = new Map<string, Datensatz>();
  private ordnerListe = new Set<string>();
  private hoerer = new Set<Hoerer>();
  private stand = 0;
  konfig: Konfig | null = null;
  private status = new Map<string, ModulStatus>();
  konfliktkopien: Konfliktkopie[] = [];

  constructor(readonly fs: VaultDateisystem) {}

  /** Liest den kompletten Vault neu ein. */
  async laden(): Promise<void> {
    const [dateien, ordner] = await Promise.all([this.fs.liste(), this.fs.ordner()]);
    this.ordnerListe = new Set(ordner);
    this.datensaetze.clear();
    this.konfig = dateien.includes(KONFIG_PFAD) ? leseKonfig(await this.fs.lese(KONFIG_PFAD)) : null;
    const md = dateien.filter((p) => p.toLowerCase().endsWith(".md") && !p.startsWith("."));
    const texte = await Promise.all(md.map((p) => this.fs.lese(p)));
    md.forEach((p, i) => this.datensaetze.set(p, leseDatensatz(p, texte[i] ?? "")));
    this.pruefeKonflikte();
    this.melde();
  }

  /** Aktualisiert einzelne Dateien nach einer Änderung von außen (Sync-Dienst, anderer Editor). */
  async aktualisiere(pfade: string[]): Promise<void> {
    const vorhanden = new Set(await this.fs.liste());
    this.ordnerListe = new Set(await this.fs.ordner());
    for (const p of pfade) {
      if (p === KONFIG_PFAD && vorhanden.has(p)) this.konfig = leseKonfig(await this.fs.lese(p));
      if (!p.toLowerCase().endsWith(".md") || p.startsWith(".")) continue;
      if (vorhanden.has(p)) this.datensaetze.set(p, leseDatensatz(p, await this.fs.lese(p)));
      else this.datensaetze.delete(p);
    }
    this.pruefeKonflikte();
    this.melde();
  }

  private pruefeKonflikte() {
    this.konfliktkopien = [...this.datensaetze.keys()]
      .map((p) => alsKonfliktkopie(p, (o) => this.datensaetze.has(o)))
      .filter((k): k is Konfliktkopie => k !== null);
  }

  /* ---------- Abfragen ---------- */

  /** Zähler, der bei jeder Änderung steigt – für React (useSyncExternalStore). */
  get version(): number {
    return this.stand;
  }

  alle(typ?: string): Datensatz[] {
    const kopien = new Set(this.konfliktkopien.map((k) => k.kopie));
    return [...this.datensaetze.values()].filter((d) => !kopien.has(d.pfad) && (!typ || d.typ === typ));
  }

  /** Dateien, deren Frontmatter sich nicht lesen ließ. */
  fehlerhafte(): Datensatz[] {
    return [...this.datensaetze.values()].filter((d) => d.fehler);
  }

  nachPfad(pfad: string): Datensatz | undefined {
    return this.datensaetze.get(pfad);
  }

  nachId(id: string): Datensatz | undefined {
    return this.alle().find((d) => d.id === id);
  }

  /** Löst ein Linkziel wie Obsidian auf: zuerst exakter Pfad, sonst Dateiname. */
  aufloesen(ziel: string): Datensatz | undefined {
    return this.datensaetze.get(`${ziel}.md`) ?? this.alle().find((d) => linkName(d.pfad) === linkName(ziel));
  }

  /** Alle Datensätze, die auf diesen verlinken. */
  rueckverweise(d: Datensatz): Datensatz[] {
    return this.alle().filter((x) => x.pfad !== d.pfad && x.links.some((z) => this.aufloesen(z)?.pfad === d.pfad));
  }

  /** Status der Modulordner auf diesem Rechner (vom Hauptprozess ermittelt). */
  setzeStatus(liste: ModulStatus[]) {
    this.status = new Map(liste.map((s) => [s.id, s]));
    this.melde();
  }

  modulStatus(modul: string): ModulStatus | undefined {
    return this.status.get(modul);
  }

  /** Ist der Modulordner auf diesem Rechner eingebunden? */
  hatZugriff(modul: string): boolean {
    return this.status.size ? !!this.status.get(modul)?.pfad : this.ordnerListe.has(modul);
  }

  /** Darf in den Modulordner geschrieben werden? */
  istSchreibbar(modul: string): boolean {
    return this.hatZugriff(modul) && (this.status.get(modul)?.schreibbar ?? true);
  }

  /* ---------- Schreiben ---------- */

  /**
   * Speichert einen Datensatz. Neue Datensätze bekommen einen Dateinamen aus dem Titel im Modulordner;
   * vorhandene behalten ihren Pfad, auch wenn sich der Titel ändert (Links bleiben so stabil).
   * Mit `dateiname` bestimmt das Plugin den Namen selbst (z. B. „Anna Beispiel (101)“); weicht der vorhandene
   * Name ab, wird die Datei umbenannt und Verknüpfungen in anderen Dateien werden angepasst.
   */
  async speichere(
    def: GebundeneEntitaet,
    eingabe: { id?: string; pfad?: string; titel: string; felder: Record<string, unknown>; inhalt: string; dateiname?: string },
    von: string,
    jetzt = new Date()
  ): Promise<Datensatz> {
    if (!this.hatZugriff(def.modul)) throw new Error("Der Ordner dieses Moduls ist auf diesem Rechner nicht freigegeben.");
    if (!this.istSchreibbar(def.modul)) throw new Error("Der Ordner dieses Moduls ist nur zum Lesen freigegeben.");
    const ordner = def.unterordner ? `${def.modul}/${def.unterordner}` : def.modul;
    let pfad = eingabe.pfad ?? this.freierPfad(ordner, eingabe.dateiname ?? eingabe.titel);
    if (eingabe.pfad && eingabe.dateiname && linkName(eingabe.pfad) !== dateiname(eingabe.dateiname)) pfad = await this.benenneUm(eingabe.pfad, eingabe.dateiname);
    const d: Datensatz = {
      pfad,
      typ: def.typ,
      id: eingabe.id ?? neueId(def.typ.slice(0, 3)),
      titel: eingabe.titel,
      felder: eingabe.felder,
      inhalt: eingabe.inhalt,
      links: [],
      geaendert: { von, am: ortszeit(jetzt) },
    };
    const text = schreibeDatensatz(d);
    await this.fs.schreibe(pfad, text);
    this.datensaetze.set(pfad, leseDatensatz(pfad, text));
    this.melde();
    return this.datensaetze.get(pfad)!;
  }

  async speichereKonfig(konfig: Konfig): Promise<void> {
    await this.fs.schreibe(KONFIG_PFAD, JSON.stringify(konfig, null, 2) + "\n");
    this.konfig = konfig;
    this.melde();
  }

  /** Löst eine Konfliktkopie auf: das Ergebnis ersetzt das Original, die Kopie wird gelöscht. */
  async loeseKonflikt(k: Konfliktkopie, ergebnis: Datensatz, von: string): Promise<void> {
    const text = schreibeDatensatz({ ...ergebnis, geaendert: { von, am: ortszeit(new Date()) } });
    await this.fs.schreibe(k.original, text);
    await this.fs.entferne(k.kopie);
    this.datensaetze.set(k.original, leseDatensatz(k.original, text));
    this.datensaetze.delete(k.kopie);
    this.pruefeKonflikte();
    this.melde();
  }

  /**
   * Benennt die Datei eines Datensatzes um und passt alle [[Verknüpfungen]] in anderen Dateien an.
   * Liefert den neuen Pfad. Ist der Wunschname belegt, wird „ 2“, „ 3“ … angehängt.
   */
  async benenneUm(pfad: string, neuerName: string): Promise<string> {
    const alt = this.datensaetze.get(pfad);
    if (!alt) throw new Error(`Datei fehlt: ${pfad}`);
    const ordner = pfad.slice(0, pfad.lastIndexOf("/"));
    if (linkName(pfad) === dateiname(neuerName)) return pfad;
    const neu = this.freierPfad(ordner, neuerName, pfad);
    await this.fs.verschiebe(pfad, neu);
    this.datensaetze.delete(pfad);
    this.datensaetze.set(neu, { ...alt, pfad: neu, titel: alt.titel });
    const altName = linkName(pfad);
    const neuName = linkName(neu);
    const muster = new RegExp(`\\[\\[${altName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\]|#])`, "g");
    for (const d of [...this.datensaetze.values()]) {
      if (d.pfad === neu || !d.links.includes(altName)) continue;
      const text = await this.fs.lese(d.pfad);
      const ersetzt = text.replace(muster, `[[${neuName}`);
      if (ersetzt === text) continue;
      await this.fs.schreibe(d.pfad, ersetzt);
      this.datensaetze.set(d.pfad, leseDatensatz(d.pfad, ersetzt));
    }
    this.pruefeKonflikte();
    this.melde();
    return neu;
  }

  private freierPfad(ordner: string, titel: string, ausser?: string): string {
    const basis = `${ordner}/${dateiname(titel)}`;
    let pfad = `${basis}.md`;
    const belegt = (p: string) => p !== ausser && [...this.datensaetze.keys()].some((k) => k.toLowerCase() === p.toLowerCase());
    for (let n = 2; belegt(pfad); n++) pfad = `${basis} ${n}.md`;
    return pfad;
  }

  /* ---------- Beobachten ---------- */

  abonniere = (h: Hoerer): (() => void) => {
    this.hoerer.add(h);
    return () => this.hoerer.delete(h);
  };

  private melde() {
    this.stand++;
    this.hoerer.forEach((h) => h());
  }
}
