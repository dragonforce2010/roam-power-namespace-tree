# Roam Power Namespace Tree

**Folders for Roam, finally. Pages named Project/Alpha/Specs become a tree in your left sidebar: expand it, filter it, jump around, add a child page.**

![Roam Power Namespace Tree](https://raw.githubusercontent.com/dragonforce2010/roam-power-namespace-tree/main/docs/media/market.gif)

- 🌳 **Nothing to set up.** If your page names have slashes, you already have a tree.
- 🔎 **Type to filter,** arrow keys to move.
- ➕ **Add a child page** right from its parent.

▶ **[Watch the demo on YouTube](https://youtu.be/b312nU-oXBc)** · [All 10 Roam Power plugins in 50 seconds](https://youtu.be/i9vgICCSAX0)

[简体中文说明](https://github.com/dragonforce2010/roam-power-namespace-tree/blob/main/README.zh-CN.md)

## The details

- **Folders for Roam.** Namespaces are Roam's only page hierarchy; now you can browse them as a tree.
- **Honest structure.** Paths that exist only through their children appear as italic virtual nodes; counts show how many pages live below.
- **Fast in big graphs.** Only expanded branches render; filter keeps matches with their ancestors; arrow keys navigate.
- **On the page, too.** Parent pages get a one-line “3 child pages ▸” panel with **New child page**.

## Install

1. In Roam, open **Roam Depot** from the left sidebar.
2. Search for **Roam Power Namespace Tree** and click **Install**.
3. Settings live under **Settings → Roam Power Namespace Tree**.

## Using it

1. Open the left sidebar: **Namespaces** sits below your shortcuts.
2. Click to open (Shift-click: sidebar), ▸ to expand, type to filter.
3. On a parent page, expand the child-page panel and add a child.

![Roam Power Namespace Tree](https://raw.githubusercontent.com/dragonforce2010/roam-power-namespace-tree/main/docs/media/hero.png)

## Commands

- Namespace Tree: Refresh
- Namespace Tree: New child page of this page

## Settings

- Tree in the left sidebar
- Child pages on namespace pages
- Hide roam/* pages
- Hide titles matching regular expressions
- Sort: alphabetical (pinyin) / recently edited
- Language

## Privacy and data

Read-only, except creating a child page when you ask for it.

## Known limitations

- Titles like `1/2` or `11/30/2026` and URLs are not treated as namespaces.

## Quality

Built with Roam's own React and Blueprint (no bundled UI framework), English and 简体中文 interface, light and dark themes. Everything it adds is removed when you disable it. Tested with unit tests and an end-to-end suite in a real Roam graph.

## License

MIT © 2026 Michael Zhang (dragonforce2010)
