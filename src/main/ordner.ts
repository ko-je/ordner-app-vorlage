/**
 * Ordner erkennen, Modulordner finden und einen Arbeitsbereich einrichten.
 * Ohne Electron – dadurch mit Vitest testbar.
 */
import { constants, promises as fs } from "node:fs";
import { basename, dirname, join } from "node:path";
import { APP } from "../core/app";
import { leseKonfig } from "../core/konfig";
import { istMarker, neuerMarker, type ModulMarker } from "../core/modulkatalog";
import type { ModulStatus, OrdnerErkennung } from "../core/typen";

const existiert = async (p: string) => fs.access(p).then(() => true, () => false);

async function leseJson(p: string): Promise<unknown> {
  try {
    return JSON.parse(await fs.readFile(p, "utf8"));
  } catch {
    return null;
  }
}

/** Einträge, die ein Ordner auch „leer“ enthalten darf (Systemdateien von macOS, Windows und Cloud-Diensten). */
const istSystemeintrag = (name: string) => name.startsWith(".") || name.startsWith("~$") || ["Icon\r", "Icon", "desktop.ini", "Thumbs.db"].includes(name);

async function unterordner(pfad: string): Promise<string[]> {
  try {
    return (await fs.readdir(pfad, { withFileTypes: true })).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name).sort((a, b) => a.localeCompare(b, "de"));
  } catch {
    return [];
  }
}

/**
 * Was ist das für ein Ordner?
 * - enthält die Konfigurationsdatei → Konfigurationsordner
 * - ein Unterordner oder dessen Unterordner „Konfiguration“ enthält sie → dieser Konfigurationsordner (falls die Wurzel gewählt wurde)
 * - sonst neuer Arbeitsbereich: Konfiguration im Unterordner „Konfiguration“. Liegen schon andere Dateien im Ordner
 *   (etwa die oberste Ebene von OneDrive), kommt alles in einen eigenen Unterordner, damit die Modulordner
 *   nicht zwischen privaten Ordnern landen.
 */
export async function erkenneOrdner(pfad: string): Promise<OrdnerErkennung> {
  if (await existiert(join(pfad, APP.konfigDatei))) return { art: "bereich", konfigPfad: pfad };
  for (const u of await unterordner(pfad)) {
    for (const k of [join(pfad, u), join(pfad, u, APP.konfigOrdner)]) if (await existiert(join(k, APP.konfigDatei))) return { art: "bereich", konfigPfad: k };
  }
  const direkt = join(pfad, APP.konfigOrdner);
  const befuellt = (await fs.readdir(pfad)).some((e) => !istSystemeintrag(e));
  if (!befuellt) return { art: "neu", wurzel: pfad, konfigPfad: direkt };
  let name: string = APP.vorschlagOrdner;
  for (let i = 2; (await existiert(join(pfad, name))) && (await fs.readdir(join(pfad, name))).some((e) => !istSystemeintrag(e)); i++) name = `${APP.vorschlagOrdner} ${i}`;
  return { art: "neu", wurzel: join(pfad, name), konfigPfad: join(pfad, name, APP.konfigOrdner), unterordner: { name, direkt } };
}

async function istSchreibbar(pfad: string): Promise<boolean> {
  return fs.access(pfad, constants.W_OK).then(() => true, () => false);
}

async function passt(pfad: string, bereichId: string, modul: string): Promise<boolean> {
  return istMarker(await leseJson(join(pfad, APP.markerDatei)), bereichId, modul);
}

/**
 * Sucht einen Modulordner: zuerst die von Hand gemerkte Zuordnung, dann neben dem Konfigurationsordner
 * unter dem vorgeschlagenen Namen, dann alle Nachbarordner. Erkannt wird nur an der Kennungsdatei.
 */
export async function findeModulordner(konfigPfad: string, bereichId: string, modul: { id: string; ordner: string }, gemerkt?: string): Promise<ModulStatus> {
  const eltern = dirname(konfigPfad);
  const kandidaten = [gemerkt, join(eltern, modul.ordner)].filter((x): x is string => !!x);
  for (const k of kandidaten) if (await passt(k, bereichId, modul.id)) return { id: modul.id, pfad: k, schreibbar: await istSchreibbar(k) };
  try {
    for (const e of await fs.readdir(eltern, { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith(".")) continue;
      const k = join(eltern, e.name);
      if (await passt(k, bereichId, modul.id)) return { id: modul.id, pfad: k, schreibbar: await istSchreibbar(k) };
    }
  } catch {
    /* Elternordner nicht lesbar – dann bleibt nur die Zuordnung von Hand */
  }
  return { id: modul.id, pfad: null, schreibbar: false };
}

/** Prüft einen von Hand gewählten Ordner. Ohne Kennungsdatei wird er übernommen und gekennzeichnet. */
export async function uebernehmeModulordner(pfad: string, bereichId: string, modul: string): Promise<{ ok: true; status: ModulStatus } | { ok: false; fehler: string }> {
  const marker = await leseJson(join(pfad, APP.markerDatei));
  if (marker && !istMarker(marker, bereichId, modul)) {
    const m = marker as Partial<ModulMarker>;
    if (m.app !== APP.id) return { ok: false, fehler: "Dieser Ordner gehört zu einer anderen App." };
    return { ok: false, fehler: m.bereichId === bereichId ? `Das ist der Ordner des Moduls „${m.modul}“.` : "Dieser Ordner gehört zu einem anderen Arbeitsbereich." };
  }
  if (!marker) await schreibeMarker(pfad, bereichId, modul);
  return { ok: true, status: { id: modul, pfad, schreibbar: await istSchreibbar(pfad) } };
}

async function schreibeMarker(pfad: string, bereichId: string, modul: string) {
  await fs.writeFile(join(pfad, APP.markerDatei), JSON.stringify(neuerMarker(bereichId, modul), null, 2) + "\n", "utf8");
}

export interface EinrichtenAuftrag {
  /** Absoluter Pfad des Konfigurationsordners (wird angelegt, falls nötig). */
  konfigPfad: string;
  /** Fertige Konfiguration als JSON. */
  konfigJson: string;
}

/**
 * Speichert die Konfiguration und legt fehlende Modulordner mit Kennungsdatei an.
 * Vorhandene Ordner bleiben unangetastet, gelöscht wird nichts. Liefert ein Protokoll für die Anzeige.
 */
export async function richteEin(a: EinrichtenAuftrag): Promise<string[]> {
  const protokoll: string[] = [];
  const konfig = leseKonfig(a.konfigJson);
  const eltern = dirname(a.konfigPfad);
  await fs.mkdir(a.konfigPfad, { recursive: true });
  const ziel = join(a.konfigPfad, APP.konfigDatei);
  await fs.writeFile(`${ziel}.tmp`, a.konfigJson, "utf8");
  await fs.rename(`${ziel}.tmp`, ziel);
  protokoll.push(`Konfiguration gespeichert in „${basename(a.konfigPfad)}/${APP.konfigDatei}“`);

  for (const m of konfig.module.filter((x) => x.aktiv)) {
    const vorhanden = await findeModulordner(a.konfigPfad, konfig.bereichId, m);
    if (vorhanden.pfad) continue;
    const pfad = join(eltern, m.ordner);
    if (await leseJson(join(pfad, APP.markerDatei))) {
      protokoll.push(`Ordner „${m.ordner}“ gehört schon zu etwas anderem und wurde nicht verwendet.`);
      continue;
    }
    await fs.mkdir(pfad, { recursive: true });
    await schreibeMarker(pfad, konfig.bereichId, m.id);
    protokoll.push(`Ordner „${m.ordner}“ angelegt`);
  }
  return protokoll;
}
