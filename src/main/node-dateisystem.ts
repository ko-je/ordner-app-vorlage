import { promises as fs } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { istSichererPfad, type VaultDateisystem } from "../core/dateisystem";

/** Versteckte Einträge (auch die Kennungsdatei .modul.json) und Sync-Hilfsdateien überspringen. */
function ueberspringen(name: string): boolean {
  return name.startsWith(".") || name === "node_modules" || name.endsWith(".tmp") || name === "desktop.ini" || name === "Thumbs.db";
}

/** Echtes Dateisystem unterhalb eines Vault-Ordners. Jeder Pfad wird vor dem Zugriff geprüft. */
export class NodeDateisystem implements VaultDateisystem {
  constructor(readonly wurzel: string) {}

  private absolut(pfad: string): string {
    if (!istSichererPfad(pfad)) throw new Error(`Unzulässiger Pfad: ${pfad}`);
    return join(this.wurzel, ...pfad.split("/"));
  }

  private async durchlaufe(): Promise<{ dateien: string[]; ordner: string[] }> {
    const dateien: string[] = [];
    const ordner: string[] = [];
    const besuche = async (abs: string) => {
      const eintraege = await fs.readdir(abs, { withFileTypes: true });
      for (const e of eintraege) {
        if (ueberspringen(e.name)) continue;
        const kind = join(abs, e.name);
        const rel = relative(this.wurzel, kind).split(sep).join("/").normalize("NFC");
        if (e.isDirectory()) {
          ordner.push(rel);
          await besuche(kind);
        } else if (e.isFile()) dateien.push(rel);
      }
    };
    await besuche(this.wurzel);
    return { dateien: dateien.sort(), ordner: ordner.sort() };
  }

  async liste() {
    return (await this.durchlaufe()).dateien;
  }

  async ordner() {
    return (await this.durchlaufe()).ordner;
  }

  async lese(pfad: string) {
    return fs.readFile(this.absolut(pfad), "utf8");
  }

  /** Schreibt atomar über eine temporäre Datei, damit Sync-Dienste nie eine halbe Datei hochladen. */
  async schreibe(pfad: string, inhalt: string) {
    const ziel = this.absolut(pfad);
    await fs.mkdir(dirname(ziel), { recursive: true });
    const tmp = `${ziel}.${process.pid}.tmp`;
    await fs.writeFile(tmp, inhalt, "utf8");
    await fs.rename(tmp, ziel);
  }

  async entferne(pfad: string) {
    await fs.rm(this.absolut(pfad), { force: true });
  }

  async verschiebe(von: string, nach: string) {
    const ziel = this.absolut(nach);
    // Groß-/Kleinschreibung allein zählt auf macOS/Windows nicht als anderes Ziel
    const exists = await fs.access(ziel).then(() => true, () => false);
    if (exists && von.toLowerCase() !== nach.toLowerCase()) throw new Error(`Ziel existiert schon: ${nach}`);
    await fs.mkdir(dirname(ziel), { recursive: true });
    await fs.rename(this.absolut(von), ziel);
  }
}
