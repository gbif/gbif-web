import { PhylogenySkeleton } from '@/components/phylogeny/phylogenySkeleton';
import { useLink } from '@/reactRouterPlugins/dynamicLink';
import {
  parseNewick,
  parseNexus,
  parseSidecar,
  type SidecarBinding,
  type TreeModel,
} from '@canopy/io';
import { TreeView, type TreeNodeEvent } from '@canopy/react';
import '@canopy/viewer/viewer.css';
import '@canopy/viewer/gbif.css';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { phylogenyTreeUrl, usePhylogenyApiBase, type PhylogenyApiFile } from './phylogenyApi';

type LoadedTree = { tree: TreeModel; binding: SidecarBinding };

async function fetchText(url: string, signal: AbortSignal): Promise<string> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.text();
}

/** Loads one tree of a file with the CSV that maps its nodes to the GBIF taxonomy. */
function useLoadedTree(datasetKey: string, file: PhylogenyApiFile) {
  const apiBase = usePhylogenyApiBase();
  const [state, setState] = useState<{ data?: LoadedTree; error?: Error }>({});
  const apiTree = file.trees[0];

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

/** The first tree of a file of the dataset, with the names GBIF interpreted for it. */
export default function DatasetPhylogenyTree({
  datasetKey,
  file,
}: {
  datasetKey: string;
  file: PhylogenyApiFile;
}) {
  const { data, error } = useLoadedTree(datasetKey, file);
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

  if (error)
    return <div className="g-text-slate-600">Unable to load the tree: {error.message}</div>;
  if (!data) return <PhylogenySkeleton />;

  return (
    <div>
      <div className="g-mb-2 g-text-sm g-text-slate-600">
        {file.fileName}
        {data.tree.tipCount ? ` · ${data.tree.tipCount.toLocaleString()} tips` : ''}
      </div>
      <TreeView
        tree={data.tree}
        height={700}
        className="g-bg-white g-rounded g-border g-border-slate-200"
        options={{ formatLabel: original }}
        tooltip={tooltip}
        onTipClick={onTipClick}
      />
    </div>
  );
}
