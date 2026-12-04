/**
 * Kennung und Namen dieser App. Beim Anlegen einer neuen App aus der Vorlage zuerst hier anpassen.
 *
 * Die App-ID steht in jeder Kennungsdatei eines Modulordners. Dadurch übernimmt eine App nie die Ordner
 * einer anderen App, auch wenn beide im selben Cloud-Speicher liegen.
 */
export const APP = {
  /** Eindeutige Kennung, nur Kleinbuchstaben, Ziffern und Bindestriche. Nach dem ersten Einsatz nicht mehr ändern. */
  id: "ordner-app-vorlage",
  /** Name im Fenstertitel und auf dem Startbildschirm. */
  name: "Ordner-App",
  /** Wie der gemeinsame Datenbestand in Texten heißt, z. B. „Team“, „Projekt“, „Praxis“. */
  bereich: "Arbeitsbereich",
  /** Vorschlag für den Ordner mit der Konfiguration. Er wird an alle freigegeben. */
  konfigOrdner: "Konfiguration",
  /** Name der Konfigurationsdatei im Konfigurationsordner. */
  konfigDatei: "bereich.json",
  /** Name der Kennungsdatei in jedem Modulordner. */
  markerDatei: ".modul.json",
  /** Unterordner, den die Einrichtung vorschlägt, wenn der gewählte Ordner schon andere Dateien enthält. */
  vorschlagOrdner: "Ordner-App",
} as const;
