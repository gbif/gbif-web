import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/utils/shadcn';
import { useLink } from '@/reactRouterPlugins/dynamicLink';
import {
  parseNewick,
  parseNexus,
  parseSidecar,
  type SidecarBinding,
  type TreeModel,
} from '@canopy/io';
import { TreeView, type TreeNodeEvent, type TreeViewHandle } from '@canopy/react';
import { Zoom } from '@canopy/viewer';
import '@canopy/viewer/viewer.css';
import '@canopy/viewer/gbif.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiMaximize } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import {
  phylogenyChoices,
  phylogenyTreeUrl,
  usePhylogenyApiBase,
  type PhylogenyApiFile,
  type PhylogenyChoice,
} from './phylogenyApi';

type LoadedTree = { tree: TreeModel; binding: SidecarBinding };

async function fetchText(url: string, signal: AbortSignal): Promise<string> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

/** Loads the chosen tree of a file with the CSV that maps its nodes to the GBIF taxonomy. */
function useLoadedTree(datasetKey: string, { file, tree: apiTree }: PhylogenyChoice) {
  const apiBase = usePhylogenyApiBase();
  const [state, setState] = useState<{ data?: LoadedTree; error?: Error }>({});

  useEffect(() => {
    const controller = new AbortController();
    setState({});
    const url = phylogenyTreeUrl(apiBase, datasetKey, file, apiTree);
    // the API names its own URL with http, which a page on https can not fetch
    const interpretedUrl = apiTree.interpretedUrl.replace(/^http:/, 'https:');
    Promise.all([fetchText(url, controller.signal), fetchText(interpretedUrl, controller.signal)])
      .then(([treeText, csv]) => {
        const tree = /^\s*#NEXUS/i.test(treeText)
          ? parseNexus(treeText, apiTree.index).tree
          : parseNewick(treeText);
        // the CSV's `label` column holds the tip labels as they are in the tree
        const binding = parseSidecar(csv, { idColumn: 'label' }).bind(tree);
        setState({ data: { tree, binding } });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ error });
      });
    return () => controller.abort();
  }, [apiBase, datasetKey, file, apiTree]);

  return state;
}

/** The label as the tree has it, readable: Newick writes a space as an underscore. */
const original = (label: string): string => label.replace(/_/g, ' ');

/** The trees of the dataset's files, one at a time (a picker when there are several), with the names GBIF interpreted for them. */
export default function DatasetPhylogenyTree({
  datasetKey,
  files,
}: {
  datasetKey: string;
  files: PhylogenyApiFile[];
}) {
  const choices = useMemo(() => phylogenyChoices(files), [files]);
  const [selected, setSelected] = useState(0);
  const [layout, setLayout] = useState<'rectangular' | 'radial'>('rectangular');
  const treeRef = useRef<TreeViewHandle>(null);
  // zoom buttons only: fitting the tree is a button of the header
  const [controls] = useState(() => [new Zoom()]);
  const choice = choices[selected] ?? choices[0];
  const { data, error } = useLoadedTree(datasetKey, choice);
  const navigate = useNavigate();
  const createLink = useLink();

  const tooltip = useCallback(
    (e: TreeNodeEvent) => {
      if (!data) return null;
      const name = data.binding.get(e.node, 'scientificName');
      const key = data.binding.get(e.node, 'taxonKey');
      return (
        <div className="g-text-sm">
          <div className="g-font-semibold">
            {name !== undefined ? String(name) : 'No GBIF match'}
          </div>
          {e.isTip && e.tipId && <div className="g-text-slate-500">{original(e.tipId)}</div>}
          {!e.isTip && <div className="g-text-slate-500">{e.tipCount} tips</div>}
          {key !== undefined && <div className="g-text-slate-500">Taxon key: {String(key)}</div>}
        </div>
      );
    },
    [data]
  );

  // a click on a tip that GBIF matched opens its taxon page
  const onTipClick = (e: TreeNodeEvent) => {
    const key = data?.binding.get(e.node, 'taxonKey');
    if (key === undefined) return;
    const { to } = createLink({ pageId: 'taxonKey', variables: { key: String(key) } });
    navigate(to ?? `/species/${encodeURIComponent(String(key))}`);
  };

  const isRadial = layout === 'radial';

  return (
    <div>
      <div className="g-mb-2">
        {choices.length > 1 ? (
          <Select value={String(selected)} onValueChange={(v) => setSelected(Number(v))}>
            <SelectTrigger aria-label="Tree" className="g-bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {choices.map((c, i) => (
                <SelectItem key={`${c.file.fileName}/${c.tree.index}`} value={String(i)}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <div className="g-text-sm g-text-slate-600">{choice.label}</div>
        )}
      </div>
      <div
        className="g-overflow-hidden g-rounded-xl g-border g-border-slate-200 g-bg-white g-shadow-sm"
        // the canvas takes the pane's grey as its background
        style={{ '--phylo-background': '#f8fafc' } as React.CSSProperties}
      >
        <div className="g-flex g-items-center g-justify-end g-gap-2 g-border-b g-border-slate-200 g-bg-white g-px-3 g-py-2">
          <div className="g-flex g-shrink-0 g-overflow-hidden g-rounded-lg g-border g-border-slate-200">
            <HeaderButton
              label="Rectangular"
              active={!isRadial}
              onClick={() => setLayout('rectangular')}
              className="g-border-r g-border-slate-200"
            >
              <IconRect />
            </HeaderButton>
            <HeaderButton label="Circular" active={isRadial} onClick={() => setLayout('radial')}>
              <IconCirc />
            </HeaderButton>
          </div>
          <HeaderButton
            label="Fit tree"
            disabled={!data}
            onClick={() => treeRef.current?.fit()}
            className="g-shrink-0 g-rounded-lg g-border g-border-slate-200"
          >
            <FiMaximize />
          </HeaderButton>
        </div>
        <div className="g-bg-slate-50" style={{ height: 700 }}>
          {error ? (
            <div className="g-p-4 g-text-sm g-text-slate-600">
              Unable to load the tree: {error.message}
            </div>
          ) : !data ? (
            <div className="g-flex g-h-full g-flex-col g-items-center g-justify-center g-gap-3 g-text-sm g-text-slate-600">
              <Spinner className="g-h-8 g-w-8" />
              <div>
                Loading {choice.file.fileName}
                {choice.file.size ? ` (${(choice.file.size / 1e6).toFixed(1)} MB)` : ''}…
              </div>
            </div>
          ) : (
            <TreeView
              key={`${choice.file.fileName}/${choice.tree.index}`}
              ref={treeRef}
              tree={data.tree}
              layout={layout}
              controls={controls}
              height="100%"
              options={{ formatLabel: original }}
              tooltip={tooltip}
              onTipClick={onTipClick}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function HeaderButton({
  label,
  active,
  disabled,
  onClick,
  className,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'g-flex g-h-8 g-items-center g-justify-center g-px-2.5 g-text-slate-600 g-transition-colors hover:g-bg-primary-50 hover:g-text-primary-600 disabled:g-opacity-40 disabled:g-pointer-events-none',
        active && 'g-bg-primary-500 g-text-white hover:g-bg-primary-500 hover:g-text-white',
        className
      )}
    >
      {children}
    </button>
  );
}

// The two layout icons are from canopy's explorer example (Apache-2.0).
const IconRect = () => (
  <svg width="15" height="13" viewBox="0 0 15 13" fill="none" aria-hidden="true">
    <path
      d="M1,2h1M2,2v5.5M2,4h4.3M2,7.5h8M4.8,7.9v3.3M4.8,11.3h4.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const IconCirc = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
    <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.4" />
    <path
      d="M7 7l3.9-3.9M7 7l4.5 1.5M7 7l1.5 4.5M7 7l-4.5 1.5M7 7l-3.9-3.9"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
    />
    <circle cx="7" cy="7" r="1.2" fill="currentColor" />
  </svg>
);
