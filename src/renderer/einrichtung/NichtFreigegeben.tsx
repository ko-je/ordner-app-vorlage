import { modulTitel, personenMitZugriff } from "@core/konfig";
import { Knopf } from "../bausteine";
import { useSitzung } from "../plugin-api";

/** Anzeige für ein aktives Modul, dessen Ordner auf diesem Rechner (noch) fehlt. */
export function NichtFreigegeben({ modul }: { modul: string }) {
  const { konfig, ich, ordnerSuchen } = useSitzung();
  const m = konfig.module.find((x) => x.id === modul);
  const vorgesehen = m ? personenMitZugriff(konfig, m) : [];
  const fuerMich = vorgesehen.some((p) => p.id === ich.id);

  return (
    <div className="leer">
      <h1>{modulTitel(modul)}</h1>
      <p>
        Der Ordner <code>{m?.ordner ?? modul}</code> ist auf diesem Rechner nicht zu finden.{" "}
        {fuerMich
          ? "Laut Freigabe-Profil ist er für dich vorgesehen. Vielleicht ist die Freigabe noch nicht angekommen oder der Ordner liegt an einer anderen Stelle."
          : `Laut Freigabe-Profil ist er für ${vorgesehen.map((p) => p.name).join(", ") || "niemanden"} vorgesehen. Wenn du ihn brauchst, frag nach einer Freigabe.`}
      </p>
      <Knopf variante="zweit" onClick={() => void ordnerSuchen(modul)}>Ordner suchen</Knopf>
    </div>
  );
}
