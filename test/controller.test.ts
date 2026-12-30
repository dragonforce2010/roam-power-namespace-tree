import { beforeEach, describe, expect, it, vi } from "vitest";
import { NsController } from "../src/controller";
import { SettingsStore } from "../src/core/settings-store";
import { SCHEMA } from "../src/settings";
import { FakeGraph } from "./shared/fake-graph";
import { fakeRoam } from "./shared/fake-roam";

// Depot PR #1583: every navigation, focus and timer tick read all pages, synchronously.
describe("reading the pages (#1583)", () => {
  let g: FakeGraph;
  let store: SettingsStore<typeof SCHEMA>;
  let controller: NsController;
  let reads: number;
  const roots = () => controller.tree.map((n) => n.name);

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    g = new FakeGraph();
    g.page("Project/Alpha");
    reads = 0;
    const read = g.allPagesAsync.bind(g);
    g.allPagesAsync = async () => {
      reads++;
      const pages = await read();
      await new Promise((resolve) => setTimeout(resolve, 100)); // a large graph
      return pages;
    };
    store = new SettingsStore(fakeRoam().api, SCHEMA, "t");
    controller = new NsController(g, store, "k");
    return () => vi.useRealTimers();
  });

  it("merges a burst of requests into one read now and one later, so nothing is missed", async () => {
    for (let i = 0; i < 10; i++) controller.refreshSoon();
    await vi.advanceTimersByTimeAsync(200);
    expect([reads, roots()]).toEqual([1, ["Project"]]);
    g.page("Area/Health");
    for (let i = 0; i < 10; i++) controller.refreshSoon();
    await vi.advanceTimersByTimeAsync(1000);
    expect(reads).toBe(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect([reads, roots()]).toEqual([2, ["Area", "Project"]]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(reads).toBe(2);
  });

  it("an explicit refresh during a read includes a page created meanwhile", async () => {
    controller.refreshSoon();
    await vi.advanceTimersByTimeAsync(50);
    g.page("Area/Health");
    const done = controller.refresh();
    await vi.advanceTimersByTimeAsync(300);
    expect(await done).toBe(true);
    expect(roots()).toEqual(["Area", "Project"]);
  });

  it("re-sorts by recent edits when only an edit time changed, and ignores edit times otherwise (#1583 follow-up)", async () => {
    g.page("Area/Health");
    let changes = 0;
    controller.subscribe(() => changes++);
    const refresh = async () => {
      const done = controller.refresh();
      await vi.advanceTimersByTimeAsync(200);
      return done;
    };
    await refresh();
    changes = 0;
    g.nodes.get(g.pageUidByTitle("Project/Alpha")!)!.editTime += 1000;
    expect([await refresh(), changes]).toEqual([false, 0]);
    store.set("sort", "recent");
    controller.rebuild();
    expect(roots()).toEqual(["Project", "Area"]);
    g.nodes.get(g.pageUidByTitle("Area/Health")!)!.editTime += 2000;
    expect(await refresh()).toBe(true);
    expect(roots()).toEqual(["Area", "Project"]);
  });

  it("applies changed options without reading again", async () => {
    controller.refreshSoon();
    await vi.advanceTimersByTimeAsync(200);
    store.set("excludes", "^Project/");
    controller.rebuild();
    expect([reads, roots()]).toEqual([1, []]);
  });

  it("does nothing after it is disposed, and survives a failed read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const read = g.allPagesAsync;
    g.allPagesAsync = async () => Promise.reject(new Error("not ready"));
    controller.refreshSoon();
    await vi.advanceTimersByTimeAsync(200);
    expect(warn).toHaveBeenCalled();
    g.allPagesAsync = read;
    controller.refreshSoon();
    await vi.advanceTimersByTimeAsync(20);
    let calls = 0;
    controller.subscribe(() => calls++);
    controller.dispose();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(calls).toBe(0);
    warn.mockRestore();
  });
});
