import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP } from "@core/app";
import { bereinige, neueKonfig } from "@core/konfig";
import { erkenneOrdner, findeModulordner, richteEin, uebernehmeModulordner } from "../src/main/ordner";

const temp = () => mkdtempSync(join(tmpdir(), "ordner-app-test-"));

function fertigeKonfig() {
  const k = neueKonfig("Test");
  k.personen.forEach((p, i) => (p.name = `Person ${i + 1}`));
  return bereinige(k);
}

describe("Ordner erkennen", () => {
  it("unterscheidet neu, Konfigurationsordner und Wurzel", async () => {
    const w = temp();
    expect(await erkenneOrdner(w)).toEqual({ art: "neu", wurzel: w, konfigPfad: join(w, APP.konfigOrdner) });
    mkdirSync(join(w, APP.konfigOrdner));
    writeFileSync(join(w, APP.konfigOrdner, APP.konfigDatei), "{}");
    expect(await erkenneOrdner(join(w, APP.konfigOrdner))).toEqual({ art: "bereich", konfigPfad: join(w, APP.konfigOrdner) });
    expect(await erkenneOrdner(w)).toEqual({ art: "bereich", konfigPfad: join(w, APP.konfigOrdner) });
  });

  it("schlägt in einem befüllten Ordner einen eigenen Unterordner vor", async () => {
    const w = temp();
    writeFileSync(join(w, ".DS_Store"), "");
    expect(await erkenneOrdner(w)).toMatchObject({ art: "neu", wurzel: w });
    writeFileSync(join(w, "Privat.pdf"), "");
    expect(await erkenneOrdner(w)).toEqual({
      art: "neu",
      wurzel: join(w, APP.vorschlagOrdner),
      konfigPfad: join(w, APP.vorschlagOrdner, APP.konfigOrdner),
      unterordner: { name: APP.vorschlagOrdner, direkt: join(w, APP.konfigOrdner) },
    });
  });
});

describe("Einrichten und Modulordner finden", () => {
  it("legt Konfiguration und Modulordner mit Kennungsdatei an und findet sie wieder", async () => {
    const w = temp();
    const k = fertigeKonfig();
    const konfigPfad = join(w, APP.konfigOrdner);
    const protokoll = await richteEin({ konfigPfad, konfigJson: JSON.stringify(k) });
    expect(protokoll).toContain("Ordner „Kontakte“ angelegt");
    const marker = JSON.parse(readFileSync(join(w, "Aufgaben", APP.markerDatei), "utf8"));
    expect(marker).toEqual({ app: APP.id, bereichId: k.bereichId, modul: "aufgaben" });
    expect(await findeModulordner(konfigPfad, k.bereichId, { id: "aufgaben", ordner: "Aufgaben" })).toMatchObject({ pfad: join(w, "Aufgaben"), schreibbar: true });
  });

  it("erkennt einen umbenannten Modulordner an der Kennungsdatei, nicht am Namen", async () => {
    const w = temp();
    const k = fertigeKonfig();
    const konfigPfad = join(w, APP.konfigOrdner);
    mkdirSync(join(w, "Aufgaben (geteilt)"));
    writeFileSync(join(w, "Aufgaben (geteilt)", APP.markerDatei), JSON.stringify({ app: APP.id, bereichId: k.bereichId, modul: "aufgaben" }));
    expect((await findeModulordner(konfigPfad, k.bereichId, { id: "aufgaben", ordner: "Aufgaben" })).pfad).toBe(join(w, "Aufgaben (geteilt)"));
    expect((await findeModulordner(konfigPfad, k.bereichId, { id: "kontakte", ordner: "Kontakte" })).pfad).toBeNull();
  });

  it("übernimmt keine Ordner anderer Apps, Arbeitsbereiche oder Module", async () => {
    const w = temp();
    const fremd = (inhalt: object) => {
      const p = mkdtempSync(join(w, "x-"));
      writeFileSync(join(p, APP.markerDatei), JSON.stringify(inhalt));
      return p;
    };
    expect(await uebernehmeModulordner(fremd({ app: "andere-app", bereichId: "b", modul: "aufgaben" }), "b", "aufgaben")).toMatchObject({ ok: false, fehler: "Dieser Ordner gehört zu einer anderen App." });
    expect(await uebernehmeModulordner(fremd({ app: APP.id, bereichId: "c", modul: "aufgaben" }), "b", "aufgaben")).toMatchObject({ ok: false });
    expect(await uebernehmeModulordner(fremd({ app: APP.id, bereichId: "b", modul: "kontakte" }), "b", "aufgaben")).toMatchObject({ ok: false });
    const leer = mkdtempSync(join(w, "leer-"));
    expect(await uebernehmeModulordner(leer, "b", "aufgaben")).toMatchObject({ ok: true });
    expect(JSON.parse(readFileSync(join(leer, APP.markerDatei), "utf8")).modul).toBe("aufgaben");
  });
});
