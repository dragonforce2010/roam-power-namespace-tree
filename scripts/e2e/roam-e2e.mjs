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

  await page.evaluate(() => window.roamAlphaAPI.ui.leftSidebar.close?.());
  await page.waitForTimeout(800);
  await page.evaluate(() => window.roamAlphaAPI.ui.leftSidebar.open?.());
  await page.waitForTimeout(1500);
  c.check("one tree after closing and reopening the left sidebar (AC-8)", (await page.evaluate(() => document.querySelectorAll(".nst-sidebar").length)) === 1);

  await H.teardownChecks(page, c, { slug: SLUG, prefix: PREFIX, apiName: API, expectedRoots: 2 }); // sidebar tree + page panel on Atlas
}
