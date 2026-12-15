/* eslint-env mocha */
import assert from 'assert';
import http from 'http';
import DirectoryPersonAPI from './directoryPerson.source';

async function withServer(handler, run) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const api = new DirectoryPersonAPI({
    apiv1: `http://127.0.0.1:${server.address().port}/v1`,
    appKey: 'k',
    appSecret: 's',
  });
  api.initialize({ context: { userAgent: 'x' } });
  try {
    await run(api);
  } finally {
    server.close();
  }
}

describe('DirectoryPersonAPI upstream load', function () {
  this.timeout(20000);

  it('limits how many person requests of one GraphQL request run at once (directory pool: 10)', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    await withServer(
      (req, res) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        setTimeout(() => {
          inFlight -= 1;
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ id: 1, firstName: 'Ada' }));
        }, 30);
      },
      async (api) => {
        // a list resolves all its persons at the same time
        const people = await Promise.all(Array.from({ length: 60 }, (_, i) => api.getVolunteerByKey({ key: i + 1 })));
        assert.strictEqual(people.length, 60);
      },
    );
    assert.ok(maxInFlight <= 10, `max in flight was ${maxInFlight}`);
  });

  it('retries a transient 503 from the directory once', async () => {
    let calls = 0;
    await withServer(
      (req, res) => {
        calls += 1;
        if (calls === 1) {
          res.writeHead(503, { 'content-type': 'text/plain' });
          res.end('Backend fetch failed');
          return;
        }
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ id: 1, firstName: 'Ada' }));
      },
      async (api) => {
        const person = await api.getVolunteerByKey({ key: 1 });
        assert.strictEqual(person.firstName, 'Ada');
      },
    );
    assert.strictEqual(calls, 2);
  });

  it('lets shared calls, like the cached allowlist, ignore the abort of one client', async () => {
    await withServer(
      (req, res) => {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ results: [] }));
      },
      async (api) => {
        const controller = new AbortController();
        api.initialize({ context: { userAgent: 'x', abortController: controller } });
        controller.abort();
        // a request of that client is cancelled...
        await assert.rejects(api.searchPeopleByRole({ query: { role: 'TRANSLATOR' } }));
        // ...but a load that other requests share is not
        const shared = await api.searchPeopleByRole({ query: { role: 'TRANSLATOR' }, shared: true });
        assert.deepStrictEqual(shared.results, []);
      },
    );
  });

  it('does not retry a 404', async () => {
    let calls = 0;
    await withServer(
      (req, res) => {
        calls += 1;
        res.writeHead(404, { 'content-type': 'application/json' });
        res.end('{}');
      },
      async (api) => {
        await assert.rejects(api.getVolunteerByKey({ key: 1 }), /404/);
      },
    );
    assert.strictEqual(calls, 1);
  });
});
