import type { VaultDateisystem } from "@core/dateisystem";

/** Leitet alle Dateizugriffe über den Preload an den Hauptprozess weiter. */
export const ipcDateisystem: VaultDateisystem = {
  liste: () => window.api.liste(),
  ordner: () => window.api.ordner(),
  lese: (p) => window.api.lese(p),
  schreibe: (p, t) => window.api.schreibe(p, t),
  entferne: (p) => window.api.entferne(p),
  verschiebe: (von, nach) => window.api.verschiebe(von, nach),
};
