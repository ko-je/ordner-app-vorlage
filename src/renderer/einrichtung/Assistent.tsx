/**
 * Einrichtungsassistent: Name → Personen → Module → Freigaben → Ich.
 * Läuft beim ersten Einrichten und wenn die Konfiguration unvollständig ist.
 */
import { useMemo, useRef, useState } from "react";
import { APP } from "@core/app";
import { bereinige, freigabeListe, pruefeAllgemein, pruefeModule, pruefePersonen, rollenVon, type Befund, type Konfig } from "@core/konfig";
import { Feld, Hinweis, Knopf } from "../bausteine";
import { PersonenEditor } from "./PersonenEditor";
import { ModulEditor } from "./ModulEditor";
import { Freigabeliste } from "./Freigabeliste";

export type AssistentModus = "neu" | "unvollstaendig";

interface Props {
  modus: AssistentModus;
  start: Konfig;
  konfigPfad: string;
  /** Gewählter Ordner war schon befüllt: konfigPfad liegt im Unterordner „name“, hier wäre er direkt im gewählten Ordner. */
  direkt?: { name: string; konfigPfad: string };
  /** Nach dem Einrichten: Ordner einbinden und Vault laden. */
  verbinde(konfigPfad: string): Promise<void>;
  /** Letzter Schritt: Person für diesen Rechner gewählt. */
  onFertig(personId: string): void;
  onAbbrechen(): void;
}

const SCHRITTE = ["Name", "Personen", "Module", "Freigaben", "Ich"] as const;
const ordnername = (pfad: string) => pfad.split(/[\\/]/).filter(Boolean).pop() ?? pfad;

export function Assistent({ modus, start, konfigPfad: vorschlag, direkt, verbinde, onFertig, onAbbrechen }: Props) {
  const [imUnterordner, setImUnterordner] = useState(true);
  const konfigPfad = direkt && !imUnterordner ? direkt.konfigPfad : vorschlag;
  const [schritt, setSchritt] = useState(0);
  const [k, setK] = useState(start);
  const [zeigeFehler, setZeigeFehler] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [ergebnis, setErgebnis] = useState<{ protokoll: string[]; konfig: Konfig } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const inhaltRef = useRef<HTMLElement>(null);

  const befunde: Befund[] = useMemo(() => {
    if (schritt === 0) return pruefeAllgemein(k);
    if (schritt === 1) return pruefePersonen(k);
    if (schritt === 2) return pruefeModule(k);
    return [];
  }, [k, schritt]);
  const fehlerListe = befunde.filter((b) => b.art === "fehler");

  const nachOben = () => inhaltRef.current?.scrollTo({ top: 0 });
  const weiter = () => {
    nachOben();
    if (fehlerListe.length) return setZeigeFehler(true);
    setZeigeFehler(false);
    setSchritt(schritt + 1);
  };

  const einrichten = async () => {
    setLaeuft(true);
    setFehler(null);
    try {
      const fertig = bereinige(k);
      const protokoll = await window.api.einrichten({ konfigPfad, konfigJson: JSON.stringify(fertig, null, 2) + "\n" });
      await verbinde(konfigPfad);
      setErgebnis({ protokoll, konfig: fertig });
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    } finally {
      setLaeuft(false);
    }
  };

  const ziel = ordnername(konfigPfad);

  return (
    <div className="assistent">
      <header className="assistent__kopf">
        <strong>{k.name.trim() || APP.name}</strong>
        <ol className="schritte" aria-label="Schritte">
          {SCHRITTE.map((s, i) => (
            <li key={s} className={i === schritt ? "is-aktiv" : i < schritt ? "is-fertig" : ""} aria-current={i === schritt ? "step" : undefined}>
              <span className="schritte__nr">{i + 1}</span> {s}
            </li>
          ))}
        </ol>
      </header>

      <main className="assistent__inhalt" ref={inhaltRef}>
        <div className="schritt">
          {zeigeFehler && fehlerListe.length > 0 && schritt > 0 && (
            <Hinweis ton="warnung" titel="Bitte noch ergänzen">
              <ul className="protokoll">{fehlerListe.map((b) => <li key={b.text}>{b.text}</li>)}</ul>
            </Hinweis>
          )}

          {schritt === 0 && (
            <section>
              <h1>{modus === "neu" ? `${APP.bereich} einrichten` : "Einrichtung vervollständigen"}</h1>
              <p>
                {modus === "neu"
                  ? <>Der Assistent legt im gewählten Cloud-Ordner den Ordner „{ziel}“ für die Konfiguration an und daneben je Modul einen eigenen Ordner, den ihr einzeln freigeben könnt.</>
                  : <>In der Konfiguration fehlen noch Angaben. Ergänze sie in den nächsten Schritten.</>}
              </p>
              <Feld id="bereich-name" label="Name" hinweis={`Wie heißt der ${APP.bereich}?`} value={k.name}
                fehler={zeigeFehler ? fehlerListe.find((b) => b.bezug === "name")?.text : undefined} onChange={(e) => setK({ ...k, name: e.target.value })} />
              {direkt && (
                <Hinweis ton={imUnterordner ? "info" : "warnung"} titel={imUnterordner ? `Eigener Unterordner „${direkt.name}“` : "Direkt im gewählten Ordner"}>
                  {imUnterordner
                    ? <>Im gewählten Ordner liegen schon andere Dateien. Damit die Modulordner nicht dazwischen landen, legt der Assistent alles im neuen Unterordner „{direkt.name}“ an.</>
                    : <>Konfiguration und Modulordner entstehen direkt zwischen den vorhandenen Ordnern. Das ist nur sinnvoll, wenn der Ordner allein für diese App da ist.</>}
                  <div><Knopf klein variante="leise" onClick={() => setImUnterordner(!imUnterordner)}>{imUnterordner ? "Doch direkt hier anlegen" : `Unterordner „${direkt.name}“ verwenden`}</Knopf></div>
                </Hinweis>
              )}
              <p className="klein leise">Konfiguration: <code>{konfigPfad}</code></p>
            </section>
          )}

          {schritt === 1 && (
            <section>
              <h1>Personen</h1>
              <PersonenEditor konfig={k} onChange={setK} befunde={befunde} zeigeFehler={zeigeFehler} />
            </section>
          )}

          {schritt === 2 && (
            <section>
              <h1>Module</h1>
              <ModulEditor konfig={k} onChange={setK} befunde={befunde} zeigeFehler={zeigeFehler} ordnerAenderbar />
            </section>
          )}

          {schritt === 3 && (
            <section>
              <h1>Freigaben</h1>
              {!ergebnis ? (
                <>
                  <p>Beim Einrichten entstehen diese Ordner. Danach gebt ihr sie im Cloud-Dienst frei:</p>
                  <Freigabeliste liste={freigabeListe(bereinige(k), ziel)} />
                  {fehler && <Hinweis ton="warnung" titel="Einrichten fehlgeschlagen">{fehler}</Hinweis>}
                </>
              ) : (
                <>
                  <Hinweis titel="Eingerichtet"><ul className="protokoll">{ergebnis.protokoll.map((z) => <li key={z}>{z}</li>)}</ul></Hinweis>
                  <p>Gebt die Ordner jetzt im Cloud-Dienst frei. Die Liste findet ihr später auch unter „Einstellungen“.</p>
                  <Freigabeliste liste={freigabeListe(ergebnis.konfig, ziel)} />
                </>
              )}
            </section>
          )}

          {schritt === 4 && ergebnis && (
            <section>
              <h1>Wer bist du?</h1>
              <p className="leise">Deine Auswahl gilt nur für diesen Rechner. Änderungen tragen deinen Namen.</p>
              <div className="profilwahl">
                {ergebnis.konfig.personen.map((p) => (
                  <button key={p.id} type="button" className="profil" onClick={() => onFertig(p.id)}>
                    <strong>{p.name}</strong>
                    <span className="klein leise">{rollenVon(ergebnis.konfig, p) || "ohne Rolle"}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <footer className="assistent__fuss">
        {schritt === 0 ? (
          <Knopf variante="leise" onClick={onAbbrechen}>Abbrechen</Knopf>
        ) : ergebnis && schritt >= 3 ? (
          <span />
        ) : (
          <Knopf variante="leise" onClick={() => { setZeigeFehler(false); nachOben(); setSchritt(schritt - 1); }}>Zurück</Knopf>
        )}
        {schritt < 3 && <Knopf onClick={weiter}>Weiter</Knopf>}
        {schritt === 3 && !ergebnis && <Knopf disabled={laeuft} onClick={() => void einrichten()}>{laeuft ? "Wird eingerichtet …" : "Einrichten"}</Knopf>}
        {schritt === 3 && ergebnis && <Knopf onClick={() => setSchritt(4)}>Weiter</Knopf>}
      </footer>
    </div>
  );
}
