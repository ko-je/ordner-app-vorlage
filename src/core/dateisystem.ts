/**
 * Zugriff auf den Vault-Ordner. Der Kern arbeitet nur gegen diese Schnittstelle:
 * im Electron-Hauptprozess steckt das echte Dateisystem dahinter (src/main/node-dateisystem.ts),
 * in der Oberfläche eine IPC-Brücke, in Tests ein Speicher-Dateisystem.
 */
export interface VaultDateisystem {
  /** Alle Dateien relativ zum Vault (mit „/“), ohne versteckte Dateien und Ordner. */
  liste(): Promise<string[]>;
  /** Alle vorhandenen Ordner relativ zum Vault – zeigt, welche Modulordner eingebunden sind. */
  ordner(): Promise<string[]>;
  lese(pfad: string): Promise<string>;
  schreibe(pfad: string, inhalt: string): Promise<void>;
  entferne(pfad: string): Promise<void>;
  /** Benennt eine Datei um bzw. verschiebt sie innerhalb desselben Ordners. Das Ziel darf nicht existieren. */
  verschiebe(von: string, nach: string): Promise<void>;
}

/** Dateisystem im Arbeitsspeicher, für Tests und den Start ohne Vault. */
export class SpeicherDateisystem implements VaultDateisystem {
  readonly dateien = new Map<string, string>();
  constructor(start: Record<string, string> = {}) {
    Object.entries(start).forEach(([p, t]) => this.dateien.set(p, t));
  }
  async liste() {
    return [...this.dateien.keys()].sort();
  }
  async ordner() {
    const o = new Set<string>();
    for (const p of this.dateien.keys()) {
      const teile = p.split("/");
      for (let i = 1; i < teile.length; i++) o.add(teile.slice(0, i).join("/"));
    }
    return [...o].sort();
  }
  async lese(pfad: string) {
    const t = this.dateien.get(pfad);
    if (t === undefined) throw new Error(`Datei fehlt: ${pfad}`);
    return t;
  }
  async schreibe(pfad: string, inhalt: string) {
    this.dateien.set(pfad, inhalt);
  }
  async entferne(pfad: string) {
    this.dateien.delete(pfad);
  }
  async verschiebe(von: string, nach: string) {
    const t = this.dateien.get(von);
    if (t === undefined) throw new Error(`Datei fehlt: ${von}`);
    if (this.dateien.has(nach)) throw new Error(`Ziel existiert schon: ${nach}`);
    this.dateien.delete(von);
    this.dateien.set(nach, t);
  }
}

/**
 * Prüft einen relativen Vault-Pfad: keine absoluten Pfade, kein „..“, keine Laufwerksbuchstaben.
 * Wird vom Hauptprozess vor jedem Dateizugriff aufgerufen.
 */
export function istSichererPfad(pfad: string): boolean {
  if (!pfad || pfad.startsWith("/") || pfad.startsWith("\\") || /^[a-zA-Z]:/.test(pfad)) return false;
  return !pfad.split(/[\\/]/).some((teil) => teil === ".." || teil === "");
}
