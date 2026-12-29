/* eslint-env mocha */
import assert from 'assert';
import { getDatasetEventCount, getDatasetEvents } from './index';

describe('dataset event aggregations', () => {
  it('only requests a document for the first occurrence of each event', async () => {
    const requests = [];
    const occurrenceAPI = {
      async searchOccurrences({ query }) {
        requests.push(query);
        return {
          aggregations: { eventCount: { value: 1 }, facet: { buckets: [{ key: 'event', doc_count: 3 }] } },
          documents: { results: [{ key: 42 }] },
        };
      },
    };
    const context = { dataSources: { occurrenceAPI } };
    const dataset = { key: 'dataset' };
    const count = await getDatasetEventCount(dataset, {}, context);
    const events = await getDatasetEvents(null, { ...dataset, limit: 10, offset: 0 }, context);
    assert.strictEqual(count, 1);
    assert.strictEqual(events.results[0].occurrenceCount, 3);
    assert.deepStrictEqual(await events.results[0].firstOccurrence, { key: 42 });
    assert.strictEqual(requests[1].metrics.facet.size, 11);
    assert.deepStrictEqual(
      requests.map((q) => q.size),
      [0, 0, 1],
    );
  });
});
