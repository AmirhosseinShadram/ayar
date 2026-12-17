// Optional UI verification: node scripts/smoke.mjs
// Requires Chrome and Playwright, or AYAR_CHROME_PATH and AYAR_PLAYWRIGHT_PATH.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)(process.env.AYAR_PLAYWRIGHT_PATH || 'playwright');
const n = new Intl.NumberFormat('fa-IR').format;
const server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
  env: { ...process.env, AYAR_MODE: 'demo', AYAR_PORT: '0', AYAR_DB: ':memory:' }, stdio: ['ignore', 'pipe', 'inherit'],
});
const lines = createInterface({ input: server.stdout });
const errors = [];
let browser, page;

try {
  const [line] = await once(lines, 'line', { signal: AbortSignal.timeout(10_000) });
  const url = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const chrome = process.env.AYAR_CHROME_PATH;
  browser = await chromium.launch({ headless: true, ...(chrome ? { executablePath: chrome } : { channel: 'chrome' }) });
  page = await browser.newPage({ viewport: { width: 1440, height: 960 }, locale: 'fa-IR', timezoneId: 'Asia/Tehran' });
  page.setDefaultTimeout(7_000);
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', res => { if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`); });
  await page.goto(url);

  const dialog = page.locator('#modal');
  const sidebar = page.locator('#sidebar');
  const input = name => dialog.locator(`[name="${name}"]`);
  const row = name => page.locator('tbody tr').filter({ hasText: name });
  const gold = page.locator('.rates-table tbody tr').filter({ hasText: 'طلای ۱۸ عیار' });
  const visible = locator => locator.waitFor({ state: 'visible' });
  const press = (scope, action) => scope.locator(`[data-action="${action}"]`).click();
  const submit = async (button = dialog.locator('[type="submit"]')) => {
    await button.click();
    await dialog.waitFor({ state: 'hidden' });
  };
  async function switchTo(role, label) {
    await sidebar.locator('.switch').click();
    await dialog.locator(`.role-btn[data-id="${role}"]`).click();
    await visible(sidebar.locator('.switch').filter({ hasText: label }));
    await dialog.waitFor({ state: 'hidden' });
  }
  async function addAccount(role, name, username) {
    await page.locator(`[data-action="user"][data-id="${role}"]`).click();
    await input('name').fill(name);
    if (role === 'customer') await input('phone').fill('۰۹۰۰۰۰۰۰۰۵۲');
    await input('username').fill(username);
    await input('password').fill('Sample-smoke-1405');
    await submit();
    await visible(row(username));
  }

  await page.locator('.role-btn[data-id="super"]').click();
  await press(gold, 'rate');
  await input('buy').fill('۲۶٬۰۰۰٬۰۰۰');
  await input('sell').fill('25,950,000');
  await submit();
  await visible(gold.getByText(n(26_000_000), { exact: true }));
  await sidebar.locator('[data-page="admins"]').click();
  await addAccount('admin', 'فروشگاه آزمایشی', 'test-shop');
  console.log('Super admin published prices and created a shop.');

  await switchTo('admin', 'مغازه‌دار');
  assert.equal(await sidebar.locator('[data-page="admins"]').count(), 0);
  await press(gold, 'offset');
  await input('buyOffset').fill('۱۲۳۴۵');
  await input('sellOffset').fill('10500');
  await input('sellSign').selectOption('-');
  const buy = 26_012_345, sell = 25_939_500;
  await visible(dialog.locator('#buyResult').getByText(n(buy), { exact: true }));
  await visible(dialog.locator('#sellResult').getByText(n(sell), { exact: true }));
  await submit();
  await visible(gold.getByText(n(sell), { exact: true }));
  await addAccount('customer', 'آزمون مشتری', 'test-retail');
  const user = row('test-retail');
  await press(user, 'user-status');
  await submit();
  await visible(user.getByText('فعال', { exact: true }));
  console.log('Shop published a positive buy offset and negative sell offset and activated a new customer.');

  await press(sidebar, 'logout');
  const login = page.locator('[data-form="login"]');
  await login.locator('[name="username"]').fill('test-retail');
  await login.locator('[name="password"]').fill('Sample-smoke-1405');
  await login.locator('button.primary').click();
  await visible(page.locator('.profile').filter({ hasText: 'آزمون مشتری' }));
  await visible(gold.getByText(n(buy), { exact: true }));
  await press(gold, 'trade');
  await dialog.locator('[data-action="trade"][data-side="sell"]').click();
  await input('quantity').fill('۰٫۵');
  await dialog.locator('[data-form="preview"] [type="submit"]').click();
  const preview = dialog.locator('[data-form="confirm-trade"]');
  await visible(preview.getByText(n(sell), { exact: true }));
  await visible(preview.getByText(n(sell / 2), { exact: true }));
  await press(dialog, 'close');

  await switchTo('customer', 'مشتری');
  await visible(page.locator('.profile').filter({ hasText: 'آرمان رضایی' }));
  assert.equal(await sidebar.locator('[data-page="customers"]').count(), 0);
  await visible(gold.getByText(n(buy), { exact: true }));
  await visible(gold.getByText(n(sell), { exact: true }));
  await press(gold, 'trade');
  await input('quantity').fill('۱٫۲۵');
  const amount = n(32_515_431);
  await visible(dialog.locator('output').getByText(amount, { exact: true }));
  await dialog.locator('[data-form="preview"] [type="submit"]').click();
  await visible(preview.getByText(n(buy), { exact: true }));
  await visible(preview.getByText(amount, { exact: true }));
  await submit();
  const order = row(amount);
  await visible(order.getByText('در انتظار تأیید', { exact: true }));
  await press(order, 'details');
  await visible(dialog.getByText(n(buy), { exact: true }));
  assert.doesNotMatch(await dialog.innerText(), /فی پایه|اختلاف مغازه/);
  await press(dialog, 'close');
  console.log('Validated both retail prices, a 0.5 g sale preview and a 1.25 g buy submission.');

  await switchTo('super', 'سوپرادمین');
  await press(order, 'details');
  await visible(dialog.getByText(n(26_000_000), { exact: true }));
  await visible(dialog.getByText(n(buy), { exact: true }));
  await submit(dialog.locator('button[value="approved"]'));
  await visible(order.getByText('در انتظار تسویه', { exact: true }));
  await press(order, 'details');
  await submit(dialog.locator('[data-form="settle"] [type="submit"]'));
  await visible(order.getByText('تسویه‌شده', { exact: true }));

  await switchTo('customer', 'مشتری');
  await sidebar.locator('[data-page="ledger"]').click();
  await visible(order.getByText('تسویه‌شده', { exact: true }));
  await visible(page.locator('.stats').getByText(/۶٫۲۵\s*گرم/));
  assert.deepEqual(errors, []);
  console.log('Super admin approved and settled the order. The customer ledger now shows 6.25 g.');

  // An independent phone session sees a server conflict when its open quote is superseded.
  const phone = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true,
    serviceWorkers:'block', locale:'fa-IR', timezoneId:'Asia/Tehran' });
  phone.on('pageerror', err => errors.push(err.message));
  phone.setDefaultTimeout(7_000);
  await phone.goto(url+'/?demo=customer');
  await phone.locator('.sum-actions [data-side="buy"]').tap();
  await phone.locator('[data-form="preview"] [type="submit"]').tap();
  await visible(phone.locator('[data-form=confirm-trade]'));
  await switchTo('admin', 'مغازه‌دار');
  await press(gold, 'offset');
  await input('buyOffset').fill('۲۰۰۰۰');
  await submit();
  await phone.locator('[data-form="confirm-trade"] [type="submit"]').tap();
  await visible(phone.locator('.form-error [data-action=reload]'));
  await phone.locator('[data-action=reload]').tap();
  await visible(phone.locator('dialog .buy').getByText(n(26_020_000), {exact:true}));
  await phone.locator('[data-form="preview"] [type="submit"]').tap();
  await visible(phone.locator('[data-form=confirm-trade]'));
  // Drop only the response after the server has committed. The UI recovers by reference.
  await phone.route('**/api/orders', async route=>{
    const committed=await route.fetch();
    assert.equal(committed.status(),200);
    await route.abort('failed');
  },{times:1});
  await phone.locator('[data-form=confirm-trade] [type=submit]').tap();
  await visible(phone.locator('.orders-table tr').filter({hasText:n(26_020_000)}));
  assert.equal(await phone.locator('.orders-table tr').filter({hasText:n(26_020_000)}).count(),1);
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log('Mobile re-quote and recovery after a dropped confirmation response passed.');
} catch (error) {
  if (page && !page.isClosed()) {
    const messages = await page.locator('.form-error:visible, #toast:visible').allTextContents();
    console.error('Browser diagnostics', [...messages, ...errors]);
  }
  throw error;
} finally {
  lines.close();
  server.kill();
  await browser?.close();
}
