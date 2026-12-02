import { LANGUAGE_SETTINGS } from "./core/i18n";
import { def } from "./core/settings-store";

export const SORTS = ["alpha", "recent"] as const;

export const SCHEMA = {
  sidebar: def.bool("nst-sidebar", true),
  pagePanel: def.bool("nst-page-panel", true),
  hideRoam: def.bool("nst-hide-roam", true),
  excludes: def.text("nst-excludes", ""),
  sort: def.choice("nst-sort", "alpha", SORTS),
  language: def.choice("nst-language", "auto", LANGUAGE_SETTINGS),
};

export type Settings = typeof SCHEMA;
