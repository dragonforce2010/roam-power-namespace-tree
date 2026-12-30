# Changelog

## 1.0.3 — 2026-12-30

- Fixed: “Recently edited first” did not re-sort when only the edit times changed.
- The child-page panel says why a page could not be created, and keeps the name you typed.
- Fixed: the arrow keys could stop working after filtering to a shorter list.

## 1.0.2 — 2026-12-30

- Fixed: “New child page of this page” did nothing on a page without children. It now asks for the name and works on any page.
- Fixed: “Hide titles matching” was only saved with Cmd/Ctrl+Enter. It is saved when you leave the field or close the settings, and an invalid pattern is reported.
- Fixed: confirming Chinese or Japanese input with Enter could create a page from the unfinished name.
- Fixed: the child-page panel kept showing the children it was opened with.
- Pages are read in the background, at most every 5 seconds, and not at all while the tree and the panel are both off. Large graphs no longer stutter when you navigate.

## 1.0.1 — 2026-12-25

- Fixed: with many namespaces the tree covered the shortcuts and ran out of the sidebar. It now scrolls inside its own area; the shortcuts and the tree share the free space, and whichever needs less gives the rest to the other.
- Fixed: the text of the tree and of the child-page panel was almost invisible in Roam's dark mode.
- The arrow keys keep the selected row in view.

## 1.0.0 — 2026-12-01

First release.

- **Folders for Roam.** Namespaces are Roam's only page hierarchy; now you can browse them as a tree.
- **Honest structure.** Paths that exist only through their children appear as italic virtual nodes; counts show how many pages live below.
- **Fast in big graphs.** Only expanded branches render; filter keeps matches with their ancestors; arrow keys navigate.
- **On the page, too.** Parent pages get a one-line “3 child pages ▸” panel with **New child page**.
