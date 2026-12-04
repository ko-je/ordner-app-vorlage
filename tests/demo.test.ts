import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { APP } from "@core/app";
import { SpeicherDateisystem } from "@core/dateisystem";
import { istVollstaendig, leseKonfig } from "@core/konfig";
import { istMarker } from "@core/modulkatalog";
import { KONFIG_PFAD, Vault } from "@core/vault";

const DEMO = join(__dirname, "..", "demo-vault");

describe("Demo-Ordner", () => {
  const konfig = leseKonfig(readFileSync(join(DEMO, APP.konfigOrdner, APP.konfigDatei), "utf8"));

  it("ist vollständig eingerichtet und jeder Modulordner trägt die passende Kennung", () => {
    expect(istVollstaendig(konfig)).toBe(true);
    for (const m of konfig.module.filter((x) => x.aktiv)) {
      const datei = join(DEMO, m.ordner, APP.markerDatei);
      expect(existsSync(datei), m.ordner).toBe(true);
      expect(istMarker(JSON.parse(readFileSync(datei, "utf8")), konfig.bereichId, m.id)).toBe(true);
    }
  });

  it("lässt sich ohne Lesefehler laden und enthält eine Konfliktkopie zum Ausprobieren", async () => {
    const dateien: Record<string, string> = { [KONFIG_PFAD]: readFileSync(join(DEMO, APP.konfigOrdner, APP.konfigDatei), "utf8") };
    for (const m of konfig.module) {
      for (const n of readdirSync(join(DEMO, m.ordner)).filter((x) => x.endsWith(".md"))) dateien[`${m.id}/${n}`] = readFileSync(join(DEMO, m.ordner, n), "utf8");
    }
    const v = new Vault(new SpeicherDateisystem(dateien));
    await v.laden();
    expect(v.fehlerhafte()).toEqual([]);
    expect(v.konfliktkopien).toHaveLength(1);
    expect(v.alle("aufgabe").length).toBeGreaterThan(0);
    const petra = v.aufloesen("Petra Lindner")!;
    expect(v.rueckverweise(petra).map((d) => d.titel)).toEqual(["Angebot Druckerei einholen"]);
  });
});
