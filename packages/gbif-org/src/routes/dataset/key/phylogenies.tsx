// based on https://github.com/veg/phylotree.js/issues/437, but that didn't work for me. So I now add the crazy append myself
import { Phylogeny } from '@/components/phylogeny';
import { DatasetPhylogenyTree } from '@/components/phylogenyTree';
import { ArticleContainer } from '@/routes/resource/key/components/articleContainer';
import { ArticleTextContainer } from '@/routes/resource/key/components/articleTextContainer';
import { useEffect, useState } from 'react';
import { useDatasetKeyContext } from './datasetKey';
import EmptyTab from '@/components/EmptyTab';

export const DatasetKeyPhylo = () => {
  const { showPhylogenyTab, phylogenyFiles, datasetKey } = useDatasetKeyContext();
  // trees from the phylogeny API; for now only the first tree of the first file
  if (phylogenyFiles && phylogenyFiles.length > 0) {
    return (
      <ArticleContainer className="g-bg-slate-100 g-pt-4">
        <ArticleTextContainer className="g-max-w-screen-xl">
          <DatasetPhylogenyTree datasetKey={datasetKey} file={phylogenyFiles[0]} />
        </ArticleTextContainer>
      </ArticleContainer>
    );
  }
  if (showPhylogenyTab) return <PhylogeniesTab />;
  return <EmptyTab />;
};

type Phylogeny = {
  phyloTreeFileName: string;
  phyloTreeTipLabel: string;
};

const PhylogeniesTab = () => {
  const [phylogenies, setPhylogenies] = useState<Phylogeny[]>([]);
  const { datasetKey, dynamicProperties } = useDatasetKeyContext();

  useEffect(() => {
    if (dynamicProperties && datasetKey) {
      try {
        const parsedDynamicProperties = JSON.parse(dynamicProperties);
        if (parsedDynamicProperties?.phylogenies?.[0]?.phyloTreeFileName) {
          setPhylogenies(parsedDynamicProperties?.phylogenies);
        }
      } catch (error) {
        /* empty */
      }
    }
  }, [datasetKey, dynamicProperties]);

  return (
    <ArticleContainer className="g-bg-slate-100 g-pt-4">
      <ArticleTextContainer className="g-max-w-screen-xl">
        {phylogenies.map((p) => (
          <Phylogeny
            key={p.phyloTreeFileName}
            datasetKey={datasetKey}
            phyloTreeFileName={p.phyloTreeFileName}
            phyloTreeTipLabel={p.phyloTreeTipLabel}
          />
        ))}
      </ArticleTextContainer>
    </ArticleContainer>
  );
};
