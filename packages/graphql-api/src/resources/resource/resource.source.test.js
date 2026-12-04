/* eslint-env mocha */
import assert from 'assert';
import { Response } from 'node-fetch';
import { ResourceAPI } from './resource.source';

const TOKEN = 'test-preview-token';

// Builds a ResourceAPI whose HTTP layer is stubbed, recording every outgoing
// request so the tests can inspect the URL and headers that would be sent.
function createSource(config = {}) {
  const source = new ResourceAPI({ apiv1: 'https://api.gbif.org/v1', ...config });
  source.initialize({
    context: {
      userAgent: 'test',
      abortController: new AbortController(),
    },
  });
  const calls = [];
  source.httpCache.httpFetch = async (url, request) => {
    // header names are case-insensitive (Apollo lowercases the ones passed in)
    const headers = Object.fromEntries(Object.entries(request.headers).map(([k, v]) => [k.toLowerCase(), v]));
    calls.push({ url, headers });
    return new Response(JSON.stringify({ id: 'x' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  return { source, calls };
}

// The response cache is shared across instances, so every test uses its own id.
let counter = 0;
const uniqueId = () => `resource-source-test-${Date.now()}-${(counter += 1)}`;

describe('ResourceAPI.getEntryById', () => {
  it('sends the preview token as a bearer token on preview requests', async () => {
    const { source, calls } = createSource({ contentPreviewToken: TOKEN });
    const id = uniqueId();
    await source.getEntryById({ id, preview: true, locale: 'en' });

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, `https://api.gbif.org/v1/content/${id}/preview`);
    assert.strictEqual(calls[0].headers.authorization, `Bearer ${TOKEN}`);
  });

  it('does not send the preview token on published content requests', async () => {
    const { source, calls } = createSource({ contentPreviewToken: TOKEN });
    const id = uniqueId();
    await source.getEntryById({ id, preview: false, locale: 'en' });

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, `https://api.gbif.org/v1/content/${id}`);
    assert.strictEqual(calls[0].headers.authorization, undefined);
  });

  it('sends no authorization header when no preview token is configured', async () => {
    const { source, calls } = createSource();
    await source.getEntryById({ id: uniqueId(), preview: true, locale: 'en' });

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].headers.authorization, undefined);
  });
});
