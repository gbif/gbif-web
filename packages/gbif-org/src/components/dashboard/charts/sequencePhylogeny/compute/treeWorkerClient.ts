import type { SequenceTree } from './index';
import type { TreeWorkerRequest, TreeWorkerResponse } from './tree.worker';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * Promise wrapper around tree.worker.ts. One client = one worker = one cached distance matrix, so
 * create one per chart instance and `terminate()` it on unmount.
 *
 * Builds are "latest wins": while one build is running, only the most recent requested threshold
 * is queued, and a build superseded before it starts resolves to `null`. Dragging the collapse
 * slider therefore never piles up stale O(n³) clusterings in the worker.
 */
export class TreeWorkerClient {
  private worker: Worker;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (value: TreeWorkerResponse) => void; reject: (err: Error) => void }
  >();
  private buildRunning = false;
  private queuedBuild: {
    params: Omit<Extract<TreeWorkerRequest, { type: 'build' }>, 'type' | 'requestId'>;
    resolve: (tree: SequenceTree | null) => void;
    reject: (err: Error) => void;
  } | null = null;

  constructor() {
    this.worker = new Worker(new URL('./tree.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<TreeWorkerResponse>) => {
      const entry = this.pending.get(e.data.requestId);
      if (!entry) return;
      this.pending.delete(e.data.requestId);
      if (e.data.type === 'error') entry.reject(new Error(e.data.message));
      else entry.resolve(e.data);
    };
    this.worker.onerror = (e) => {
      const err = new Error(e.message || 'Dendrogram worker failed');
      for (const { reject } of this.pending.values()) reject(err);
      this.pending.clear();
    };
  }

  private send(msg: DistributiveOmit<TreeWorkerRequest, 'requestId'>): Promise<TreeWorkerResponse> {
    const requestId = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      this.worker.postMessage({ ...msg, requestId } as TreeWorkerRequest);
    });
  }

  /** Compute and cache the p-distance matrix for this alignment (replaces any previous one). */
  async setAlignment(aligned: Record<string, string>): Promise<void> {
    await this.send({ type: 'distance', aligned });
  }

  /** Cluster at `threshold` and build the NJ tree from the cached matrix. */
  build(params: {
    threshold: number;
    pinnedIds: string[];
    alignmentLength: number;
  }): Promise<SequenceTree | null> {
    if (!this.buildRunning) return this.runBuild(params);
    // A build is in flight: replace whatever was queued (it is now stale).
    this.queuedBuild?.resolve(null);
    return new Promise((resolve, reject) => {
      this.queuedBuild = { params, resolve, reject };
    });
  }

  private runBuild(params: {
    threshold: number;
    pinnedIds: string[];
    alignmentLength: number;
  }): Promise<SequenceTree | null> {
    this.buildRunning = true;
    return this.send({ type: 'build', ...params })
      .then((res) => (res.type === 'build' ? res.tree : null))
      .finally(() => {
        this.buildRunning = false;
        const next = this.queuedBuild;
        this.queuedBuild = null;
        if (next) this.runBuild(next.params).then(next.resolve, next.reject);
      });
  }

  terminate() {
    this.queuedBuild?.resolve(null);
    this.queuedBuild = null;
    const err = new Error('Dendrogram worker terminated');
    for (const { reject } of this.pending.values()) reject(err);
    this.pending.clear();
    this.worker.terminate();
  }
}
