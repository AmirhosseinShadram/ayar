import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import test from 'node:test';

test('demo keeps role boundaries, quote versions, and settlement consistent', { timeout: 15_000 }, async () => {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, AYAR_MODE: 'demo', AYAR_PORT: '0', AYAR_DB: ':memory:' }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: child.stdout });
  try {
    const [line] = await once(lines, 'line');
    const base = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
    const request = async (path, body, cookie, status = 200) => {
      const response = await fetch(`${base}${path}`, {
        ...(body !== undefined ? { method: 'POST', body: JSON.stringify(body) } : {}),
        headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      });
      const data = await response.json();
      assert.equal(response.status, status, JSON.stringify(data));
      return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
    };
    const login = (username, password = 'Ayar-demo-1405', status) => request('/api/login', { username, password }, null, status);
    const superUser = await login('super');
    const admin = await login('admin');
    const customer = await login('customer');
    assert.equal(superUser.data.user.role, 'super');
    assert.equal(admin.data.user.role, 'admin');
    assert.equal(customer.data.user.role, 'customer');
    assert.ok(customer.data.orders.every(order => order.customerId === 'customer'));
    assert.deepEqual(customer.data.users, []);
    assert.ok(!JSON.stringify(superUser.data).includes('"hash"'));

    const clientAccount = { role: 'customer', name: 'مشتری آزمون', username: 'testclient', password: 'testing1234', phone: '09000000019' };
    const { data: newCustomer } = await request('/api/users', clientAccount, admin.cookie);
    assert.equal(newCustomer.owner, 'admin');
    assert.equal(newCustomer.active, false);
    await login('testclient', 'testing1234', 401);
    await request('/api/users/status', { id: newCustomer.id, active: true }, admin.cookie);
    const secondCustomer = await login('testclient', 'testing1234');
    assert.deepEqual(secondCustomer.data.orders, []);
    await request('/api/users', { role: 'admin' }, admin.cookie, 403);
    const newAdmin = await request('/api/users', { role: 'admin', name: 'ادمین آزمون', username: 'testadmin', password: 'testing1234' }, superUser.cookie);
    const scopedAdmin = await login(newAdmin.data.username, 'testing1234');
    assert.deepEqual(scopedAdmin.data.users, []);
    await request('/api/users/status', { id: newCustomer.id, active: true }, scopedAdmin.cookie, 403);

    const product = customer.data.products[0];
    const price = { id: product.id, buy: product.buy + 10_000, sell: product.sell, buyOpen: true, sellOpen: true,
      buyMin: product.buyMin, buyMax: product.buyMax, sellMin: product.sellMin, sellMax: product.sellMax, minutes: 0 };
    const quote = { productId: product.id, side: 'buy', quantity: 1500 };
    const stale = await request('/api/preview', quote, customer.cookie);
    await request('/api/rates', price, admin.cookie, 403);
    await request('/api/rates', price, superUser.cookie);
    await request('/api/orders', { previewId: stale.data.id, key: 'idempotency-stale-1' }, customer.cookie, 409);
    const preview = await request('/api/preview', quote, customer.cookie);
    assert.equal(preview.data.total, Math.round(price.buy * 1.5));
    const orderBody = { previewId: preview.data.id, key: 'idempotency-order-1' };
    const [first, second] = await Promise.all([request('/api/orders', orderBody, customer.cookie), request('/api/orders', orderBody, customer.cookie)]);
    assert.equal(first.data.id, second.data.id);
    assert.equal(first.data.status, 'pending');
    await request('/api/orders/status', { id: first.data.id, action: 'approved' }, admin.cookie, 403);
    const approved = await request('/api/orders/status', { id: first.data.id, action: 'approved' }, superUser.cookie);
    assert.equal(approved.data.settlement, 'due');
    const settled = await request('/api/orders/status', { id: first.data.id, action: 'settled' }, superUser.cookie);
    assert.equal(settled.data.settlement, 'settled');
    await request('/api/orders/status', { id: first.data.id, action: 'settled' }, superUser.cookie, 409);
    const final = await request('/api/state', undefined, customer.cookie);
    const entries = final.data.ledger.filter(entry => entry.orderId === first.data.id);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].quantity, 1500);
    assert.equal(entries[0].cash, -preview.data.total);

    const countable = customer.data.products.find(item => item.unit === 'عدد');
    await request('/api/preview', { productId: countable.id, side: 'sell', quantity: 1500 }, customer.cookie, 400);
    await request('/api/market', { open: false }, superUser.cookie);
    await request('/api/preview', quote, customer.cookie, 409);

    for (const asset of ['/', '/app.js', '/style.css', '/manifest.webmanifest', '/sw.js', '/icon-192.png', '/icon-512.png',
      '/ui.js', '/panels.js', '/chart.js', '/dialogs.js', '/mark.svg', '/vazirmatn.woff2', '/Vazirmatn-OFL.txt',
      '/bullion.webp', '/ingot.svg', '/ingots.svg', '/coin.svg', '/ring.svg']) {
      assert.equal((await fetch(`${base}${asset}`)).status, 200);
    }
  } finally {
    lines.close();
    child.kill();
  }
});
