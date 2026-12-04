/**
 * Schlichte Bausteine der Oberfläche. Absichtlich klein gehalten: Eine App aus der Vorlage kann sie
 * durch eine eigene Komponentenbibliothek ersetzen, ohne Kern oder Fachlogik anzufassen.
 */
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { linkName } from "@core/links";
import type { Datensatz } from "@core/typen";
import { useSitzung } from "./plugin-api";
import { zeitstempel } from "./format";

export function Knopf({ variante = "haupt", klein, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "haupt" | "zweit" | "leise"; klein?: boolean }) {
  return <button type="button" className={`knopf knopf--${variante}${klein ? " knopf--klein" : ""}${className ? ` ${className}` : ""}`} {...rest} />;
}

interface FeldRahmen {
  id: string;
  label: string;
  hinweis?: string;
  fehler?: string;
}

function Rahmen({ id, label, hinweis, fehler, children }: FeldRahmen & { children: ReactNode }) {
  return (
    <div className={`feld${fehler ? " feld--fehler" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {fehler ? <span className="feld__fehler">{fehler}</span> : hinweis && <span className="feld__hinweis">{hinweis}</span>}
    </div>
  );
}

export function Feld({ id, label, hinweis, fehler, ...rest }: FeldRahmen & InputHTMLAttributes<HTMLInputElement>) {
  return <Rahmen id={id} label={label} hinweis={hinweis} fehler={fehler}><input id={id} aria-invalid={!!fehler} {...rest} /></Rahmen>;
}

export function Mehrzeilig({ id, label, hinweis, fehler, ...rest }: FeldRahmen & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Rahmen id={id} label={label} hinweis={hinweis} fehler={fehler}><textarea id={id} rows={5} {...rest} /></Rahmen>;
}

export function Auswahl({ id, label, hinweis, fehler, optionen, ...rest }: FeldRahmen & SelectHTMLAttributes<HTMLSelectElement> & { optionen: { wert: string; label: string }[] }) {
  return (
    <Rahmen id={id} label={label} hinweis={hinweis} fehler={fehler}>
      <select id={id} {...rest}>
        {optionen.map((o) => <option key={o.wert} value={o.wert}>{o.label}</option>)}
      </select>
    </Rahmen>
  );
}

export function Hinweis({ ton = "info", titel, children }: { ton?: "info" | "warnung"; titel?: string; children?: ReactNode }) {
  return (
    <div className={`hinweis hinweis--${ton}`} role={ton === "warnung" ? "alert" : "status"}>
      {titel && <strong className="hinweis__titel">{titel}</strong>}
      {children && <div>{children}</div>}
    </div>
  );
}

export function Dialog({ titel, onClose, fuss, breit, children }: { titel: string; onClose(): void; fuss?: ReactNode; breit?: boolean; children: ReactNode }) {
  useEffect(() => {
    const taste = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onClose]);
  return (
    <div className="dialog-hintergrund" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog${breit ? " dialog--breit" : ""}`} role="dialog" aria-modal="true" aria-labelledby="dialog-titel">
        <header className="dialog__kopf">
          <h2 id="dialog-titel">{titel}</h2>
          <button type="button" className="dialog__zu" aria-label="Schließen" onClick={onClose}>×</button>
        </header>
        <div className="dialog__inhalt">{children}</div>
        {fuss && <footer className="dialog__fuss">{fuss}</footer>}
      </div>
    </div>
  );
}

export function Tabelle({ spalten, zeilen }: { spalten: { key: string; kopf: string; rechts?: boolean }[]; zeilen: (Record<string, ReactNode> & { _key: string })[] }) {
  return (
    <div className="tabelle-rahmen">
      <table className="tabelle">
        <thead>
          <tr>{spalten.map((s) => <th key={s.key} className={s.rechts ? "rechts" : undefined}>{s.kopf}</th>)}</tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z._key}>{spalten.map((s) => <td key={s.key} className={s.rechts ? "rechts" : undefined}>{z[s.key]}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Marke({ ton, children }: { ton: "neutral" | "offen" | "warnung" | "fertig"; children: ReactNode }) {
  return <span className={`marke marke--${ton}`}>{children}</span>;
}

export function Leer({ titel, children }: { titel: string; children?: ReactNode }) {
  return (
    <div className="leer">
      <strong>{titel}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function SeitenKopf({ titel, beschreibung, aktionen }: { titel: string; beschreibung?: string; aktionen?: ReactNode }) {
  return (
    <header className="seitenkopf">
      <div>
        <h1>{titel}</h1>
        {beschreibung && <p className="leise">{beschreibung}</p>}
      </div>
      {aktionen && <div className="zeile">{aktionen}</div>}
    </header>
  );
}

/** Verknüpfungen eines Datensatzes und Rückverweise, klickbar über Modulgrenzen hinweg. */
export function Verknuepfungen({ d }: { d: Datensatz }) {
  const { vault, oeffne } = useSitzung();
  const rueck = vault.rueckverweise(d);
  if (!d.links.length && !rueck.length) return null;
  const knopf = (ziel: Datensatz | undefined, text: string) =>
    ziel ? (
      <button key={text} type="button" className="verknuepfung" onClick={() => oeffne(ziel.pfad.split("/")[0]!, ziel.pfad)}>{ziel.titel}</button>
    ) : (
      <span key={text} className="verknuepfung verknuepfung--fehlt" title="Nicht vorhanden oder Ordner nicht freigegeben">{text}</span>
    );
  return (
    <div className="verknuepfungen">
      {d.links.length > 0 && <div><span className="klein leise">Verweist auf </span>{d.links.map((z) => knopf(vault.aufloesen(z), z))}</div>}
      {rueck.length > 0 && <div><span className="klein leise">Erwähnt in </span>{rueck.map((r) => knopf(r, linkName(r.pfad)))}</div>}
    </div>
  );
}

export function Aenderungsvermerk({ d }: { d: Datensatz }) {
  const { konfig } = useSitzung();
  if (!d.geaendert) return null;
  const name = konfig.personen.find((p) => p.id === d.geaendert!.von)?.name ?? d.geaendert.von;
  return <p className="klein leise">Zuletzt geändert von {name}, {zeitstempel(d.geaendert.am)} · <code>{d.pfad}</code></p>;
}
