import type { Lang } from "./core/i18n";

const en = {
  title: "Namespaces",
  filter: "Filter namespaces…",
  empty: "No namespaced pages yet. Name a page like Project/Alpha to start a tree.",
  noMatch: "No match",
  children: "{n|child page|child pages}",
  child: "1 child page",
  newChild: "New child page",
  newChildPlaceholder: "Name, e.g. Retro",
  create: "Create",
  virtual: "No page yet — the path exists through its children",
  openSidebar: "Shift-click to open in the sidebar",
  settingsIntro: "A tree of namespaced pages (Project/Alpha/Specs) in the left sidebar and on parent pages.",
  sidebar: "Show the tree in the left sidebar",
  pagePanel: "Show child pages on namespace pages",
  hideRoam: "Hide Roam's own roam/* pages",
  excludes: "Hide titles matching (one regular expression per line)",
  sort: "Sort",
  alpha: "Alphabetical (pinyin for Chinese)",
  recent: "Recently edited first",
  language: "Language",
  langAuto: "Auto (browser)",
};

const zh: typeof en = {
  title: "命名空间",
  filter: "筛选命名空间…",
  empty: "还没有命名空间页面。把页面命名为 Project/Alpha 这样的形式即可生成树。",
  noMatch: "没有匹配项",
  children: "{n} 个子页面",
  child: "1 个子页面",
  newChild: "新建子页面",
  newChildPlaceholder: "名称，例如 Retro",
  create: "创建",
  virtual: "该路径还没有页面——它因子页面而存在",
  openSidebar: "Shift+点击在侧栏打开",
  settingsIntro: "在左侧栏和父页面上，以树形显示命名空间页面（Project/Alpha/Specs）。",
  sidebar: "在左侧栏显示树",
  pagePanel: "在命名空间页面上显示子页面",
  hideRoam: "隐藏 Roam 自带的 roam/* 页面",
  excludes: "隐藏匹配的标题（每行一个正则表达式）",
  sort: "排序",
  alpha: "按字母（中文按拼音）",
  recent: "最近编辑优先",
  language: "界面语言",
  langAuto: "自动（跟随浏览器）",
};

export const STRINGS: Record<Lang, typeof en> = { en, zh };
export type Strings = typeof en;
