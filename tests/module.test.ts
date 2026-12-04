import { describe, expect, it } from "vitest";
import { leseDatensatz } from "@core/vault";
import { alsAufgabe, felderVon as aufgabenFelder, filtere } from "../src/plugins/aufgaben/logik";
import { alsKontakt, suche } from "../src/plugins/kontakte/logik";

const aufgabe = (name: string, kopf: string) => alsAufgabe(leseDatensatz(`aufgaben/${name}.md`, `---\ntyp: aufgabe\ntitel: ${name}\n${kopf}\n---\n`));

describe("Aufgaben", () => {
  const liste = [
    aufgabe("B", "rolle: leitung\nfrist: 2026-12-10\nstatus: offen\nkontakt: \"[[Anna Beispiel]]\""),
    aufgabe("A", "rolle: mitarbeit\nfrist: 2026-11-01\nstatus: offen"),
    aufgabe("C", "rolle: leitung\nstatus: erledigt"),
  ];

  it("liest Kontakt ohne Klammern und unbekannten Status als offen", () => {
    expect(liste[0]!.kontakt).toBe("Anna Beispiel");
    expect(aufgabe("D", "status: irgendwas").status).toBe("offen");
  });

  it("filtert nach eigenen Rollen, Überfälligkeit und Status, sortiert nach Frist", () => {
    expect(filtere(liste, "meine", ["leitung"], "2026-12-04").map((a) => a.titel)).toEqual(["B"]);
    expect(filtere(liste, "offen", [], "2026-12-04").map((a) => a.titel)).toEqual(["A", "B"]);
    expect(filtere(liste, "ueberfaellig", [], "2026-12-04").map((a) => a.titel)).toEqual(["A"]);
    expect(filtere(liste, "erledigt", [], "2026-12-04").map((a) => a.titel)).toEqual(["C"]);
  });

  it("speichert den Kontakt als Verknüpfung", () => {
    expect(aufgabenFelder({ rolle: "leitung", frist: "", status: "offen", kontakt: "Anna Beispiel" })).toEqual({ rolle: "leitung", frist: undefined, status: "offen", kontakt: "[[Anna Beispiel]]" });
  });
});

describe("Kontakte", () => {
  const k = (name: string, firma = "") => alsKontakt(leseDatensatz(`kontakte/${name}.md`, `---\ntyp: kontakt\ntitel: ${name}\nfirma: "${firma}"\n---\n`));
  it("sucht in Name und Firma und liefert das Linkziel", () => {
    const liste = [k("Tom Weber", "Stadtwerke"), k("Anna Beispiel")];
    expect(suche(liste, "stadt").map((x) => x.name)).toEqual(["Tom Weber"]);
    expect(suche(liste, "").map((x) => x.ziel)).toEqual(["Anna Beispiel", "Tom Weber"]);
  });
});
