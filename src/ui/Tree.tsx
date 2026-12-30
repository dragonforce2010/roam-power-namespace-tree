import { Button, Classes, Dialog, InputGroup } from "@blueprintjs/core";
import React from "react";
import type { NsController } from "../controller";
import { fill } from "../core/i18n";
import type { Strings } from "../strings";
import { childTitle, filterTree, findNode, visibleRows, type NsNode } from "../tree";

export function useController(controller: NsController): number {
  const [version, setVersion] = React.useState(0);
  React.useEffect(() => {
    const update = () => setVersion((v) => v + 1);
    const stop = controller.subscribe(update);
    update(); // the pages may have been read between the render and this effect
    return stop;
  }, [controller]);
  return version;
}

export function TreeRows({ controller, nodes, t, forceOpen = false }: { controller: NsController; nodes: NsNode[]; t: Strings; forceOpen?: boolean }) {
  const [selected, setActive] = React.useState(0);
  const expanded = forceOpen ? new Set(collectPaths(nodes)) : controller.expanded;
  const rows = visibleRows(nodes, expanded);
  const active = Math.max(0, Math.min(selected, rows.length - 1)); // the list may have become shorter
  const list = React.useRef<HTMLUListElement>(null);
  const byKey = React.useRef(false);
  React.useEffect(() => {
    // Follow the arrow keys when the active row leaves the scroll area; a click never scrolls.
    if (byKey.current) list.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
    byKey.current = false;
  }, [active]);
  const onKey = (event: React.KeyboardEvent) => {
    const row = rows[active];
    if (!row) return;
    byKey.current = event.key.startsWith("Arrow");
    if (event.key === "ArrowDown") setActive(Math.min(active + 1, rows.length - 1));
    else if (event.key === "ArrowUp") setActive(Math.max(active - 1, 0));
    else if (event.key === "ArrowRight") {
      if (row.node.children.length && !expanded.has(row.node.path)) controller.toggle(row.node.path, true);
      else if (row.node.children.length) setActive(active + 1);
    } else if (event.key === "ArrowLeft") {
      if (expanded.has(row.node.path)) controller.toggle(row.node.path, false);
      else {
        const parent = rows.slice(0, active).reverse().find((r) => r.depth < row.depth);
        if (parent) setActive(rows.indexOf(parent));
      }
    } else if (event.key === "Enter") controller.open(row.node, event.shiftKey);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <ul ref={list} className="nst-tree" role="tree" tabIndex={0} onKeyDown={onKey}>
      {rows.map(({ node, depth }, index) => {
        const open = expanded.has(node.path);
        return (
          <li key={node.path} role="treeitem" aria-level={depth + 1} aria-expanded={node.children.length ? open : undefined} aria-selected={index === active} className={`nst-row${index === active ? " nst-row--active" : ""}`} style={{ paddingLeft: 4 + depth * 14 }}>
            <button type="button" className="nst-caret" tabIndex={-1} aria-hidden="true" style={{ visibility: node.children.length ? "visible" : "hidden" }} onClick={() => controller.toggle(node.path)}>
              {open ? "▾" : "▸"}
            </button>
            <button
              type="button"
              tabIndex={-1}
              className={`nst-name${node.uid ? "" : " nst-name--virtual"}`}
              title={node.uid ? `${node.path} — ${t.openSidebar}` : t.virtual}
              onClick={(event) => {
                setActive(index);
                controller.open(node, event.shiftKey);
              }}
            >
              {node.name}
            </button>
            {node.count > 0 && <span className="nst-count">{node.count}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function collectPaths(nodes: NsNode[]): string[] {
  return nodes.flatMap((n) => [n.path, ...collectPaths(n.children)]);
}

export function SidebarTree({ controller, t }: { controller: NsController; t: () => Strings }) {
  useController(controller);
  const [query, setQuery] = React.useState("");
  const [collapsed, setCollapsed] = React.useState(() => controller.expanded.has("\u0000collapsed"));
  const s = t();
  const nodes = filterTree(controller.tree, query);
  return (
    <div className="nst-sidebar">
      <button
        type="button"
        className="nst-section"
        aria-expanded={!collapsed}
        onClick={() => {
          controller.toggle("\u0000collapsed", !collapsed);
          setCollapsed(!collapsed);
        }}
      >
        <span className="nst-section-caret">{collapsed ? "▸" : "▾"}</span> {s.title}
      </button>
      {!collapsed && (
        <>
          {controller.tree.length > 6 && <InputGroup small round leftIcon="filter" placeholder={s.filter} value={query} onChange={(e) => setQuery(e.target.value)} aria-label={s.filter} className="nst-filter" />}
          {!controller.loaded ? null : !controller.tree.length ? <p className="nst-muted">{s.empty}</p> : nodes.length ? <TreeRows controller={controller} nodes={nodes} t={s} forceOpen={!!query.trim()} /> : <p className="nst-muted">{s.noMatch}</p>}
        </>
      )}
    </div>
  );
}

/** Enter that confirms the text of an input method (Chinese, Japanese, …) is not a submit. */
const isSubmit = (event: React.KeyboardEvent) => event.key === "Enter" && !event.nativeEvent.isComposing;

const creationError = (s: Strings, problem: unknown) => fill(s.failed, { error: problem instanceof Error ? problem.message : String(problem) });

export function PagePanel({ controller, path, t }: { controller: NsController; path: string; t: () => Strings }) {
  useController(controller);
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const s = t();
  const node = findNode(controller.tree, path); // looked up on every render: the tree is rebuilt when pages change
  if (!node?.children.length) return null;
  const total = node.children.length;
  const create = async () => {
    if (!childTitle(path, name) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await controller.createChild(path, name);
      setName("");
    } catch (problem) {
      setError(creationError(s, problem));
    }
    setBusy(false);
  };
  return (
    <div className="nst-panel">
      <button type="button" className="nst-panel-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "▾" : "▸"} {total === 1 ? s.child : fill(s.children, { n: node.count || total })}
      </button>
      {open && (
        <div className="nst-panel-body">
          <TreeRows controller={controller} nodes={node.children} t={s} />
          <div className="nst-new">
            <InputGroup
              small
              placeholder={s.newChildPlaceholder}
              value={name}
              aria-label={s.newChild}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (isSubmit(e)) void create();
              }}
            />
            <Button small icon="plus" text={s.newChild} disabled={!childTitle(path, name) || busy} onClick={() => void create()} />
          </div>
          {error && (
            <p className="nst-dialog-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Asks for the name of a child page of `parent`; works on any page, with or without children. */
export function NewChildDialog({ controller, parent, t, close }: { controller: NsController; parent: string; t: () => Strings; close: () => void }) {
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const s = t();
  const title = childTitle(parent, name);
  const create = async () => {
    if (!title || busy) return;
    setBusy(true);
    setError(null);
    try {
      await controller.createChild(parent, name);
      close();
    } catch (problem) {
      setBusy(false);
      setError(creationError(s, problem));
    }
  };
  return (
    <Dialog isOpen onClose={close} title={fill(s.newChildTitle, { page: parent })} icon="diagram-tree" className="nst-dialog">
      <div className={Classes.DIALOG_BODY}>
        <InputGroup
          autoFocus
          placeholder={s.newChildPlaceholder}
          value={name}
          aria-label={s.newChild}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (isSubmit(e)) void create();
          }}
        />
        <p className="nst-dialog-hint">{title ? fill(s.newChildOf, { title }) : "\u00a0"}</p>
        {error && (
          <p className="nst-dialog-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={Classes.DIALOG_FOOTER}>
        <div className={Classes.DIALOG_FOOTER_ACTIONS}>
          <Button text={s.cancel} onClick={close} />
          <Button intent="primary" icon="plus" text={s.create} disabled={!title || busy} onClick={() => void create()} />
        </div>
      </div>
    </Dialog>
  );
}
