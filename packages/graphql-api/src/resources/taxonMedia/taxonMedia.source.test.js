/* eslint-env mocha */
import assert from 'assert';
import TaxonMediaAPI from './taxonMedia.source';

describe('getRepresentativeImages', () => {
  async function fallback(size) {
    const sizes = [];
    const dataSources = {
      taxonAPI: { getTaxonDetails: async () => ({ results: [] }) },
      occurrenceAPI: {
        async searchOccurrenceDocuments({ query }) {
          sizes.push(query.size);
          const results = Array.from({ length: query.size ?? 20 }, (_, i) => ({
            media: [{ identifier: String(i), format: 'image/jpeg' }],
          }));
          return { results };
        },
      },
    };
    const images = await new TaxonMediaAPI({}).getRepresentativeImages({ taxon: '123', size, dataSources });
    return { images, sizes };
  }

  it('requests one iNaturalist record and only enough fallback occurrences', async () => {
    const { images, sizes } = await fallback(3);
    assert.deepStrictEqual(sizes, [1, 3]);
    assert.deepStrictEqual(
      images.map((image) => image.accessURI),
      ['0', '1', '2'],
    );
  });

  it('preserves the previous slice of the default page for unusual sizes', async () => {
    assert.strictEqual((await fallback(25)).images.length, 20);
    assert.strictEqual((await fallback(-1)).images.length, 19);
    assert.strictEqual((await fallback(null)).images.length, 0);
  });
});
