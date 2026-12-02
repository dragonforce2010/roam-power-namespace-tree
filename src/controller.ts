import type { Graph } from "./core/graph";
import type { SettingsStore } from "./core/settings-store";
import type { Settings } from "./settings";
import { buildTree, childTitle, signature, type NsNode } from "./tree";

export class NsController {
  tree: NsNode[] = [];
  private sig = "";
  private optionsKey = "";
  readonly expanded: Set<string>;
  private readonly listeners = new Set<() => void>();

  constructor(
    readonly graph: Graph,
    readonly store: SettingsStore<Settings>,
    private readonly storageKey: string,
  ) {
    this.expanded = new Set(this.readExpanded());
  }

  private readExpanded(): string[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(this.storageKey) ?? "[]");
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }

  /** Rebuilds only when titles or options changed. Returns true when the tree changed. */
  refresh(): boolean {
    const pages = this.graph.allPages();
    const sig = signature(pages);
    const options = { hideRoam: this.store.get("hideRoam"), excludes: this.store.get("excludes").split("\n"), sort: this.store.get("sort") };
    const key = JSON.stringify(options);
    if (sig === this.sig && key === this.optionsKey) return false;
    this.sig = sig;
    this.optionsKey = key;
    this.tree = buildTree(pages, options);
    this.emit();
    return true;
  }

  toggle(path: string, open?: boolean): void {
    const next = open ?? !this.expanded.has(path);
    if (next) this.expanded.add(path);
    else this.expanded.delete(path);
    try {
      localStorage.setItem(this.storageKey, JSON.stringify([...this.expanded]));
    } catch {
      // ignore storage failures
    }
    this.emit();
  }

  open(node: NsNode, inSidebar: boolean): void {
    const ui = window.roamAlphaAPI?.ui;
    if (!node.uid || !ui) {
      this.toggle(node.path);
      return;
    }
    if (inSidebar) void ui.rightSidebar.addWindow({ window: { type: "outline", "block-uid": node.uid } });
    else void ui.mainWindow.openPage({ page: { uid: node.uid } });
  }

  /** Creates (or opens, when it exists) `<parent>/<name>`. */
  async createChild(parentPath: string, name: string): Promise<string | null> {
    const title = childTitle(parentPath, name);
    if (!title) return null;
    const uid = this.graph.pageUidByTitle(title) ?? (await this.graph.createPage(title));
    this.refresh();
    this.toggle(parentPath, true);
    await window.roamAlphaAPI?.ui.mainWindow.openPage({ page: { uid } });
    return uid;
  }
}
