import { istSichererPfad, type VaultDateisystem } from "../core/dateisystem";
import { NodeDateisystem } from "./node-dateisystem";

/**
 * Setzt mehrere echte Ordner zu einem virtuellen Vault zusammen:
 * „konfig/…“ → Konfigurationsordner, „aufgaben/…“ → Modulordner Aufgaben usw.
 * Die Ordner dürfen auf jedem Rechner an anderer Stelle liegen.
 */
export class MehrfachDateisystem implements VaultDateisystem {
  private wurzeln = new Map<string, NodeDateisystem>();

  einhaengen(schluessel: string, pfad: string) {
    this.wurzeln.set(schluessel, new NodeDateisystem(pfad));
  }

  aushaengen(schluessel: string) {
    this.wurzeln.delete(schluessel);
  }

  /** Echter Pfad eines Einhängepunkts – für die Ordnerbeobachtung. */
  eingehaengt(): [string, string][] {
    return [...this.wurzeln].map(([k, fs]) => [k, fs.wurzel]);
  }

  private zerlege(pfad: string): [NodeDateisystem, string] {
    if (!istSichererPfad(pfad)) throw new Error(`Unzulässiger Pfad: ${pfad}`);
    const [schluessel, ...rest] = pfad.split("/");
    const fs = this.wurzeln.get(schluessel ?? "");
    if (!fs || !rest.length) throw new Error(`Ordner „${schluessel}“ ist auf diesem Rechner nicht eingebunden.`);
    return [fs, rest.join("/")];
  }

  async liste() {
    const teile = await Promise.all([...this.wurzeln].map(async ([k, fs]) => (await fs.liste()).map((p) => `${k}/${p}`)));
    return teile.flat().sort();
  }

  async ordner() {
    const teile = await Promise.all([...this.wurzeln].map(async ([k, fs]) => [k, ...(await fs.ordner()).map((p) => `${k}/${p}`)]));
    return teile.flat().sort();
  }

  lese(pfad: string) {
    const [fs, rel] = this.zerlege(pfad);
    return fs.lese(rel);
  }

  schreibe(pfad: string, inhalt: string) {
    const [fs, rel] = this.zerlege(pfad);
    return fs.schreibe(rel, inhalt);
  }

  entferne(pfad: string) {
    const [fs, rel] = this.zerlege(pfad);
    return fs.entferne(rel);
  }

  verschiebe(von: string, nach: string) {
    const [fsVon, relVon] = this.zerlege(von);
    const [fsNach, relNach] = this.zerlege(nach);
    if (fsVon !== fsNach) throw new Error("Dateien lassen sich nur innerhalb eines Modulordners umbenennen.");
    return fsVon.verschiebe(relVon, relNach);
  }
}
