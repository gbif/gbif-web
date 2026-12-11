/* eslint-env mocha */
import assert from 'assert';
import ValidationAPI from './validation.source';

const KEY = '4f0c7a40-1b2c-4d3e-8f90-0a1b2c3d4e5f';

async function requestedUrls(config) {
  const source = new ValidationAPI(config);
  source.context = {};
  const urls = [];
  source.get = (path, params) => {
    urls.push(source.requestURL(path, { params: new URLSearchParams(params) }).href);
    return Promise.resolve({});
  };
  await source.getUsersValidation({ query: { limit: 10 } });
  await source.getValidation(KEY);
  await source.getEml(KEY);
  await source.getEvaluationCategories();
  return urls;
}

describe('validation URLs', () => {
  it('defaults to apiv1/validation', async () => {
    assert.deepStrictEqual(await requestedUrls({ apiv1: 'https://api.gbif.org/v1' }), [
      'https://api.gbif.org/v1/validation?limit=10',
      `https://api.gbif.org/v1/validation/${KEY}`,
      `https://api.gbif.org/v1/validation/${KEY}/eml`,
      'https://api.gbif.org/v1/validation/enumeration/EvaluationCategory',
    ]);
  });

  it('uses apiValidator when configured', async () => {
    const urls = await requestedUrls({
      apiv1: 'https://api.gbif.org/v1',
      apiValidator: 'https://api.gbif.org/v1/orchestrator/validation',
    });
    assert.deepStrictEqual(urls, [
      'https://api.gbif.org/v1/orchestrator/validation?limit=10',
      `https://api.gbif.org/v1/orchestrator/validation/${KEY}`,
      `https://api.gbif.org/v1/orchestrator/validation/${KEY}/eml`,
      'https://api.gbif.org/v1/orchestrator/validation/enumeration/EvaluationCategory',
    ]);
  });
});
