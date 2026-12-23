import { Spinner } from '@/components/ui/spinner';
import { StaticRenderSuspence } from '@/components/staticRenderSuspence';
import React from 'react';

const LazyDatasetPhylogenyTree = React.lazy(() => import('./datasetPhylogenyTree'));

// The viewer draws on a canvas, so it can never render on the server. It is also a large chunk that only this tab needs.
export function DatasetPhylogenyTree(props: React.ComponentProps<typeof LazyDatasetPhylogenyTree>) {
  return (
    <StaticRenderSuspence
      fallback={
        <div className="g-flex g-justify-center g-py-16">
          <Spinner className="g-h-8 g-w-8" />
        </div>
      }
    >
      <LazyDatasetPhylogenyTree {...props} />
    </StaticRenderSuspence>
  );
}
