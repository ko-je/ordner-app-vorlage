import { useState } from "react";
import { gleicheAb, type Konfliktkopie } from "@core/konflikte";
import type { Datensatz } from "@core/typen";
import { Dialog, Hinweis, Knopf } from "./bausteine";
import { useSitzung } from "./plugin-api";
import { zeitstempel } from "./format";

const alsFelder = (d: Datensatz): Record<string, unknown> => ({ titel: d.titel, ...d.felder, inhalt: d.inhalt });
const zeige = (w: unknown) => (w === undefined || w === "" ? "–" : typeof w === "string" ? w : JSON.stringify(w));

/** Führt eine Konfliktkopie des Cloud-Dienstes mit dem Original zusammen; nur echte Widersprüche werden abgefragt. */
function KonfliktDialog({ k, onClose }: { k: Konfliktkopie; onClose: () => void }) {
  const { vault, ich, melde, konfig } = useSitzung();
  const herkunft = (d: Datensatz, ersatz: string) => {
    if (!d.geaendert) return ersatz;
    const name = konfig.personen.find((p) => p.id === d.geaendert!.von)?.name || d.geaendert.von;
    return `${name}, ${zeitstempel(d.geaendert.am)}`;
  };
  const original = vault.nachPfad(k.original)!;
  const kopie = vault.nachPfad(k.kopie)!;
  const abgleich = gleicheAb(alsFelder(original), alsFelder(kopie));
  const [wahl, setWahl] = useState<Record<string, "original" | "kopie">>(() => Object.fromEntries(abgleich.widersprueche.map((w) => [w.feld, "original"])));

  const uebernehmen = async () => {
    const ergebnis: Record<string, unknown> = { ...abgleich.zusammengefuehrt };
    abgleich.widersprueche.forEach((w) => (ergebnis[w.feld] = wahl[w.feld] === "kopie" ? w.kopie : w.original));
    const { titel, inhalt, ...felder } = ergebnis;
    await vault.loeseKonflikt(k, { ...original, titel: String(titel ?? original.titel), inhalt: String(inhalt ?? ""), felder }, ich.id);
    melde("Konflikt aufgelöst");
    onClose();
  };

  return (
    <Dialog breit titel="Zwei Fassungen zusammenführen" onClose={onClose}
      fuss={<><Knopf variante="leise" onClick={onClose}>Später</Knopf><Knopf onClick={() => void uebernehmen()}>Zusammenführen</Knopf></>}>
      <p className="klein">
        Der Cloud-Dienst hat eine zweite Fassung von <code>{k.original}</code> angelegt. Felder, die nur in einer Fassung geändert wurden, sind schon übernommen
        {abgleich.widersprueche.length ? ". Bitte wähle bei den übrigen:" : "."}
      </p>
      {abgleich.widersprueche.map((w) => (
        <fieldset key={w.feld} className="konflikt-feld">
          <legend>{w.feld}</legend>
          {(["original", "kopie"] as const).map((seite) => (
            <label key={seite} className={`konflikt-wahl${wahl[w.feld] === seite ? " is-aktiv" : ""}`}>
              <input type="radio" name={`k-${w.feld}`} checked={wahl[w.feld] === seite} onChange={() => setWahl({ ...wahl, [w.feld]: seite })} />
              <span className="klein leise">{seite === "original" ? herkunft(original, "Diese Fassung") : herkunft(kopie, "Konfliktkopie")}</span>
              <span className="konflikt-wert">{zeige(seite === "original" ? w.original : w.kopie)}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </Dialog>
  );
}

export function KonfliktHinweis() {
  const { vault } = useSitzung();
  const [offen, setOffen] = useState<Konfliktkopie | null>(null);
  const k = vault.konfliktkopien;
  if (!k.length) return null;
  return (
    <>
      <Hinweis ton="warnung" titel={`${k.length} ${k.length === 1 ? "Datensatz wurde" : "Datensätze wurden"} gleichzeitig geändert`}>
        <span className="zeile">
          <span>{k.map((x) => x.original.split("/").pop()?.replace(/\.md$/, "")).join(", ")}</span>
          <Knopf klein variante="zweit" onClick={() => setOffen(k[0]!)}>Auflösen</Knopf>
        </span>
      </Hinweis>
      {offen && <KonfliktDialog k={offen} onClose={() => setOffen(null)} />}
    </>
  );
}

/** Dateien mit ungültigem Frontmatter – meist nach Bearbeitung von Hand. Sie werden als reiner Text geführt. */
export function LesefehlerHinweis() {
  const { vault } = useSitzung();
  const f = vault.fehlerhafte();
  if (!f.length) return null;
  return (
    <Hinweis ton="warnung" titel={`${f.length} ${f.length === 1 ? "Datei lässt" : "Dateien lassen"} sich nicht lesen`}>
      Die Kopfdaten sind kein gültiges YAML: {f.map((d) => d.pfad).join(", ")}. Bitte in einem Texteditor oder in Obsidian korrigieren.
    </Hinweis>
  );
}
