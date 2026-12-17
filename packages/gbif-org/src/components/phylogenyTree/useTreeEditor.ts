import { TreeModel } from '@canopy/io';
import type { CladeProp } from '@canopy/react';
import * as ops from '@canopy/tree-ops';
import { useMemo, useState } from 'react';

// The state behind the tree card, after the explorer example of canopy: the tree as edited (every edit is a tree-ops function that
// returns a new tree), the clades coloured and collapsed, and the clade shown alone (focus). Nothing here draws.

/** Rows of the overview that `Collapse to N clades` makes of the clade shown. */
export const OVERVIEW_ROWS = 50;
/** Rows of a collapsed clade that opens in place. */
export const EXPAND_ROWS = 20;

export function useTreeEditor(published: TreeModel, flash: (message: string) => void) {
  const [tree, setTree] = useState(published);
  // node of the tree as it is now -> node of the tree as published, which the sidecar (GBIF's matches) is bound to; null: the same
  const [origin, setOrigin] = useState<Int32Array | null>(null);
  const [clades, setClades] = useState<CladeProp[]>([]);
  const [collapsed, setCollapsed] = useState<number[]>([]); // ids of `tree`
  const [focus, setFocus] = useState<ops.Focus>(ops.NO_FOCUS);

  // What is shown: `tree`, or the clade shown alone, which makes a tree of its own with other node ids. toView maps a node of `tree` to
  // the shown one (-1: not shown) and toTree the other way.
  const view = useMemo(() => {
    const r = ops.showFocus(tree, focus);
    if (!r.changed) return null;
    const shown = new TreeModel(r.tree);
    return { tree: shown, toView: r.map, toTree: ops.invertMap(r.map, shown.nodeCount) };
  }, [tree, focus]);
  const shown = view?.tree ?? tree;

  /** A node of the shown tree -> the node of `tree` an action works on, -1 for an id the tree does not have. */
  const toTree = (k: number) => {
    const v = view ? view.toTree[k] : k;
    return v === undefined || v < 0 || v >= tree.nodeCount ? -1 : v;
  };
  /** A node of `tree` -> the node of the tree as published (what the sidecar knows), -1 for one an edit made. */
  const toPublished = (v: number) => (origin ? (origin[v] ?? -1) : v);

  const shownClades = useMemo(
    () =>
      view
        ? clades.flatMap((c) => {
            const k = view.toView[c.node];
            return k >= 0 ? [{ ...c, node: k }] : [];
          })
        : clades,
    [view, clades]
  );
  const collapsedIds = useMemo(
    () =>
      (view ? collapsed.map((v) => view.toView[v]) : collapsed).filter(
        (k) => k > 0 && k < shown.nodeCount
      ),
    [collapsed, view, shown]
  );

  const edited = tree !== published;

  const apply = (op: (t: TreeModel) => ops.OpResult, what: string) => {
    let r: ops.OpResult;
    try {
      r = op(tree);
    } catch (err) {
      return flash(`${what}: ${(err as Error).message}`);
    }
    if (!r.changed) return flash(`${what}: nothing to change`);
    const next = new TreeModel(r.tree);
    const inverse = ops.invertMap(r.map, next.nodeCount);
    setOrigin(Int32Array.from(inverse, (o) => (o >= 0 ? (origin ? origin[o] : o) : -1)));
    const followed = ops.followClades(
      tree,
      next,
      r.map,
      clades.map((c) => c.node)
    );
    const keptClades = clades.flatMap((c, i) =>
      followed[i].node >= 0 ? [{ ...c, node: followed[i].node }] : []
    );
    if (keptClades.length < clades.length)
      flash(
        `${clades.length - keptClades.length} colour(s) removed: their tips are no longer one clade`
      );
    setClades(keptClades);
    setCollapsed(
      ops
        .followClades(tree, next, r.map, collapsed)
        .map((f) => f.node)
        .filter((m) => m > 0 && next.childCount[m] > 0)
    );
    setFocus(ops.NO_FOCUS); // a clade shown alone does not survive an edit of the tree around it
    setTree(next);
  };

  const reset = () => {
    setTree(published);
    setOrigin(null);
    setClades([]);
    setCollapsed([]);
    setFocus(ops.NO_FOCUS);
  };

  const navigate = (f: ops.Focus) => {
    setFocus(f);
    const v = ops.focusedNode(f);
    flash(
      v < 0
        ? 'Showing the whole tree'
        : `Showing only a clade of ${tree.tipCountOf(v).toLocaleString('en')} tips`
    );
  };

  /** Collapse the clade shown to its largest clades (about OVERVIEW_ROWS rows). */
  const overview = () => {
    const root = Math.max(0, ops.focusedNode(focus));
    const next = ops.mergeAutoCollapse(tree, collapsed, { root, maxRows: OVERVIEW_ROWS });
    // the clade shown alone stays collapsed in the view around it, so that Back to root returns to that view
    if (root > 0 && collapsed.includes(root)) {
      next.push(root);
      next.sort((a, b) => a - b);
    }
    setCollapsed(next);
  };
  /** Open the collapsed clade `v` of `tree` with an overview of about EXPAND_ROWS rows inside. */
  const expandInPlace = (v: number) =>
    setCollapsed((cs) => ops.mergeAutoCollapse(tree, cs, { root: v, maxRows: EXPAND_ROWS }));
  /** Show only the collapsed clade `v`, with its overview inside; it stays collapsed in the view around it. */
  const jumpInto = (v: number) => {
    setCollapsed((cs) =>
      [...ops.mergeAutoCollapse(tree, cs, { root: v, maxRows: OVERVIEW_ROWS }), v].sort(
        (a, b) => a - b
      )
    );
    navigate(ops.focusOn(tree, focus, v));
  };

  return {
    tree,
    shown,
    focus,
    clades,
    setClades,
    collapsed,
    setCollapsed,
    shownClades,
    collapsedIds,
    toTree,
    toPublished,
    edited,
    apply,
    reset,
    navigate,
    overview,
    expandInPlace,
    jumpInto,
  };
}
