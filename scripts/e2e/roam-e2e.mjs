// Real-Roam E2E for Namespace Tree (run: scripts/e2e/run.sh namespace-tree). TEST graph only.
const SLUG = "namespace-tree";
const PREFIX = "nst";
const API = "roamNamespaceTree";

export async function run({ page, c, H, mediaDir }) {
  await H.openGraph(page);
  // Start from a known state: the page this run creates, and the remembered expanded rows.
  await page.evaluate(async () => {
    const uid = window.roamAlphaAPI.pull("[:block/uid]", [":node/title", "Atlas/Launch"])?.[":block/uid"];
    if (uid) await window.roamAlphaAPI.data.page.delete({ page: { uid } });
    for (const key of Object.keys(localStorage)) if (key.startsWith("nst-expanded:")) localStorage.removeItem(key);
  });
  await page.evaluate(() => window.roamAlphaAPI.ui.leftSidebar.open?.());
  await page.evaluate(() => window.roamAlphaAPI.ui.mainWindow.openDailyNotes?.()); // no page panel yet: one root
  await page.waitForTimeout(1000);
  await H.lifecycleChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 1 });

  for (const [title, demo] of [
    ["Atlas", "namespace root page"],
    ["Atlas/Roadmap", "child page"],
    ["Atlas/Roadmap/Q1", "grandchild page"],
    ["Atlas/Research/Interviews", "child under a virtual node"],
  ]) {
    await H.demoPage(page, { title, plugin: "Namespace Tree", demo, blocks: [`Notes for ${title}`] });
  }
  await page.evaluate((api) => window[api].refresh(), API);
  await page.waitForTimeout(800);
  const tree = await page.evaluate((api) => {
    const find = (nodes, path) => nodes.find((n) => n.path === path) ?? nodes.map((n) => find(n.children, path)).find(Boolean);
    const atlas = find(window[api].tree(), "Atlas");
    return atlas ? { count: atlas.count, children: atlas.children.map((c) => [c.name, !!c.uid, c.count]) } : null;
  }, API);
  c.check("builds Atlas › Roadmap › Q1 with Research as a virtual node (AC-1)", tree && tree.count >= 3 && ["[\"Research\",false,1]", "[\"Roadmap\",true,1]"].every((c) => tree.children.map((x) => JSON.stringify(x)).includes(c)) /* other lab demos may add Atlas children */, tree);

  const inSidebar = await H.waitFor(page, () => [...document.querySelectorAll(".roam-sidebar-container .nst-sidebar .nst-name")].some((e) => e.textContent === "Atlas"), undefined, 8000);
  c.check("the tree sits in the left sidebar after the shortcuts (FR-2)", inSidebar && (await page.evaluate(() => document.querySelector(".nst-sidebar-host")?.previousElementSibling?.classList.contains("starred-pages-wrapper") ?? true)));
  await page.evaluate(() => [...document.querySelectorAll(".nst-sidebar .nst-row")].find((r) => r.textContent.startsWith("▸Atlas") || r.querySelector(".nst-name")?.textContent === "Atlas")?.querySelector(".nst-caret")?.click());
  await page.waitForTimeout(400);
  const expanded = await page.evaluate(() => [...document.querySelectorAll(".nst-sidebar .nst-name")].map((e) => e.textContent));
  c.check("expanding Atlas shows Research (virtual) and Roadmap", expanded.includes("Research") && expanded.includes("Roadmap"), expanded);
  if (mediaDir) await page.screenshot({ path: `${mediaDir}/e2e-sidebar.png` });

  const atlasUid = await page.evaluate(() => window.roamAlphaAPI.pull("[:block/uid]", [":node/title", "Atlas"])[":block/uid"]);
  await page.evaluate((uid) => window.roamAlphaAPI.ui.mainWindow.openPage({ page: { uid } }), atlasUid);
  const panel = await H.waitFor(page, () => /child pages|子页面/.test(document.querySelector(".nst-panel-toggle")?.textContent ?? ""), undefined, 10000);
  c.check("the Atlas page shows its collapsed child-page panel under the title (FR-5)", panel, await page.evaluate(() => document.querySelector(".nst-panel-toggle")?.textContent ?? "none"));
  const before = await page.evaluate(() => window.roamAlphaAPI.q('[:find (count ?p) . :where [?p :node/title "Atlas/Launch"]]'));
  await page.evaluate((api) => window[api].createChild("Atlas", " /Launch/ "), API);
  await page.waitForTimeout(1500);
  const created = await page.evaluate(() => window.roamAlphaAPI.q('[:find (count ?p) . :where [?p :node/title "Atlas/Launch"]]'));
  c.check("New child page creates Atlas/Launch from a messy name (AC-4, AC-7)", !before && created === 1, { before, created });
  await page.evaluate((api) => window[api].createChild("Atlas", "Launch"), API);
  await page.waitForTimeout(800);
  const again = await page.evaluate(() => window.roamAlphaAPI.q('[:find (count ?p) . :where [?p :node/title "Atlas/Launch"]]'));
  c.check("creating an existing child just opens it (AC-7)", again === 1, again);
  await page.evaluate((uid) => window.roamAlphaAPI.ui.mainWindow.openPage({ page: { uid } }), atlasUid);
  await page.waitForTimeout(1200);
  if (mediaDir) await page.screenshot({ path: `${mediaDir}/e2e-page-panel.png` });

  await secondReview(page, c, H, mediaDir);
  await page.evaluate((uid) => window.roamAlphaAPI.ui.mainWindow.openPage({ page: { uid } }), atlasUid);
  await H.waitFor(page, () => !!document.querySelector(".nst-panel-toggle"), undefined, 10000);
  await longTree(page, c, H, mediaDir);

  const colors = await page.evaluate(async () => {
    const color = (s) => getComputedStyle(document.querySelector(s)).color;
    document.body.classList.add("bp3-dark");
    await new Promise((r) => setTimeout(r, 600));
    const seen = { name: color(".nst-sidebar .nst-name"), nav: color(".log-button"), panel: color(".nst-panel-toggle"), article: color(".nst-panel") };
    document.body.classList.remove("bp3-dark");
    return seen;
  });
  c.check("tree and panel text follow Roam's colours in dark mode", colors.name === colors.nav && colors.panel === colors.article, colors);

  await page.evaluate(() => window.roamAlphaAPI.ui.leftSidebar.close?.());
  await page.waitForTimeout(800);
  await page.evaluate(() => window.roamAlphaAPI.ui.leftSidebar.open?.());
  await page.waitForTimeout(1500);
  c.check("one tree after closing and reopening the left sidebar (AC-8)", (await page.evaluate(() => document.querySelectorAll(".nst-sidebar").length)) === 1);

  await H.teardownChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 2 }); // sidebar tree + page panel on Atlas
}

// Depot PR #1583, second review: new child on any page, live panel, saved patterns, fewer page reads.
async function secondReview(page, c, H, mediaDir) {
  const names = ["Solo Demo Page", "Solo Demo Page/First", "Solo Demo Page/Second"];
  const uidOf = (title) => page.evaluate((title) => window.roamAlphaAPI.pull("[:block/uid]", [":node/title", title])?.[":block/uid"] ?? null, title);
  const remove = (title) => page.evaluate(async (title) => {
    const uid = window.roamAlphaAPI.pull("[:block/uid]", [":node/title", title])?.[":block/uid"];
    if (uid) await window.roamAlphaAPI.data.page.delete({ page: { uid } });
  }, title);
  const open = async (title) => {
    await page.evaluate((title) => window.roamAlphaAPI.ui.mainWindow.openPage({ page: { title } }), title);
    await H.waitFor(page, (t) => document.querySelector(".roam-article .rm-title-display")?.textContent === t, title, 10000);
  };
  const command = async () => {
    await page.keyboard.press("Meta+p");
    await page.waitForSelector(".rm-command-palette input", { timeout: 5000 });
    await page.keyboard.type("New child page of this page");
    await page.waitForTimeout(500);
    await page.keyboard.press("Enter");
  };
  for (const title of names) await remove(title);
  try {
    await H.demoPage(page, { title: names[0], plugin: "Namespace Tree", demo: "a page without children", blocks: ["No child pages yet."] });
    await open(names[0]);
    await command();
    const asked = await H.waitFor(page, () => !!document.querySelector(".nst-dialog input"), undefined, 8000);
    await page.waitForTimeout(500);
    await page.keyboard.type("First");
    await page.waitForTimeout(300);
    const text = await page.evaluate(() => document.querySelector(".nst-dialog")?.textContent ?? "");
    c.check("New child page asks for a name on a page without children (PR #1583)", asked && text.includes("Solo Demo Page/First"), text);
    if (mediaDir) await H.lightAndDark(page, `${mediaDir}/e2e-new-child`);
    // The Enter that confirms an input method's text
    await page.evaluate(() => document.querySelector(".nst-dialog input").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true })));
    await page.waitForTimeout(500);
    const early = await uidOf(names[1]);
    await page.keyboard.press("Enter");
    const opened = await H.waitFor(page, (t) => document.querySelector(".roam-article .rm-title-display")?.textContent === t, names[1], 10000);
    c.check("Enter during IME input creates nothing; the next Enter creates and opens the page (PR #1583)", early === null && opened && !!(await uidOf(names[1])), { early, opened });

    await open(names[0]);
    const one = await H.waitFor(page, () => /1 child page|1 个子页面/.test(document.querySelector(".nst-panel-toggle")?.textContent ?? ""), undefined, 10000);
    await page.click(".nst-panel-toggle", { label: "expand the child pages" });
    await page.evaluate((title) => window.roamAlphaAPI.data.page.create({ page: { title } }), names[2]); // elsewhere, not through the panel
    await page.evaluate((api) => window[api].refresh(), API);
    await page.waitForTimeout(500);
    const rows = await page.evaluate(() => [...document.querySelectorAll(".nst-panel .nst-name")].map((e) => e.textContent));
    c.check("the open panel shows a child page created elsewhere (PR #1583)", one && rows.join() === "First,Second", { one, rows });

    // A child page that cannot be created is reported in the panel, and the name stays.
    await page.click(".nst-new input", { label: "name of the child page" });
    await page.keyboard.type("Third");
    await page.evaluate(() => {
      const data = window.roamAlphaAPI.data.page;
      window.__create = data.create;
      data.create = () => Promise.reject(new Error("simulated failure"));
    });
    await page.keyboard.press("Enter");
    const failed = await H.waitFor(page, () => /simulated failure/.test(document.querySelector(".nst-panel [role=alert]")?.textContent ?? ""), undefined, 5000);
    const patched = await page.evaluate(() => {
      const data = window.roamAlphaAPI.data.page;
      const patched = data.create !== window.__create;
      data.create = window.__create;
      delete window.__create;
      return patched && document.querySelector(".nst-new input").value === "Third";
    });
    c.check("the panel says why a child page could not be created (PR #1583)", failed && patched, { failed, patched });
    if (mediaDir) await H.lightAndDark(page, `${mediaDir}/e2e-panel-error`);

    // Navigating reads the pages in the background and rarely.
    const reads = await page.evaluate(async () => {
      const data = window.roamAlphaAPI.data;
      const [sync, async_] = [window.roamAlphaAPI.q, data.async.q];
      const all = /\[\?p :node\/title \?t\] \[\?p :block\/uid \?u\]/;
      const seen = { sync: 0, async: 0 };
      window.roamAlphaAPI.q = (q, ...rest) => (all.test(q) && seen.sync++, sync(q, ...rest));
      data.async.q = (q, ...rest) => (all.test(q) && seen.async++, async_(q, ...rest));
      try {
        for (let i = 0; i < 6; i++) {
          await window.roamAlphaAPI.ui.mainWindow.openPage({ page: { title: i % 2 ? "Solo Demo Page" : "Solo Demo Page/First" } });
          await new Promise((r) => setTimeout(r, 400));
        }
      } finally {
        window.roamAlphaAPI.q = sync;
        data.async.q = async_;
      }
      return seen;
    });
    c.check("six navigations in a row read all pages at most once, never synchronously (PR #1583)", reads.sync === 0 && reads.async <= 1, reads);

    const area = ".rm-modal-dialog--settings textarea";
    const editPatterns = async (value) => {
      await page.evaluate((id) => window.roamAlphaAPI.depot.openSettings({ id }), H.devId(SLUG));
      await page.waitForFunction((sel) => !!document.querySelector(sel), area, { timeout: 10000 });
      await H.clickStable(page, area, "hidden titles");
      await page.evaluate((sel) => document.querySelector(sel).select(), area);
      if (value) await page.keyboard.type(value);
      else await page.keyboard.press("Backspace");
      await page.waitForTimeout(300);
    };
    const close = async () => {
      await H.clickStable(page, ".rm-modal-dialog--settings .bp3-icon-cross", "close settings");
      await page.waitForFunction(() => !document.querySelector(".rm-modal-dialog--settings"), undefined, { timeout: 10000 });
      await page.waitForTimeout(400);
    };
    const inTree = () => page.evaluate(() => [...document.querySelectorAll(".nst-sidebar .nst-name")].some((e) => e.textContent === "Solo Demo Page"));
    const shownBefore = await inTree();
    await editPatterns("^Solo Demo");
    if (mediaDir) await page.screenshot({ path: `${mediaDir}/e2e-settings.png` });
    await close();
    const shownAfter = await inTree();
    c.check("Hide titles matching is saved by leaving the field (PR #1583)", shownBefore && !shownAfter, { shownBefore, shownAfter });
    await editPatterns("");
    await close();
  } finally {
    for (const title of names.reverse()) await remove(title);
    await page.evaluate((api) => window[api].refresh(), API);
  }
}

// Depot PR #1583: with many namespaces the tree covered the shortcuts and ran out of the sidebar.
async function longTree(page, c, H, mediaDir) {
  const titles = Array.from({ length: 40 }, (_, i) => `Scroll ${String(i + 1).padStart(2, "0")}/Page`);
  const each = (create) =>
    page.evaluate(
      async ([titles, create]) => {
        const api = window.roamAlphaAPI;
        for (const title of titles) {
          const uid = api.pull("[:block/uid]", [":node/title", title])?.[":block/uid"];
          if (create && !uid) await api.data.page.create({ page: { title } });
          if (!create && uid) await api.data.page.delete({ page: { uid } });
        }
        return true;
      },
      [titles, create],
    );
  const layout = () =>
    page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const tree = document.querySelector(".nst-sidebar .nst-tree");
      const active = tree.querySelector(".nst-row--active").getBoundingClientRect();
      return {
        titleBottom: box(".starred-pages-wrapper .title").bottom,
        hostTop: box(".nst-sidebar-host").top,
        treeTop: tree.getBoundingClientRect().top,
        treeBottom: tree.getBoundingClientRect().bottom,
        footerTop: document.querySelector(".nst-sidebar-host").nextElementSibling.getBoundingClientRect().top,
        content: tree.scrollHeight,
        visible: tree.clientHeight,
        scrollTop: tree.scrollTop,
        activeTop: active.top,
        activeBottom: active.bottom,
      };
    });
  try {
    await each(true);
    await page.evaluate((api) => window[api].refresh(), API);
    await page.waitForTimeout(800);
    let l = await layout();
    c.check("a long tree scrolls in its own area (PR #1583)", l.content > l.visible + 200 && l.visible > 150, l);
    c.check("…below the shortcuts and above the Roam logo", l.hostTop >= l.titleBottom && l.treeBottom <= l.footerTop + 1, l);
    if (mediaDir) await H.lightAndDark(page, `${mediaDir}/e2e-long-tree`);
    const r = await page.evaluate(() => {
      const b = document.querySelector(".nst-sidebar .nst-tree").getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    });
    await page.mouse.move(r[0], r[1]);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(500);
    l = await layout();
    c.check("the mouse wheel scrolls it", l.scrollTop > 100, l);
    await page.evaluate(() => {
      const tree = document.querySelector(".nst-sidebar .nst-tree");
      tree.scrollTop = 0;
      tree.focus({ preventScroll: true });
    });
    for (let i = 0; i < 25; i++) await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(400);
    l = await layout();
    c.check("arrow keys keep the selected row in view", l.scrollTop > 0 && l.activeTop >= l.treeTop - 1 && l.activeBottom <= l.treeBottom + 1, l);
    await page.click(".nst-sidebar input", { label: "filter the tree" });
    await page.keyboard.type("Scroll 0");
    await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector(".nst-sidebar .nst-tree").focus({ preventScroll: true }));
    const row = () => page.evaluate(() => document.querySelector(".nst-sidebar .nst-row--active .nst-name")?.textContent ?? null);
    const last = await row();
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(200);
    const above = await row();
    c.check("the arrow keys work after filtering to a shorter list (PR #1583)", last !== null && above !== null && last !== above, { last, above });
    await page.click(".nst-sidebar input", { label: "clear the filter" });
    await page.evaluate(() => document.querySelector(".nst-sidebar input").select());
    await page.keyboard.press("Backspace");
    await page.waitForTimeout(300);
  } finally {
    await each(false);
    await page.evaluate((api) => window[api].refresh(), API);
    await page.waitForTimeout(500);
  }
}
