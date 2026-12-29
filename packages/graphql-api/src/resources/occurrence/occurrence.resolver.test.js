/* eslint-env mocha */
import assert from 'assert';
import { parse } from 'graphql';
import resolver from './occurrence.resolver';
import OccurrenceAPI from './occurrence.source';

describe('OccurrenceSearchResult.documents', () => {
  async function run(selection, args = {}) {
    const occurrenceAPI = new OccurrenceAPI({});
    occurrenceAPI.initialize({ context: { abortController: new AbortController() } });
    occurrenceAPI.get = async (_, { body }) => ({ documents: JSON.parse(body) });
    const { selections: fieldNodes } = parse(`{ ${selection} }`).definitions[0].selectionSet;
    return resolver.OccurrenceSearchResult.documents(
      { _q: 'oak' },
      args,
      { dataSources: { occurrenceAPI } },
      { fieldNodes },
    );
  }

  it('asks for no records when only the total is selected', async () => {
    const query = await run('documents { total }');
    assert.strictEqual(query.q, 'oak');
    assert.strictEqual(query.size, 0);
    assert.strictEqual((await run('documents { count: total }', { size: 10 })).size, 0);
  });

  [
    'documents { total size }',
    'documents { total: size }',
    'documents { total } documents { results { key } }',
    'documents { total ...Page }',
    'documents { total ... on OccurrenceDocuments { results { key } } }',
  ].forEach((selection) => {
    it(`preserves the page for ${selection}`, async () => {
      assert.strictEqual((await run(selection, { size: 10 })).size, 10);
    });
  });

  it('still validates the requested page before dropping unused records', async () => {
    await assert.rejects(run('documents { total }', { from: 6000, size: 1 }), /maximum allowed size/);
  });
});
