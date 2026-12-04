import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { AppApi } from "./api";

const api: AppApi = {
  ordnerWaehlen: (titel) => ipcRenderer.invoke("ordner:waehlen", titel),
  ordnerErkennen: (pfad) => ipcRenderer.invoke("ordner:erkennen", pfad),
  einrichten: (auftrag) => ipcRenderer.invoke("bereich:einrichten", auftrag),
  bereichVerbinden: (konfigPfad) => ipcRenderer.invoke("bereich:verbinden", konfigPfad),
  moduleEinbinden: (konfigPfad, bereichId, module, gemerkt) => ipcRenderer.invoke("module:einbinden", konfigPfad, bereichId, module, gemerkt),
  modulordnerZuordnen: (bereichId, modul) => ipcRenderer.invoke("module:zuordnen", bereichId, modul),
  modulordnerZeigen: (modul) => ipcRenderer.invoke("module:zeigen", modul),
  demoPfad: () => ipcRenderer.invoke("bereich:demo"),
  liste: () => ipcRenderer.invoke("fs:liste"),
  ordner: () => ipcRenderer.invoke("fs:ordner"),
  lese: (pfad) => ipcRenderer.invoke("fs:lese", pfad),
  schreibe: (pfad, inhalt) => ipcRenderer.invoke("fs:schreibe", pfad, inhalt),
  entferne: (pfad) => ipcRenderer.invoke("fs:entferne", pfad),
  verschiebe: (von, nach) => ipcRenderer.invoke("fs:verschiebe", von, nach),
  beiAenderung: (rueckruf) => {
    const h = (_e: IpcRendererEvent, pfade: string[]) => rueckruf(pfade);
    ipcRenderer.on("vault:geaendert", h);
    return () => ipcRenderer.removeListener("vault:geaendert", h);
  },
  einstellungenLaden: () => ipcRenderer.invoke("einstellungen:laden"),
  einstellungenSpeichern: (e) => ipcRenderer.invoke("einstellungen:speichern", e),
  plattform: process.platform,
};

contextBridge.exposeInMainWorld("api", api);
