import { Card } from '@/components/ui/largeCard';
import { useLink } from '@/reactRouterPlugins/dynamicLink';
import { splitInternalLabel, type SidecarBinding, type TreeModel } from '@canopy/io';
import { TreeView, type TreeNodeEvent, type TreeViewHandle } from '@canopy/react';
import * as ops from '@canopy/tree-ops';
import { defaultControls } from '@canopy/viewer';
import '@canopy/viewer/gbif.css';
import '@canopy/viewer/viewer.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { NodeMenu, type NodeMenuEntry, type NodeMenuState } from './nodeMenu';
import {
  BoxedButton,
  ClickActionSelect,
  FitIcon,
  LayoutToggle,
  MoreMenu,
  NavigateButtons,
  SearchBox,
  SearchButton,
  type ClickAction,
} from './treeToolbar';
import { OVERVIEW_ROWS, useTreeEditor } from './useTreeEditor';
import { useTreeSearch } from './useTreeSearch';

/** The issues GBIF met matching a name to the taxonomy (the CSV's matchIssues, e.g. TAXON_MATCH_HIGHERRANK), as readable words. */
const matchIssues = (value: unknown): string[] =>
  String(value ?? '')
    .split(/[;,|]/)
    .map((i) => i.trim())
    .filter(Boolean)
    .map((i) => i.toLowerCase().replace(/_/g, ' '));

/** The label as the tree has it, readable: Newick writes a space as an underscore. */
const original = (label: string): string => label.replace(/_/g, ' ');

const TRUNCATE_AT = 30; // names longer than 30 characters become 28 plus an ellipsis
const PALETTE = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#10b981',
  '#14b8a6',
  '#0ea5e9',
  '#6366f1',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
  '#92400e',
];
const COLOUR_STRIDE = 5; // the colour action steps through the palette by 5, so clades painted in a row are far apart
const PANE_HEIGHT = 700;

/**
 * A tree in a card: a header with the tools, and the tree on a grey pane. The tools and what they do are the explorer example of canopy
 * (https://github.com/MortenHofft/canopy): click actions (inspect, collapse, show only, reroot, colour), layout, fit, search and the
 * ⋮ menu, with the GBIF match of every node (`binding`, the interpreted CSV bound to the tree) in the hover box and the node menu.
 */
export function TreeCard({
  tree: published,
  binding,
}: {
  tree: TreeModel;
  binding: SidecarBinding;
}) {
  const treeRef = useRef<TreeViewHandle>(null);
  const card = useRef<HTMLDivElement>(null);
  const createLink = useLink();

  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 3200);
    return () => clearTimeout(t);
  }, [note]);

  const editor = useTreeEditor(published, setNote);
  const { tree, shown, focus } = editor;
  const search = useTreeSearch(shown, treeRef);

  const [layout, setLayout] = useState<'rectangular' | 'radial'>('rectangular');
  const [phylogram, setPhylogram] = useState(true);
  const [clickAction, setClickAction] = useState<ClickAction>('inspect');
  const [showLegend, setShowLegend] = useState(true);
  const [showOverview, setShowOverview] = useState(true);
  const [showTooltips, setShowTooltips] = useState(true);
  const [alignLabels, setAlignLabels] = useState(false);
  const [namedNodeMarkers, setNamedNodeMarkers] = useState(true);
  const [truncate, setTruncate] = useState(false);
  const [labelMode, setLabelMode] = useState<'none' | 'support' | 'length'>('none');
  const [menu, setMenu] = useState<NodeMenuState | null>(null);
  const [pick, setPick] = useState<{ node: number; x: number; y: number } | null>(null); // the node of `tree` the palette is for
  const colourStep = useRef(0);

  const hasSupport = useMemo(() => tree.support.some((v) => !Number.isNaN(v)), [tree]);
  const drawsLengths = phylogram && tree.hasLengths;
  const hasTruncatable = useMemo(
    () => published.tipLabels.some((l) => l.length > TRUNCATE_AT),
    [published]
  );

  const formatLabel = useMemo(
    () => (label: string) => {
      const n = original(label);
      return truncate && n.length > TRUNCATE_AT ? n.slice(0, TRUNCATE_AT - 2) + '…' : n;
    },
    [truncate]
  );

  const controls = useMemo(
    () =>
      defaultControls({
        fit: false, // the header has Fit
        overview: showOverview,
        legend: showLegend && {
          onClose: () => setShowLegend(false),
          actions: [{ label: 'Clear selection', onSelect: () => editor.setClades([]) }],
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showOverview, showLegend]
  );

  // ---- what GBIF matched a node of the tree to (the sidecar is bound to the tree as published)
  const match = (shownNode: number) => {
    const v = editor.toTree(shownNode);
    const p = v < 0 ? -1 : editor.toPublished(v);
    return {
      name: p < 0 ? undefined : binding.get(p, 'scientificName'),
      key: p < 0 ? undefined : binding.get(p, 'taxonKey'),
      issues: p < 0 ? [] : matchIssues(binding.get(p, 'matchIssues')),
    };
  };
  // Links come from createLink (what DynamicLink uses), so they follow the portal's own pages: a link can be a router path or a plain
  // href (a page that is custom or redirects elsewhere, as on a hosted portal), and has no `to` when the portal has no such page.
  const taxonLink = (key: string) => createLink({ pageId: 'taxonKey', variables: { key } });
  const occurrenceLink = (key: string) =>
    createLink({ pageId: 'occurrenceSearch', searchParams: { taxonKey: key } });

  // ---- clicks: with Inspect the node menu opens; any other action acts on the click at once, with no menu and no selection
  const paint = (v: number, colour: string | null) => {
    const rest = editor.clades.filter((c) => c.node !== v);
    editor.setClades(colour === null ? rest : [...rest, { node: v, colour }]);
  };
  const rootEntries = (): NodeMenuEntry[] => [
    ...(shown.tipCount > OVERVIEW_ROWS
      ? [
          {
            id: 'overview',
            label: `Collapse to ${OVERVIEW_ROWS} clades`,
            onSelect: editor.overview,
          },
        ]
      : []),
    ...(editor.collapsed.length > 0
      ? [{ id: 'expand-all', label: 'Expand all', onSelect: () => editor.setCollapsed([]) }]
      : []),
  ];

  /** What a click on this tip or clade offers (`at`: where the menu opens, for the palette of Colour…). */
  const menuEntries = (e: TreeNodeEvent, at: { x: number; y: number }): NodeMenuEntry[] => {
    const v = editor.toTree(e.node);
    if (e.run || v < 0) return [];
    if (clickAction === 'collapse')
      return e.node === 0 && !e.isTip && !e.collapsed ? rootEntries() : [];
    if (clickAction !== 'inspect') return [];
    const shownRoot = e.node === 0; // the root of what is shown: the tree's, or the clade shown alone
    const { key, issues } = match(e.node);
    const taxon: NodeMenuEntry[] = [];
    if (key !== undefined) {
      const taxonPage = taxonLink(String(key));
      const occurrencePage = occurrenceLink(String(key));
      if (taxonPage.to)
        taxon.push({ id: 'taxon', label: 'Open taxon page', chips: issues, link: taxonPage });
      if (occurrencePage.to)
        taxon.push({ id: 'occurrences', label: 'Search occurrences', link: occurrencePage });
    }
    const expand = {
      id: 'expand',
      label: 'Expand',
      onSelect: () => editor.setCollapsed((cs) => cs.filter((c) => c !== v)),
    };
    const collapse = {
      id: 'collapse',
      label: 'Collapse',
      onSelect: () => editor.setCollapsed((cs) => [...cs, v]),
    };
    const only = {
      id: 'subtree',
      label: 'Show only',
      onSelect: () => editor.navigate(ops.focusOn(tree, focus, v)),
    };
    const reroot = {
      id: 'reroot',
      label: 'Reroot here',
      onSelect: () => editor.apply((t) => ops.reroot(t, v), 'Reroot'),
    };
    const colour = {
      id: 'colour',
      label: 'Colour…',
      onSelect: () => setPick({ node: v, ...at }),
    };
    if (e.collapsed)
      return [expand, ...taxon, { ...only, onSelect: () => editor.jumpInto(v) }, colour];
    // inside a clade shown alone a reroot would split it
    const canReroot = !ops.canGoUp(focus) || shownRoot;
    if (e.isTip) return [...taxon, ...(canReroot ? [reroot] : []), colour];
    const entries: NodeMenuEntry[] = [];
    if (shownRoot && ops.canGoUp(focus)) {
      entries.push({
        id: 'up',
        label: 'Up one level',
        onSelect: () => editor.navigate(ops.focusUp(tree, focus)),
      });
      entries.push({
        id: 'root',
        label: 'Back to root',
        onSelect: () => editor.navigate(ops.NO_FOCUS),
      });
    }
    entries.push(...taxon);
    if (shownRoot) entries.push(...rootEntries());
    if (v === 0) return [...entries, colour];
    if (!shownRoot) entries.push(collapse, only);
    if (canReroot) entries.push(reroot);
    entries.push(colour);
    return entries;
  };

  const openMenu = (e: TreeNodeEvent) => {
    const r = card.current?.getBoundingClientRect();
    const at = { x: r ? e.clientX - r.left : 16, y: r ? e.clientY - r.top : 92 };
    const entries = menuEntries(e, at);
    if (!entries.length) return;
    setMenu({
      ...at,
      entries,
      title: e.isTip ? original(e.tipId ?? '') : `Clade, ${e.tipCount.toLocaleString('en')} tips`,
    });
  };

  const onToolClick = (e: TreeNodeEvent) => {
    if (clickAction === 'inspect') return openMenu(e);
    // the root of what is shown with Collapse: a menu (Collapse to 50 clades, Expand all) opens, when it has any entry
    if (
      clickAction === 'collapse' &&
      e.node === 0 &&
      !e.isTip &&
      !e.collapsed &&
      !e.run &&
      rootEntries().length > 0
    )
      return openMenu(e);
    e.preventDefault();
    if (e.run) return setNote('Zoom in: this is a run of small clades drawn as one');
    const v = editor.toTree(e.node);
    if (v < 0) return;
    switch (clickAction) {
      case 'collapse':
        if (e.collapsed) return editor.expandInPlace(v);
        if (e.isTip) return setNote('Collapse needs a clade');
        if (e.node === 0) return setNote('The root of what is shown cannot be collapsed');
        return editor.setCollapsed((cs) => [...cs, v]);
      case 'subtree':
        if (e.collapsed) return editor.jumpInto(v);
        if (e.isTip) return setNote('Show only needs a clade');
        if (e.node === 0) return setNote('This is the clade shown already');
        return editor.navigate(ops.focusOn(tree, focus, v));
      case 'reroot':
        if (e.collapsed) return setNote('Reroot needs a tip or an open clade');
        if (v === 0) return setNote('This is the root already');
        if (ops.canGoUp(focus) && e.node !== 0)
          return setNote('Back to root to reroot the whole tree');
        return editor.apply((t) => ops.reroot(t, v), 'Reroot');
      case 'colour':
        return paint(
          v,
          editor.clades.some((c) => c.node === v)
            ? null
            : PALETTE[(colourStep.current++ * COLOUR_STRIDE) % PALETTE.length]
        );
    }
  };

  // the hover box: the node as the tree has it, and as GBIF matched it
  const tooltip = (e: TreeNodeEvent) => {
    const v = editor.toTree(e.node);
    if (e.run || v < 0) return null;
    const { name, key, issues } = match(e.node);
    const own = e.isTip ? tree.labels[v] : splitInternalLabel(tree.labels[v]).name;
    return (
      <div className="g-text-sm">
        <div className="g-font-semibold">{name !== undefined ? String(name) : 'No GBIF match'}</div>
        {own && own !== String(name) && <div className="g-text-slate-500">{original(own)}</div>}
        {!e.isTip && <div className="g-text-slate-500">{e.tipCount.toLocaleString('en')} tips</div>}
        {key !== undefined && <div className="g-text-slate-500">Taxon key: {String(key)}</div>}
        {issues.length > 0 && (
          <div className="g-mt-1 g-flex g-flex-wrap g-gap-1">
            {issues.map((i) => (
              <span
                key={i}
                className="g-rounded-full g-bg-amber-100 g-px-2 g-text-xs g-text-amber-800"
              >
                {i}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      search.setOpen(true);
    } else if (e.key === 'Escape') {
      if (menu) return; // closes the menu, and nothing else
      if (pick) setPick(null);
      else if (clickAction !== 'inspect') setClickAction('inspect');
      else if (search.open) search.close();
    }
  };

  const actions = [
    {
      label: `Collapse to ${OVERVIEW_ROWS} clades`,
      hint: 'Largest clades open, the rest collapsed',
      run: editor.overview,
      shown: shown.tipCount > OVERVIEW_ROWS,
    },
    {
      label: 'Expand all',
      hint: `${editor.collapsed.length} collapsed clades open again`,
      run: () => editor.setCollapsed([]),
      shown: editor.collapsed.length > 0,
    },
    {
      label: 'Ladderize ascending',
      hint: 'Smallest clades at top',
      run: () => editor.apply((t) => ops.ladderise(t, { by: 'tips' }), 'Ladderize'),
      shown: true,
    },
    {
      label: 'Ladderize descending',
      hint: 'Largest clades at top',
      run: () =>
        editor.apply((t) => ops.ladderise(t, { by: 'tips', order: 'decreasing' }), 'Ladderize'),
      shown: true,
    },
    {
      label: 'Midpoint root',
      hint: 'Middle of the longest path',
      run: () => editor.apply(ops.midpointRoot, 'Midpoint'),
      shown: tree.hasLengths,
    },
    {
      label: 'Reset',
      hint: 'Back to the tree as published',
      run: editor.reset,
      shown: editor.edited,
    },
  ];

  return (
    <Card
      ref={card}
      onKeyDown={onKeyDown}
      className="g-relative g-overflow-hidden"
      // the canvas takes the pane's grey as its background
      style={{ '--phylo-background': '#f8fafc' } as React.CSSProperties}
    >
      <div className="g-flex g-flex-wrap g-items-center g-gap-2 g-border-b g-border-slate-200 g-bg-white g-px-3 g-py-2">
        <NavigateButtons
          canGoUp={ops.canGoUp(focus)}
          onUp={() => editor.navigate(ops.focusUp(tree, focus))}
          onRoot={() => editor.navigate(ops.NO_FOCUS)}
        />
        <ClickActionSelect
          value={clickAction}
          onChange={(a) => {
            setClickAction(a);
            setPick(null);
          }}
        />
        <div className="g-flex-1" />
        <LayoutToggle radial={layout === 'radial'} onChange={setLayout} />
        <BoxedButton label="Fit tree" onClick={() => treeRef.current?.fit()}>
          <FitIcon />
        </BoxedButton>
        <SearchButton
          active={search.open}
          onClick={() => (search.open ? search.close() : search.setOpen(true))}
        />
        <MoreMenu
          phylogram={drawsLengths}
          hasLengths={tree.hasLengths}
          hasSupport={hasSupport}
          onPhylogram={setPhylogram}
          toggles={[
            { label: 'Legend', on: showLegend, toggle: () => setShowLegend((x) => !x) },
            { label: 'Minimap', on: showOverview, toggle: () => setShowOverview((x) => !x) },
            { label: 'Tooltips', on: showTooltips, toggle: () => setShowTooltips((x) => !x) },
            {
              label: 'Align labels',
              on: alignLabels,
              toggle: () => setAlignLabels((x) => !x),
              shown: drawsLengths,
            },
            {
              label: 'Mark named nodes',
              on: namedNodeMarkers,
              toggle: () => setNamedNodeMarkers((x) => !x),
            },
            {
              label: 'Truncate names',
              on: truncate,
              toggle: () => setTruncate((x) => !x),
              shown: hasTruncatable,
            },
            {
              label: 'Show support',
              on: labelMode === 'support',
              toggle: () => setLabelMode((m) => (m === 'support' ? 'none' : 'support')),
              shown: hasSupport,
            },
            {
              label: 'Show branch length',
              on: labelMode === 'length',
              toggle: () => setLabelMode((m) => (m === 'length' ? 'none' : 'length')),
              shown: tree.hasLengths,
            },
          ]}
          actions={actions}
        />
      </div>
      <div className="g-relative g-bg-slate-50" style={{ height: PANE_HEIGHT }}>
        <TreeView
          ref={treeRef}
          tree={shown}
          layout={layout}
          branchLengths={drawsLengths}
          clades={editor.shownClades}
          collapsed={editor.collapsedIds}
          highlighted={search.highlighted}
          marked={search.marked}
          focus={search.focus}
          controls={controls}
          height="100%"
          options={{
            formatLabel,
            nodeLabels: labelMode,
            alignLabels,
            namedNodeMarkers,
            highlightStyle: 'dim',
          }}
          tooltip={showTooltips ? tooltip : false}
          onNodeClick={onToolClick}
          onTipClick={onToolClick}
        />
        {search.open && (
          <SearchBox
            query={search.query}
            onQuery={search.setQuery}
            count={search.matchCount}
            current={search.currentIdx}
            onNext={search.next}
            onPrevious={search.previous}
            onClose={search.close}
          />
        )}
        {note && (
          <div
            role="status"
            className="g-absolute g-bottom-3 g-left-1/2 g-z-10 g-max-w-[90%] -g-translate-x-1/2 g-rounded-lg g-bg-slate-800 g-px-3 g-py-2 g-text-sm g-text-white g-shadow-md"
          >
            {note}
          </div>
        )}
      </div>
      <NodeMenu
        menu={menu}
        onClose={() => setMenu(null)}
        onCloseAutoFocus={() => treeRef.current?.renderer()?.focus()}
      />
      {pick && pick.node < tree.nodeCount && (
        <div
          role="dialog"
          aria-label="Colour this clade"
          className="g-absolute g-z-20 g-rounded-lg g-border g-border-slate-200 g-bg-white g-p-3 g-shadow-lg"
          style={{
            left: Math.max(8, Math.min(pick.x, (card.current?.clientWidth ?? 1000) - 232)),
            top: Math.max(8, pick.y),
          }}
        >
          <div className="g-mb-2 g-text-xs g-text-slate-500">
            Colour this{' '}
            {tree.childCount[pick.node] === 0
              ? 'tip'
              : `clade of ${tree.tipCountOf(pick.node).toLocaleString('en')} tips`}
          </div>
          <div className="g-grid g-grid-cols-6 g-gap-2">
            {PALETTE.map((colour, k) => (
              <button
                key={colour}
                type="button"
                aria-label={colour}
                autoFocus={k === 0}
                className="g-h-6 g-w-6 g-rounded-full g-border g-border-white g-shadow hover:g-scale-110"
                style={{ background: colour }}
                onClick={() => {
                  paint(pick.node, colour);
                  setPick(null);
                }}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={!editor.clades.some((c) => c.node === pick.node)}
            className="g-mt-3 g-text-sm g-text-slate-600 hover:g-text-primary-600 disabled:g-opacity-40"
            onClick={() => {
              paint(pick.node, null);
              setPick(null);
            }}
          >
            Erase
          </button>
        </div>
      )}
    </Card>
  );
}
