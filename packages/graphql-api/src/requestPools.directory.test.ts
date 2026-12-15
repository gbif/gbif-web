import assert from 'assert';
import { getPoolQueue, getPoolSettings, getPoolStats, poolPerRequestConcurrency } from './requestPools';

describe('directory pool defaults', () => {
  it('has its own throttle: 20 in flight overall, 10 per GraphQL request, 500 waiting', () => {
    const settings = getPoolSettings().directory;
    assert.strictEqual(settings.concurrency, 20);
    assert.strictEqual(settings.perRequestConcurrency, 10);
    assert.strictEqual(settings.maxQueueDepth, 500);
    // the live queue uses the cap, not only the reported setting
    assert.strictEqual(getPoolQueue('directory').concurrency, 20);
  });

  it('leaves the other pools as they were', () => {
    assert.strictEqual(poolPerRequestConcurrency('taxon'), 10);
    assert.strictEqual(getPoolSettings().default.concurrency, -1);
  });

  it('is a known pool, so it shows up in /health', () => {
    assert.ok('directory' in getPoolStats());
  });
});
