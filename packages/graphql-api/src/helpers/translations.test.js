/* eslint-env mocha */
import assert from 'assert';
import getEnumTranslation from './translations';

const realFetch = global.fetch;
const realSetInterval = global.setInterval;
let calls;
let timers;

// Stub fetch; `handler(lang)` returns a Response-like object (or a promise of one).
function stubFetch(handler) {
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
// Fire every registered refresh timer once.
const fireTimers = () => timers.forEach((fn) => fn());

describe('translations cache (background refresh)', () => {
  beforeEach(() => {
    calls = [];
    timers = [];
    global.setInterval = (fn) => {
      timers.push(fn);
      return { unref() {} };
    };
  });
  afterEach(() => {
    global.fetch = realFetch;
    global.setInterval = realSetInterval;
  });

  it('shares one fetch between concurrent first requests and then caches', async () => {
    stubFetch(() => ok({ 'enums.x.A': 'one' }));
    const [a, b] = await Promise.all([get('t1'), get('t1')]);
    assert.strictEqual(a, 'one');
    assert.strictEqual(b, 'one');
    await get('t1');
    assert.strictEqual(calls.length, 1);
  });

  it('serves the old copy while a slow refresh is running, then the new one', async () => {
    stubFetch(() => ok({ 'enums.x.A': 'old' }));
    assert.strictEqual(await get('t2'), 'old');

    let release;
    global.fetch = () => {
      calls.push('t2');
      return new Promise((resolve) => {
        release = () => resolve(ok({ 'enums.x.A': 'new' }));
      });
    };
    fireTimers();
    fireTimers(); // a second tick while one refresh is in flight does not start another
    assert.strictEqual(await get('t2'), 'old'); // not blocked by the refresh
    assert.strictEqual(calls.length, 2);

    release();
    await tick();
    assert.strictEqual(await get('t2'), 'new');
  });

  it('keeps the old copy when a refresh fails, and recovers on a later tick', async function () {
    this.timeout(10000);
    stubFetch(() => ok({ 'enums.x.A': 'old' }));
    await get('t3');

    stubFetch(() => ({ ok: false, status: 500 }));
    fireTimers();
    await new Promise((r) => setTimeout(r, 3500)); // retries back off 1s + 2s
    assert.strictEqual(await get('t3'), 'old');

    stubFetch(() => ok({ 'enums.x.A': 'new' }));
    fireTimers();
    await tick();
    assert.strictEqual(await get('t3'), 'new');
  });

  it('does not refetch on every request after a failed first load', async function () {
    this.timeout(10000);
    stubFetch(() => ({ ok: false, status: 500 }));
    assert.strictEqual(await get('t4'), null);
    const afterFirst = calls.length;
    assert.strictEqual(afterFirst, 3);
    assert.strictEqual(await get('t4'), null);
    assert.strictEqual(calls.length, afterFirst); // only the timer retries

    stubFetch(() => ok({ 'enums.x.A': 'ok' }));
    fireTimers();
    await tick();
    assert.strictEqual(await get('t4'), 'ok');
  });
});
