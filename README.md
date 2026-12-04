# Ordner-App-Vorlage

Vorlage für Desktop-Apps (macOS und Windows) nach dem Ordner-Prinzip:

1. **Dateien statt Datenbank.** Jeder Datensatz ist eine Markdown-Datei mit YAML-Kopfdaten, wie bei Obsidian. Dateien verweisen mit `[[Verknüpfungen]]` aufeinander, auch über Modulgrenzen hinweg. Die Daten bleiben ohne die App lesbar, es gibt keinen Server.
2. **Der Cloud-Dienst gleicht ab und vergibt die Rechte.** Nextcloud, Synology Drive oder OneDrive halten die Kopien auf allen Rechnern gleich. Jedes Modul hat einen eigenen Ordner, der einzeln freigegeben wird. Die App selbst prüft keine Rechte: Fehlt ein Ordner, ist das Modul ausgegraut, ist er nicht beschreibbar, wird es schreibgeschützt angezeigt.
3. **Module sind Sichten auf denselben Bestand.** Ein Modul schreibt nur in seinen eigenen Ordner und darf die Ordner anderer Module lesen. Fehlt ein Ordner, den es mitliest, weist es darauf hin und arbeitet mit dem, was da ist.

## Neue App aus der Vorlage

```bash
gh repo create <organisation>/<name> --template <organisation>/ordner-app-vorlage --private --clone
cd <name>
npm install
npm run dev
```

Beim ersten Start „Demo ansehen“ wählen. Danach anpassen:

1. **`src/core/app.ts`:** App-ID, Name, Bezeichnung des Arbeitsbereichs („Team“, „Projekt“, „Praxis“ …), Namen von Konfigurationsordner und -datei. Die App-ID steht in jeder Kennungsdatei. Nach dem ersten Einsatz nicht mehr ändern.
2. **`src/core/konfig.ts`:** Standardrollen (`STANDARD_ROLLEN`). App-eigene gemeinsame Einstellungen kommen unter `einstellungen` je Modul-ID.
3. **`src/core/modulkatalog.ts`:** eigene Module eintragen, Beispielmodule entfernen.
4. **`src/plugins/`:** Module umsetzen (siehe unten). `kontakte` und `aufgaben` sind Beispiele und dürfen weg.
5. **`demo-vault/`:** an die eigenen Module anpassen, mit erfundenen Daten. Die App-ID in den Kennungsdateien (`.modul.json`) muss zu `app.ts` passen. `tests/demo.test.ts` prüft das.
6. **README** auf die neue App umschreiben.
7. **`.claude-plugin/` und `skills/` löschen.** Sie gehören zur Vorlage, nicht zur neuen App.

## Claude-Skill

Das Repo ist zugleich ein Claude-Code-Plugin mit dem Skill `ordner-app`. Er führt durch Prüfen der Idee, Interview, Konzept und Umsetzung aus dieser Vorlage. Einmal je Rechner in Claude Code installieren:

```
/plugin marketplace add <organisation>/ordner-app-vorlage
/plugin install ordner-app@ordner-app-vorlage
```

Danach mit `/ordner-app` starten oder einfach sagen, dass ein Programm nach dem Ordner-Prinzip entstehen soll. Der Skill liegt unter `skills/ordner-app/SKILL.md`. Neue Fassungen kommen mit `/plugin marketplace update`.

## Entwicklung

Voraussetzung: Node 20.

```bash
npm install
npm run dev        # App mit Hot Reload starten
npm test           # Tests (Vitest)
npm run typecheck  # TypeScript für Hauptprozess und Oberfläche
npm run build      # Produktionsbuild nach out/
```

## Aufbau

| Ordner | Inhalt |
|---|---|
| `src/core` | App-Kennung (`app.ts`), Konfiguration mit Prüfungen und Freigabe-Checkliste, Modulkatalog, Vault mit Index, Frontmatter, Verknüpfungen, Konflikterkennung. Kennt weder Electron noch React. |
| `src/plugins` | Ein Ordner je Modul. Fachlogik in `logik.ts` (testbar), Oberfläche in `index.tsx`. Registriert in `src/plugins/index.ts`. |
| `src/main` | Electron-Hauptprozess: Ordner erkennen, Modulordner finden und einrichten (`ordner.ts`), mehrere Ordner als ein Vault (`mehrfach-dateisystem.ts`), Beobachtung, lokale Einstellungen. |
| `src/preload` | Die einzige Brücke zwischen Oberfläche und System (`window.api`). |
| `src/renderer` | React-Oberfläche: Start, Assistent und Editoren (`einrichtung/`), Profilwahl, Navigation, Konflikte, schlichte Bausteine (`bausteine.tsx`). |
| `demo-vault` | Erfundener Beispielordner für Entwicklung und Tests, mit einer Konfliktkopie zum Ausprobieren. |

## Der Datenordner

```
Cloud-Ordner/
  Konfiguration/             an alle freigegeben
    bereich.json             Personen mit Rollen, Module mit Ordner und Freigabe-Profil
  Kontakte/                  je Modul ein eigener Ordner, einzeln freigegeben
    .modul.json              Kennungsdatei: App, Arbeitsbereich, Modul
    *.md
  Aufgaben/
```

- **Einrichtung:** Beim ersten Öffnen eines leeren Ordners startet ein Assistent: Name, Personen (mit Rollen), Module (je Modul ein Freigabe-Profil), Freigaben (legt die Ordner an und zeigt die Checkliste) und Ich (Profil für diesen Rechner). Später geht das Gleiche unter „Einstellungen“. Die Checkliste zeigt dann nur die Änderungen.
- **Zugriff** regelt ausschließlich der Cloud-Dienst über die Freigabe der Modulordner.
- **Ordnersuche:** Bei den Empfängern liegen freigegebene Ordner oft an anderer Stelle. Die App sucht jeden Modulordner neben dem Konfigurationsordner und erkennt ihn an der Kennungsdatei, nicht am Namen. Findet sie ihn nicht, lässt er sich über „Ordner suchen“ zuordnen. Die Zuordnung gilt nur für diesen Rechner.
- **Zweiter Rechner:** Die nächste Person wählt den für sie freigegebenen Ordner „Konfiguration“ und danach ihr Profil.
- **Datensätze** sind Markdown-Dateien mit YAML-Kopfdaten. `geaendert_von` enthält die Person-ID, `geaendert_am` die Ortszeit.

```markdown
---
typ: aufgabe
id: auf-a8gb2dr4
titel: Angebot Druckerei einholen
rolle: leitung
frist: 2026-12-15
status: offen
kontakt: "[[Petra Lindner]]"
geaendert_von: per-anna
geaendert_am: 2026-11-20T19:42:00
---

Notiz mit [[Verknüpfungen]] wie in Obsidian.
```

- **Konflikte:** Legt der Cloud-Dienst eine Konfliktkopie an, erkennt die App sie. Unterschiedliche Felder übernimmt sie automatisch, bei echten Widersprüchen fragt sie nach.
- **Index:** Beim Öffnen liest die App alle Dateien der eingebundenen Ordner in einen Index im Speicher. Ändert sich ein Ordner, aktualisiert sie ihn.
- **Lokale Einstellungen** (zuletzt geöffneter Ordner, gewähltes Profil, Ordner-Zuordnungen von Hand) liegen im App-Datenordner des Rechners, nie im Cloud-Ordner.

## Neues Modul

1. Im Modulkatalog (`src/core/modulkatalog.ts`) eintragen: ID, Titel, Standardordner, Vorschlag für den Zugriff.
2. Ordner `src/plugins/<id>/` anlegen, Fachlogik ohne React in `logik.ts`.
3. In `index.tsx` ein `RendererPlugin` mit derselben ID exportieren: Manifest (Titel, Reihenfolge, Entitäten), `seite` und optional `kachel` für die Übersicht. Geschrieben wird mit `vault.speichere(binde(manifest, typ), …)` in den eigenen Modulordner.
4. Liest das Modul andere Module mit, prüft es vorher `vault.hatZugriff(<id>)` und kommt ohne sie aus. Beispiel: Aufgaben mit Kontakten.
5. In `src/plugins/index.ts` eintragen, Tests unter `tests/` ergänzen, Demo-Daten anlegen.

## Feste Regeln

- Die App prüft keine Rechte. Zugriff regelt allein die Ordnerfreigabe.
- Modulordner werden an der Kennungsdatei erkannt, nicht am Namen.
- Ein Modul schreibt nur in seinen eigenen Ordner.
- Konfliktkopien werden erkannt und zusammengeführt, nie stillschweigend überschrieben.
- Umbau und Import löschen nichts.
- Geheimnisse (Passwörter, Zugangsdaten) liegen nie im Cloud-Ordner, sondern lokal, z. B. verschlüsselt über Electrons `safeStorage`.
- `core` kennt weder Electron noch React. `preload` ist die einzige Brücke zur Oberfläche.
- Echte Daten kommen nie ins Repo.

## Mögliche Erweiterungen

Bewusst nicht in der Vorlage, aber mit dem Prinzip gut vereinbar:

- Markdown-Editor wie in Obsidian (z. B. CodeMirror 6) mit Vorschlägen nach `[[`
- Zusatzfelder, die die Nutzer selbst anlegen (Definition in der Konfiguration, Werte in den Kopfdaten)
- Modulordner aus der App heraus umbenennen und verschieben
- Logo und Kurzname des Arbeitsbereichs
- Umbau eines älteren Ordneraufbaus, ohne etwas zu löschen
- Tabellen-Import aus CSV und xlsx, wiederholbar
- Mailversand per SMTP, Passwort verschlüsselt über `safeStorage`

## Offen

- Verteilung und Updates (Signierung, Auto-Update).
