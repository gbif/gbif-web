import assert from 'assert';
import { poolPerRequestConcurrency, getPoolStats } from './requestPools';

describe('directory pool defaults', () => {
  it('throttles the directory harder than the other pools', () => {
    assert.strictEqual(poolPerRequestConcurrency('directory'), 5);
    assert.strictEqual(poolPerRequestConcurrency('taxon'), 10);
  });

  it('is a known pool, so it shows up in /health', () => {
    assert.ok('directory' in getPoolStats());
  });
});
