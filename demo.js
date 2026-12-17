const randomUUID=()=>crypto.randomUUID();
const day = 86_400_000;
const maxRate = 10_000_000_000;
const now = () => Date.now();
const id = () => randomUUID();
// Quantities are in thousandths. At the maximum price and quantity the
// intermediate product can exceed Number.MAX_SAFE_INTEGER.
const orderTotal = (rate, quantity) => Number((BigInt(rate) * BigInt(quantity) + 500n) / 1000n);

const account=({password,...user})=>({...user,hash:password});
const publicUser = ({ salt, hash, ...user }) => user;
const demoPassword = 'Ayar-demo-1405';
const superAccount = password => account({
  id: 'super', name: 'مدیر عیار', username: 'super', role: 'super', active: true, password,
});
const denomination = (name, unit, buy, sell, days, category, purity) => ({
  id: id(), name, unit, category, purity, buy, sell, days, active: true, buyOpen: true, sellOpen: true,
  buyMin: unit === 'گرم' ? 100 : 1000, buyMax: 1_000_000,
  sellMin: unit === 'گرم' ? 100 : 1000, sellMax: 1_000_000,
  version: 1, updatedAt: now(), expiresAt: null,
});


function seed() {
  const users = [
    superAccount(demoPassword),
    account({ id: 'admin', name: 'نیلوفر صادقی', username: 'admin', role: 'admin', active: true, password: demoPassword }),
    account({ id: 'customer', name: 'آرمان رضایی', username: 'customer', role: 'customer', active: true, owner: 'admin', code: 'C-1001', phone: '09000000001', group: 'همکار', password: demoPassword }),
    account({ id: 'sample', name: 'مریم عباسی', username: 'sample', role: 'customer', active: true, owner: 'admin', code: 'C-1002', phone: '09000000002', group: 'عادی', password: demoPassword }),
  ];
  const products = [
    denomination('آب‌شده نقد فردا', 'گرم', 25_280_000, 25_219_000, 1, 'طلای آب‌شده', '۷۵۰'),
    denomination('آب‌شده نقد پس‌فردا', 'گرم', 25_364_000, 25_309_000, 2, 'طلای آب‌شده', '۷۵۰'),
    denomination('طلای ۱۸ عیار', 'گرم', 25_396_000, 25_312_000, 0, 'طلا', '۷۵۰'),
    denomination('تمام سکه امامی', 'عدد', 256_300_000, 254_800_000, 1, 'سکه', '۹۰۰'),
  ];
  const createSample = (sequence, product, customerId, side, quantity, status, settlement, daysAgo) => {
    const createdAt = now() - daysAgo * day;
    const rate = product[side];
    return { id: id(), code: `A-${sequence}`, productId: product.id, name: product.name,
      unit: product.unit, customerId, side, quantity, rate, total: orderTotal(rate, quantity), fee: 0,
      status, settlement, createdAt, dueAt: createdAt + product.days * day, version: 1, reason: '' };
  };
  const orders = [
    createSample(1004, products[0], 'customer', 'buy', 1500, 'pending', 'none', 0),
    createSample(1003, products[1], 'sample', 'sell', 2000, 'approved', 'due', 1),
    createSample(1002, products[2], 'customer', 'buy', 5000, 'approved', 'settled', 3),
    createSample(1001, products[3], 'customer', 'buy', 1000, 'approved', 'settled', 5),
  ];
  const state = { privateMode: false, users, products, orders, marketOpen: true, sequence: 1004, customerSequence: 1002, previews: [], history: [], ledger: [] };
  for (const order of orders.filter(order => order.settlement === 'settled')) postLedger(state, order, order.createdAt);
  audit(state, 'super', 'ایجاد محیط آزمایشی', 'بازار', now());
  return state;
}

function audit(state, actor, action, target, time = now()) {
  state.history.unshift({ id: id(), actor, action, target, time });
}

function postLedger(state, order, time) {
  const direction = order.side === 'buy' ? 1 : -1;
  state.ledger.push({ orderId: order.id, customerId: order.customerId, productId: order.productId,
    unit: order.unit, quantity: direction * order.quantity, cash: -direction * order.total, time });
}


function read() {
  const state = seed();
  // Upgrade existing demo databases in memory. Persist with the next successful
  // write, leaving recorded orders, balances and credentials unchanged.
  if (!state.priceHistory) {
    state.offsets = [];
    state.priceHistory = {};
    for (const product of state.products) {
      const sample = state.orders.find(order => order.productId === product.id && /^A-100[1-4]$/.test(order.code));
      state.priceHistory[product.id] = [{
        ...basePoint(product), sample: sample && Number(sample.code.at(-1)), initial: product.version === 1,
      }];
    }
    // Pre-upgrade previews did not bind the customer to a particular shop.
    state.previews = [];
  }
  return state;
}

const asError = (message, status = 400) => Object.assign(new Error(message), { status });
function requireRule(value, message, status = 400) {
  if (!value) throw asError(message, status);
}
const deny = () => { throw asError('به این عملیات دسترسی ندارید.', 403); };
const text = (value, max = 80) => typeof value === 'string' ? value.trim().slice(0, max) : '';
function number(value, lower, upper) {
  requireRule(Number.isSafeInteger(value) && value >= lower && value <= upper, 'عدد واردشده معتبر نیست.');
  return value;
}
function findProduct(state, productId) {
  const product = state.products.find(product => product.id === productId);
  requireRule(product, 'کالا پیدا نشد.', 404);
  return product;
}

function shopOf(state, user) {
  if (user.role !== 'customer') return user;
  return state.users.find(item => item.id === user.owner && ['admin', 'super'].includes(item.role));
}

const noOffset = { buyOffset: 0, sellOffset: 0, offsetVersion: 0 };
const offsetFor = (state, product, shop) =>
  state.offsets.find(item => item.productId === product.id && item.shopId === shop.id) ?? noOffset;
const prices = (base, offset) => ({ buy: base.buy + offset.buyOffset, sell: base.sell + offset.sellOffset });
const basePoint = product => ({ time: product.updatedAt, buy: product.buy, sell: product.sell });
const validRates = ({ buy, sell }) => sell > 0 && buy >= sell && buy <= maxRate;

function checkVersion(product, body) {
  requireRule(body.version === undefined || body.version === product.version, 'مظنه پایه تغییر کرده است. صفحه را به‌روز کنید.', 409);
}

// Only the four demonstration instruments get a synthetic lead-in. These
// points are display-only and never enter the price log or the trading path.
function samplePoints(first, index) {
  // A repeatable walk, pinned at the daily, weekly and monthly endpoints.
  let seed = 307 + index * 89345;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const points = [];
  let time = first.time;
  let start = 0;
  function interval(count, step, end, noise) {
    let velocity = 0;
    let drift = 0;
    const path = Array.from({ length: count }, () => {
      velocity = 0.27 * velocity + (random() + random() + random() - 1.5) * noise;
      drift += velocity;
      return drift;
    });
    path.forEach((value, i) => {
      const percent = start + value + (end - start - drift) * (i + 1) / count;
      const rounded = Math.round(first.buy * percent / 100_000) * 1000;
      const move = Math.max(1 - first.sell, Math.min(maxRate - first.buy, rounded));
      time -= step;
      points.push({ time, buy: first.buy + move, sell: first.sell + move });
    });
    start = end;
  }
  interval(96, day / 96, [1.01, -1.65, 0.63, -1.24][index], 0.2);
  interval(24, day / 4, [-1.25, -2.35, -1.75, -1.95][index], 0.72);
  interval(23, day, [-4, -5.7, -5.2, -4.8][index], 1.8);
  return points.reverse();
}

function chart(state, product, shop) {
  // Replay only this shop's adjustments in publication order. A later
  // adjustment must not rewrite earlier customer prices.
  const events = state.priceHistory[product.id];
  const series = [];
  let base;
  let offset = noOffset;
  for (const event of events) {
    if (!event.shopId) base = event;
    else if (event.shopId === shop.id) offset = event;
    else continue;
    series.push({ time: event.time, ...prices(base, offset) });
  }
  const sampleHistory = !state.privateMode && !!events[0].sample && series.length < 300;
  if (sampleHistory) {
    // Keep an untouched demo current after idle periods. Once a user publishes
    // a price, the demo data stops before that first publication forever.
    const first = series[0];
    if (events[0].initial) {
      const step = day / 96;
      const end = series[1]?.time ?? now();
      first.time += Math.max(0, Math.floor((end - first.time) / step)) * step;
    }
    series.unshift(...samplePoints(first, events[0].sample - 1));
  }
  return { series: series.slice(-300), sampleHistory };
}

function productView(state, user, shop, product) {
  const offset = offsetFor(state, product, shop);
  return {
    ...product, ...prices(product, offset), updatedAt: Math.max(product.updatedAt, offset.updatedAt ?? 0),
    ...chart(state, product, shop),
    ...(user.role === 'admin' ? {
      baseBuy: product.buy, baseSell: product.sell, baseUpdatedAt: product.updatedAt,
      buyOffset: offset.buyOffset, sellOffset: offset.sellOffset, offsetVersion: offset.offsetVersion,
    } : {}),
  };
}

// The same projection applies to previews, order creation, retries and lists.
const customerOrder = ({ shopId, baseRate, offset, offsetVersion, ...order }) => order;

function visibleOrders(state, user) {
  if (user.role === 'super') return state.orders;
  if (user.role === 'customer') return state.orders.filter(order => order.customerId === user.id);
  const customers = new Set(state.users.filter(item => item.owner === user.id).map(item => item.id));
  return state.orders.filter(order => customers.has(order.customerId));
}

function view(state, user) {
  const shop = shopOf(state, user);
  const orders = visibleOrders(state, user);
  const orderIds = new Set(orders.map(order => order.id));
  return {
    demo: !state.privateMode, user: publicUser(user), marketOpen: state.marketOpen && !!shop?.active,
    ...(user.role === 'super' ? { offsets: state.offsets } : {}),
    ...(user.role === 'customer' ? { shopActive: !!shop?.active, shopName: shop?.role === 'super' ? 'عیار' : shop?.name } : {}),
    products: shop ? state.products.filter(product => user.role === 'super' || product.active)
      .map(product => productView(state, user, shop, product)) : [],
    orders: orders.map(order => user.role === 'customer' ? customerOrder(order) :
      { ...order, customer: state.users.find(item => item.id === order.customerId)?.name }),
    users: user.role === 'customer' ? [] : state.users.filter(item => user.role === 'super' ? item.role !== 'super' : item.owner === user.id).map(publicUser),
    ledger: state.ledger.filter(entry => orderIds.has(entry.orderId)),
    history: user.role === 'super' ? state.history.slice(0, 100).map(entry => ({ ...entry, actor: state.users.find(item => item.id === entry.actor)?.name })) : [],
  };
}

function createAccount(state, user, body) {
  if (user.role !== 'super' && user.role !== 'admin') deny();
  const role = body.role;
  if (role !== 'customer' && !(role === 'admin' && user.role === 'super')) deny();
  const name = text(body.name);
  const username = text(body.username, 40).toLowerCase();
  const password = text(body.password, 120);
  const phone = text(body.phone, 20);
  requireRule(name && /^[a-z0-9._-]{3,40}$/.test(username) && password.length >= 8, 'نام، نام کاربری لاتین و رمز حداقل هشت‌نویسه‌ای لازم است.');
  requireRule(!state.users.some(item => item.username === username), 'این نام کاربری قبلاً استفاده شده است.', 409);
  requireRule(role === 'admin' || /^09\d{9}$/.test(phone), 'شماره همراه ۱۱ رقمی وارد کنید.');
  const owner = body.owner === undefined || body.owner === '' ? user.id : body.owner;
  if (user.role === 'admin' && owner !== user.id) deny();
  if (role === 'customer') {
    requireRule(state.users.some(item => item.id === owner && item.active && ['super', 'admin'].includes(item.role)),
      'مغازه‌دار فعال یا حساب مستقیم عیار را انتخاب کنید.');
  }
  const created = account({ id: id(), name, username, password, role, active: role === 'admin', createdBy: user.id, createdAt: now(),
    ...(role === 'customer' ? { owner, phone, group: text(body.group, 30) || 'عادی', code: `C-${++state.customerSequence}` } : {}),
  });
  state.users.push(created);
  audit(state, user.id, 'ایجاد کاربر', created.name);
  return publicUser(created);
}

function rateUpdate(state, user, product, body) {
  checkVersion(product, body);
  product.buy = number(body.buy, 1, maxRate);
  product.sell = number(body.sell, 1, maxRate);
  requireRule(validRates(product), 'نرخ خرید مشتری نمی‌تواند از نرخ فروش مشتری کمتر باشد.');
  const conflict = state.offsets.find(item => item.productId === product.id && !validRates(prices(product, item)));
  if (conflict) {
    const shop = state.users.find(item => item.id === conflict.shopId);
    throw asError(`با این مظنه، نرخ نهایی فروشگاه «${shop.name}» نامعتبر می‌شود. ابتدا اختلاف نرخ را اصلاح کنید.`);
  }
  for (const side of ['buy', 'sell']) {
    product[`${side}Open`] = body[`${side}Open`] === true;
    const min = number(body[`${side}Min`], 1, 1_000_000);
    const max = number(body[`${side}Max`], min, 1_000_000);
    requireRule(product.unit !== 'عدد' || (min % 1000 === 0 && max % 1000 === 0), 'حدود کالای عددی باید صحیح باشند.');
    product[`${side}Min`] = min;
    product[`${side}Max`] = max;
  }
  const minutes = number(body.minutes ?? 0, 0, 10_080);
  product.version++;
  product.updatedAt = now();
  product.expiresAt = minutes ? product.updatedAt + minutes * 60_000 : null;
  (state.priceHistory[product.id] ??= []).push(basePoint(product));
  audit(state, user.id, 'انتشار مظنه', `${product.name} · خرید ${product.buy} / فروش ${product.sell}`);
  return product;
}

function offsetUpdate(state, user, body, reset = false) {
  if (reset) {
    if (user.role !== 'super') deny();
  } else if (user.role !== 'admin' || (body.shopId !== undefined && body.shopId !== user.id)) deny();
  const shop = reset ? state.users.find(item => item.id === body.shopId && item.role === 'admin') : user;
  requireRule(shop, 'مغازه‌دار یافت نشد.', 404);
  const product = findProduct(state, body.id);
  requireRule(reset || product.active, 'این کالا غیرفعال است.', 409);
  checkVersion(product, body);
  const prior = offsetFor(state, product, shop);
  if (reset) requireRule(prior.buyOffset || prior.sellOffset, 'اختلاف این نرخ از قبل صفر است.', 409);
  requireRule((!reset && body.offsetVersion === undefined) || body.offsetVersion === prior.offsetVersion,
    'اختلاف نرخ قبلاً تغییر کرده است. صفحه را به‌روز کنید.', 409);
  const item = {
    shopId: shop.id, productId: product.id,
    buyOffset: reset ? 0 : number(body.buyOffset, -maxRate, maxRate),
    sellOffset: reset ? 0 : number(body.sellOffset, -maxRate, maxRate),
    offsetVersion: prior.offsetVersion + 1, updatedAt: now(),
  };
  const result = prices(product, item);
  requireRule(validRates(result), 'نرخ نهایی باید مثبت و در محدوده مجاز باشد. خرید مشتری نمی‌تواند از فروش او ارزان‌تر باشد.');
  if (prior === noOffset) state.offsets.push(item);
  else Object.assign(prior, item);
  state.priceHistory[product.id].push({ time: item.updatedAt, shopId: shop.id, buyOffset: item.buyOffset, sellOffset: item.sellOffset });
  audit(state, user.id, reset ? 'بازنشانی اختلاف نرخ' : 'تغییر اختلاف نرخ',
    `${shop.name} · ${product.name} · خرید ${item.buyOffset} / فروش ${item.sellOffset}`);
  return reset ? item : productView(state, user, shop, product);
}

function verifyQuote(state, user, product, side, quantity) {
  const shop = shopOf(state, user);
  requireRule(shop?.active, 'فعالیت فروشگاه متوقف است.', 409);
  requireRule(side === 'buy' || side === 'sell', 'جهت معامله معتبر نیست.');
  requireRule(state.marketOpen && product.active && product[`${side}Open`], 'این سمت معامله در دسترس نیست.', 409);
  requireRule(product.expiresAt === null || product.expiresAt > now(), 'اعتبار نرخ به پایان رسیده است.', 409);
  number(quantity, product[`${side}Min`], product[`${side}Max`]);
  requireRule(product.unit !== 'عدد' || quantity % 1000 === 0, 'تعداد کالا باید صحیح باشد.');
  const adjustment = offsetFor(state, product, shop);
  const effective = prices(product, adjustment);
  requireRule(validRates(effective), 'نرخ معتبر نیست. با پشتیبانی تماس بگیرید.', 409);
  const rate = effective[side];
  return {
    shopId: shop.id, baseRate: product[side], offset: adjustment[`${side}Offset`], offsetVersion: adjustment.offsetVersion,
    rate, total: orderTotal(rate, quantity), version: product.version,
  };
}

function mutate(route, state, user, body) {
  if (route === '/api/users') return createAccount(state, user, body);
  if (route === '/api/users/status') {
    const subject = state.users.find(item => item.id === body.id);
    if (!subject || subject.role === 'super') deny();
    if (user.role !== 'super' && !(user.role === 'admin' && subject.owner === user.id &&
        subject.role === 'customer' && !subject.suspended && body.active === true)) deny();
    requireRule(typeof body.active === 'boolean', 'وضعیت حساب معتبر نیست.');
    subject.active = body.active;
    subject.suspended = !subject.active;
    if (!subject.active) {
      state.previews = state.previews.filter(item => item.customerId !== subject.id && item.shopId !== subject.id);
    }
    audit(state, user.id, subject.active ? 'فعال‌سازی حساب' : 'غیرفعال‌سازی حساب', subject.name);
    return publicUser(subject);
  }
  if (route === '/api/market') {
    if (user.role !== 'super') deny();
    requireRule(typeof body.open === 'boolean', 'وضعیت بازار معتبر نیست.');
    state.marketOpen = body.open;
    if (!state.marketOpen) state.previews = [];
    audit(state, user.id, state.marketOpen ? 'بازکردن بازار' : 'توقف بازار', 'بازار');
    return { open: state.marketOpen };
  }
  if (route === '/api/products') {
    if (user.role !== 'super') deny();
    const name = text(body.name);
    requireRule(name && ['گرم', 'عدد'].includes(body.unit), 'نام و واحد کالا لازم است.');
    const product = denomination(name, body.unit, 0, 0, number(body.days, 0, 30), text(body.category), text(body.purity, 20));
    product.active = false;
    product.version = 0;
    state.products.push(product);
    return rateUpdate(state, user, product, body);
  }
  if (route === '/api/products/status') {
    if (user.role !== 'super') deny();
    const product = findProduct(state, body.id);
    checkVersion(product, body);
    requireRule(typeof body.active === 'boolean', 'وضعیت کالا معتبر نیست.');
    product.active = body.active;
    product.version++;
    audit(state, user.id, product.active ? 'فعال‌کردن کالا' : 'توقف کالا', product.name);
    return product;
  }
  if (route === '/api/rates') {
    if (user.role !== 'super') deny();
    return rateUpdate(state, user, findProduct(state, body.id), body);
  }
  if (route === '/api/offsets') return offsetUpdate(state, user, body);
  if (route === '/api/offsets/reset') return offsetUpdate(state, user, body, true);
  if (route === '/api/preview') {
    if (user.role !== 'customer') deny();
    const product = findProduct(state, body.productId);
    const { side, quantity } = body;
    const quote = verifyQuote(state, user, product, side, quantity);
    requireRule((body.version === undefined || body.version === quote.version) &&
      (body.rate === undefined || body.rate === quote.rate), 'مظنه تغییر کرده است. آخرین نرخ را دریافت کنید.', 409);
    const timestamp = now();
    state.previews = state.previews.filter(item => item.expiresAt > timestamp && !item.used);
    const preview = { id: id(), productId: product.id, name: product.name, unit: product.unit, side, quantity, ...quote,
      fee: 0, customerId: user.id, expiresAt: Math.min(product.expiresAt ?? Infinity, timestamp + 60_000), dueAt: timestamp + product.days * day };
    state.previews.push(preview);
    return customerOrder(preview);
  }
  if (route === '/api/orders') {
    if (user.role !== 'customer') deny();
    const key = text(body.key, 100);
    requireRule(key.length >= 16, 'شناسه درخواست معتبر نیست.');
    const existing = state.orders.find(order => order.customerId === user.id && order.key === key);
    if (existing) {
      requireRule(existing.previewId === body.previewId, 'این شناسه برای درخواست دیگری استفاده شده است.', 409);
      return customerOrder(existing);
    }
    const preview = state.previews.find(item => item.id === body.previewId && item.customerId === user.id);
    requireRule(preview && !preview.used && preview.expiresAt > now(), 'مهلت پیش‌نمایش تمام شده است. نرخ جدید را دریافت کنید.', 409);
    const product = findProduct(state, preview.productId);
    requireRule(product.version === preview.version, 'مظنه تغییر کرده است. پیش‌نمایش جدید بگیرید.', 409);
    const quote = verifyQuote(state, user, product, preview.side, preview.quantity);
    requireRule(Object.entries(quote).every(([key, value]) => preview[key] === value),
      'مظنه تغییر کرده است. پیش‌نمایش جدید بگیرید.', 409);
    preview.used = true;
    state.orders.unshift({ ...preview, previewId: preview.id, id: id(), code: `A-${++state.sequence}`, key,
      status: 'pending', settlement: 'none', createdAt: now(), reason: '' });
    audit(state, user.id, 'ارسال درخواست معامله', state.orders[0].code);
    return customerOrder(state.orders[0]);
  }
  if (route === '/api/orders/status') {
    if (user.role !== 'super') deny();
    const order = state.orders.find(item => item.id === body.id);
    requireRule(order, 'معامله پیدا نشد.', 404);
    const action = body.action;
    if (action === 'settled') {
      requireRule(order.status === 'approved' && order.settlement === 'due', 'این معامله آماده تسویه آزمایشی نیست.', 409);
      postLedger(state, order, now());
      order.settlement = 'settled';
      order.settledAt = now();
      audit(state, user.id, 'تسویه آزمایشی', order.code);
    } else {
      requireRule(['approved', 'rejected'].includes(action) && order.status === 'pending', 'این تغییر وضعیت مجاز نیست.', 409);
      const reason = text(body.reason, 250);
      requireRule(action !== 'rejected' || reason, 'علت رد درخواست را بنویسید.');
      order.status = action;
      order.settlement = action === 'approved' ? 'due' : 'none';
      order.reason = reason;
      order.reviewedAt = now();
      audit(state, user.id, action === 'approved' ? 'تأیید آزمایشی معامله' : 'رد معامله', order.code);
    }
    return order;
  }
  throw asError('مسیر پیدا نشد.', 404);
}



const db=read();
let active;
export async function api(path,body){
 if(path==='config')return {demo:true};
 if(path==='logout'){active=null;return null}
 if(path==='login'){
 const u=db.users.find(u=>u.username===body.username.trim().toLowerCase()&&u.hash===body.password&&u.active);
 requireRule(u,'حساب آزمایشی فعال پیدا نشد.',401);
 active=u;
 }
 if(path==='state'||path==='login')return active?.active?view(db,active):null;
 requireRule(active?.active,'دوباره وارد شوید.',401);
 const next=structuredClone(db);
 const result=mutate('/api/'+path,next,active,body);
 Object.assign(db,next);
 active=db.users.find(u=>u.id===active.id);
 return result;
}
