# Hinweise für Claude

Diese App arbeitet nach dem Ordner-Prinzip. Lies zuerst das README.

- Sprache in Code, Oberfläche und Doku: Deutsch, einfache Begriffe ohne Fachjargon.
- Die Regeln unter „Feste Regeln“ im README gelten immer. Vor allem: keine Rechteprüfung in der App, ein Modul schreibt nur in seinen eigenen Ordner, Geheimnisse nie in den Cloud-Ordner, Importe und Umbauten löschen nichts.
- Fachlogik gehört in `logik.ts` ohne React und bekommt Tests. `src/core` bleibt frei von Electron und React.
- Neue Datensatztypen und Felder bekommen Beispieldaten im `demo-vault` (nur erfundene Daten).
- Was sich am Verhalten ändert, steht danach im README.
- Erweiterungen, die das README unter „Mögliche Erweiterungen“ nennt, folgen denselben Regeln: Geheimnisse lokal, Importe wiederholbar und ohne Löschen.
