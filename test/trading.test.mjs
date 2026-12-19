import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import test from 'node:test';

test('demo keeps role boundaries, quote versions, and transaction balances consistent', { timeout: 15_000 }, async () => {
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
    const catalog = superUser.data.products.filter(item => !item.active);
    assert.equal(catalog.length, 14);
    assert.equal(superUser.data.products.filter(item => item.name === 'آب‌شده نقد فردا').length, 1);
    const tomorrow = superUser.data.products.find(item => item.name === 'آب‌شده نقد فردا');
    assert.deepEqual(tomorrow.mithqalRates, { buy: 108_760_000, sell: 108_650_000 });
    assert.equal(customer.data.products.find(item => item.id === tomorrow.id).mithqalRates, undefined);
    const lowDate = superUser.data.products.find(item => item.name === 'تمام سکه تاریخ پایین');
    assert.equal(lowDate.active, true);
    assert.equal(lowDate.buy, 247_140_000);
    assert.equal(catalog.find(item => item.name === 'تمام سکه ۸۶').sell, 250_800_000);
    const unpriced = catalog.find(item => item.name === 'نقره ایرانی Vista');
    assert.equal(unpriced.buy, 0);
    assert.ok(!customer.data.products.some(item => item.id === unpriced.id));
    await request('/api/products/status', { id: unpriced.id, active: true }, superUser.cookie, 400);

    const clientAccount = { role: 'customer', name: 'مشتری آزمون', username: 'testclient', password: 'testing1234', phone: '09000000019' };
    const { data: newCustomer } = await request('/api/users', clientAccount, admin.cookie);
    assert.equal(newCustomer.owner, 'admin');
    assert.equal(newCustomer.active, false);
    await login('testclient', 'testing1234', 401);
    await request('/api/users/status', { id: newCustomer.id, active: true }, admin.cookie);
    const secondCustomer = await login('testclient', 'testing1234');
    assert.deepEqual(secondCustomer.data.orders, []);
    const customerSettings = { id: newCustomer.id, version: 0, name: 'مشتری ویرایش‌شده',
      phone: '09000000029', group: 'همکار', tradingEnabled: false };
    const customerQuote = { productId: secondCustomer.data.products[0].id, side: 'buy', quantity: 1500 };
    const beforePause = await request('/api/preview', customerQuote, secondCustomer.cookie);
    await request('/api/users/update', customerSettings, admin.cookie, 403);
    await request('/api/users/update', customerSettings, secondCustomer.cookie, 403);
    const updatedCustomer = await request('/api/users/update', {...customerSettings, owner: 'super'}, superUser.cookie);
    assert.equal(updatedCustomer.data.name, customerSettings.name);
    assert.equal(updatedCustomer.data.phone, customerSettings.phone);
    assert.equal(updatedCustomer.data.owner, admin.data.user.id);
    assert.equal(updatedCustomer.data.code, newCustomer.code);
    assert.equal(updatedCustomer.data.active, true);
    await request('/api/users/update', customerSettings, superUser.cookie, 409);
    const pausedCustomer = await request('/api/state', undefined, secondCustomer.cookie);
    assert.equal(pausedCustomer.data.user.tradingEnabled, false);
    await request('/api/preview', customerQuote, secondCustomer.cookie, 409);
    await request('/api/orders', { previewId: beforePause.data.id, key: 'idempotency-paused-client' }, secondCustomer.cookie, 409);
    await request('/api/users/update', {...customerSettings, version: updatedCustomer.data.detailsVersion, tradingEnabled: true}, superUser.cookie);
    await request('/api/preview', customerQuote, secondCustomer.cookie);
    await request('/api/users', { role: 'admin' }, admin.cookie, 403);
    const newAdmin = await request('/api/users', { role: 'admin', name: 'ادمین آزمون', username: 'testadmin', password: 'testing1234' }, superUser.cookie);
    const scopedAdmin = await login(newAdmin.data.username, 'testing1234');
    assert.deepEqual(scopedAdmin.data.users, []);
    await request('/api/users/status', { id: newCustomer.id, active: true }, scopedAdmin.cookie, 403);
    const shopDetails = { id: newAdmin.data.id, version: 0, name: 'مغازهٔ ویرایش‌شده' };
    await request('/api/users/update', shopDetails, scopedAdmin.cookie, 403);
    const { data: updatedShop } = await request('/api/users/update',
      { ...shopDetails, username: 'different', active: false }, superUser.cookie);
    assert.equal(updatedShop.name, shopDetails.name);
    assert.equal(updatedShop.username, newAdmin.data.username);
    assert.equal(updatedShop.active, true);
    await request('/api/users/update', shopDetails, superUser.cookie, 409);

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
    const deniedEvents=await fetch(`${base}/api/order-events`,{headers:{Cookie:customer.cookie}});
    assert.equal(deniedEvents.status,403);
    const eventResponse=await fetch(`${base}/api/order-events`,{headers:{Cookie:superUser.cookie},signal:AbortSignal.timeout(5000)});
    assert.match(eventResponse.headers.get('content-type'),/text\/event-stream/);
    const events=eventResponse.body.getReader();
    await events.read();
    const [first, second] = await Promise.all([request('/api/orders', orderBody, customer.cookie), request('/api/orders', orderBody, customer.cookie)]);
    const eventFrame=new TextDecoder().decode((await events.read()).value);
    assert.ok(eventFrame.includes(first.data.id));
    await events.cancel();
    assert.equal(first.data.id, second.data.id);
    assert.equal(first.data.status, 'pending');
    assert.ok(first.data.approvalExpiresAt - first.data.createdAt === 60_000);
    assert.ok(!(await request('/api/state', undefined, customer.cookie)).data.ledger.some(entry=>entry.orderId===first.data.id));
    await request('/api/orders/status', { id: first.data.id, action: 'rejected' }, admin.cookie, 403);
    await request('/api/orders/status', { id: first.data.id, action: 'settled' }, superUser.cookie, 409);
    const resultStream=async cookie=>{
      const response=await fetch(`${base}/api/order-results`,{headers:{Cookie:cookie},signal:AbortSignal.timeout(5000)});
      assert.equal(response.status,200);
      const stream=response.body.getReader();
      await stream.read();
      return stream;
    };
    const customerResults=await resultStream(customer.cookie);
    const otherResults=await resultStream(secondCustomer.cookie);
    await request('/api/orders/status', { id: first.data.id, action: 'approved' }, superUser.cookie);
    assert.match(new TextDecoder().decode((await customerResults.read()).value),
      new RegExp(`"${first.data.id}".*"status":"approved"`));
    assert.ok(!new TextDecoder().decode((await otherResults.read()).value).includes(first.data.id));
    await customerResults.cancel();
    await otherResults.cancel();
    const final = await request('/api/state', undefined, customer.cookie);
    const entries = final.data.ledger.filter(entry => entry.orderId === first.data.id);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].quantity, 1500);
    assert.equal(entries[0].cash, -preview.data.total);

    await request('/api/settings/approval', {seconds:1}, admin.cookie, 403);
    await request('/api/settings/approval', {seconds:1}, superUser.cookie);
    const shopPreview=await request('/api/preview', quote, admin.cookie);
    const shopOrder=await request('/api/orders',{previewId:shopPreview.data.id,key:'shop-request-expiry-1'},admin.cookie);
    assert.equal(shopOrder.data.approvalExpiresAt-shopOrder.data.createdAt,1000);
    assert.ok((await request('/api/state',undefined,admin.cookie)).data.orders.some(order=>order.id===shopOrder.data.id));
    const shopResults=await resultStream(admin.cookie);
    assert.match(new TextDecoder().decode((await shopResults.read()).value),
      new RegExp(`"${shopOrder.data.id}".*"status":"rejected"`));
    await shopResults.cancel();
    await request('/api/orders/status',{id:shopOrder.data.id,action:'approved'},superUser.cookie,409);
    const expired=(await request('/api/state',undefined,admin.cookie)).data.orders.find(order=>order.id===shopOrder.data.id);
    assert.equal(expired.status,'rejected');
    await request('/api/settings/showcase',{message:'ویترین آزمایشی'},admin.cookie,403);
    await request('/api/settings/showcase',{message:'ویترین آزمایشی'},superUser.cookie);
    assert.equal((await request('/api/state',undefined,admin.cookie)).data.showcase,'ویترین آزمایشی');
    assert.equal((await request('/api/state',undefined,customer.cookie)).data.showcase,undefined);
    const direct = {...clientAccount,username:'directshowcase',owner:'super'};
    const directUser=(await request('/api/users',direct,superUser.cookie)).data;
    await request('/api/users/status',{id:directUser.id,active:true},superUser.cookie);
    assert.equal((await login(direct.username,direct.password)).data.showcase,'ویترین آزمایشی');
    await request('/api/settings/approval', {seconds:60}, superUser.cookie);

    const countable = customer.data.products.find(item => item.unit === 'عدد');
    await request('/api/preview', { productId: countable.id, side: 'sell', quantity: 1500 }, customer.cookie, 400);
    await request('/api/market', { open: false }, superUser.cookie);
    await request('/api/preview', quote, customer.cookie, 409);
    await request('/api/market', { open: true }, superUser.cookie);
    const listed = final.data.products.find(item => item.id === product.id);
    const details = { id: listed.id, version: listed.version, name: 'طلای آزمون', category: 'طلا', purity: '۷۵۰' };
    await request('/api/products/update', details, admin.cookie, 403);
    const { data: edited } = await request('/api/products/update', details, superUser.cookie);
    assert.equal(edited.name, details.name);
    assert.equal(edited.days, listed.days);
    assert.equal(edited.buy, listed.buy);
    assert.equal(edited.unit, listed.unit);
    await request('/api/products/delete', { id: edited.id, version: listed.version }, superUser.cookie, 409);
    const { data: beforeDeletion } = await request('/api/preview', quote, customer.cookie);
    const deletion = { id: edited.id, version: edited.version };
    await request('/api/products/delete', deletion, admin.cookie, 403);
    await request('/api/products/delete', deletion, superUser.cookie);
    await request('/api/products/status', { ...deletion, active: true }, superUser.cookie, 404);
    await request('/api/preview', quote, customer.cookie, 404);
    await request('/api/orders', { previewId: beforeDeletion.id, key: 'idempotency-deleted-1' }, customer.cookie, 404);
    const afterDeletion = await request('/api/state', undefined, superUser.cookie);
    assert.ok(!afterDeletion.data.products.some(item => item.id === edited.id));
    assert.equal(afterDeletion.data.orders.find(item => item.id === first.data.id).name, listed.name);
    assert.deepEqual(afterDeletion.data.ledger.filter(entry => entry.orderId === first.data.id), entries);

    const manualProduct = superUser.data.products[1];
    const manual = { key: 'manual-order-test-12345', productId: manualProduct.id, customerId: customer.data.user.id,
      side: 'sell', quantity: 1500, quote: 108_900_000, tradeDate: '2025-01-21', note: 'یادداشت داخلی' };
    await request('/api/orders/manual', manual, admin.cookie, 403);
    await request('/api/orders/manual', manual, customer.cookie, 403);
    await request('/api/orders/manual', { ...manual, tradeDate: '2025-02-31' }, superUser.cookie, 400);
    await request('/api/orders/manual', { ...manual, productId: countable.id }, superUser.cookie, 400);
    await request('/api/market', { open: false }, superUser.cookie);
    const [manualOrder, retryManualOrder] = await Promise.all([
      request('/api/orders/manual', manual, superUser.cookie), request('/api/orders/manual', manual, superUser.cookie),
    ]);
    assert.equal(manualOrder.data.id, retryManualOrder.data.id);
    assert.equal(manualOrder.data.status, 'approved');
    assert.equal(manualOrder.data.rate, Math.round(manual.quote / 4.6083));
    assert.equal(manualOrder.data.total, Math.round(manualOrder.data.rate * 1.5));
    assert.equal(manualOrder.data.createdAt, Date.parse('2025-01-21T12:00:00+03:30'));
    await request('/api/orders/manual', { ...manual, quote: manual.quote + 100 }, superUser.cookie, 409);
    const customerManualState = await request('/api/state', undefined, customer.cookie);
    const customerManual = customerManualState.data.orders.find(item => item.id === manualOrder.data.id);
    assert.ok(customerManual.manual);
    assert.equal(customerManual.manualNote, undefined);
    assert.equal(customerManualState.data.ledger.find(entry => entry.orderId === manualOrder.data.id).quantity, -1500);
    const rejection = { id: manualOrder.data.id, action: 'rejected' };
    await request('/api/orders/status', rejection, superUser.cookie);
    const rejectedState = (await request('/api/state', undefined, customer.cookie)).data;
    assert.equal(rejectedState.orders.find(item => item.id === manualOrder.data.id).status, 'rejected');
    assert.ok(!rejectedState.ledger.some(entry => entry.orderId === manualOrder.data.id));
    const orderDeletion = { id: first.data.id };
    await request('/api/orders/delete', orderDeletion, admin.cookie, 403);
    await request('/api/orders/delete', orderDeletion, superUser.cookie);
    const removedState = (await request('/api/state', undefined, customer.cookie)).data;
    assert.ok(!removedState.orders.some(item => item.id === first.data.id));
    assert.ok(!removedState.ledger.some(entry => entry.orderId === first.data.id));
    await request('/api/orders', orderBody, customer.cookie, 409);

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
