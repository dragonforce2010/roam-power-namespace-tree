import React from "react";
import { LANGUAGE_SETTINGS } from "../core/i18n";
import type { SettingsStore } from "../core/settings-store";
import { SORTS, type Settings } from "../settings";
import type { Strings } from "../strings";
import { ErrorBoundary } from "./error-boundary";
import { SettingsPanel } from "./settings-panel";

export function SettingsTab({ store, t }: { store: SettingsStore<Settings>; t: () => Strings }) {
  return (
    <ErrorBoundary name="Namespace Tree settings">
      <SettingsPanel
        store={store}
        prefix="nst"
        intro={t().settingsIntro}
        fields={() => {
          const s = t();
          return [
            { kind: "switch", name: "sidebar", label: s.sidebar },
            { kind: "switch", name: "pagePanel", label: s.pagePanel },
            { kind: "switch", name: "hideRoam", label: s.hideRoam },
            { kind: "select", name: "sort", label: s.sort, options: SORTS.map((v) => ({ value: v, label: s[v] })) },
            { kind: "textarea", name: "excludes", label: s.excludes, rows: 3 },
            { kind: "select", name: "language", label: s.language, options: LANGUAGE_SETTINGS.map((v) => ({ value: v, label: v === "auto" ? s.langAuto : v === "en" ? "English" : "简体中文" })) },
          ];
        }}
      />
    </ErrorBoundary>
  );
}
