import { useConfig } from '@/config/config';
import { useEffect, useState } from 'react';

// The experimental dataset phylogeny API: a dataset lists its tree files (each with its trees);
// a tree is at <file>/<index>, and its `interpretedUrl` is a CSV with how GBIF matched every node to the taxonomy.
// Currently only available on the test API, so PUBLIC_PHYLOGENY_API_V1 can point there while PUBLIC_API_V1 does not.

export type PhylogenyApiTree = {
  index: number;
  name?: string;
  externalNodeCount: number;
  interpretedUrl: string;
};

export type PhylogenyApiFile = {
  fileName: string;
  format: string;
  size?: number;
  trees: PhylogenyApiTree[];
  isValid: boolean;
};

export type PhylogenyChoice = { file: PhylogenyApiFile; tree: PhylogenyApiTree; label: string };

/** Every tree of every file as one flat list, labelled for a picker. */
export function phylogenyChoices(files: PhylogenyApiFile[]): PhylogenyChoice[] {
  return files.flatMap((file) =>
    file.trees.map((tree) => ({
      file,
      tree,
      label: [
        file.fileName,
        file.trees.length > 1 ? `#${tree.index}` : null,
        tree.name && tree.name !== '* UNTITLED' ? tree.name : null,
        `${tree.externalNodeCount.toLocaleString('en')} tips`,
      ]
        .filter(Boolean)
        .join(' · '),
    }))
  );
}

export function usePhylogenyApiBase(): string {
  const config = useConfig();
  return import.meta.env.PUBLIC_PHYLOGENY_API_V1 || config.v1Endpoint;
}

export function phylogenyTreeUrl(
  apiBase: string,
  datasetKey: string,
  file: PhylogenyApiFile,
  tree: PhylogenyApiTree
) {
  return `${apiBase}/experimental/dataset/${datasetKey}/phylogeny/${encodeURIComponent(file.fileName)}/${tree.index}`;
}

/** The files of the dataset that hold at least one tree, or null until the answer is in. An error means no files. */
export function useDatasetPhylogenyFiles(datasetKey?: string): PhylogenyApiFile[] | null {
  const apiBase = usePhylogenyApiBase();
  const [files, setFiles] = useState<PhylogenyApiFile[] | null>(null);

  useEffect(() => {
    if (!datasetKey) return;
    const controller = new AbortController();
    setFiles(null);
    fetch(`${apiBase}/experimental/dataset/${datasetKey}/phylogeny`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: PhylogenyApiFile[]) =>
        setFiles(Array.isArray(list) ? list.filter((f) => f.isValid && f.trees?.length > 0) : [])
      )
      .catch(() => {
        if (!controller.signal.aborted) setFiles([]);
      });
    return () => controller.abort();
  }, [apiBase, datasetKey]);

  return files;
}
