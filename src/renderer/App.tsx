import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APP } from "@core/app";
import { bereinige, freigabeAenderungen, istVollstaendig, neueKonfig, rollenVon } from "@core/konfig";
import type { LokaleEinstellungen } from "@core/typen";
import { Vault } from "@core/vault";
import { mitgelieferte } from "@plugins/index";
import { Hinweis, Knopf } from "./bausteine";
import { ipcDateisystem } from "./ipc-dateisystem";
import { SitzungKontext, useVaultStand, type Sitzung } from "./plugin-api";
import { KonfliktHinweis, LesefehlerHinweis } from "./Konflikte";
import { Assistent, type AssistentModus } from "./einrichtung/Assistent";
import { NichtFreigegeben } from "./einrichtung/NichtFreigegeben";
import type { Konfig } from "@core/konfig";

type Zustand =
  | { phase: "laden" }
  | { phase: "start"; fehler?: string }
  | { phase: "assistent"; modus: AssistentModus; start: Konfig; konfigPfad: string; direkt?: { name: string; konfigPfad: string } }
  | { phase: "profil"; konfigPfad: string; vault: Vault }
  | { phase: "bereit"; konfigPfad: string; vault: Vault; personId: string };

const leseHash = () => decodeURIComponent(location.hash.replace(/^#/, "")) || "uebersicht";
const ordnername = (pfad: string) => pfad.split(/[\\/]/).filter(Boolean).pop() ?? pfad;
const fehlertext = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Bindet die Modulordner einer Konfiguration ein und lädt den Vault neu. */
async function bindeModule(vault: Vault, konfigPfad: string, einst: LokaleEinstellungen) {
  const k = vault.konfig!;
  const status = await window.api.moduleEinbinden(
    konfigPfad,
    k.bereichId,
    k.module.filter((m) => m.aktiv).map((m) => ({ id: m.id, ordner: m.ordner })),
    einst.ordner[k.bereichId] ?? {}
  );
  vault.setzeStatus(status);
  await vault.laden();
}

export function App() {
  const [z, setZ] = useState<Zustand>({ phase: "laden" });
  const einstRef = useRef<LokaleEinstellungen | null>(null);
  const assistentVault = useRef<Vault | null>(null);
  const assistentPfad = useRef("");

  const speichereEinst = useCallback(async (aenderung: (e: LokaleEinstellungen) => LokaleEinstellungen) => {
    const neu = aenderung(einstRef.current!);
    einstRef.current = neu;
    await window.api.einstellungenSpeichern(neu);
  }, []);

  /** Konfigurationsordner einhängen, Konfiguration lesen, Modulordner suchen. */
  const verbinde = useCallback(async (konfigPfad: string): Promise<Vault> => {
    const r = await window.api.bereichVerbinden(konfigPfad);
    if (!r.ok) throw new Error(r.fehler);
    const vault = new Vault(ipcDateisystem);
    await vault.laden();
    if (!vault.konfig) throw new Error(`Im Ordner „${ordnername(konfigPfad)}“ fehlt die Datei ${APP.konfigDatei}.`);
    await bindeModule(vault, konfigPfad, einstRef.current!);
    return vault;
  }, []);

  const oeffne = useCallback(
    async (pfad: string) => {
      const r = await window.api.ordnerErkennen(pfad);
      if (!r.ok) return setZ({ phase: "start", fehler: r.fehler });
      const e = r.erkennung;
      try {
        if (e.art === "neu") return setZ({ phase: "assistent", modus: "neu", start: neueKonfig(), konfigPfad: e.konfigPfad, direkt: e.unterordner && { name: e.unterordner.name, konfigPfad: e.unterordner.direkt } });
        const vault = await verbinde(e.konfigPfad);
        const k = vault.konfig!;
        await speichereEinst((x) => ({ ...x, letzterBereich: e.konfigPfad }));
        if (!istVollstaendig(k)) return setZ({ phase: "assistent", modus: "unvollstaendig", start: k, konfigPfad: e.konfigPfad });
        const personId = einstRef.current!.profile[k.bereichId];
        if (personId && k.personen.some((p) => p.id === personId)) setZ({ phase: "bereit", konfigPfad: e.konfigPfad, vault, personId });
        else setZ({ phase: "profil", konfigPfad: e.konfigPfad, vault });
      } catch (err) {
        setZ({ phase: "start", fehler: `Der Ordner ließ sich nicht öffnen: ${fehlertext(err)}` });
      }
    },
    [verbinde, speichereEinst]
  );

  useEffect(() => {
    void (async () => {
      einstRef.current = await window.api.einstellungenLaden();
      if (einstRef.current.letzterBereich) await oeffne(einstRef.current.letzterBereich);
      else setZ({ phase: "start" });
    })();
  }, [oeffne]);

  // Änderungen von außen (Sync-Dienst, anderer Editor) in den Index übernehmen
  const aktiverVault = z.phase === "profil" || z.phase === "bereit" ? z.vault : null;
  useEffect(() => {
    if (!aktiverVault) return;
    return window.api.beiAenderung((pfade) => void aktiverVault.aktualisiere(pfade));
  }, [aktiverVault]);

  useEffect(() => {
    const name = z.phase === "profil" || z.phase === "bereit" ? z.vault.konfig?.name : undefined;
    document.title = name ? `${name} – ${APP.name}` : APP.name;
  }, [z]);

  const waehle = async (konfigPfad: string, vault: Vault, personId: string) => {
    await speichereEinst((x) => ({ ...x, letzterBereich: konfigPfad, profile: { ...x.profile, [vault.konfig!.bereichId]: personId } }));
    setZ({ phase: "bereit", konfigPfad, vault, personId });
  };

  if (z.phase === "laden") return <div className="mitte"><p className="leise">Wird geladen …</p></div>;

  if (z.phase === "start")
    return (
      <div className="mitte">
        <div className="karte-schmal">
          <h1>{APP.name}</h1>
          <p>Neu einrichten: Wähle den Ordner in deinem Cloud-Speicher, in dem die Daten liegen sollen. Schon eingerichtet: Wähle den für dich freigegebenen Ordner „{APP.konfigOrdner}“.</p>
          {z.fehler && <Hinweis ton="warnung" titel="Ordner nicht geöffnet">{z.fehler}</Hinweis>}
          <div className="zeile">
            <Knopf onClick={async () => { const p = await window.api.ordnerWaehlen("Ordner wählen"); if (p) await oeffne(p); }}>Ordner wählen</Knopf>
            <Knopf variante="zweit" onClick={async () => {
              const p = await window.api.demoPfad();
              if (p) await oeffne(p);
              else setZ({ phase: "start", fehler: "Der Demo-Ordner ist in dieser Version nicht enthalten." });
            }}>Demo ansehen</Knopf>
          </div>
        </div>
      </div>
    );

  if (z.phase === "assistent")
    return (
      <Assistent
        key={z.konfigPfad}
        modus={z.modus}
        start={z.start}
        konfigPfad={z.konfigPfad}
        direkt={z.direkt}
        verbinde={async (konfigPfad) => {
          assistentVault.current = await verbinde(konfigPfad);
          assistentPfad.current = konfigPfad;
          await speichereEinst((x) => ({ ...x, letzterBereich: konfigPfad }));
        }}
        onFertig={(personId) => void waehle(assistentPfad.current, assistentVault.current!, personId)}
        onAbbrechen={() => setZ({ phase: "start" })}
      />
    );

  if (z.phase === "profil") {
    const k = z.vault.konfig!;
    return (
      <div className="mitte">
        <div className="karte-schmal">
          <h1>Wer arbeitet an diesem Rechner?</h1>
          <p className="leise">{k.name}. Deine Auswahl wird nur auf diesem Rechner gespeichert, Änderungen tragen deinen Namen.</p>
          <div className="profilwahl">
            {k.personen.map((p) => (
              <button key={p.id} type="button" className="profil" onClick={() => void waehle(z.konfigPfad, z.vault, p.id)}>
                <strong>{p.name}</strong>
                <span className="klein leise">{rollenVon(k, p) || "ohne Rolle"}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Hauptfenster
      vault={z.vault}
      konfigPfad={z.konfigPfad}
      personId={z.personId}
      einst={() => einstRef.current!}
      speichereEinst={speichereEinst}
      onProfilWechseln={() => setZ({ phase: "profil", konfigPfad: z.konfigPfad, vault: z.vault })}
      onOrdnerWechseln={async () => {
        await speichereEinst((x) => ({ ...x, letzterBereich: null }));
        setZ({ phase: "start" });
      }}
    />
  );
}

interface HauptfensterProps {
  vault: Vault;
  konfigPfad: string;
  personId: string;
  einst(): LokaleEinstellungen;
  speichereEinst(f: (e: LokaleEinstellungen) => LokaleEinstellungen): Promise<void>;
  onProfilWechseln(): void;
  onOrdnerWechseln(): void;
}

function Hauptfenster({ vault, konfigPfad, personId, einst, speichereEinst, onProfilWechseln, onOrdnerWechseln }: HauptfensterProps) {
  const stand = useVaultStand(vault);
  const konfig = vault.konfig!;
  const [route, setRoute] = useState(leseHash());
  const [fokus, setFokus] = useState<string | undefined>();
  const [meldungen, setMeldungen] = useState<{ id: number; text: string }[]>([]);

  useEffect(() => {
    const h = () => setRoute(leseHash());
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);

  const plugins = useMemo(() => mitgelieferte.filter((p) => p.pflicht || konfig.module.some((m) => m.id === p.id && m.aktiv)), [konfig.module]);
  const ich = konfig.personen.find((p) => p.id === personId) ?? konfig.personen[0]!;

  const melde = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setMeldungen((m) => [...m, { id, text }]);
    setTimeout(() => setMeldungen((m) => m.filter((x) => x.id !== id)), 3000);
  }, []);

  const sitzung: Sitzung = useMemo(
    () => ({
      vault,
      konfig,
      konfigPfad,
      ich,
      plugins,
      verfuegbar: mitgelieferte,
      melde,
      oeffne: (id, f) => {
        setFokus(f);
        if (location.hash === `#${id}`) setRoute(id);
        else location.hash = id;
      },
      ordnerSuchen: async (modul) => {
        const r = await window.api.modulordnerZuordnen(konfig.bereichId, modul);
        if (!r) return;
        if (!r.ok) return melde(r.fehler);
        // Zuordnung von Hand gilt nur für diesen Rechner
        await speichereEinst((x) => ({ ...x, ordner: { ...x.ordner, [konfig.bereichId]: { ...(x.ordner[konfig.bereichId] ?? {}), [modul]: r.status.pfad! } } }));
        await bindeModule(vault, konfigPfad, einst());
        melde("Ordner zugeordnet");
      },
      speichereKonfig: async (neu) => {
        const alt = konfig;
        const fertig = bereinige(neu);
        const protokoll = await window.api.einrichten({ konfigPfad, konfigJson: JSON.stringify(fertig, null, 2) + "\n" });
        await vault.laden();
        await bindeModule(vault, konfigPfad, einst());
        return { protokoll, aenderungen: freigabeAenderungen(alt, fertig, ordnername(konfigPfad)) };
      },
    }),
    // stand: Konfiguration und Ordnerstatus ändern sich im Vault
    [vault, konfig, konfigPfad, ich, plugins, melde, einst, speichereEinst, stand]
  );

  const plugin = plugins.find((p) => p.id === route) ?? plugins[0]!;
  const Seite = plugin.seite;
  const freigegeben = plugin.pflicht || vault.hatZugriff(plugin.id);

  return (
    <SitzungKontext.Provider value={sitzung}>
      <div className="app">
        <nav className="nav" aria-label="Hauptnavigation">
          <span className="nav__name">{konfig.name}</span>
          <ul className="nav__liste">
            {plugins.map((p) => {
              const gesperrt = !p.pflicht && !vault.hatZugriff(p.id);
              return (
                <li key={p.id}>
                  <a className={`nav__eintrag${gesperrt ? " is-gesperrt" : ""}`} href={`#${p.id}`} aria-current={p.id === plugin.id ? "page" : undefined}
                    title={gesperrt ? "Ordner auf diesem Rechner nicht freigegeben" : undefined} onClick={() => setFokus(undefined)}>
                    {p.navLabel}
                  </a>
                </li>
              );
            })}
          </ul>
          <div className="nav__fuss">
            <button type="button" className="profilknopf" onClick={onProfilWechseln} title="Profil wechseln">
              <strong>{ich.name}</strong>
              <span className="klein leise">{rollenVon(konfig, ich)}</span>
            </button>
            <Knopf klein variante="leise" onClick={onOrdnerWechseln} title={konfigPfad}>Ordner wechseln</Knopf>
          </div>
        </nav>
        <main className="inhalt" key={`${plugin.id}:${fokus ?? ""}`}>
          <KonfliktHinweis />
          <LesefehlerHinweis />
          {freigegeben ? (
            <>
              {!plugin.pflicht && !vault.istSchreibbar(plugin.id) && (
                <Hinweis titel="Nur lesen">Der Ordner dieses Moduls ist für dich nur zum Lesen freigegeben. Änderungen sind nicht möglich.</Hinweis>
              )}
              <Seite fokus={fokus} />
            </>
          ) : (
            <NichtFreigegeben modul={plugin.id} />
          )}
        </main>
      </div>
      <div className="meldungen" role="status" aria-live="polite">
        {meldungen.map((m) => <div key={m.id} className="meldung">{m.text}</div>)}
      </div>
    </SitzungKontext.Provider>
  );
}
