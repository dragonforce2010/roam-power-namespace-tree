import React from "react";
import ReactDOM from "react-dom";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NsController } from "../src/controller";
import { SettingsStore } from "../src/core/settings-store";
import extension from "../src/index";
import { SCHEMA } from "../src/settings";
import { STRINGS } from "../src/strings";
import { SidebarTree } from "../src/ui/Tree";
import { FakeGraph } from "./shared/fake-graph";
import { fakeRoam, flush, keydown, resetDom, roamShell } from "./shared/fake-roam";

const PAGES = ["Project/Alpha", "Project/Alpha/Specs", "Project/Beta/Plan", "Project", "Area/Health"];
let titles: string[] = [];
let queries = 0;

beforeEach(() => {
  resetDom();
  roamShell();
  localStorage.clear();
});
afterEach(() => extension.onunload());

function withPages(roam: ReturnType<typeof fakeRoam>) {
  const api = window.roamAlphaAPI as unknown as { q: () => unknown; pull: (pattern: string, eid: [string, string]) => unknown; data: { async: { q: () => Promise<unknown> }; page: object } };
  titles = [...PAGES];
  queries = 0;
  const rows = () => titles.map((title, i) => [`uid${i}`, title, 0, i]);
  api.q = () => {
    throw new Error("a synchronous query over all pages freezes Roam on a large graph");
  };
  api.data.async.q = async () => {
    queries++;
    return rows();
  };
  api.pull = (_pattern, eid) => {
    const i = titles.indexOf(eid[1]);
    return eid[0] === ":node/title" && i >= 0 ? { ":block/uid": `uid${i}` } : null;
  };
  api.data.page = { create: async ({ page }: { page: { title: string } }) => void titles.push(page.title) };
  return roam;
}

const showPage = (roam: ReturnType<typeof fakeRoam>, title: string) => {
  roam.view = { type: "outline", uid: `uid${titles.indexOf(title)}`, title };
  document.querySelector(".roam-article")!.innerHTML = `<div class="rm-title-display-container"><h1 class="rm-title-display">${title}</h1></div>`;
};
const settle = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
const type = (input: HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
  });
const enter = (input: HTMLInputElement, isComposing = false) =>
  act(async () => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, isComposing }));
    await settle(20);
  });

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

  // Depot PR #1583, second review.
  it("ignores Enter while an input method is composing (#1583)", async () => {
    const roam = withPages(fakeRoam());
    showPage(roam, "Project");
    await act(async () => {
      extension.onload(roam.args);
      await settle();
    });
    await act(async () => document.querySelector<HTMLButtonElement>(".nst-panel-toggle")!.click());
    const input = document.querySelector<HTMLInputElement>(".nst-new input")!;
    await type(input, "xiangmu");
    await enter(input, true);
    expect(titles).toEqual(PAGES);
    await enter(input);
    expect(titles).toContain("Project/xiangmu");
  });

  it("New child page works on a page without children, with the panel switched off (#1583)", async () => {
    const roam = withPages(fakeRoam({ "nst-page-panel": false, "nst-language": "en" }));
    showPage(roam, "Area/Health");
    await act(async () => {
      extension.onload(roam.args);
      await settle();
    });
    const dialog = () => document.querySelector(".nst-dialog");
    const run = () =>
      act(async () => {
        roam.commands.get("Namespace Tree: New child page of this page")!();
        await flush();
      });
    await run();
    const input = dialog()!.querySelector("input")!;
    expect(dialog()!.getAttribute("data-title")).toContain("Area/Health");
    await type(input, "Sleep");
    expect(dialog()!.textContent).toContain("Area/Health/Sleep");
    await enter(input, true);
    expect(titles).toEqual(PAGES);
    await enter(input);
    expect(titles).toContain("Area/Health/Sleep");
    expect(dialog()).toBeNull();
    expect(document.querySelectorAll("[data-nst-root]")).toHaveLength(1);
    // no page open (the daily notes log): says so instead of doing nothing
    roam.view = { type: "log" };
    await run();
    expect(dialog()).toBeNull();
    expect(document.querySelector(".nst-toast")?.textContent).toContain("Open a page first");
  });

  it("keeps the dialog open and says why when the page cannot be created (#1583)", async () => {
    const roam = withPages(fakeRoam({ "nst-language": "en" }));
    (window.roamAlphaAPI as unknown as { data: { page: object } }).data.page = { create: async () => Promise.reject(new Error("offline")) };
    showPage(roam, "Area/Health");
    await act(async () => {
      extension.onload(roam.args);
      await settle();
    });
    await act(async () => {
      roam.commands.get("Namespace Tree: New child page of this page")!();
      await flush();
    });
    const input = document.querySelector<HTMLInputElement>(".nst-dialog input")!;
    await type(input, "Sleep");
    await enter(input);
    expect(document.querySelector(".nst-dialog [role=alert]")?.textContent).toContain("offline");
    expect(input.value).toBe("Sleep");
  });

  it("the page panel says why when a child page cannot be created (#1583 follow-up)", async () => {
    const roam = withPages(fakeRoam({ "nst-language": "en" }));
    const data = (window.roamAlphaAPI as unknown as { data: { page: object } }).data;
    const working = data.page;
    data.page = { create: async () => Promise.reject(new Error("offline")) };
    showPage(roam, "Project");
    await act(async () => {
      extension.onload(roam.args);
      await settle();
    });
    await act(async () => document.querySelector<HTMLButtonElement>(".nst-panel-toggle")!.click());
    const input = document.querySelector<HTMLInputElement>(".nst-new input")!;
    const alert = () => document.querySelector(".nst-panel [role=alert]");
    await type(input, "Gamma");
    await enter(input);
    expect(alert()?.textContent).toContain("offline");
    expect(input.value).toBe("Gamma");
    data.page = working;
    await enter(input);
    expect(titles).toContain("Project/Gamma");
    expect(alert()).toBeNull();
  });

  it("the arrow keys work after the filter made the list shorter (#1583 follow-up)", async () => {
    const roam = withPages(fakeRoam());
    titles.push(...["A", "B", "C", "D", "E", "F"].map((x) => `Root${x}/Page`));
    await act(async () => {
      extension.onload(roam.args);
      await flush();
    });
    const press = (key: string) =>
      act(async () => {
        keydown(key, {}, document.querySelector<HTMLElement>(".nst-sidebar .nst-tree")!);
        await flush();
      });
    const active = () => document.querySelector(".nst-sidebar .nst-row--active .nst-name")?.textContent;
    for (let i = 0; i < 7; i++) await press("ArrowDown");
    expect(active()).toBe("RootF");
    await type(document.querySelector<HTMLInputElement>(".nst-sidebar input")!, "Health");
    expect(active()).toBe("Health");
    await press("ArrowUp");
    expect(active()).toBe("Area");
  });

  it("the page panel follows changes of the tree (#1583)", async () => {
    const roam = withPages(fakeRoam());
    showPage(roam, "Project");
    await act(async () => {
      extension.onload(roam.args);
      await settle();
    });
    const toggle = () => document.querySelector<HTMLButtonElement>(".nst-panel-toggle");
    await act(async () => toggle()!.click());
    const refresh = () => act(async () => void (await (window as unknown as { roamNamespaceTree: { refresh: () => Promise<boolean> } }).roamNamespaceTree.refresh()));
    titles.push("Project/Gamma");
    await refresh();
    expect(toggle()!.textContent).toContain("4 child pages");
    expect([...document.querySelectorAll(".nst-panel .nst-name")].map((e) => e.textContent)).toEqual(["Alpha", "Beta", "Gamma"]);
    titles = ["Project", "Area/Health"];
    await refresh();
    expect(toggle()).toBeNull();
  });

  it("saves the hidden titles when the field loses focus and names an invalid pattern (#1583)", async () => {
    const roam = withPages(fakeRoam({ "nst-language": "en" }));
    await act(async () => {
      extension.onload(roam.args);
      await flush();
    });
    const setting = roam.panels[0].settings[0].action as { component: () => React.ReactElement };
    const root = document.body.appendChild(document.createElement("div"));
    await act(async () => void ReactDOM.render(setting.component(), root));
    const area = root.querySelector("textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area, "^Area/\n(oops");
      area.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(root.querySelector(".nst-settings-error")?.textContent).toContain("Line 2");
    await act(async () => {
      area.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      await flush();
    });
    expect([...document.querySelectorAll(".nst-sidebar .nst-name")].map((e) => e.textContent)).toEqual(["Project"]);
    ReactDOM.unmountComponentAtNode(root);
  });

  it("queries all pages at most once per navigation burst, and not at all when nothing is shown (#1583)", async () => {
    const roam = withPages(fakeRoam());
    await act(async () => {
      extension.onload(roam.args);
      await settle();
    });
    const start = queries;
    expect(start).toBeLessThanOrEqual(2);
    await act(async () => {
      for (let i = 0; i < 5; i++) {
        window.dispatchEvent(new Event("hashchange"));
        window.dispatchEvent(new Event("focus"));
        await settle(150);
      }
    });
    expect(queries).toBe(start);
    extension.onunload();

    const off = withPages(fakeRoam({ "nst-sidebar": false, "nst-page-panel": false }));
    await act(async () => {
      extension.onload(off.args);
      await settle();
      window.dispatchEvent(new Event("focus"));
      await settle(50);
    });
    expect(queries).toBe(0);
  });

  // Seen in Roam: the pages were read before React had run the effect that subscribes, and the tree stayed blank.
  it("shows the tree when the pages arrive before the component listens (#1583)", async () => {
    const g = new FakeGraph();
    g.page("Project/Alpha");
    const controller = new NsController(g, new SettingsStore(fakeRoam().api, SCHEMA, "t"), "k");
    const root = document.body.appendChild(document.createElement("div"));
    ReactDOM.render(React.createElement(SidebarTree, { controller, t: () => STRINGS.en }), root); // no act(): effects run later, as in Roam
    await controller.refresh();
    await settle(50);
    expect([...root.querySelectorAll(".nst-name")].map((e) => e.textContent)).toEqual(["Project"]);
    ReactDOM.unmountComponentAtNode(root);
    controller.dispose();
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
