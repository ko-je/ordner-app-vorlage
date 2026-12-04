/**
 * Mitgelieferte Plugins. Ein neues Modul: im Modulkatalog (src/core/modulkatalog.ts) eintragen,
 * Ordner unter src/plugins anlegen, ein RendererPlugin mit derselben ID exportieren und hier eintragen.
 */
import type { RendererPlugin } from "@renderer/plugin-api";
import { uebersichtPlugin } from "./uebersicht";
import { kontaktePlugin } from "./kontakte";
import { aufgabenPlugin } from "./aufgaben";
import { einstellungenPlugin } from "./einstellungen";

export const mitgelieferte: RendererPlugin[] = [uebersichtPlugin, kontaktePlugin, aufgabenPlugin, einstellungenPlugin].sort((a, b) => a.reihenfolge - b.reihenfolge);
