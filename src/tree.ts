/**
 * Namespace tree from page titles: "Project/Alpha/Specs" → Project › Alpha › Specs.
 * A path without its own page (Project/Beta exists only through Project/Beta/x) is a
 * virtual node.
 */
export interface NsNode {
  name: string;
  path: string;
  uid: string | null;
  children: NsNode[];
  /** Real pages below this node. */
  count: number;
  editTime: number;
}

export interface TreeOptions {
  hideRoam: boolean;
  excludes: string[];
  sort: "alpha" | "recent";
}

const collator = new Intl.Collator(["zh-Hans-u-co-pinyin", "en"], { numeric: true, sensitivity: "base" });

/** 1-based lines that are not regular expressions; they hide nothing. */
export const invalidPatterns = (text: string): { line: number; source: string }[] =>
  text.split("\n").flatMap((raw, index) => {
    const source = raw.trim();
    return source && !compileExcludes([source]).length ? [{ line: index + 1, source }] : [];
  });

export function compileExcludes(patterns: string[]): RegExp[] {
  return patterns
    .map((p) => {
      try {
        return p.trim() ? new RegExp(p.trim(), "i") : null;
      } catch {
        return null;
      }
    })
    .filter((r): r is RegExp => r !== null);
}

export function isNamespaced(title: string, options: Pick<TreeOptions, "hideRoam">, excludes: RegExp[] = []): boolean {
  if (!title.includes("/") || title.includes("://")) return false;
  if (/^\s*[\d.\s]+(\/[\d.\s]+)+\s*$/.test(title)) return false; // 1/2, 11/30/2026
  const segments = title.split("/");
  if (segments.some((s) => !s.trim())) return false;
  if (options.hideRoam && /^roam\//i.test(title)) return false;
  return !excludes.some((r) => r.test(title));
}

export function buildTree(pages: { uid: string; title: string; editTime?: number }[], options: TreeOptions): NsNode[] {
  const excludes = compileExcludes(options.excludes);
  const byTitle = new Map(pages.map((p) => [p.title, p]));
  const roots: NsNode[] = [];
  const index = new Map<string, NsNode>();
  const ensure = (path: string, name: string, parent: NsNode[] | null): NsNode => {
    let node = index.get(path);
    if (!node) {
      const page = byTitle.get(path);
      node = { name, path, uid: page?.uid ?? null, children: [], count: 0, editTime: page?.editTime ?? 0 };
      index.set(path, node);
      (parent ?? roots).push(node);
    }
    return node;
  };
  for (const page of pages) {
    if (!isNamespaced(page.title, options, excludes)) continue;
    const segments = page.title.split("/");
    let parent: NsNode | null = null;
    for (let i = 0; i < segments.length; i++) {
      const path = segments.slice(0, i + 1).join("/");
      parent = ensure(path, segments[i].trim(), parent ? parent.children : null);
    }
  }
  const finish = (nodes: NsNode[]): number => {
    let total = 0;
    for (const node of nodes) {
      node.count = finish(node.children);
      node.editTime = Math.max(node.editTime, ...node.children.map((c) => c.editTime));
      total += node.count + (node.uid ? 1 : 0);
    }
    nodes.sort((a, b) => (options.sort === "recent" ? b.editTime - a.editTime || collator.compare(a.name, b.name) : collator.compare(a.name, b.name)));
    return total;
  };
  finish(roots);
  return roots;
}

/** Keeps nodes whose path matches the query, plus their ancestors and the matches' subtrees. */
export function filterTree(nodes: NsNode[], query: string): NsNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const out: NsNode[] = [];
  for (const node of nodes) {
    if (node.name.toLowerCase().includes(q)) out.push(node);
    else {
      const children = filterTree(node.children, query);
      if (children.length) out.push({ ...node, children });
    }
  }
  return out;
}

export function findNode(nodes: NsNode[], path: string): NsNode | null {
  for (const node of nodes) {
    if (node.path === path) return node;
    if (path.startsWith(`${node.path}/`)) return findNode(node.children, path);
  }
  return null;
}

/** Visible rows in display order, for keyboard navigation. */
export function visibleRows(nodes: NsNode[], expanded: Set<string>, depth = 0): { node: NsNode; depth: number }[] {
  return nodes.flatMap((node) => [{ node, depth }, ...(expanded.has(node.path) ? visibleRows(node.children, expanded, depth + 1) : [])]);
}

export function childTitle(parent: string, input: string): string | null {
  const name = input.trim().replace(/^\/+|\/+$/g, "").trim();
  return name ? `${parent}/${name}` : null;
}

/** Changes when the tree has to be rebuilt; edit times only matter for "Recently edited first". */
export const signature = (pages: { title: string; editTime?: number }[], sort: TreeOptions["sort"]) =>
  pages
    .map((p) => (sort === "recent" ? `${p.title}\t${p.editTime ?? 0}` : p.title))
    .sort()
    .join("\n");
