import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
  parseNewick,
  parseNexus,
  parseSidecar,
  type SidecarBinding,
  type TreeModel,
} from '@canopy/io';
import { useEffect, useMemo, useState } from 'react';
import { TreeCard } from './treeCard';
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

/** The trees of the dataset's files, one at a time (a picker when there are several), each with the names GBIF interpreted for it. */
export default function DatasetPhylogenyTree({
  datasetKey,
  files,
}: {
  datasetKey: string;
  files: PhylogenyApiFile[];
}) {
  const choices = useMemo(() => phylogenyChoices(files), [files]);
  const [selected, setSelected] = useState(0);
  const choice = choices[selected] ?? choices[0];
  const { data, error } = useLoadedTree(datasetKey, choice);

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
      {error ? (
        <div className="g-text-sm g-text-slate-600">Unable to load the tree: {error.message}</div>
      ) : !data ? (
        <div
          className="g-flex g-flex-col g-items-center g-justify-center g-gap-3 g-rounded-xl g-border g-border-slate-200 g-bg-slate-50 g-text-sm g-text-slate-600"
          style={{ height: 760 }}
        >
          <Spinner className="g-h-8 g-w-8" />
          <div>
            Loading {choice.file.fileName}
            {choice.file.size ? ` (${(choice.file.size / 1e6).toFixed(1)} MB)` : ''}…
          </div>
        </div>
      ) : (
        <TreeCard
          key={`${choice.file.fileName}/${choice.tree.index}`}
          tree={data.tree}
          binding={data.binding}
        />
      )}
    </div>
  );
}
