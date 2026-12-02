# Roam Power Namespace Tree

**A Logseq-style tree of your namespaced pages (Project/Alpha/Specs) in the left sidebar and on every parent page — expand, filter, jump, and create child pages in one click.**

![Roam Power Namespace Tree](docs/media/hero.png)

▶ **[Watch the demo on YouTube](https://youtu.be/b312nU-oXBc)** · [All 10 Roam Power plugins in 50 seconds](https://youtu.be/i9vgICCSAX0)

[简体中文说明](README.zh-CN.md)

## Why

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

![demo](docs/media/demo.gif)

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
