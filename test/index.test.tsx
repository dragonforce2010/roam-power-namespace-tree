import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import extension from "../src/index";
import { fakeRoam, flush, keydown, resetDom, roamShell } from "./shared/fake-roam";

const titles = ["Project/Alpha", "Project/Alpha/Specs", "Project/Beta/Plan", "Project", "Area/Health"];

beforeEach(() => {
  resetDom();
  roamShell();
  localStorage.clear();
});
afterEach(() => extension.onunload());

function withPages(roam: ReturnType<typeof fakeRoam>) {
  const api = window.roamAlphaAPI as unknown as { q: (query: string) => unknown; pull: (pattern: string, eid: [string, string]) => unknown };
  api.q = () => titles.map((title, i) => [`uid${i}`, title, 0, i]);
  api.pull = (_pattern, eid) => {
    const i = titles.indexOf(eid[1]);
    return eid[0] === ":node/title" && i >= 0 ? { ":block/uid": `uid${i}` } : null;
  };
  return roam;
}

describe("namespace tree in Roam's shell", () => {
  it("mounts once in the left sidebar after the shortcuts, with roots (AC-8)", async () => {
    const roam = withPages(fakeRoam());
    await act(async () => {
      extension.onload(roam.args);
      extension.onload(roam.args);
      await flush();
    });
    const hosts = document.querySelectorAll(".nst-sidebar-host");
    expect(hosts).toHaveLength(1);
    expect(hosts[0].previousElementSibling?.classList.contains("starred-pages-wrapper")).toBe(true);
    expect([...document.querySelectorAll(".nst-sidebar .nst-name")].map((e) => e.textContent)).toEqual(["Area", "Project"]);
    expect(roam.stored.size).toBe(0);
  });

  it("takes its text colour from Roam's own sidebar items (seen in Roam)", async () => {
    // Roam's sidebar container inherits dark text; only the nav items are recoloured, so a tree that
    // inherited the container colour was invisible on the default dark sidebar.
    const nav = document.createElement("div");
    nav.className = "log-button";
    nav.style.color = "rgb(92, 119, 138)";
    document.querySelector(".roam-sidebar-content")!.prepend(nav);
    const roam = withPages(fakeRoam());
    await act(async () => {
      extension.onload(roam.args);
      await flush();
    });
    expect(document.querySelector<HTMLElement>(".nst-sidebar-host")!.style.getPropertyValue("--nst-fg")).toBe("rgb(92, 119, 138)");
  });

  it("expands with a click and navigates with arrow keys (AC-9)", async () => {
    const roam = withPages(fakeRoam());
    await act(async () => {
      extension.onload(roam.args);
      await flush();
    });
    const tree = document.querySelector<HTMLElement>(".nst-sidebar .nst-tree")!;
    // separate act() scopes: React applies each key's state update before the next key, like real typing
    for (const key of ["ArrowDown", "ArrowRight"]) {
      await act(async () => {
        keydown(key, {}, tree);
        await flush();
      });
    }
    expect([...document.querySelectorAll(".nst-sidebar .nst-name")].map((e) => e.textContent)).toEqual(["Area", "Project", "Alpha", "Beta"]);
    const virtual = [...document.querySelectorAll(".nst-sidebar .nst-name--virtual")].map((e) => e.textContent);
    expect(virtual).toEqual(["Area", "Beta"]);
    for (const key of ["ArrowDown", "Enter"]) {
      await act(async () => {
        keydown(key, {}, tree);
        await flush();
      });
    }
    expect(roam.opened.at(-1)).toEqual({ kind: "page", uid: "uid0" });
  });

  // Depot PR #1583: a long tree scrolls in its own area, so the keyboard has to bring rows into view.
  it("scrolls the active row into view for arrow keys, not for clicks", async () => {
    const roam = withPages(fakeRoam());
    await act(async () => {
      extension.onload(roam.args);
      await flush();
    });
    const scrolled: string[] = [];
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      scrolled.push(this.querySelector(".nst-name")?.textContent ?? "");
    };
    try {
      const names = document.querySelectorAll<HTMLElement>(".nst-sidebar .nst-name");
      await act(async () => {
        names[1].click();
        await flush();
      });
      expect(scrolled).toEqual([]);
      await act(async () => {
        keydown("ArrowUp", {}, document.querySelector(".nst-sidebar .nst-tree")!);
        await flush();
      });
      expect(scrolled).toEqual(["Area"]);
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView;
    }
  });

  it("shows a collapsed child-page panel on a namespace page", async () => {
    const roam = withPages(fakeRoam());
    roam.view = { type: "outline", uid: "uid3", title: "Project" };
    document.querySelector(".roam-article")!.innerHTML = `<div class="rm-title-display-container"><h1 class="rm-title-display">Project</h1></div>`;
    await act(async () => {
      extension.onload(roam.args);
      await new Promise((r) => setTimeout(r, 250));
    });
    const toggle = document.querySelector<HTMLButtonElement>(".nst-panel-toggle")!;
    expect(toggle.textContent).toContain("3 child pages");
    expect(document.querySelector(".nst-panel-host")!.previousElementSibling?.classList.contains("rm-title-display-container")).toBe(true);
  });

  it("removes everything on unload (AC-5)", async () => {
    const roam = withPages(fakeRoam());
    await act(async () => {
      extension.onload(roam.args);
      await flush();
    });
    extension.onunload();
    expect(document.querySelectorAll(".nst-sidebar-host, .nst-panel-host, [data-nst-root], style[data-nst-style]")).toHaveLength(0);
    expect(roam.commands.size).toBe(0);
  });
});
