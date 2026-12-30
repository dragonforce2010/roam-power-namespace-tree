/**
 * Namespace Tree — Roam Depot entry point.
 */
import React from "react";
import { registerPalette } from "./core/commands";
import { interval, listen, mountReact, observe, onViewChange } from "./core/dom";
import { roamGraph } from "./core/graph";
import { resolveLanguage } from "./core/i18n";
import { startInstance, stopInstance } from "./core/lifecycle";
import { SettingsStore } from "./core/settings-store";
import { StyleSlots } from "./core/style-slots";
import { Toaster, toastCss } from "./core/toast";
import { NsController } from "./controller";
import { SCHEMA } from "./settings";
import { STRINGS } from "./strings";
import { findNode } from "./tree";
import type { OnloadArgs } from "./types";
import { settingsCss } from "./ui/settings-panel";
import { SettingsTab } from "./ui/SettingsTab";
import css from "./ui/styles.css";
import { NewChildDialog, PagePanel, SidebarTree } from "./ui/Tree";

export const VERSION = "1.0.2";
const INSTANCE = "__roamNamespaceTree";
const API_NAME = "roamNamespaceTree";
const ROOT = "data-nst-root";

interface Slot {
  host: HTMLElement | null;
  unmount: (() => void) | null;
  key: string;
}

function onload({ extensionAPI }: OnloadArgs) {
  const lifecycle = startInstance(INSTANCE, "Namespace Tree");
  const slots = new StyleSlots("nst");
  lifecycle.track("style slots", () => slots.removeAll());
  slots.set("ui", css + toastCss("nst") + settingsCss("nst"));

  const store = new SettingsStore(extensionAPI, SCHEMA, "Namespace Tree");
  const t = () => STRINGS[resolveLanguage(store.get("language"))];
  const graph = roamGraph();
  const controller = new NsController(graph, store, `nst-expanded:${window.roamAlphaAPI?.graph?.name ?? "graph"}`);
  const toaster = new Toaster("nst", lifecycle);
  lifecycle.track("controller", () => controller.dispose());
  /** Reads the pages (throttled) while something shows them. */
  const refreshSoon = () => {
    if (store.get("sidebar") || store.get("pagePanel")) controller.refreshSoon();
  };

  const sidebar: Slot = { host: null, unmount: null, key: "" };
  const panel: Slot = { host: null, unmount: null, key: "" };
  const clear = (slot: Slot) => {
    slot.unmount?.();
    slot.unmount = null;
    slot.host = null;
    slot.key = "";
  };
  lifecycle.track("slots", () => {
    clear(sidebar);
    clear(panel);
  });

  const placeSidebar = () => {
    const content = document.querySelector(".roam-sidebar-container .roam-sidebar-content");
    if (!store.get("sidebar") || !content) return clear(sidebar);
    const anchor = content.querySelector(".starred-pages-wrapper");
    const inPlace = sidebar.host?.isConnected && sidebar.host.parentElement === (anchor?.parentElement ?? content) && (!anchor || sidebar.host.previousElementSibling === anchor);
    // The sidebar container's own colour is dark text; Roam colours only its nav items (seen in Roam).
    // Read on every pass, because it changes with Roam's light and dark mode.
    const nav = content.querySelector(".log-button");
    const color = nav ? getComputedStyle(nav).color : "";
    if (inPlace) {
      if (color && sidebar.host!.style.getPropertyValue("--nst-fg") !== color) sidebar.host!.style.setProperty("--nst-fg", color);
      return;
    }
    clear(sidebar);
    const host = document.createElement("div");
    host.className = "nst-sidebar-host";
    if (color) host.style.setProperty("--nst-fg", color);
    if (anchor) anchor.insertAdjacentElement("afterend", host);
    else content.appendChild(host);
    sidebar.host = host;
    sidebar.unmount = mountReact(lifecycle, "sidebar", host, React.createElement(SidebarTree, { controller, t }), ROOT);
  };

  let viewTitle: string | null = null;
  const placePanel = () => {
    const node = viewTitle && store.get("pagePanel") && !viewTitle.startsWith("roam/") ? findNode(controller.tree, viewTitle) : null;
    const title = document.querySelector(".roam-body-main .roam-article .rm-title-display");
    if (!node || !node.uid || !node.children.length || !title) return clear(panel);
    const holder = title.closest(".rm-title-display-container") ?? title.parentElement;
    if (!holder) return clear(panel);
    if (panel.host?.isConnected && panel.host.previousElementSibling === holder && panel.key === node.path) return;
    clear(panel);
    const host = document.createElement("div");
    host.className = "nst-panel-host";
    holder.insertAdjacentElement("afterend", host);
    panel.host = host;
    panel.key = node.path;
    panel.unmount = mountReact(lifecycle, "page panel", host, React.createElement(PagePanel, { controller, path: node.path, t }), ROOT);
  };

  const updateView = async () => {
    try {
      const view = await window.roamAlphaAPI?.ui.mainWindow.getOpenView?.();
      viewTitle = view?.type === "outline" && typeof view.title === "string" ? view.title : null;
    } catch {
      viewTitle = null;
    }
    placePanel();
    refreshSoon();
  };

  refreshSoon();
  placeSidebar();
  const scheduleView = onViewChange(lifecycle, () => void updateView());
  scheduleView();
  let pending = 0;
  const place = () => {
    if (pending) return;
    pending = window.setTimeout(() => {
      pending = 0;
      placeSidebar();
      placePanel();
    }, 150);
  };
  observe(lifecycle, document.body, { childList: true, subtree: true }, place);
  observe(lifecycle, document.body, { attributes: true, attributeFilter: ["class"] }, place); // light and dark mode
  lifecycle.track("place timer", () => window.clearTimeout(pending));
  listen(lifecycle, window, "focus", refreshSoon);
  interval(lifecycle, 30_000, () => {
    if (document.visibilityState === "visible" && sidebar.host?.isConnected) refreshSoon();
  });
  lifecycle.track(
    "settings listener",
    store.subscribe((key) => {
      if ([SCHEMA.hideRoam.key, SCHEMA.excludes.key, SCHEMA.sort.key].includes(key)) controller.rebuild();
      if (!controller.loaded) refreshSoon(); // the first of the two was just switched on
      placeSidebar();
      placePanel();
    }),
  );
  lifecycle.track("tree listener", controller.subscribe(() => placePanel()));

  let closeDialog = () => {};
  const askForChild = (parent: string) => {
    closeDialog();
    closeDialog = mountReact(lifecycle, "new child", document.body.appendChild(document.createElement("div")), React.createElement(NewChildDialog, { controller, parent, t, close: () => closeDialog() }), ROOT);
  };

  registerPalette(extensionAPI, lifecycle, [
    { label: "Namespace Tree: Refresh", run: () => void controller.refresh() },
    {
      label: "Namespace Tree: New child page of this page",
      run: async () => {
        const view = await window.roamAlphaAPI?.ui.mainWindow.getOpenView?.();
        // A zoomed-in block has no title of its own: use its page.
        const parent = view?.title ?? (view?.uid ? graph.block(view.uid)?.pageTitle : null);
        if (parent) askForChild(parent);
        else toaster.show({ message: t().noPage, intent: "warning" });
      },
    },
  ]);

  void extensionAPI.settings.panel?.create({
    tabTitle: "Roam Power Namespace Tree",
    settings: [{ id: "nst-panel", name: "Roam Power Namespace Tree", action: { type: "reactComponent", component: () => React.createElement(SettingsTab, { store, t }) } }],
  });

  const publicApi = { version: VERSION, tree: () => controller.tree, refresh: () => controller.refresh(), createChild: (parent: string, name: string) => controller.createChild(parent, name) };
  (window as unknown as Record<string, unknown>)[API_NAME] = publicApi;
  lifecycle.track("public api", () => delete (window as unknown as Record<string, unknown>)[API_NAME]);
}

function onunload() {
  stopInstance(INSTANCE);
}

export default { onload, onunload };
