/* eslint-env mocha */
import assert from 'assert';
import getEnumTranslation from './translations';

const realFetch = global.fetch;
const realNow = Date.now;
let now;
let calls;

// Install a fetch stub; `handler(lang)` returns the Response-like object (or a promise of one).
function stubFetch(handler) {
  calls = [];
  global.fetch = (url) => {
    const lang = url.split('/').pop().replace('.json', '');
    calls.push(lang);
    return Promise.resolve(handler(lang));
  };
}
const ok = (dict) => ({ ok: true, json: async () => dict });
const get = (language) =>
  getEnumTranslation({ enumName: 'x', value: 'A', language });
const tick = () => new Promise((r) => setImmediate(r));

describe('translations cache (stale-while-revalidate)', () => {
  beforeEach(() => {
    now = 1_000_000;
    Date.now = () => now;
  });
  afterEach(() => {
    global.fetch = realFetch;
    Date.now = realNow;
  });

  it('shares one fetch between concurrent first requests and then caches', async () => {
    stubFetch(() => ok({ 'enums.x.A': 'one' }));
    const [a, b] = await Promise.all([get('t1'), get('t1')]);
    assert.strictEqual(a, 'one');
    assert.strictEqual(b, 'one');
    await get('t1');
    assert.strictEqual(calls.length, 1);
  });

  it('serves the stale copy immediately while refreshing in the background', async () => {
    stubFetch(() => ok({ 'enums.x.A': 'old' }));
    assert.strictEqual(await get('t2'), 'old');

    // Entry goes stale; the refresh is slow and must not block callers.
    let release;
    global.fetch = () => {
      calls.push('t2');
      return new Promise((resolve) => {
        release = () => resolve(ok({ 'enums.x.A': 'new' }));
      });
    };
    now += 61_000;
    assert.strictEqual(await get('t2'), 'old'); // returned without waiting
    assert.strictEqual(await get('t2'), 'old'); // still one refresh in flight
    assert.strictEqual(calls.length, 2);

    release();
    await tick();
    assert.strictEqual(await get('t2'), 'new');
  });

  it('keeps the old dictionary and waits for the cooldown when a refresh fails', async function () {
    this.timeout(10000);
    stubFetch(() => ok({ 'enums.x.A': 'old' }));
    await get('t3');

    stubFetch(() => ({ ok: false, status: 500 }));
    now += 61_000;
    assert.strictEqual(await get('t3'), 'old');
    // let the background retries (1s + 2s backoff) finish
    await new Promise((r) => setTimeout(r, 3500));
    const afterFailure = calls.length;
    assert.strictEqual(afterFailure, 3);

    // Within the cooldown there is no new fetch and the old copy is still served.
    assert.strictEqual(await get('t3'), 'old');
    assert.strictEqual(calls.length, afterFailure);
  });
});
