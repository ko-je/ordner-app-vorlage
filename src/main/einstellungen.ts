import { promises as fs } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import type { LokaleEinstellungen } from "../core/typen";

/** Lokale Einstellungen liegen im App-Datenordner dieses Rechners und werden nie synchronisiert. */
const datei = () => join(app.getPath("userData"), "einstellungen.json");

const STANDARD: LokaleEinstellungen = { version: 1, letzterBereich: null, profile: {}, ordner: {} };

export async function ladeEinstellungen(): Promise<LokaleEinstellungen> {
  try {
    const roh = JSON.parse(await fs.readFile(datei(), "utf8")) as Partial<LokaleEinstellungen>;
    return { ...STANDARD, ...roh, version: 1 };
  } catch {
    return { ...STANDARD };
  }
}

export async function speichereEinstellungen(e: LokaleEinstellungen): Promise<void> {
  await fs.mkdir(app.getPath("userData"), { recursive: true });
  await fs.writeFile(datei(), JSON.stringify(e, null, 2), "utf8");
}
