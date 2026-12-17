import type { TreeModel } from '@canopy/io';
import type { TreeViewHandle } from '@canopy/react';
import {
  createSearchIndex,
  InMemorySource,
  internalName,
  type CladeLabelFn,
  type SearchIndex,
} from '@canopy/viewer';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';

/** The name of a clade is its label without the support. */
const cladeLabel: CladeLabelFn = (node, t) => internalName(t.labels[t.toLocal(node)] ?? '');

/**
 * Text search over the tips and the named clades of the tree shown (the viewer's search index: case-insensitive, a run of underscores
 * and spaces is one separator). The matches are highlighted, the current one is ringed and centred (a clade is zoomed to).
 */
export function useTreeSearch(shown: TreeModel, treeRef: RefObject<TreeViewHandle | null>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [matchIdx, setMatchIdx] = useState(0);
  const index = useRef<{ of: TreeModel; index: SearchIndex } | null>(null); // built when the first query is typed on this tree

  const { matches, highlighted } = useMemo(() => {
    if (!query.trim()) return { matches: [] as number[], highlighted: [] as number[] };
    if (index.current?.of !== shown) {
      const snap = new InMemorySource(shown).snapshot();
      index.current = {
        of: shown,
        index: createSearchIndex(snap, { formatLabel: (s) => s, cladeLabel }),
      };
    }
    const hits = index.current.index.find(query).hits.map((h) => h.node);
    const { childCount, leafStart, leafEnd, tipRank } = shown;
    const hl = new Uint8Array(shown.tipCount);
    for (const n of hits) {
      if (childCount[n] === 0) hl[tipRank[n]] = 1;
      else hl.fill(1, leafStart[n], leafEnd[n]);
    }
    const ids: number[] = [];
    for (let r = 0; r < hl.length; r++) if (hl[r]) ids.push(shown.tipNode[r]);
    return { matches: hits, highlighted: ids };
  }, [query, shown]);

  const currentIdx = matches.length
    ? ((matchIdx % matches.length) + matches.length) % matches.length
    : -1;
  const current = currentIdx >= 0 ? matches[currentIdx] : null;
  const currentIsClade = current !== null && shown.childCount[current] > 0;
  const [seq, setSeq] = useState(0);
  useEffect(() => setSeq((s) => s + 1), [current]);
  useEffect(() => {
    if (current !== null && currentIsClade) treeRef.current?.renderer()?.zoomToNode(current, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq]);

  const close = () => {
    setOpen(false);
    setQuery('');
    setMatchIdx(0);
  };

  return {
    open,
    setOpen,
    close,
    query,
    setQuery: (q: string) => {
      setQuery(q);
      setMatchIdx(0);
    },
    matchCount: matches.length,
    currentIdx,
    next: () => setMatchIdx((i) => i + 1),
    previous: () => setMatchIdx((i) => i - 1),
    highlighted,
    marked: useMemo(() => (current === null ? [] : [current]), [current]),
    focus: current !== null && !currentIsClade ? { tipId: current, seq } : null,
  };
}
