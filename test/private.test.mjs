import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const demoPassword = 'Ayar-demo-1405';
const password = randomUUID();
const options = { timeout: 15_000 };

// Each fixture owns only an in-memory server or a uniquely named temporary
// database, including when a test intentionally uses the wrong startup mode.
function fixture(t) {
  const file = join(tmpdir(), `ayar-test-${randomUUID()}.sqlite`);
  const children = [];
  t.after(async () => {
    await Promise.all(children.map(stop => stop()));
    for (const suffix of ['', '-wal', '-shm']) rmSync(file + suffix, { force: true });
  });
  return async ({ mode, secret, persist = false, failure } = {}) => {
    const env = { ...process.env, AYAR_PORT: '0', AYAR_DB: persist ? file : ':memory:' };
    delete env.AYAR_MODE;
    delete env.AYAR_SUPER_PASSWORD;
    if (mode !== undefined) env.AYAR_MODE = mode;
    if (secret !== undefined) env.AYAR_SUPER_PASSWORD = secret;
    const child = spawn(process.execPath, ['server.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    const closed = once(child, 'close');
    const stop = async () => {
      if (child.exitCode === null && !child.killed) child.kill();
      await closed;
    };
    children.push(stop);
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk; });
    const ready = once(child.stdout, 'data').then(([data]) => String(data));
    const line = await Promise.race([ready, closed.then(() => '')]);
    if (failure) {
      assert.equal(line, '', 'server unexpectedly accepted an invalid startup configuration');
      assert.notEqual(child.exitCode, 0);
      assert.match(stderr, failure);
      return;
    }
    const base = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    assert.ok(base, stderr);
    async function request(path, { body, cookie, user, status = 200 } = {}) {
      const response = await fetch(`${base}/api/${path}`, {
        ...(body !== undefined ? { method: 'POST', body: JSON.stringify(body) } : {}),
        headers: {
          'Content-Type': 'application/json',
          ...(cookie ? { Cookie: cookie } : {}),
          ...(user !== undefined ? { 'X-Ayar-User': user } : {}),
        },
      });
      const data = await response.json();
      assert.equal(response.status, status, `${path}: ${data?.error ?? response.status}`);
      return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
    }
    return { request, stop };
  };
}

test('private startup requires a separate password and starts with an empty, closed simulation', options, async t => {
  const start = fixture(t);
  for (const secret of [undefined, '12345678901', demoPassword]) {
    await start({ mode: 'private', secret, failure: /AYAR_SUPER_PASSWORD/ });
  }
  await start({ mode: 'privte', failure: /AYAR_MODE/ });
  const { request } = await start({ mode: 'private', secret: password });
  assert.deepEqual((await request('config')).data, { demo: false });
  for (const username of ['super', 'admin', 'customer', 'sample']) {
    await request('login', { body: { username, password: demoPassword }, status: 401 });
  }
  const { data, cookie } = await request('login', { body: { username: 'super', password } });
  assert.equal(data.demo, false);
  assert.equal(data.user.role, 'super');
  assert.equal(data.marketOpen, false);
  for (const field of ['users', 'products', 'orders', 'ledger', 'offsets']) assert.deepEqual(data[field], []);
  const { data: product } = await request('products', { cookie, user: 'super', body: {
    name: 'طلای آزمایشی', unit: 'گرم', days: 0, buy: 10000, sell: 9500, buyOpen: true, sellOpen: true,
    buyMin: 100, buyMax: 10_000, sellMin: 100, sellMax: 10_000,
  } });
  await request('products/status', { cookie, user: 'super', body: { id: product.id, active: true } });
  const state = (await request('state', { cookie })).data;
  assert.equal(state.demo, false);
  assert.equal(state.products[0].sampleHistory, false);
  assert.equal(state.products[0].series.length, 1);
});

test('private mode and initial credentials survive restarts and databases cannot change modes', options, async t => {
  const start = fixture(t);
  const initial = await start({ mode: 'private', secret: password, persist: true });
  const { cookie } = await initial.request('login', { body: { username: 'super', password } });
  await initial.request('market', { cookie, body: { open: true } });
  await initial.stop();
  await start({ persist: true, failure: /AYAR_MODE.*AYAR_DB/ });
  const restarted = await start({ mode: 'private', persist: true });
  const { data } = await restarted.request('login', { body: { username: 'super', password } });
  assert.equal(data.marketOpen, true);
  assert.equal(data.demo, false);
});

test('demo databases cannot be opened in private mode', options, async t => {
  const start = fixture(t);
  const demo = await start({ persist: true });
  await demo.stop();
  await start({ mode: 'private', secret: password, persist: true, failure: /AYAR_MODE.*AYAR_DB/ });
});

test('stale tab writes fail, and a successful login replaces only the supplied session', options, async t => {
  const { request } = await fixture(t)();
  assert.deepEqual((await request('config')).data, { demo: true });
  const first = await request('login', { body: { username: 'customer', password: demoPassword } });
  const independent = await request('login', { body: { username: 'customer', password: demoPassword } });
  assert.equal(first.data.demo, true);
  await request('login', { cookie: first.cookie, body: { username: 'super', password: 'wrong' }, status: 401 });
  assert.equal((await request('state', { cookie: first.cookie })).data.user.role, 'customer');
  const { cookie } = await request('login', {
    cookie: first.cookie, user: 'admin', body: { username: 'super', password: demoPassword },
  });
  assert.equal((await request('state', { cookie: first.cookie })).data, null);
  assert.equal((await request('state', { cookie: independent.cookie })).data.user.role, 'customer');
  await request('market', { cookie, user: 'customer', body: { open: false }, status: 409 });
  assert.equal((await request('state', { cookie })).data.marketOpen, true);
  await request('market', { cookie, user: 'super', body: { open: false } });
  assert.equal((await request('state', { cookie })).data.marketOpen, false);
  await request('logout', { cookie, user: 'customer', body: {} });
  assert.equal((await request('state', { cookie })).data, null);
});
