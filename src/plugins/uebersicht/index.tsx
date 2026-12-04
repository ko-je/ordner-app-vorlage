/** Plugin: Übersicht – immer aktiv. Zeigt die Kacheln der Module und welche Ordner auf diesem Rechner fehlen. */
import { modulTitel } from "@core/konfig";
import { Hinweis, SeitenKopf } from "@renderer/bausteine";
import { useSitzung, useVaultStand, type RendererPlugin } from "@renderer/plugin-api";

function Seite() {
  const { vault, konfig, plugins, ich } = useSitzung();
  useVaultStand(vault);
  const kacheln = plugins.filter((p) => p.kachel && vault.hatZugriff(p.id)).sort((a, b) => a.kachel!.reihenfolge - b.kachel!.reihenfolge);
  const fehlend = konfig.module.filter((m) => m.aktiv && !vault.hatZugriff(m.id));

  return (
    <>
      <SeitenKopf titel={`Hallo ${ich.name.split(" ")[0]}`} beschreibung={konfig.name} />
      {fehlend.length > 0 && (
        <Hinweis titel="Nicht alle Module sind hier verfügbar">
          Auf diesem Rechner fehlen die Ordner von {fehlend.map((m) => modulTitel(m.id)).join(", ")}. Entweder sind sie nicht für dich freigegeben oder sie liegen an einer anderen Stelle.
        </Hinweis>
      )}
      <div className="kacheln">
        {kacheln.map((p) => {
          const K = p.kachel!.komponente;
          return (
            <section key={p.id} className="karte">
              <h2>{p.kachel!.titel}</h2>
              <K />
            </section>
          );
        })}
      </div>
    </>
  );
}

export const uebersichtPlugin: RendererPlugin = {
  id: "uebersicht",
  titel: "Übersicht",
  navLabel: "Übersicht",
  reihenfolge: 0,
  beschreibung: "Startseite mit den Kacheln der Module.",
  pflicht: true,
  seite: Seite,
};
