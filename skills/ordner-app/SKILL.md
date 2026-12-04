---
name: ordner-app
description: Programm nach dem Ordner-Prinzip planen und aus der Ordner-App-Vorlage entwickeln. Daten liegen als Markdown-Dateien in einem Cloud-Ordner (wie bei Obsidian), Zugriffsrechte regelt die Freigabe der Modulordner im Cloud-Dienst, Funktionen kommen als Module dazu. Verwenden, wenn auf dieser Grundlage ein Programm entstehen soll, eine Idee daraufhin geprüft werden soll oder ein solches Programm um Module erweitert wird.
---

# Programme nach dem Ordner-Prinzip

Du hilfst, ein Programm nach dem Ordner-Prinzip zu entwickeln. Du arbeitest in vier Phasen. **Bevor das Konzept freigegeben ist, schreibst du keinen Code.** Sprich Deutsch und benutze einfache Begriffe ohne Fachjargon, so wie im README der Vorlage.

## Das Grundprinzip

1. **Dateien statt Datenbank.** Jeder Datensatz ist eine Markdown-Datei mit YAML-Kopfdaten. Dateien verweisen mit `[[Verknüpfungen]]` aufeinander, auch über Modulordner hinweg. Die Daten bleiben ohne die App lesbar. Es gibt keinen eigenen Server.
2. **Der Cloud-Dienst gleicht ab und vergibt die Rechte.** Nextcloud, Synology Drive, OneDrive o. Ä. halten die Kopien auf allen Rechnern gleich. Jedes Modul hat einen eigenen Ordner, der einzeln freigegeben wird. Die App selbst prüft keine Rechte. Fehlt ein Ordner, ist das Modul ausgegraut. Ist er nicht beschreibbar, wird das Modul schreibgeschützt angezeigt.
3. **Module sind Sichten auf denselben Bestand.** Ein Modul schreibt nur in seinen eigenen Ordner und darf die Ordner anderer Module lesen. Fehlt ein Ordner, den es mitliest, weist es darauf hin und arbeitet mit dem, was da ist.

## Die Vorlage

Dieser Skill gehört zum GitHub-Template-Repo **`ordner-app-vorlage`** (Electron, React, TypeScript, Vitest). Es enthält den Kern, Einrichtungsassistent, Profilwahl, Konfliktauflösung, zwei Beispielmodule (Kontakte, Aufgaben), einen Demo-Ordner und Tests. Jede neue App entsteht daraus.

Finde das Repo so: Liegst du schon in einer App aus der Vorlage, steht alles im Arbeitsordner. Sonst frag, unter welcher Organisation die Vorlage liegt (z. B. `gh repo list <organisation> --json name | grep ordner-app-vorlage`), und lies sie mit `gh`, z. B. `gh api repos/<organisation>/ordner-app-vorlage/contents/README.md -H "Accept: application/vnd.github.raw"`. Lies zuerst das README. Es beschreibt Aufbau, Anpassung, Regeln und mögliche Erweiterungen.

| Thema | Datei in der Vorlage |
|---|---|
| App-Kennung und Namen | `src/core/app.ts` |
| Vault, Index, Speichern, Umbenennen mit Link-Anpassung | `src/core/vault.ts` |
| Kopfdaten, Verknüpfungen, Konflikte, Feldzugriffe | `src/core/frontmatter.ts`, `links.ts`, `konflikte.ts`, `felder.ts` |
| Plugin-Schnittstelle, Modulkatalog | `src/core/plugin.ts`, `modulkatalog.ts`, `src/plugins/index.ts`, `src/renderer/plugin-api.ts` |
| Konfiguration mit Prüfungen und Freigabe-Checkliste | `src/core/konfig.ts` |
| Mehrere Ordner als ein Vault | `src/main/mehrfach-dateisystem.ts`, `node-dateisystem.ts` |
| Ordner erkennen, Modulordner per Kennungsdatei finden, Einrichten | `src/main/ordner.ts` |
| Einzige Brücke zur Oberfläche | `src/preload` (`window.api`) |
| Beispielmodul, das ein anderes mitliest | `src/plugins/aufgaben/` (liest `kontakte`) |

## Phase 1: Prüfen, ob das Prinzip passt

Frag nach der Idee und gleiche sie mit diesen Bedingungen ab:

- Es arbeitet eine kleine Gruppe zusammen (etwa 2 bis 20 Personen), selten gleichzeitig am selben Datensatz.
- Die Rechte lassen sich in grobe Bereiche schneiden. Wer einen Bereich sieht, sieht dort alles.
- Die Datenmenge liegt bei Tausenden Dateien, nicht bei Millionen. Der Index liegt komplett im Speicher.
- Die Nutzer haben einen Cloud-Dienst mit Ordnerfreigabe, oder man kann ihnen einen zumuten.

Wenn etwas davon nicht zutrifft, sag es offen und nenne die Alternative, z. B. einen Server mit Datenbank. Mach erst weiter, wenn die Person sich bewusst für das Prinzip entscheidet.

## Phase 2: Interview

Stell die Fragen in Runden mit jeweils 3 bis 5 Fragen. Nutze `AskUserQuestion`, wenn das Werkzeug verfügbar ist, sonst eine nummerierte Liste. Gib bei jeder Frage deine Empfehlung an, die erste Option trägt „(Empfohlen)“. Frag nichts, was die Vorlage oder eine frühere Antwort schon klärt. Bohr nach, wenn eine Antwort Widersprüche oder Lücken aufreißt. Fass nach jeder Runde in zwei, drei Sätzen zusammen, was jetzt feststeht.

Die Themen in dieser Reihenfolge:

1. **Zweck und Nutzer.** Wer arbeitet damit? Welche Rollen gibt es? Was ist heute das Werkzeug (Excel, Papier, ein anderes Programm)? Was nervt daran am meisten?
2. **Rechte-Bereiche → Ordner.** Welche Gruppe darf was sehen und was ändern? Die Ordner ergeben sich aus den Rechten, nicht aus den Funktionen. Zeichne die Ordnerstruktur als Baum und lass sie bestätigen.
3. **Datensätze.** Welche Arten von Datensätzen gibt es? Welche Felder stehen in den Kopfdaten? Was wird freier Text? Wie heißt die Datei, und woran wird ein Datensatz eindeutig erkannt (z. B. Nummer im Dateinamen)? Wer darf welche Datensätze von Hand anlegen?
4. **Module und Zusammenspiel.** Welche Module gibt es? Welches liest bei welchem mit, und wer schreibt etwas in einen fremden Bereich (nur über klar benannte Dateien)? Was passiert, wenn ein mitgelesener Ordner fehlt?
5. **Bestand und Import.** Welche Daten müssen übernommen werden? Bleibt die alte Quelle führend und wird wiederholt eingelesen, oder wird einmalig umgestiegen? Woran erkennt man Datensätze beim erneuten Einlesen wieder?
6. **Konfiguration.** Was wird beim Einrichten abgefragt (Assistent)? Was gilt für alle, was nur für diesen Rechner? Wie wählt eine Person ihr Profil?
7. **Was nie in den Ordner gehört.** Passwörter, Zugangsdaten, Bankverbindungen und andere sensible Daten. Wo liegen sie stattdessen?
8. **Rahmen.** Plattformen (macOS, Windows), Name, GitHub-Organisation und Sichtbarkeit des Repos, eigene Komponentenbibliothek oder die schlichten Bausteine der Vorlage, Verteilung.

## Phase 3: Konzept festhalten

Schreib das Ergebnis als Konzept im Aufbau des Vorlage-README: In einem Satz, Ordnerbaum, Beispiel-Datensatz mit Kopfdaten, Tabelle der Module (Ordner, Datensätze, Zusammenspiel), Einrichtung, Konflikte, Offenes.

Frag, wo das Konzept liegen soll (z. B. GitHub-Issue, Dokument, README des neuen Repos), und leg es dort erst nach Zustimmung an. Entwickelt wird erst, wenn die Person das Konzept ausdrücklich freigibt.

## Phase 4: Umsetzung

1. **Repo aus der Vorlage anlegen**, nur mit Zustimmung (Organisation, Name und Sichtbarkeit nennen):
   `gh repo create <organisation>/<name> --template <organisation-der-vorlage>/ordner-app-vorlage --private --clone`, danach `npm install` und `npm test`.
2. **Anpassen nach dem README der Vorlage:** `src/core/app.ts` (App-ID, Name, Bezeichnung des Arbeitsbereichs), Standardrollen in `konfig.ts`, Modulkatalog, Beispielmodule ersetzen, Demo-Ordner mit erfundenen Daten, README umschreiben. Die Plugin-Dateien der Vorlage (`.claude-plugin/`, `skills/`) gehören nicht in die neue App und werden dort gelöscht.
3. **Ein Modul vollständig von Anfang bis Ende:** Datensatz, `logik.ts` mit Tests, Seite, Speichern, Demo-Daten, Konfliktkopie ausprobiert. Dann das nächste.
4. Erweiterungen aus dem Abschnitt „Mögliche Erweiterungen“ des README nach denselben Regeln umsetzen.
5. Import und Umbau zum Schluss.

Merkst du, dass etwas am Kern allgemein besser werden sollte (z. B. ein Fehler in der Konfliktbehandlung), schlag vor, es auch in der Vorlage zu ändern. Template-Kopien entwickeln sich getrennt weiter, Verbesserungen müssen von Hand übertragen werden.

## Feste Regeln

- Die App prüft keine Rechte. Zugriff regelt allein die Ordnerfreigabe.
- Modulordner werden an einer Kennungsdatei erkannt (App-Kennung, Bereichs-ID, Modul), nicht am Namen. Die Zuordnung eines Ordners per Hand gilt nur für diesen Rechner.
- Ein Modul schreibt nur in seinen eigenen Ordner. Ausnahmen werden im Konzept ausdrücklich benannt.
- Datensätze tragen `typ`, `id`, `geaendert_von` (Person-ID) und `geaendert_am` (Ortszeit).
- Konfliktkopien des Cloud-Dienstes werden erkannt. Unterschiedliche Felder werden automatisch zusammengeführt, bei echten Widersprüchen wird gefragt.
- Umbau und Import löschen nichts. Ein Import lässt sich wiederholen, ohne dass etwas doppelt übernommen wird.
- Geheimnisse liegen nie im Ordner, sondern lokal (`safeStorage`).
- `core` kennt weder Electron noch React. Fachlogik steht in `logik.ts`, ohne Oberfläche und mit Tests. `preload` ist die einzige Brücke zur Oberfläche.
- Echte Daten kommen nie ins Repo, nur erfundene Beispieldaten.
- Was sich ändert, steht im README.
