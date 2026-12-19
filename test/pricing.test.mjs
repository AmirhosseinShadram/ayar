import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import test from 'node:test';

const password = 'Ayar-demo-1405';
const options = { timeout: 15_000 };

// Each test runs against a fresh server and cannot change the local demo accounts.
async function setup(t) {
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, AYAR_MODE: 'demo', AYAR_PORT: '0', AYAR_DB: ':memory:' }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  const lines = createInterface({ input: child.stdout });
  t.after(() => { lines.close(); child.kill(); });
  const [line] = await once(lines, 'line');
  const base = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];

  async function login(username) {
    let cookie = '';
    const request = async (path, body, status = 200) => {
      const response = await fetch(`${base}/api/${path}`, {
        ...(body !== undefined ? { method: 'POST', body: JSON.stringify(body) } : {}),
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
      });
      const data = await response.json();
      assert.equal(response.status, status, `${username} /api/${path}: ${data?.error ?? response.status}`);
      if (path === 'login') cookie = response.headers.get('set-cookie').split(';')[0];
      return data;
    };
    const initial = await request('login', { username, password });
    return { request, initial, state: () => request('state') };
  }
  const manager = await login('super');
  const shop = await login('admin');
  const customer = await login('customer');
  const product = manager.initial.products[0];
  const quote = { productId: product.id, side: 'buy', quantity: 1500 };
  return { login, manager, shop, customer, product, quote };
}

function assertRetailOnly(data) {
  assert.doesNotMatch(JSON.stringify(data), /"(baseRate|baseBuy|baseSell|offsets?|buyOffset|sellOffset|offsetVersion)":/);
}

function assertPrices(product, buy, sell) {
  assert.equal(product.buy, buy);
  assert.equal(product.sell, sell);
  const last = product.series.at(-1);
  assert.equal(last.buy, buy);
  assert.equal(last.sell, sell);
}

test('one tariff group prices customer and shop requests and stores unique accounting codes',options,async t=>{
  const {manager,shop,customer,product,quote}=await setup(t);
  const {id,buy,sell}=product;
  const group=await manager.request('price-groups',{name:'گروه آزمایشی'});
  const fee={id,groupId:group.id,version:0,amount:46_083};
  await shop.request('price-groups/rates',fee,403);
  await manager.request('price-groups/rates',fee);
  await manager.request('price-groups/rates',fee,409);
  await shop.request('offsets',{id,buyOffset:2000,sellOffset:-3000});
  const old=await customer.request('preview',quote);
  const person=customer.initial.user;
  const details={id:person.id,version:0,name:person.name,phone:person.phone,tradingEnabled:true,priceGroupId:group.id};
  const updated=await manager.request('users/update',{...details,accountingCode:'ac-۱۲۳'});
  assert.equal(updated.accountingCode,'AC-123');
  const owner=shop.initial.user;
  const shopDetails={id:owner.id,version:0,name:owner.name,priceGroupId:group.id};
  await manager.request('users/update',{...shopDetails,accountingCode:'AC-123'},409);
  await manager.request('users/update',{...shopDetails,accountingCode:'SH-123'});
  await customer.request('orders',{previewId:old.id,key:'stale-group-quote'},409);
  assert.equal((await customer.state()).products[0].buy,buy+12_000);
  assert.equal((await customer.request('preview',{...quote,side:'sell'})).rate,sell-13_000);
  assert.equal((await shop.request('preview',quote)).rate,buy+10_000);
  assert.equal((await shop.request('preview',{...quote,side:'sell'})).rate,sell-10_000);
});

test('shop prices, customers, quotes and orders are isolated per shop, including direct customers', options, async t => {
  const { login, manager, shop, customer, product, quote } = await setup(t);
  const { id, buy, sell } = product;
  const other = await manager.request('users', { role: 'admin', name: 'مغازه دوم', username: 'other', password });
  const otherShop = await login(other.username);
  const account = { role: 'customer', name: 'مشتری دوم', username: 'second', owner: other.id, phone: '09000000019', password };
  await shop.request('users', account, 403);
  await customer.request('users', account, 403);
  const assigned = await manager.request('users', account);
  const direct = await manager.request('users', { ...account, owner: 'super', username: 'direct', phone: '09000000020' });
  assert.equal(assigned.owner, other.id);
  assert.equal(direct.owner, 'super');
  await otherShop.request('users/status', { id: assigned.id, active: true });
  await manager.request('users/status', { id: direct.id, active: true });
  const changes = { id, buyOffset: 11_000, sellOffset: -13_000 };
  await customer.request('offsets', changes, 403);
  await manager.request('offsets', changes, 403);
  await shop.request('offsets', { ...changes, shopId: other.id }, 403);
  await otherShop.request('offsets', { id, buyOffset: -9_000, sellOffset: 10_000 });
  const second = await login('second');
  assert.equal(second.initial.shopName, other.name);
  assertRetailOnly(second.initial);
  assertPrices(second.initial.products[0], buy - 9_000, sell + 10_000);
  const preview = await second.request('preview', quote);
  await shop.request('offsets', changes);
  assert.deepEqual((await second.state()).products[0].series, second.initial.products[0].series);
  const order = await second.request('orders', { previewId: preview.id, key: 'independent-quote-key' });
  assert.equal(order.rate, buy - 9_000);
  const ownState = await shop.state();
  assert.ok(!ownState.orders.some(item => item.id === order.id));
  assert.ok(ownState.users.every(item => item.owner === 'admin'));
  assert.deepEqual((await otherShop.state()).users.map(item => item.id), [assigned.id]);
  const ownProduct = ownState.products[0];
  assert.equal(ownProduct.baseBuy, buy);
  assert.equal(ownProduct.baseSell, sell);
  assertPrices(ownProduct, buy + 11_000, sell - 13_000);
  const retail = await customer.state();
  assertRetailOnly(retail);
  assertPrices(retail.products[0], buy + 11_000, sell - 13_000);
  assertPrices(retail.products[1], manager.initial.products[1].buy, manager.initial.products[1].sell);
  const directState = (await login('direct')).initial;
  assertRetailOnly(directState);
  assertPrices(directState.products[0], buy, sell);
  const all = await manager.state();
  assertPrices(all.products[0], buy, sell);
  assert.deepEqual(all.products[0].series, product.series);
  assert.equal(all.offsets.find(row => row.productId === id && row.shopId === other.id).sellOffset, 10_000);
  assert.equal(all.offsets.find(row => row.productId === id && row.shopId === 'admin').buyOffset, 11_000);
  assert.ok(all.history.some(entry => entry.actor === other.name));
});

test('invalid or stale edits are atomic, and base rate updates preserve signed offsets', options, async t => {
  const { manager, shop, customer, product, quote } = await setup(t);
  const { id, buy, sell, version } = product;
  const edit = { id, version, offsetVersion: shop.initial.products[0].offsetVersion, buyOffset: -5_000, sellOffset: 5_000 };
  for (const invalid of [{ buyOffset: 0.1 }, { sellOffset: '500' }, { sellOffset: -sell }, { buyOffset: sell - buy }]) {
    await shop.request('offsets', { ...edit, ...invalid }, 400);
  }
  const original = await customer.request('preview', quote);
  await shop.request('offsets', edit);
  await shop.request('offsets', { ...edit, sellOffset: 0 }, 409);
  await customer.request('preview', { ...quote, rate: buy }, 409);
  await customer.request('orders', { previewId: original.id, key: 'stale-shop-offset' }, 409);
  const price = { id, version, buy, sell, buyOpen: true, sellOpen: true,
    buyMin: product.buyMin, buyMax: product.buyMax, sellMin: product.sellMin, sellMax: product.sellMax };
  await manager.request('rates', { ...price, buy: sell - 1 }, 400);
  // Valid base prices would invert this shop's spread. Roll back the entire update.
  await manager.request('rates', { ...price, buy: sell + 1_000 }, 400);
  assertPrices((await manager.state()).products[0], buy, sell);
  const old = await customer.request('preview', quote);
  const current = (await shop.state()).products[0];
  await manager.request('rates', { ...price, buy: buy + 30_000, sell: sell + 20_000 });
  await manager.request('rates', price, 409);
  await shop.request('offsets', { ...edit, offsetVersion: current.offsetVersion }, 409);
  await customer.request('orders', { previewId: old.id, key: 'stale-base-with-offset' }, 409);
  const updated = (await customer.state()).products[0];
  assertPrices(updated, buy + 25_000, sell + 25_000);
  assert.equal(updated.series.at(-2).buy, old.rate);
});

test('new products have no simulated history and totals round exactly near the allowed maximum', options, async t => {
  const { manager, shop, customer } = await setup(t);
  const { id, days } = await manager.request('products', {
    name: 'طلای آزمایشی', unit: 'گرم', buy: 9_999_999_998, sell: 9_999_999_000,
    buyOpen: true, sellOpen: true, buyMin: 1, buyMax: 1_000_000, sellMin: 1, sellMax: 1_000_000,
  });
  assert.equal(days, 0);
  await manager.request('products/status', { id, active: true });
  await shop.request('offsets', { id, buyOffset: 3, sellOffset: 0 }, 400);
  await shop.request('offsets', { id, buyOffset: 1, sellOffset: 0 });
  const product = (await customer.state()).products.find(item => item.id === id);
  assert.equal(product.sampleHistory, false);
  assertPrices(product, 9_999_999_999, 9_999_999_000);
  // The exact product is 9,995,009,999,000.499 toman. Floating point rounds it up.
  const preview = await customer.request('preview', { productId: id, quantity: 999_501, side: 'buy' });
  assert.equal(preview.total, 9_995_009_999_000);
});

test('orders lock each effective price and keep the base and adjustment private', options, async t => {
  const { manager, shop, customer, product, quote } = await setup(t);
  const offsets = { id: product.id, buyOffset: 1235, sellOffset: -2347 };
  const original = await customer.request('preview', quote);
  await shop.request('offsets', offsets);
  for (const side of ['buy', 'sell']) {
    const offset = offsets[`${side}Offset`];
    const rate = product[side] + offset;
    const preview = await customer.request('preview', { ...quote, side, quantity: 1234, total: 1, shopId: 'super' });
    assertRetailOnly(preview);
    assert.equal(preview.rate, rate);
    assert.equal(preview.total, Math.round(rate * 1234 / 1000));
    const body = { previewId: preview.id, key: `confirmed-offset-${side}`, rate: 1, total: 1 };
    const order = await customer.request('orders', body);
    assertRetailOnly(order);
    assert.equal(order.rate, rate);
    assert.equal(order.total, preview.total);
    assert.deepEqual(await customer.request('orders', body), order);
    const recorded = (await shop.state()).orders.find(item => item.id === order.id);
    assert.equal(recorded.shopId, 'admin');
    assert.equal(recorded.baseRate, product[side]);
    assert.equal(recorded.offset, offset);
    await manager.request('orders/status', { id: order.id, action: 'approved' });
    const ledger = (await customer.state()).ledger.find(item => item.orderId === order.id);
    assert.equal(ledger.cash, side === 'buy' ? -order.total : order.total);
  }
  await shop.request('offsets', { id: product.id, buyOffset: 0, sellOffset: 0 });
  await customer.request('orders', { previewId: original.id, key: 'restored-offset-key' }, 409);
  const state = await customer.state();
  assertRetailOnly(state);
  assertPrices(state.products[0], product.buy, product.sell);
  assert.equal(state.orders[0].rate, product.sell + offsets.sellOffset);
  assert.equal(state.orders[1].rate, product.buy + offsets.buyOffset);
});

test('shop suspension blocks trading but preserves history, and shops cannot override a customer suspension', options, async t => {
  const { login, manager, shop, customer, quote } = await setup(t);
  const preview = await customer.request('preview', quote);
  await manager.request('users/status', { id: 'admin', active: false });
  const state = await customer.state();
  assert.equal(state.shopActive, false);
  assert.equal(state.marketOpen, false);
  assert.equal(state.orders.length, customer.initial.orders.length);
  await customer.request('preview', quote, 409);
  await customer.request('orders', { previewId: preview.id, key: 'shop-suspension-key' }, 409);
  await manager.request('users/status', { id: 'admin', active: true });
  await customer.request('orders', { previewId: preview.id, key: 'shop-reactivation-key' }, 409);
  await customer.request('preview', quote);
  assert.equal(await shop.state(), null);
  const reopened = await login('admin');
  await manager.request('users/status', { id: 'customer', active: false });
  await reopened.request('users/status', { id: 'customer', active: true }, 403);
  await customer.request('preview', quote, 401);
});

test('only super can reset a current shop offset, including on a suspended shop', options, async t => {
  const { manager, shop, customer, product, quote } = await setup(t);
  const { id, buy, sell } = product;
  const edit = { id, buyOffset: -5000, sellOffset: 5000 };
  const { offsetVersion } = await shop.request('offsets', edit);
  const reset = { id, shopId: 'admin', offsetVersion };
  const old = await customer.request('preview', quote);
  await shop.request('offsets/reset', reset, 403);
  await customer.request('offsets/reset', reset, 403);
  await manager.request('offsets/reset', { id, shopId: 'admin' }, 409);
  await manager.request('offsets/reset', { ...reset, offsetVersion: 0 }, 409);
  assertPrices((await customer.state()).products[0], buy - 5000, sell + 5000);
  const result = await manager.request('offsets/reset', { ...reset, buyOffset: 1000 });
  assert.equal(result.buyOffset, 0);
  assert.equal(result.sellOffset, 0);
  assert.equal(result.offsetVersion, offsetVersion + 1);
  assertPrices((await customer.state()).products[0], buy, sell);
  await customer.request('orders', { previewId: old.id, key: 'stale-after-super-reset' }, 409);
  const changed = await shop.request('offsets', edit);
  await manager.request('users/status', { id: 'admin', active: false });
  const price = { id, buy: sell + 1000, sell, buyOpen: true, sellOpen: true,
    buyMin: product.buyMin, buyMax: product.buyMax, sellMin: product.sellMin, sellMax: product.sellMax };
  await manager.request('rates', price, 400);
  await manager.request('offsets/reset', reset, 409);
  await manager.request('offsets/reset', { ...reset, offsetVersion: changed.offsetVersion });
  await manager.request('rates', price);
  const final = await manager.state();
  assert.ok(final.history.some(event => event.actor === manager.initial.user.name &&
    event.action === 'بازنشانی اختلاف نرخ' && event.target.includes(shop.initial.user.name)));
  assert.equal(final.users.find(user => user.id === 'admin').active, false);
  assertPrices((await customer.state()).products[0], price.buy, sell);
});
