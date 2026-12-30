import type { Graph, PageInfo } from "./core/graph";
import type { SettingsStore } from "./core/settings-store";
import type { Settings } from "./settings";
import { buildTree, childTitle, signature, type NsNode } from "./tree";

/** Automatic refreshes read all pages at most this often. */
const REFRESH_GAP_MS = 5000;

export class NsController {
  tree: NsNode[] = [];
  /** False until the pages were read once. */
  loaded = false;
  private pages: PageInfo[] = [];
  private reading: Promise<boolean> | null = null;
  private lastRead = -Infinity;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;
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

  /** Reads the pages now, also when another read is under way: that one may miss the newest page. */
  async refresh(): Promise<boolean> {
    const before = this.sig;
    while (this.reading) await this.reading;
    await this.read();
    return this.sig !== before;
  }

  /** For events that repeat (navigation, focus, timer): reads now or, shortly after another read, once later. */
  refreshSoon(): void {
    if (this.disposed || this.timer !== undefined) return;
    const wait = this.reading ? REFRESH_GAP_MS : this.lastRead + REFRESH_GAP_MS - Date.now();
    if (wait <= 0) {
      void this.read();
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.refreshSoon();
    }, wait);
  }

  /** Never throws: Roam may still be loading, and the next refresh tries again. */
  private read(): Promise<boolean> {
    this.lastRead = Date.now();
    this.reading = this.graph
      .allPagesAsync()
      .then((pages) => {
        if (this.disposed) return false;
        const first = !this.loaded;
        this.pages = pages;
        this.loaded = true;
        const changed = this.rebuild();
        if (first && !changed) this.emit();
        return changed;
      })
      .catch((error: unknown) => {
        console.warn(`Namespace Tree: could not read the pages: ${String(error)}`);
        return false;
      })
      .finally(() => (this.reading = null));
    return this.reading;
  }

  dispose(): void {
    this.disposed = true;
    clearTimeout(this.timer);
    this.listeners.clear();
  }

  /** Builds the tree from the pages read last, when titles or options changed. Returns true when it changed. */
  rebuild(): boolean {
    const { pages } = this;
    const options = { hideRoam: this.store.get("hideRoam"), excludes: this.store.get("excludes").split("\n"), sort: this.store.get("sort") };
    const sig = signature(pages, options.sort);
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
    await this.refresh();
    this.toggle(parentPath, true);
    await window.roamAlphaAPI?.ui.mainWindow.openPage({ page: { uid } });
    return uid;
  }
}
