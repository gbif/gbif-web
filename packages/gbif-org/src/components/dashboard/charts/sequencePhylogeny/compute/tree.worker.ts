/// <reference lib="webworker" />
// Runs the CPU-heavy parts of the dendrogram off the main thread: the p-distance matrix (O(n²·L))
// and the threshold clustering + NJ tree build (up to O(n³) in the clustering). The distance matrix
// is kept here between messages, so a collapse-slider move only sends a threshold, never the matrix.
import { buildTreeFromDistance, type SequenceTree } from './index';
import { pDistanceMatrix, type DistanceResult } from './pDistance';

export type TreeWorkerRequest =
  | { type: 'distance'; requestId: number; aligned: Record<string, string> }
  | {
      type: 'build';
      requestId: number;
      threshold: number;
      pinnedIds: string[];
      alignmentLength: number;
    };

export type TreeWorkerResponse =
  | { type: 'distance'; requestId: number }
  | { type: 'build'; requestId: number; tree: SequenceTree }
  | { type: 'error'; requestId: number; message: string };

let fullDist: DistanceResult | null = null;

const post = (msg: TreeWorkerResponse) => self.postMessage(msg);

self.onmessage = (e: MessageEvent<TreeWorkerRequest>) => {
  const msg = e.data;
  try {
    if (msg.type === 'distance') {
      fullDist = pDistanceMatrix(msg.aligned);
      post({ type: 'distance', requestId: msg.requestId });
    } else if (msg.type === 'build') {
      if (!fullDist) throw new Error('No distance matrix computed yet');
      const tree = buildTreeFromDistance(
        fullDist,
        msg.threshold,
        msg.pinnedIds.length > 0 ? new Set(msg.pinnedIds) : undefined,
        msg.alignmentLength
      );
      post({ type: 'build', requestId: msg.requestId, tree });
    }
  } catch (err) {
    post({
      type: 'error',
      requestId: msg.requestId,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
