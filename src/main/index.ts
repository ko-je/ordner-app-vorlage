import { existsSync, watch, type FSWatcher } from "node:fs";
import { stat } from "node:fs/promises";
import { join, sep } from "node:path";
import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { APP } from "../core/app";
import { KONFIG } from "../core/plugin";
import type { LokaleEinstellungen } from "../core/typen";
import { MehrfachDateisystem } from "./mehrfach-dateisystem";
import { erkenneOrdner, findeModulordner, richteEin, uebernehmeModulordner, type EinrichtenAuftrag } from "./ordner";
import { ladeEinstellungen, speichereEinstellungen } from "./einstellungen";

let fenster: BrowserWindow | null = null;
const vault = new MehrfachDateisystem();
const beobachter = new Map<string, FSWatcher>();
/** Virtuelle Pfade, die die App selbst gerade geschrieben hat – deren Watcher-Ereignis wird nicht zurückgemeldet. */
const eigeneSchreibvorgaenge = new Map<string, number>();
let gesammelt = new Set<string>();
let zeitgeber: NodeJS.Timeout | null = null;

function erstelleFenster() {
  fenster = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 860,
    minHeight: 560,
    title: APP.name,
    backgroundColor: "#f6f7f9",
    show: false,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  fenster.once("ready-to-show", () => fenster?.show());
  // Externe Links im Systembrowser öffnen, nie in der App navigieren
  fenster.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  fenster.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("http://localhost") && !url.startsWith("file://")) e.preventDefault();
  });
  if (process.env.ELECTRON_RENDERER_URL) void fenster.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void fenster.loadFile(join(__dirname, "../renderer/index.html"));
}

/** Hängt einen Ordner ein und beobachtet ihn; Ereignisse kommen gesammelt als virtuelle Pfade an die Oberfläche. */
function einhaengen(schluessel: string, pfad: string) {
  beobachter.get(schluessel)?.close();
  vault.einhaengen(schluessel, pfad);
  // recursive wird auf macOS und Windows unterstützt
  const w = watch(pfad, { recursive: true }, (_art, name) => {
    if (!name) return;
    const rel = name.toString().split(sep).join("/").normalize("NFC");
    if (rel.split("/").some((t) => t.startsWith(".")) || rel.endsWith(".tmp")) return;
    const virtuell = `${schluessel}/${rel}`;
    const eigen = eigeneSchreibvorgaenge.get(virtuell);
    if (eigen && Date.now() - eigen < 1500) return;
    gesammelt.add(virtuell);
    if (zeitgeber) clearTimeout(zeitgeber);
    zeitgeber = setTimeout(() => {
      fenster?.webContents.send("vault:geaendert", [...gesammelt]);
      gesammelt = new Set();
    }, 300);
  });
  w.on("error", () => undefined);
  beobachter.set(schluessel, w);
}

function aushaengen(schluessel: string) {
  beobachter.get(schluessel)?.close();
  beobachter.delete(schluessel);
  vault.aushaengen(schluessel);
}

function allesAushaengen() {
  for (const k of [...beobachter.keys()]) aushaengen(k);
}

const fehlertext = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Echter Pfad eines eingehängten Modulordners – die Oberfläche nennt nur die Modul-ID, nie einen Pfad. */
function modulPfad(modul: string): string | null {
  if (modul === KONFIG) return null;
  return vault.eingehaengt().find(([k]) => k === modul)?.[1] ?? null;
}

function registriereIpc() {
  ipcMain.handle("ordner:waehlen", async (_e, titel: string) => {
    const r = await dialog.showOpenDialog(fenster!, { title: titel, buttonLabel: "Wählen", properties: ["openDirectory", "createDirectory"] });
    return r.canceled ? null : r.filePaths[0] ?? null;
  });

  ipcMain.handle("ordner:erkennen", async (_e, pfad: string) => {
    try {
      if (!(await stat(pfad)).isDirectory()) return { ok: false, fehler: "Das ist kein Ordner." };
      return { ok: true, erkennung: await erkenneOrdner(pfad) };
    } catch (e) {
      return { ok: false, fehler: `Der Ordner ließ sich nicht öffnen. Ist der Cloud-Ordner eingebunden? (${fehlertext(e)})` };
    }
  });

  ipcMain.handle("bereich:einrichten", (_e, auftrag: EinrichtenAuftrag) => richteEin(auftrag));

  ipcMain.handle("bereich:verbinden", async (_e, konfigPfad: string) => {
    try {
      if (!(await stat(konfigPfad)).isDirectory()) throw new Error("kein Ordner");
    } catch {
      return { ok: false, fehler: `Der Ordner „${APP.konfigOrdner}“ wurde nicht gefunden. Ist der Cloud-Ordner eingebunden?` };
    }
    allesAushaengen();
    einhaengen(KONFIG, konfigPfad);
    return { ok: true };
  });

  ipcMain.handle("module:einbinden", async (_e, konfigPfad: string, bereichId: string, module: { id: string; ordner: string }[], gemerkt: Record<string, string>) => {
    const status = await Promise.all(module.map((m) => findeModulordner(konfigPfad, bereichId, m, gemerkt[m.id])));
    for (const s of status) {
      if (s.pfad) einhaengen(s.id, s.pfad);
      else aushaengen(s.id);
    }
    return status;
  });

  ipcMain.handle("module:zuordnen", async (_e, bereichId: string, modul: string) => {
    const r = await dialog.showOpenDialog(fenster!, { title: "Freigegebenen Modulordner suchen", buttonLabel: "Zuordnen", properties: ["openDirectory"] });
    const pfad = r.canceled ? null : r.filePaths[0];
    if (!pfad) return null;
    const ergebnis = await uebernehmeModulordner(pfad, bereichId, modul);
    if (ergebnis.ok) einhaengen(modul, pfad);
    return ergebnis;
  });

  ipcMain.handle("module:zeigen", async (_e, modul: string) => {
    const pfad = modulPfad(modul);
    if (pfad) await shell.openPath(pfad);
  });

  ipcMain.handle("bereich:demo", () => {
    const pfad = join(app.getAppPath(), "demo-vault", APP.konfigOrdner);
    return existsSync(pfad) ? pfad : null;
  });

  ipcMain.handle("fs:liste", () => vault.liste());
  ipcMain.handle("fs:ordner", () => vault.ordner());
  ipcMain.handle("fs:lese", (_e, pfad: string) => vault.lese(pfad));
  ipcMain.handle("fs:schreibe", async (_e, pfad: string, inhalt: string) => {
    eigeneSchreibvorgaenge.set(pfad, Date.now());
    await vault.schreibe(pfad, inhalt);
  });
  ipcMain.handle("fs:entferne", async (_e, pfad: string) => {
    eigeneSchreibvorgaenge.set(pfad, Date.now());
    await vault.entferne(pfad);
  });
  ipcMain.handle("fs:verschiebe", async (_e, von: string, nach: string) => {
    eigeneSchreibvorgaenge.set(von, Date.now());
    eigeneSchreibvorgaenge.set(nach, Date.now());
    await vault.verschiebe(von, nach);
  });

  ipcMain.handle("einstellungen:laden", () => ladeEinstellungen());
  ipcMain.handle("einstellungen:speichern", (_e, einst: LokaleEinstellungen) => speichereEinstellungen(einst));
}

app.whenReady().then(() => {
  registriereIpc();
  erstelleFenster();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) erstelleFenster();
  });
});

app.on("window-all-closed", () => {
  allesAushaengen();
  if (process.platform !== "darwin") app.quit();
});

process.on("unhandledRejection", (grund) => console.error("Unbehandelter Fehler:", grund));
