// Browser-only simulation of main@b62c81f. No network, server, or real trades.
// The state is isolated to the current page and resets on reload.
const randomUUID = () => crypto.randomUUID();
const day = 86_400_000;
const maxRate = 10_000_000_000;
const gramsPerMithqal = 4.6083;
const now = () => Date.now();
const orderDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format;
const id = () => randomUUID();
// Quantities are in thousandths. At the maximum price and quantity the
// intermediate product can exceed Number.MAX_SAFE_INTEGER.
const orderTotal = (rate, quantity) => Number((BigInt(rate) * BigInt(quantity) + 500n) / 1000n);
const account = ({password, ...user}) => ({...user, hash:password});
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
  const createSample = (sequence, product, customerId, side, quantity, status, daysAgo) => {
    const createdAt = now() - daysAgo * day;
    const rate = product[side];
    return { id: id(), code: `A-${sequence}`, productId: product.id, name: product.name,
      unit: product.unit, customerId, side, quantity, rate, total: orderTotal(rate, quantity), fee: 0,
      status, createdAt, version: 1, reason: '' };
  };
  const orders = [
    createSample(1004, products[0], 'customer', 'buy', 1500, 'rejected', 0),
    createSample(1003, products[1], 'sample', 'sell', 2000, 'approved', 1),
    createSample(1002, products[2], 'customer', 'buy', 5000, 'approved', 3),
    createSample(1001, products[3], 'customer', 'buy', 1000, 'approved', 5),
  ];
  const state = { privateMode: false, users, products, orders, marketOpen: true, sequence: 1004, customerSequence: 1002, previews: [], history: [], ledger: [] };
  audit(state, 'super', 'ایجاد محیط آزمایشی', 'بازار', now());
  return state;
}

function audit(state, actor, action, target, time = now()) {
  state.history.unshift({ id: id(), actor, action, target, time });
}

function ledgerEntry(order,time) {
  const direction = order.side === 'buy' ? 1 : -1;
  return { orderId: order.id, customerId: order.customerId, productId: order.productId,
    unit: order.unit, quantity: direction * order.quantity, cash: -direction * order.total, time };
}

let stored;
function readStoredState() { return structuredClone(stored); }
function read() {
  const state = readStoredState();
  const timestamp=now();
  for (const order of state.orders) {
    if (order.status === 'pending' && (!order.approvalExpiresAt || order.approvalExpiresAt<=timestamp)) {
      order.status = 'rejected';
      order.reason = order.approvalExpiresAt?'مهلت تأیید به پایان رسید.':'این درخواست پیش از تغییر فرایند معاملات تأیید نشده بود.';
      if (order.approvalExpiresAt) order.reviewedAt=order.approvalExpiresAt;
    }
  }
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
function change(fn) {
  const state = read();
  const result = fn(state);
  stored = state;
  return structuredClone(result);
}
function addDemoCatalog(state) {
  if (state.catalogRatesImported) return;
  const normalize = name => name.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[\s\u200c]/g, '');
  const existing = new Map(state.products.map(product => [normalize(product.name), product]));
  // The reference quotes are from the seller's view. Its sell quote is the customer's buy.
  const groups = [
    { unit: 'گرم', category: 'طلای آب‌شده', purity: '۷۵۰', items: [
      ['آب‌شده نقد فردا', 108_760_000, 108_650_000, true],
      ['آب‌شده نقد پس‌فردا', 108_885_000, 108_775_000, true],
      ['آب‌شده نقد پنجشنبه', 0, 0],
      ['آب‌شده نقد حاضر', 0, 0],
      ['آب‌شده نقد اولین روز کاری ۱۴۰۵', 77_200_000, 76_600_000],
    ] },
    { unit: 'عدد', category: 'سکه', purity: '۹۰۰', items: [
      ['تمام سکه ۸۶', 252_000_000, 250_800_000],
      ['تمام سکه تاریخ پایین', 247_140_000, 244_790_000, true],
      ['ربع سکه ۸۶', 70_800_000, 69_100_000],
      ['نیم سکه ۸۶', 130_300_000, 128_500_000],
      ['نیم سکه تاریخ پایین', 123_620_000, 122_650_000, true],
      ['ربع سکه تاریخ پایین', 62_260_000, 61_300_000, true],
      ['ربع سکه ۱۴۰۳', 70_100_000, 69_400_000],
      ['تمام سکه ۸۶ دوشنبه', 0, 0],
      ['تمام سکه ۸۶ چهارشنبه', 110_000, 10_000],
      ['تمام سکه ۸۶ پنجشنبه', 260_280_000, 259_880_000],
      ['تمام سکه ۱۴۰۳', 260_650_000, 259_650_000],
    ] },
    { unit: 'عدد', category: 'شمش طلا', purity: '۹۹۹٫۹', items: [
      ['شمش یک کیلویی ندیر ۹۹۹٫۹', 407_000_000, 392_000_000],
      ['شمش یک کیلویی اماراتی ۹۹۹٫۹', 405_000_000, 389_000_000],
    ] },
    { unit: 'گرم', category: 'نقره', purity: '', items: [['نقره ایرانی Vista', 0, 0]] },
  ];
  for (const { items, unit, category, purity } of groups) {
    for (const [name, buy, sell, active = false] of items) {
      let product = existing.get(normalize(name));
      if (product?.deletedAt || (state.catalogImported && !product)) continue;
      if (!product) {
        product = denomination(name, unit, 0, 0, 0, category, purity);
        state.products.push(product);
      }
      const factor = unit === 'گرم' ? gramsPerMithqal : 1;
      const rates = { buy: Math.round(buy / factor), sell: Math.round(sell / factor) };
      const conflicts = state.offsets.some(item => item.productId === product.id && !validRates(prices(rates, item)));
      product.active = active && !conflicts;
      if (buy && sell && !conflicts) {
        rateUpdate(state, { id: 'super' }, product, {
          ...product, ...rates, mithqalRates: unit === 'گرم' ? { buy, sell } : undefined, minutes: 0,
        });
      } else {
        if (!buy && !sell) {
          Object.assign(product, rates);
          delete product.mithqalRates;
        }
        product.version++;
      }
    }
  }
  state.catalogImported = true;
  state.catalogRatesImported = true;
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
  const product = state.products.find(product => product.id === productId && !product.deletedAt);
  requireRule(product, 'کالا پیدا نشد.', 404);
  return product;
}

function productDetails(body, previousDays = 0) {
  const name = text(body.name);
  requireRule(name, 'نام کالا لازم است.');
  return { name, category: text(body.category), purity: text(body.purity, 20), days: number(body.days ?? previousDays, 0, 30) };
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

const groupFeeFor = (state,user,product) => {
  const amount=state.priceGroups?.find(group=>group.id===user.priceGroupId)?.fees[product.id]??0;
  return product.unit==='گرم'?Math.round(amount/gramsPerMithqal):amount;
};
function tradeAdjustment(state,user,product,shop) {
  const adjustment=user.role==='admin'?noOffset:offsetFor(state,product,shop);
  const fee=groupFeeFor(state,user,product);
  return {...adjustment,buyOffset:adjustment.buyOffset+fee,sellOffset:adjustment.sellOffset-fee};
}
function validateGroupedRates(state,product) {
  for (const group of state.priceGroups??[]) {
    if (!group.fees[product.id]) continue;
    const fee=groupFeeFor(state,{priceGroupId:group.id},product);
    requireRule(validRates({buy:product.buy+fee,sell:product.sell-fee}),`اختلاف فی گروه «${group.name}» برای ${product.name} نرخ نامعتبر می‌سازد.`);
  }
  for (const user of state.users) {
    if (user.role!=='customer'||!groupFeeFor(state,user,product)) continue;
    const shop=shopOf(state,user);
    if (shop) requireRule(validRates(prices(product,tradeAdjustment(state,user,product,shop))),
      `نرخ ${product.name} برای «${user.name}» با اختلاف گروه و مغازه معتبر نیست.`);
  }
}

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
  const events = state.priceHistory[product.id] ?? [];
  const series = [];
  let base;
  let offset = noOffset;
  for (const event of events) {
    if (!event.shopId) base = event;
    else if (event.shopId === shop.id) offset = event;
    else continue;
    series.push({ time: event.time, ...prices(base, offset) });
  }
  const sampleHistory = !state.privateMode && !!events[0]?.sample && series.length < 300;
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
  const { mithqalRates, ...publicProduct } = product;
  const offset = offsetFor(state, product, shop);
  const own=tradeAdjustment(state,user,product,shop);
  return {
    ...publicProduct, ...prices(product,user.role==='customer'?own:offset), updatedAt: Math.max(product.updatedAt, offset.updatedAt ?? 0),
    ...(user.role==='customer'&&own.buyOffset!==offset.buyOffset?{groupPriced:true}:{}),
    ...(user.role === 'super' && mithqalRates ? { mithqalRates } : {}),
    ...chart(state, product, shop),
    ...(user.role === 'admin' ? {
      baseBuy: product.buy, baseSell: product.sell, baseUpdatedAt: product.updatedAt,
      tradeBuy:product.buy+own.buyOffset,tradeSell:product.sell+own.sellOffset,
      buyOffset: offset.buyOffset, sellOffset: offset.sellOffset, offsetVersion: offset.offsetVersion,
    } : {}),
  };
}

// The same projection applies to previews, order creation, retries and lists.
const customerOrder = ({ shopId, baseRate, offset, offsetVersion, manualKey, manualNote, ...order }) => order;

function visibleOrders(state, user) {
  const orders = state.orders.filter(order => !order.deletedAt);
  if (user.role === 'super') return orders;
  if (user.role === 'customer') return orders.filter(order => order.customerId === user.id);
  const customers = new Set(state.users.filter(item => item.owner === user.id).map(item => item.id));
  return orders.filter(order => order.customerId===user.id || customers.has(order.customerId));
}

function view(state, user) {
  const shop = shopOf(state, user);
  const orders = visibleOrders(state, user);
  const legacyLedger = new Map(state.ledger.map(entry => [entry.orderId,entry]));
  return {
    demo: !state.privateMode, user: publicUser(user), marketOpen: state.marketOpen && !!shop?.active,
    ...(user.role === 'super' ? { offsets: state.offsets, approvalSeconds: state.approvalSeconds??60,priceGroups:state.priceGroups??[] } : {}),
    ...(user.role==='super'||user.role==='admin'||user.owner==='super'?{showcase:state.showcase??''}:{}),
    ...(user.role === 'customer' ? { shopActive: !!shop?.active, shopName: shop?.role === 'super' ? 'عیار' : shop?.name } : {}),
    products: shop ? state.products.filter(product => !product.deletedAt && (user.role === 'super' || product.active))
      .map(product => productView(state, user, shop, product)) : [],
    orders: orders.map(({ manualKey, settlement, settledAt, dueAt, ...order }) => user.role === 'customer' ? customerOrder(order) :
      { ...order, customer: state.users.find(item => item.id === order.customerId)?.name }),
    users: user.role === 'customer' ? [] : state.users.filter(item => user.role === 'super' ? item.role !== 'super' : item.owner === user.id).map(publicUser),
    ledger: orders.filter(order=>order.status==='approved').map(order=>legacyLedger.get(order.id) ??
      ledgerEntry(order,order.manual?order.createdAt:order.reviewedAt??order.createdAt)),
    history: user.role === 'super' ? state.history.slice(0, 100).map(entry => ({ ...entry, actor: state.users.find(item => item.id === entry.actor)?.name })) : [],
  };
}

function setAccountClassification(state, actor, subject, body) {
  if (body.priceGroupId!==undefined) {
    if (actor.role!=='super') deny();
    requireRule(body.priceGroupId===''||state.priceGroups?.some(group=>group.id===body.priceGroupId),'گروه تعرفه پیدا نشد.');
    subject.priceGroupId=body.priceGroupId;
  }
  if (body.accountingCode!==undefined) {
    if (actor.role!=='super') deny();
    const code=text(body.accountingCode,32).replace(/[۰-۹٠-٩]/g,digit=>String(digit.charCodeAt(0)%16)).toUpperCase();
    requireRule(!code||!state.users.some(user=>user.id!==subject.id&&user.accountingCode===code),
      'این کد حسابداری قبلاً برای حساب دیگری ثبت شده است.',409);
    subject.accountingCode=code;
  }
}
function checkAccountGroupRates(state,subject) {
  if (!subject.priceGroupId) return;
  const shop=shopOf(state,subject);
  for (const product of state.products) {
    if (product.deletedAt||!groupFeeFor(state,subject,product)) continue;
    requireRule(validRates(prices(product,tradeAdjustment(state,subject,product,shop))),
      `اختلاف گروه، نرخ ${product.name} را برای این حساب نامعتبر می‌کند.`);
  }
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
  setAccountClassification(state,user,created,body);
  checkAccountGroupRates(state,created);
  state.users.push(created);
  audit(state, user.id, 'ایجاد کاربر', created.name);
  return publicUser(created);
}

function updateAccount(state, actor, body) {
  if (actor.role !== 'super') deny();
  const account = state.users.find(user => user.id === body.id && ['customer','admin'].includes(user.role));
  requireRule(account, 'حساب پیدا نشد.', 404);
  const version = account.detailsVersion ?? 0;
  requireRule(body.version === version, 'مشخصات حساب تغییر کرده است. اطلاعات جدید را دریافت کنید.', 409);
  const name = text(body.name);
  requireRule(name, 'نام لازم است.');
  setAccountClassification(state,actor,account,body);
  checkAccountGroupRates(state,account);
  if (account.role === 'customer') {
    const phone = text(body.phone, 20);
    requireRule(/^09\d{9}$/.test(phone), 'شماره همراه ۱۱ رقمی وارد کنید.');
    requireRule(typeof body.tradingEnabled === 'boolean', 'وضعیت ثبت معامله معتبر نیست.');
    Object.assign(account, { phone, group: body.group===undefined?account.group:text(body.group, 30)||'عادی', tradingEnabled: body.tradingEnabled });
    if (!account.tradingEnabled) state.previews = state.previews.filter(item => item.customerId !== account.id);
  }
  Object.assign(account, { name, detailsVersion: version + 1 });
  audit(state, actor.id, account.role === 'customer' ? 'ویرایش مشتری' : 'ویرایش مغازه‌دار', name);
  return publicUser(account);
}

function rateUpdate(state, user, product, body) {
  checkVersion(product, body);
  product.buy = number(body.buy, 1, maxRate);
  product.sell = number(body.sell, 1, maxRate);
  requireRule(validRates(product), 'نرخ خرید مشتری نمی‌تواند از نرخ فروش مشتری کمتر باشد.');
  if (body.mithqalRates !== undefined) {
    const { buy, sell } = body.mithqalRates ?? {};
    requireRule(product.unit === 'گرم' && Number.isSafeInteger(buy) && Number.isSafeInteger(sell) && buy >= sell &&
      Math.round(buy / gramsPerMithqal) === product.buy && Math.round(sell / gramsPerMithqal) === product.sell, 'فی مثقال با فی گرم هم‌خوانی ندارد.');
    product.mithqalRates = { buy, sell };
  } else delete product.mithqalRates;
  const conflict = state.offsets.find(item => item.productId === product.id && !validRates(prices(product, item)));
  if (conflict) {
    const shop = state.users.find(item => item.id === conflict.shopId);
    throw asError(`با این مظنه، نرخ نهایی فروشگاه «${shop.name}» نامعتبر می‌شود. ابتدا اختلاف نرخ را اصلاح کنید.`);
  }
  validateGroupedRates(state,product);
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
  validateGroupedRates(state,product);
  state.priceHistory[product.id].push({ time: item.updatedAt, shopId: shop.id, buyOffset: item.buyOffset, sellOffset: item.sellOffset });
  audit(state, user.id, reset ? 'بازنشانی اختلاف نرخ' : 'تغییر اختلاف نرخ',
    `${shop.name} · ${product.name} · خرید ${item.buyOffset} / فروش ${item.sellOffset}`);
  return reset ? item : productView(state, user, shop, product);
}

function verifyQuote(state, user, product, side, quantity) {
  requireRule(user.tradingEnabled !== false, 'ثبت معامله برای این حساب متوقف است.', 409);
  const shop = shopOf(state, user);
  requireRule(shop?.active, 'فعالیت فروشگاه متوقف است.', 409);
  requireRule(side === 'buy' || side === 'sell', 'جهت معامله معتبر نیست.');
  requireRule(state.marketOpen && product.active && product[`${side}Open`], 'این سمت معامله در دسترس نیست.', 409);
  requireRule(product.expiresAt === null || product.expiresAt > now(), 'اعتبار نرخ به پایان رسیده است.', 409);
  number(quantity, product[`${side}Min`], product[`${side}Max`]);
  requireRule(product.unit !== 'عدد' || quantity % 1000 === 0, 'تعداد کالا باید صحیح باشد.');
  const adjustment = tradeAdjustment(state,user,product,shop);
  const effective = prices(product, adjustment);
  requireRule(validRates(effective), 'نرخ معتبر نیست. با پشتیبانی تماس بگیرید.', 409);
  const rate = effective[side];
  return {
    shopId: shop.id, baseRate: product[side], offset: adjustment[`${side}Offset`], offsetVersion: adjustment.offsetVersion,
    rate, total: orderTotal(rate, quantity), version: product.version,
  };
}

function recordManualOrder(state, user, body) {
  if (user.role !== 'super') deny();
  const { customerId, productId, side, tradeDate } = body;
  const key = text(body.key, 100);
  const note = text(body.note, 250);
  const status = body.status ?? 'approved';
  requireRule(['approved','rejected'].includes(status), 'وضعیت معامله معتبر نیست.');
  const timestamp = now();
  const today = orderDay(timestamp);
  const midday = typeof tradeDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tradeDate)
    ? Date.parse(tradeDate + 'T12:00:00+03:30') : NaN;
  requireRule(key.length >= 16, 'شناسه درخواست معتبر نیست.');
  requireRule(side === 'buy' || side === 'sell', 'جهت معامله معتبر نیست.');
  requireRule(Number.isFinite(midday) && orderDay(midday) === tradeDate && tradeDate <= today, 'تاریخ معامله معتبر نیست.');
  const quantity = number(body.quantity, 1, 1_000_000);
  const existing = state.orders.find(order => order.manualKey === key);
  if (existing) {
    requireRule(!existing.deletedAt && (existing.manualStatus??existing.status) === status &&
      existing.customerId === customerId && existing.productId === productId && existing.side === side &&
      existing.quantity === quantity && existing.manualQuote === body.quote && existing.manualNote === note &&
      orderDay(existing.createdAt) === tradeDate, 'این شناسه برای معاملهٔ دستی دیگری ثبت شده است.', 409);
    return existing;
  }
  const customer = state.users.find(item => item.id === customerId && item.role === 'customer');
  requireRule(customer, 'مشتری پیدا نشد.', 404);
  const shop = shopOf(state, customer);
  requireRule(shop, 'مغازهٔ مشتری پیدا نشد.', 404);
  const product = findProduct(state, productId);
  requireRule(product.unit !== 'عدد' || quantity % 1000 === 0, 'تعداد کالا باید صحیح باشد.');
  const factor = product.unit === 'گرم' ? gramsPerMithqal : 1;
  const quote = number(body.quote, 1, Math.round(maxRate * factor));
  const rate = number(Math.round(quote / factor), 1, maxRate);
  const createdAt = tradeDate === today ? timestamp : midday;
  const order = {
    id: id(), code: `A-${++state.sequence}`, productId, name: product.name, unit: product.unit,
    customerId, shopId: shop.id, side, quantity, rate, total: orderTotal(rate, quantity), fee: 0,
    status, createdAt, reviewedAt:timestamp, reason: '',
    manual: true, manualKey: key, manualQuote: quote, manualNote: note, manualStatus: status,
  };
  state.orders.unshift(order);
  audit(state, user.id, 'ثبت دستی معامله', order.code);
  return order;
}

function mutate(route, state, user, body) {
  if (route==='/api/price-groups' || route==='/api/price-groups/rates') {
    if (user.role!=='super') deny();
    state.priceGroups??=[];
    if (route==='/api/price-groups') {
      const name=text(body.name,40);
      requireRule(name,'نام گروه لازم است.');
      requireRule(!state.priceGroups.some(group=>group.name===name),'این گروه قبلاً ثبت شده است.',409);
      const group={id:id(),name,fees:{},version:0};
      state.priceGroups.push(group);
      audit(state,user.id,'ایجاد گروه تعرفه',name);
      return group;
    }
    const group=state.priceGroups.find(item=>item.id===body.groupId);
    requireRule(group,'گروه تعرفه پیدا نشد.',404);
    requireRule(group.version===body.version,'فی گروه تغییر کرده است. صفحه را به‌روز کنید.',409);
    const product=findProduct(state,body.id);
    const amount=number(body.amount,0,Math.round(maxRate*(product.unit==='گرم'?gramsPerMithqal:1)));
    if (amount) group.fees[product.id]=amount;
    else delete group.fees[product.id];
    validateGroupedRates(state,product);
    group.version++;
    audit(state,user.id,'تغییر اختلاف فی گروه',`${group.name} · ${product.name}`);
    return group;
  }
  if (route==='/api/settings/approval' || route==='/api/settings/showcase') {
    if (user.role!=='super') deny();
    if (route==='/api/settings/approval') {
      state.approvalSeconds=number(body.seconds,1,2_147_483_647);
      return {seconds:state.approvalSeconds};
    }
    state.showcase=text(body.message,1000);
    return {message:state.showcase};
  }
  if (route === '/api/users') return createAccount(state, user, body);
  if (route === '/api/users/update') return updateAccount(state, user, body);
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
    requireRule(['گرم', 'عدد'].includes(body.unit), 'واحد کالا لازم است.');
    const { name, category, purity, days } = productDetails(body);
    const product = denomination(name, body.unit, 0, 0, days, category, purity);
    product.active = false;
    product.version = 0;
    state.products.push(product);
    return rateUpdate(state, user, product, body);
  }
  if (route === '/api/products/update' || route === '/api/products/delete') {
    if (user.role !== 'super') deny();
    const product = findProduct(state, body.id);
    checkVersion(product, body);
    if (route === '/api/products/update') {
      Object.assign(product, productDetails(body, product.days));
      audit(state, user.id, 'ویرایش کالا', product.name);
    } else {
      product.active = false;
      product.deletedAt = now();
      audit(state, user.id, 'حذف کالا', product.name);
    }
    product.version++;
    return product;
  }
  if (route === '/api/products/status') {
    if (user.role !== 'super') deny();
    const product = findProduct(state, body.id);
    checkVersion(product, body);
    requireRule(typeof body.active === 'boolean', 'وضعیت کالا معتبر نیست.');
    requireRule(!body.active || validRates(product), 'برای فعال‌سازی، ابتدا فی خرید و فروش کالا را ثبت کنید.');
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
    if (!['customer','admin'].includes(user.role)) deny();
    const product = findProduct(state, body.productId);
    const { side, quantity } = body;
    const quote = verifyQuote(state, user, product, side, quantity);
    requireRule((body.version === undefined || body.version === quote.version) &&
      (body.rate === undefined || body.rate === quote.rate), 'مظنه تغییر کرده است. آخرین نرخ را دریافت کنید.', 409);
    const timestamp = now();
    state.previews = state.previews.filter(item => item.expiresAt > timestamp && !item.used);
    const preview = { id: id(), productId: product.id, name: product.name, unit: product.unit, side, quantity, ...quote,
      fee: 0, customerId: user.id, expiresAt: Math.min(product.expiresAt ?? Infinity, timestamp + 60_000) };
    state.previews.push(preview);
    return customerOrder(preview);
  }
  if (route === '/api/orders/manual') return recordManualOrder(state, user, body);
  if (route === '/api/orders') {
    if (!['customer','admin'].includes(user.role)) deny();
    const key = text(body.key, 100);
    requireRule(key.length >= 16, 'شناسه درخواست معتبر نیست.');
    const existing = state.orders.find(order => order.customerId === user.id && order.key === key);
    if (existing) {
      requireRule(!existing.deletedAt && existing.previewId === body.previewId, 'این شناسه برای درخواست دیگری استفاده شده است.', 409);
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
    const createdAt=now();
    state.orders.unshift({ ...preview, previewId: preview.id, id: id(), code: `A-${++state.sequence}`, key,
      status:'pending',createdAt,approvalExpiresAt:createdAt+(state.approvalSeconds??60)*1000,reason:'',expiryAlertSent:false });
    audit(state, user.id, 'ثبت درخواست معامله', state.orders[0].code);
    return customerOrder(state.orders[0]);
  }
  if (route === '/api/orders/status' || route === '/api/orders/delete') {
    if (user.role !== 'super') deny();
    const order = state.orders.find(item => item.id === body.id && !item.deletedAt);
    requireRule(order, 'معامله پیدا نشد.', 404);
    if (route === '/api/orders/delete') {
      order.deletedAt = now();
      audit(state, user.id, 'حذف معامله', order.code);
      return {id:order.id};
    }
    const pending=order.status==='pending'&&order.approvalExpiresAt>now();
    requireRule((pending&&['approved','rejected'].includes(body.action)) ||
      (order.status==='approved'&&body.action==='rejected'), 'این درخواست قابل بررسی نیست یا مهلت آن پایان یافته است.',409);
    const reason = text(body.reason, 250);
    Object.assign(order, {status:body.action,reason:body.action==='rejected'?reason:'',reviewedAt:now(),expiryAlertSent:true});
    audit(state, user.id, body.action==='approved'?'تأیید معامله':'رد معامله', order.code);
    return order;
  }
  throw asError('مسیر پیدا نشد.', 404);
}


stored=seed();
change(addDemoCatalog);
let activeId;
export async function api(path, body) {
  if (path==='config') return {demo:true,dev:false};
  if (path==='logout') { activeId=undefined; return null; }
  const state=change(current=>current);
  if (path==='login') {
    const username=text(body.username,40).toLowerCase();
    const password=text(body.password,120);
    const user=state.users.find(item=>item.username===username && item.active && item.hash===password);
    requireRule(user,'نام کاربری یا رمز معتبر نیست، یا حساب فعال نشده است.',401);
    activeId=user.id;
    return view(state,user);
  }
  const user=state.users.find(item=>item.id===activeId && item.active);
  if (path==='state') return user?view(state,user):null;
  requireRule(user,'دوباره وارد حساب شوید.',401);
  return change(current=>mutate('/api/'+path,current,current.users.find(item=>item.id===activeId),body));
}
// Local equivalent of the server event stream, including automatic expiry.
export function watchOrders(onmessage) {
  let last, closed=false;
  const emit=()=>{
    if(closed) return;
    const state=change(current=>current);
    const user=state.users.find(item=>item.id===activeId&&item.active);
    if(!user) return;
    const since=now()-day;
    const names=new Map(state.users.map(item=>[item.id,item.name]));
    const data=JSON.stringify(visibleOrders(state,user).filter(order=>
      (user.role==='super'&&order.status==='pending')||order.reviewedAt>=since).slice(0,100).map(order=>({
      id:order.id,code:order.code,side:order.side,status:order.status,customer:names.get(order.customerId),
      reviewedAt:order.reviewedAt,deadline:order.status==='pending'?order.approvalExpiresAt:0
    })));
    if(data!==last){last=data;onmessage({data});}
  };
  const timer=setInterval(emit,500);
  return {close(){closed=true;clearInterval(timer);}};
}
