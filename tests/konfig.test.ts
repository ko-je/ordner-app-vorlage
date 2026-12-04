import { describe, expect, it } from "vitest";
import { bereinige, freigabeAenderungen, freigabeListe, freigabeText, istVollstaendig, leseKonfig, neueKonfig, pruefeModule, pruefePersonen } from "@core/konfig";

function fertig() {
  const k = neueKonfig("Test");
  k.personen[0]!.name = "Anna Beispiel";
  k.personen[1]!.name = "Ben Muster";
  return k;
}

describe("Konfiguration", () => {
  it("schlägt Zugriff nach Rollen vor: Kontakte nur für die Leitung, Aufgaben für alle", () => {
    const k = fertig();
    const leitung = k.personen.find((p) => p.rollen.includes("leitung"))!;
    expect(k.module.find((m) => m.id === "kontakte")!.zugriff).toEqual([leitung.id]);
    expect(k.module.find((m) => m.id === "aufgaben")!.zugriff).toBe("alle");
  });

  it("ist erst mit Name und Personen vollständig", () => {
    expect(istVollstaendig(neueKonfig())).toBe(false);
    expect(istVollstaendig(fertig())).toBe(true);
  });

  it("meldet doppelte Namen und unvollständige E-Mail-Adressen", () => {
    const k = fertig();
    k.personen[1]!.name = "anna beispiel";
    k.personen[0]!.email = "anna@";
    const texte = pruefePersonen(k).filter((b) => b.art === "fehler").map((b) => b.text);
    expect(texte.some((t) => t.includes("2-mal"))).toBe(true);
    expect(texte.some((t) => t.includes("E-Mail"))).toBe(true);
  });

  it("verlangt gültige, eindeutige Ordnernamen und mindestens eine Person mit Zugriff", () => {
    const k = fertig();
    k.module[0]!.ordner = "Aufgaben";
    k.module[1]!.zugriff = [];
    const texte = pruefeModule(k).map((b) => b.text);
    expect(texte).toContain("Aufgaben: Der Ordnername ist schon vergeben.");
    expect(texte).toContain("Aufgaben: Bitte mindestens eine Person mit Zugriff auswählen.");
  });

  it("entfernt beim Bereinigen Personen ohne Namen und ihren Zugriff", () => {
    const k = neueKonfig("Test");
    k.personen[0]!.name = " Anna ";
    const b = bereinige(k);
    expect(b.personen.map((p) => p.name)).toEqual(["Anna"]);
  });

  it("ergänzt neue Module aus dem Katalog als inaktiv und lehnt fremde Versionen ab", () => {
    const k = { ...fertig(), module: [] };
    expect(leseKonfig(JSON.stringify(k)).module.every((m) => !m.aktiv)).toBe(true);
    expect(() => leseKonfig('{"version":7}')).toThrow("Unbekannte Konfigurationsversion");
  });
});

describe("Freigabe-Checkliste", () => {
  it("nennt Konfigurationsordner und aktive Modulordner mit Personen", () => {
    const k = bereinige(fertig());
    const liste = freigabeListe(k, "Konfiguration");
    expect(liste.map((f) => f.ordner)).toEqual(["Konfiguration", "Kontakte", "Aufgaben"]);
    expect(freigabeText(liste)).toContain("Ordner „Kontakte“ (Kontakte): Anna Beispiel");
  });

  it("zeigt nach einer Änderung nur, was hinzukommt oder wegfällt", () => {
    const alt = bereinige(fertig());
    const neu = structuredClone(alt);
    neu.module.find((m) => m.id === "kontakte")!.zugriff = "alle";
    neu.module.find((m) => m.id === "aufgaben")!.aktiv = false;
    const a = freigabeAenderungen(alt, neu, "Konfiguration");
    expect(a.find((f) => f.modul === "kontakte")!.hinzu!.map((p) => p.name)).toEqual(["Ben Muster"]);
    expect(a.find((f) => f.modul === "aufgaben")!.entfernen).toHaveLength(2);
  });
});
