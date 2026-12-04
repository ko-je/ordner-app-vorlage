/** Datumsanzeige auf Deutsch. Daten liegen in den Dateien als „2026-12-11“ bzw. „2026-12-11T19:42:00“ (Ortszeit). */

/** Heutiges Datum als „2026-12-11“ in Ortszeit. */
export function heute(): string {
  const d = new Date();
  const z = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

/** „2026-12-11“ → „11.12.2026“; leer bleibt leer. */
export function datum(iso: string): string {
  const t = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return t ? `${t[3]}.${t[2]}.${t[1]}` : iso;
}

/** „2026-11-20T19:42:00“ → „20.11.2026, 19:42 Uhr“. */
export function zeitstempel(iso: string): string {
  const t = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(iso);
  return t ? `${datum(t[1]!)}, ${t[2]}:${t[3]} Uhr` : datum(iso);
}
