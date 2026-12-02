import { describe, expect, it } from "vitest";
import { buildTree, childTitle, filterTree, findNode, isNamespaced, visibleRows } from "../src/tree";

const opts = { hideRoam: true, excludes: [], sort: "alpha" as const };
const pages = (titles: string[]) => titles.map((title, i) => ({ uid: `u${i}`, title, editTime: i }));
const shape = (nodes: ReturnType<typeof buildTree>): unknown => nodes.map((n) => [n.name + (n.uid ? "" : "*") + (n.count ? `(${n.count})` : ""), shape(n.children)]);

describe("recognising namespaces (FR-1, AC-2, AC-6)", () => {
  it("accepts real namespaces and rejects URLs, dates, fractions and empty segments", () => {
    expect(isNamespaced("Project/Alpha", opts)).toBe(true);
    expect(isNamespaced("Input/Output", opts)).toBe(true);
    expect(isNamespaced("https://x.com/a", opts)).toBe(false);
    expect(isNamespaced("1/2", opts)).toBe(false);
    expect(isNamespaced("11/30/2026", opts)).toBe(false);
    expect(isNamespaced("a//b", opts)).toBe(false);
    expect(isNamespaced("/lead", opts)).toBe(false);
    expect(isNamespaced("roam/templates", opts)).toBe(false);
    expect(isNamespaced("roam/templates", { hideRoam: false })).toBe(true);
    expect(isNamespaced("Archive/Old", opts, [/^archive\//i])).toBe(false);
  });
});

describe("building the tree (FR-2, FR-3, AC-1)", () => {
  it("nests pages, marks virtual nodes and counts real pages below", () => {
    const tree = buildTree(pages(["T", "T/A", "T/A/x", "T/B/y", "Solo", "roam/css"]), opts);
    expect(shape(tree)).toEqual([["T(3)", [["A(1)", [["x", []]]], ["B*(1)", [["y", []]]]]]]);
    expect(findNode(tree, "T/B")?.uid).toBeNull();
    expect(findNode(tree, "T/A/x")?.uid).toBe("u2");
  });

  it("sorts naturally with pinyin for Chinese, or by recent edits", () => {
    const alpha = buildTree(pages(["笔记/北京", "笔记/阿姨", "Book/Ch 10", "Book/Ch 2"]), opts);
    expect(findNode(alpha, "笔记")!.children.map((n) => n.name)).toEqual(["阿姨", "北京"]);
    expect(findNode(alpha, "Book")!.children.map((n) => n.name)).toEqual(["Ch 2", "Ch 10"]);
    const recent = buildTree(pages(["P/old", "P/new"]), { ...opts, sort: "recent" });
    expect(recent[0].children.map((n) => n.name)).toEqual(["new", "old"]);
  });

  it("keeps different case as different nodes, like Roam titles", () => {
    expect(buildTree(pages(["P/alpha", "P/Alpha"]), opts)[0].children).toHaveLength(2);
  });
});

describe("filtering and navigation (FR-4, AC-3, AC-9)", () => {
  it("keeps matches with their ancestors and whole subtrees", () => {
    const tree = buildTree(pages(["Project/Alpha/Specs", "Project/Alpha/Retro", "Project/Beta", "Area/Health"]), opts);
    expect(shape(filterTree(tree, "spec"))).toEqual([["Project*(3)", [["Alpha*(2)", [["Specs", []]]]]]]);
    expect(shape(filterTree(tree, "alpha"))).toEqual([["Project*(3)", [["Alpha*(2)", [["Retro", []], ["Specs", []]]]]]]);
    expect(filterTree(tree, "")).toBe(tree);
  });

  it("lists visible rows for arrow-key navigation", () => {
    const tree = buildTree(pages(["A/x", "A/y", "B/z"]), opts);
    expect(visibleRows(tree, new Set(["A"])).map((r) => `${r.depth}:${r.node.name}`)).toEqual(["0:A", "1:x", "1:y", "0:B"]);
  });
});

describe("new child page names (FR-6, AC-7)", () => {
  it("trims slashes and spaces and rejects empty names", () => {
    expect(childTitle("Project/Alpha", "  /Retro/ ")).toBe("Project/Alpha/Retro");
    expect(childTitle("P", " / ")).toBeNull();
  });
});
