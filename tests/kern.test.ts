import { describe, expect, it } from "vitest";
import { setzeZusammen, zerlege } from "@core/frontmatter";
import { dateiname, findeLinks, findeLinksInDaten } from "@core/links";
import { alsKonfliktkopie, gleicheAb } from "@core/konflikte";
import { istSichererPfad, SpeicherDateisystem } from "@core/dateisystem";
import { pruefeManifeste } from "@core/plugin";
import { leseDatensatz, Vault } from "@core/vault";
import { neueKonfig } from "@core/konfig";
import { KONFIG_PFAD } from "@core/vault";

describe("Frontmatter", () => {
  it("zerlegt und setzt verlustfrei zusammen", () => {
    const text = "---\ntyp: aufgabe\nfrist: 2026-12-11\nstatus: in Arbeit\n---\n\nText mit [[Link]].\n";
    const { daten, inhalt } = zerlege(text);
    expect(daten).toEqual({ typ: "aufgabe", frist: "2026-12-11", status: "in Arbeit" });
    expect(inhalt).toBe("\nText mit [[Link]].\n");
    expect(zerlege(setzeZusammen(daten, inhalt))).toEqual({ daten, inhalt });
  });

  it("liest Dateien ohne Frontmatter als reinen Text", () => {
    expect(zerlege("# Notiz\n")).toEqual({ daten: {}, inhalt: "# Notiz\n" });
  });

  it("lässt Datumswerte als Text stehen", () => {
    const t = setzeZusammen({ frist: "2027-01-15" }, "");
    expect(zerlege(t).daten.frist).toBe("2027-01-15");
  });
});

describe("Verknüpfungen", () => {
  it("findet Ziele mit Alias, Abschnitt und Endung", () => {
    expect(findeLinks("[[Besprechung Mai|Mai]] und [[Haushalt 2026#Plan]] und [[Datei.md]]")).toEqual(["Besprechung Mai", "Haushalt 2026", "Datei"]);
  });
  it("findet Links in Frontmatter-Listen", () => {
    expect(findeLinksInDaten({ kontakt: "[[A]]", teilnehmer: ["[[B]]", "x"] })).toEqual(["A", "B"]);
  });
  it("erzeugt sichere Dateinamen", () => {
    expect(dateiname('Steg: "Angebot" 2/3?')).toBe("Steg Angebot 2 3");
  });
});

describe("Konfliktkopien", () => {
  const da = (p: string) => p === "A/Steg.md";
  it.each([
    "A/Steg (conflicted copy 2026-11-30 181502).md",
    "A/Steg (Annas MacBook in Konflikt stehende Kopie 2026-11-30).md",
    "A/Steg_Conflict_anna_20261130.md",
    "A/Steg-ANNAS-PC.md",
  ])("erkennt %s", (p) => {
    expect(alsKonfliktkopie(p, da)).toEqual({ kopie: p, original: "A/Steg.md" });
  });
  it("meldet nichts ohne Original oder bei normalen Namen", () => {
    expect(alsKonfliktkopie("A/Steg-2026.md", da)).toBeNull();
    expect(alsKonfliktkopie("B/Steg (conflicted copy).md", da)).toBeNull();
  });
  it("führt unterschiedliche Felder zusammen und meldet echte Widersprüche", () => {
    const r = gleicheAb({ status: "offen", frist: "2026-12-01", notiz: "a", geaendert_am: "x" }, { status: "offen", frist: "2026-12-05", ort: "Halle", geaendert_am: "y" });
    expect(r.zusammengefuehrt).toEqual({ status: "offen", notiz: "a", ort: "Halle" });
    expect(r.widersprueche).toEqual([{ feld: "frist", original: "2026-12-01", kopie: "2026-12-05" }]);
  });
});

describe("Pfade und Manifeste", () => {
  it("lässt nur relative Pfade innerhalb des Vaults zu", () => {
    expect(istSichererPfad("aufgaben/Unterordner/a.md")).toBe(true);
    for (const p of ["../x.md", "/etc/passwd", "C:\\x", "a//b.md", "a/../../b"]) expect(istSichererPfad(p)).toBe(false);
  });
  it("findet doppelte Plugin-IDs und Datensatztypen", () => {
    const p = { id: "a", titel: "", navLabel: "", reihenfolge: 0, beschreibung: "", entitaeten: [{ typ: "t", label: "" }] };
    expect(pruefeManifeste([p, p])).toHaveLength(2);
  });
  it("verbietet die Plugin-ID des Konfigurationsordners", () => {
    expect(pruefeManifeste([{ id: "konfig", titel: "", navLabel: "", reihenfolge: 0, beschreibung: "" }])).toHaveLength(1);
  });
});

describe("Vault", () => {
  const AUFGABE = { typ: "aufgabe", label: "Aufgabe", modul: "aufgaben" };
  const KONFIG = JSON.stringify({ ...neueKonfig("Test"), bereichId: "ber-test" });
  const start = () =>
    new SpeicherDateisystem({
      [KONFIG_PFAD]: KONFIG,
      "kontakte/Anna.md": "---\ntyp: kontakt\nid: k1\n---\n\nKümmert sich um [[Haushalt planen]]\n",
      "aufgaben/Haushalt planen.md": "---\ntyp: aufgabe\nid: a1\ntitel: Haushalt planen\nkontakt: \"[[Anna]]\"\n---\n",
      "aufgaben/Haushalt planen (conflicted copy 2026-11-30 120000).md": "---\ntyp: aufgabe\nid: a1\n---\n",
    });

  it("lädt Konfiguration, Datensätze, Links, Rückverweise und Konfliktkopien", async () => {
    const v = new Vault(start());
    await v.laden();
    expect(v.konfig?.name).toBe("Test");
    expect(v.alle("aufgabe").map((d) => d.titel)).toEqual(["Haushalt planen"]);
    const aufgabe = v.nachId("a1")!;
    expect(aufgabe.links).toEqual(["Anna"]);
    expect(v.rueckverweise(aufgabe).map((d) => d.id)).toEqual(["k1"]);
    expect(v.konfliktkopien).toHaveLength(1);
    expect(v.hatZugriff("aufgaben")).toBe(true);
    expect(v.hatZugriff("notizen")).toBe(false);
  });

  it("richtet sich nach dem Ordnerstatus des Hauptprozesses", async () => {
    const v = new Vault(start());
    await v.laden();
    v.setzeStatus([{ id: "aufgaben", pfad: "/x/Aufgaben", schreibbar: false }, { id: "notizen", pfad: null, schreibbar: false }]);
    expect(v.hatZugriff("aufgaben")).toBe(true);
    expect(v.istSchreibbar("aufgaben")).toBe(false);
    await expect(v.speichere(AUFGABE, { titel: "x", felder: {}, inhalt: "" }, "per-a")).rejects.toThrow("nur zum Lesen");
  });

  it("speichert neue Datensätze im Modulordner mit Dateinamen aus dem Titel und Änderungsvermerk", async () => {
    const fs = start();
    const v = new Vault(fs);
    await v.laden();
    const d = await v.speichere(AUFGABE, { titel: "Haushalt planen", felder: { status: "offen" }, inhalt: "Notiz" }, "per-anna", new Date(2026, 10, 30, 10, 0, 0));
    expect(d.pfad).toBe("aufgaben/Haushalt planen 2.md");
    expect(d.geaendert).toEqual({ von: "per-anna", am: "2026-11-30T10:00:00" });
    expect(leseDatensatz(d.pfad, await fs.lese(d.pfad)).felder).toEqual({ status: "offen" });
  });

  it("verweigert das Speichern in einen nicht eingebundenen Modulordner", async () => {
    const v = new Vault(start());
    await v.laden();
    await expect(v.speichere({ typ: "x", label: "", modul: "notizen" }, { titel: "a", felder: {}, inhalt: "" }, "per-a")).rejects.toThrow("nicht freigegeben");
  });

  it("löst Konflikte auf und entfernt die Kopie", async () => {
    const fs = start();
    const v = new Vault(fs);
    await v.laden();
    const k = v.konfliktkopien[0]!;
    await v.loeseKonflikt(k, v.nachPfad(k.original)!, "per-a");
    expect(v.konfliktkopien).toHaveLength(0);
    expect(fs.dateien.has(k.kopie)).toBe(false);
  });
});

describe("Robustheit", () => {
  it("liest eine Datei mit kaputtem YAML als Notiz mit Fehlerhinweis, statt abzubrechen", async () => {
    const v = new Vault(new SpeicherDateisystem({ "V/a.md": "---\ntitel: Steg: kaputt\n---\nText\n", "V/b.md": "---\ntyp: aufgabe\n---\n" }));
    await v.laden();
    expect(v.fehlerhafte().map((d) => d.pfad)).toEqual(["V/a.md"]);
    expect(v.nachPfad("V/a.md")?.typ).toBe("notiz");
    expect(v.alle("aufgabe")).toHaveLength(1);
  });
});

describe("Umbenennen", () => {
  const KONTAKT = { typ: "kontakt", label: "Kontakt", modul: "kontakte" };
  const start = () =>
    new SpeicherDateisystem({
      [KONFIG_PFAD]: JSON.stringify({ ...neueKonfig("Test"), bereichId: "ber-t" }),
      "kontakte/Anna Beispiel.md": "---\ntyp: kontakt\nid: kon-101\ntitel: Anna Beispiel\nnr: 101\n---\n",
      "aufgaben/Steg.md": "---\ntyp: aufgabe\nid: a1\nhelfer: \"[[Anna Beispiel]]\"\n---\n\nFragen an [[Anna Beispiel|Anna]] und [[Anna Beispiel#Kontakt]], nicht an [[Anna Beispielmann]].\n",
    });

  it("benennt um und passt Verknüpfungen in anderen Dateien an", async () => {
    const fs = start();
    const v = new Vault(fs);
    await v.laden();
    const neu = await v.benenneUm("kontakte/Anna Beispiel.md", "Anna Beispiel (101)");
    expect(neu).toBe("kontakte/Anna Beispiel (101).md");
    expect(fs.dateien.has("kontakte/Anna Beispiel.md")).toBe(false);
    const steg = await fs.lese("aufgaben/Steg.md");
    expect(steg).toContain('helfer: "[[Anna Beispiel (101)]]"');
    expect(steg).toContain("[[Anna Beispiel (101)|Anna]] und [[Anna Beispiel (101)#Kontakt]], nicht an [[Anna Beispielmann]]");
    expect(v.rueckverweise(v.nachPfad(neu)!).map((d) => d.id)).toEqual(["a1"]);
  });

  it("benennt beim Speichern mit Wunsch-Dateinamen um und weicht bei Belegung aus", async () => {
    const fs = start();
    fs.dateien.set("kontakte/Anna Beispiel (102).md", "---\ntyp: kontakt\nid: kon-102\n---\n");
    const v = new Vault(fs);
    await v.laden();
    const d = await v.speichere(KONTAKT, { pfad: "kontakte/Anna Beispiel.md", id: "kon-101", titel: "Anna Beispiel", dateiname: "Anna Beispiel (102)", felder: { nr: 102 }, inhalt: "" }, "per-a");
    expect(d.pfad).toBe("kontakte/Anna Beispiel (102) 2.md");
    const neu = await v.speichere(KONTAKT, { titel: "Anna Beispiel", dateiname: "Anna Beispiel (130)", felder: { nr: 130 }, inhalt: "" }, "per-a");
    expect(neu.pfad).toBe("kontakte/Anna Beispiel (130).md");
  });

  it("erkennt Konfliktkopien auch bei Klammern im Namen", () => {
    expect(alsKonfliktkopie("m/Anna Beispiel (101) (conflicted copy 2026-12-01 101010).md", (p) => p === "m/Anna Beispiel (101).md")).toEqual({ kopie: "m/Anna Beispiel (101) (conflicted copy 2026-12-01 101010).md", original: "m/Anna Beispiel (101).md" });
    expect(alsKonfliktkopie("m/Anna Beispiel (101).md", (p) => p === "m/Anna Beispiel.md")).toBeNull();
  });
});
