import {brand, icon, iconBtn, roleIcons, fontSizes, e, n, latin, date, orderDay, time, timeSeconds, stamp, today, labels, tag, status, table, tomans, stackedRate, displayedQuote, orderMithqalQuote, orderNoticeTitle, signed, total, instrument, select, link, canTrade, isExpired, empty} from './ui.js';
import {chart, selected, trend} from './chart.js';
import {tradingBalances} from './ledger.js';

const accountPages = ['customers','admins'];
const menuPages = ['products',...accountPages,'price-groups','display','showcase'];
const routes = {
  customer:['home','market','orders','ledger'],
  admin:['home','market','orders','account-orders','customers','ledger'],
  super:['home','orders','account-orders','notifications','ledger','settings',...menuPages],
};
const menu = {
  home:['dashboard','داشبورد'], market:['chart','بازار طلا'], orders:['orders','معاملات من'], ledger:['wallet','تراز'],
  notifications:['bell','اعلانات'],showcase:['shop','ویترین مغازه'],
  'account-orders':['orders','معاملات حساب'],'price-groups':['users','گروه‌های تعرفه'],
  customers:['users','مشتریان'],admins:['shop','مغازه‌داران'],products:['box','مدیریت کالا'],display:['eye','نمایش'],settings:['menu','منو']
};
const quick = {customer:'خرید و فروش و پیگیری معاملات',admin:'تنظیم فی و مدیریت مشتریان',super:'قیمت پایه، حساب‌ها و تسویه'};
export const roleOptions = role => Object.keys(quick).map(key=>`<button class="role-btn" data-action="quick" data-id="${key}" ${role===key?'aria-current="true"':''}>
  <span class="role-icon">${icon(roleIcons[key],23)}</span><span><b>پنل ${labels[key]}</b><small>${quick[key]}</small></span>${icon(role===key?'check':'prev',17)}</button>`).join('');
export function loginView(demo) {
  return `<main class="login"><section class="login-art">${brand}<div class="art-center"><div class="orbit"></div><img src="./bullion.webp" alt="">
    <h1>بازار طلای عیار</h1><p>از مشاهدهٔ مظنه تا ثبت معامله و تسویه</p></div>
    <div class="fineprint">${icon('admin',17)} محیط آزمایشی · بدون جابه‌جایی واقعی پول یا طلا</div></section>
    <section class="login-side"><div class="login-body">${brand}<h2>ورود به عیار</h2>
      <form data-form="login" class="stack">
        <label>نام کاربری<input dir="ltr" name="username" autocomplete="username" required maxlength="40"></label>
        <label>رمز عبور<span class="password"><input dir="ltr" name="password" type="password" autocomplete="current-password" maxlength="120" required>${iconBtn('password','eye','نمایش رمز عبور')}</span></label>
        <button class="btn primary">ورود به حساب ${icon('left')}</button>
      </form>${demo?`<div class="or">ورود سریع به پنل‌های آزمایشی</div><div class="role-list">${roleOptions()}</div>`:''}</div></section></main>`;
}
const currentTitle = (role,key) => {
  if (key==='market') return {customer:'بازار طلا',admin:'تنظیم فی مغازه'}[role];
  if (key==='orders' && role!=='customer') return 'معاملات';
  return menu[key][1];
};
function shell(s,content) {
  const {role,name} = s.user;
  const title = currentTitle(role,s.page);
  const isSuper=role==='super';
  const items=routes[role].filter(key=>key!=='account-orders'&&!(isSuper&&menuPages.includes(key)));
  const activePage = isSuper&&menuPages.includes(s.page)?'settings':s.page==='account-orders'?'orders':s.page;
  const tradingNotice = s.shopActive===false?'مغازهٔ شما غیرفعال است. امکان ثبت درخواست جدید ندارید.'
    : role==='customer'&&s.user.tradingEnabled===false?'ثبت معامله برای حساب شما متوقف است.':'';
  const nav = key=>`<button class="nav-item" data-page="${key}" ${activePage===key?'aria-current="page"':''}>${icon(menu[key][0],21)}${currentTitle(role,key)}
    ${key==='notifications'?'<span class="count" data-request-badge hidden></span>':''}
    ${key==='orders'?'<span class="count" data-order-count hidden></span>':''}</button>`;
  const extra = `${isSuper?'':`<button class="nav-item" data-action="profile">${icon('user')}حساب کاربری</button>
    <button class="nav-item" data-action="help">${icon('help')}راهنمای عیار</button>`}
    ${s.install?`<button class="nav-item" data-action="install">${icon('download')}نصب برنامه</button>`:''}`;
  const switchContent = `<span class="role-icon">${icon(roleIcons[role],21)}</span><span><b>پنل ${labels[role]}</b><small>${s.demo?'تغییر پنل آزمایشی':'اطلاعات حساب'}</small></span>${icon(s.demo?'swap':'prev',17)}`;
  const roleSwitch = isSuper&&!s.demo
    ? `<button class="switch" data-page="settings">${switchContent}</button>`
    : `<button class="switch" data-action="${s.demo?'switch':'profile'}" title="${s.demo?'تغییر پنل آزمایشی':'حساب کاربری'}">${switchContent}</button>`;
  return `<div class="layout"><div class="scrim" data-action="menu"></div>
    <aside class="sidebar" id="sidebar">${brand}
      ${roleSwitch}
      <nav aria-label="منوی پنل"><div class="nav-label">منوی اصلی</div>${items.map(nav).join('')}
        ${extra.trim()?`<div class="nav-label">تنظیمات</div>${extra}`:''}</nav>
      ${isSuper?'':`<div class="sidebar-end"><button class="nav-item exit" data-action="logout">${icon('logout')}خروج از حساب</button></div>`}
    </aside>
    <div class="work"><header class="topbar"><div class="top-inner">
      <div class="top-right">${iconBtn('menu','menu','منو',23,'aria-controls="sidebar" aria-expanded="false"')}<h1>${title}</h1>
        <span class="date">${icon('calendar',18)}${today(Date.now())}</span></div>
      <div class="top-left">
        ${tag(!s.connected?'قطع ارتباط':s.marketOpen?'بازار باز است':'بازار بسته است',`dot ${s.connected&&s.marketOpen?'green':'red'}`)}
        <div class="tools">${iconBtn('theme',s.dark?'sun':'moon',s.dark?'حالت روشن':'حالت تیره',21)}
        <div class="alarm">${iconBtn('notices','bell','اعلان‌ها',21,
          `aria-controls="order-notices" aria-expanded="${!!s.noticesOpen}"`)}</div></div>
        ${isSuper?'':`<button class="profile" data-action="profile" aria-label="حساب ${e(name)}"><span class="avatar">${e(name.split(/\s+/).slice(0,2).map(v=>v[0]).join(' '))}</span><b>${e(name)}</b>${icon('down',15)}</button>`}
      </div>${s.noticesOpen?recentNotices(s):''}</div>
    </header><main class="content">${tradingNotice?`<p class="notice">${tradingNotice}</p>`:''}${content}
    <footer>عیار · نسخهٔ آزمایشی معاملات طلا</footer></main>
    <nav class="phone-nav" aria-label="میان‌برها">${(isSuper?items:items.slice(0,4)).map(nav).join('')}${isSuper?'':`<button class="nav-item" data-action="menu">${icon('menu')}بیشتر</button>`}</nav>
    </div></div>`;
}
const head = (title,action='',note='') => `<div class="card-head"><div><h2>${title}</h2>${note?`<p>${note}</p>`:''}</div>${action}</div>`;
const addBtn = (action,title,id='') => `<button class="btn primary" data-action="${action}" data-id="${id}">${icon('plus',18)}${title}</button>`;
const smallBtn = (action,id,text,mark='') => `<button class="btn small" data-action="${action}" data-id="${id}">${mark?icon(mark,16):''}${text}</button>`;
const marketToggle = s => `<button class="btn small ${s.marketOpen?'danger':'primary'}" data-action="market">${icon(s.marketOpen?'pause':'check',17)}${s.marketOpen?'توقف بازار':'باز کردن بازار'}</button>`;
const ownerName = (s,user) => user.owner==='super'?'مستقیم عیار':s.users.find(u=>u.id===user.owner)?.name ?? '—';

function balances(s) {
  const units = new Map();
  let grams=0, coins=0, cash=0, value=0, priced=true;
  for (const entry of s.ledger) {
    units.set(entry.productId,(units.get(entry.productId)??0)+entry.quantity);
    if (entry.unit==='گرم') grams+=entry.quantity; else coins+=entry.quantity;
    cash+=entry.cash;
  }
  for (const [id,qty] of units) {
    const p = s.products.find(i=>i.id===id);
    if (qty && (!p || isExpired(p) || !p.active)) priced=false;
    else if (qty) value+=Math.sign(qty)*total(p.sell,Math.abs(qty));
  }
  return {grams:grams/1000,coins:coins/1000,cash,value:priced?value:null,units};
}
export function portfolio(s) {
  const {role} = s.user;
  const customer = role==='customer';
  const p = selected(s);
  const b = balances(s);
  const approved = s.orders.filter(o=>o.status==='approved');
  const top = customer?'ارزش تقریبی دارایی':'ارزش معاملات تأییدشده';
  const value = customer?b.value:approved.reduce((sum,o)=>sum+o.total,0);
  const info = customer?'بر اساس نرخ فروش طلا و سکه':`${n(approved.length)} معامله در مجموع`;
  const stats = customer? [['gold','طلای وزنی',n(b.grams),'گرم'],['box','سکه',n(b.coins),'عدد']]:
    [['check','تأییدشده',n(approved.length),''],['close','ردشده',n(s.orders.filter(i=>i.status==='rejected').length),'']];
  const trade = (side,cls)=>`<button class="btn ${cls}" data-action="trade" data-side="${side}" data-id="${p?.id??''}" ${canTrade(s,p,side)?'':'disabled'}>${icon(side==='buy'?'plus':'minus',19)} ${labels[side]} ${p?.unit==='عدد'?'سکه':'طلا'}</button>`;
  return `<section class="summary ${s.mask?'masked':''} ${Math.abs(value)>=1_000_000_000?'long-value':''}">
    <img src="./bullion.webp" alt="" class="stack-art">
    <div class="sum-label">${top}${iconBtn('mask',s.mask?'hidden':'eye',s.mask?'نمایش موجودی':'پنهان کردن موجودی',18)}</div>
    <div class="sum-value"><span class="sensitive">${value===null?'—':tomans(value)}</span></div>
    <p>${value===null?'نرخ معتبر در دسترس نیست':info}</p>
    <div class="sum-stats">${stats.map(([mark,key,num,unit])=>`<div><span>${icon(mark,17)}${key}</span><strong class="sensitive">${num} <small>${unit}</small></strong></div>`).join('')}</div>
    <div class="sum-actions">${customer?trade('buy','primary')+trade('sell','glass'):
      `<button class="btn primary" data-page="market">${icon('sliders',17)}تنظیم فی</button><button class="btn glass" data-action="user" data-id="customer">${icon('plus',17)}افزودن مشتری</button>`}
    </div></section>`;
}
function rates(s, full=false) {
  const {role} = s.user;
  const customer = role==='customer', admin = role==='admin';
  const rateEditor = role==='super'&&!full;
  const products=s.products.filter(p=>p.active||full);
  const buy=customer?'خرید شما':admin?'خرید مشتری':'خرید پایه';
  const sell=customer?'فروش شما':admin?'فروش مشتری':'فروش پایه';
  const rows=products.map(p=>{
    const byWeight = rateEditor && p.unit==='گرم';
    const display = side => displayedQuote(p,side);
    const trade = canTrade(s,p,'buy') || canTrade(s,p,'sell');
    const action = customer?`<button class="btn small deal" data-action="trade" data-side="${canTrade(s,p,'buy')?'buy':'sell'}" data-id="${p.id}" ${trade?'':'disabled'}>معامله ${icon('left',16)}</button>`:
      admin?`<div class="actions rate-toolbar">${smallBtn('offset',p.id,'تنظیم فی','sliders')}
        <button class="btn small" data-action="trade" data-side="${canTrade(s,p,'buy')?'buy':'sell'}" data-id="${e(p.id)}" ${trade?'':'disabled'}>درخواست خرید/فروش</button></div>`
        :smallBtn('rate',p.id,'ویرایش فی','edit');
    const price = side => {
      const amount = rateEditor
        ? stackedRate(display(side),byWeight?p[side]:undefined)
        : tomans(p[side]);
      const step = (mark, label, delta) => iconBtn('rate-step',mark,`${label} مظنهٔ ${labels[side==='buy'?'sell':'buy']} ${e(p.name)} به اندازهٔ ${n(Math.abs(delta))} تومان برای هر ${e(p.unit)}`,15,
        `data-id="${e(p.id)}" data-side="${side}" data-delta="${delta}"`);
      const controls = rateEditor
        ? `<span class="rate-stepper">${amount}<span class="rate-step-buttons">${step('plus','افزایش',s.rateSteps.plus)}${step('minus','کاهش',-s.rateSteps.minus)}</span></span>`
        : amount;
      return `${controls}${p[side+'Open']?'':'<small class="sub red-text">متوقف</small>'}
      ${admin && full?`<small class="sub">پایه ${n(side==='buy'?p.baseBuy:p.baseSell)} (${signed(p[side+'Offset'])})</small>`:''}`;
    };
    const gap = rateEditor ? `<form class="rate-gap" data-form="rate-gap" data-id="${e(p.id)}" data-version="${p.version}">
      <input name="gap" dir="ltr" inputmode="numeric" maxlength="18" required
        aria-label="اختلاف مظنهٔ ${e(p.name)} به تومان برای هر ${byWeight?'مثقال':e(p.unit)}" value="${n(display('buy')-display('sell'))}">
      <button class="btn small" type="submit" aria-label="ذخیرهٔ اختلاف مظنهٔ ${e(p.name)}">ذخیره</button>
    </form>` : trend(p);
    const purity = p.purity?`عیار ${e(p.purity)}`:'';
    const sub = !p.active?'متوقف':isExpired(p)?'منقضی':rateEditor?purity:[`هر ${e(p.unit)}`,purity].filter(Boolean).join(' · ');
    return [`<button class="item-btn" data-action="chart" data-id="${p.id}" title="مشاهدهٔ نمودار">${instrument(p,sub)}</button>`,
      price(rateEditor?'sell':'buy'),price(rateEditor?'buy':'sell'),gap,...(full?[`<bdi>${time(p.updatedAt)}</bdi><small class="sub">${date(p.updatedAt)}</small>`]:[]),action];
  });
  const title = full ? currentTitle(role,'market'):'تابلوی قیمت‌ها';
  const action = rateEditor?`<div class="actions rate-toolbar">${link('products','مدیریت کالا')}${marketToggle(s)}</div>`:full?iconBtn('refresh','refresh','به‌روزرسانی نرخ‌ها'):link('market',customer?'مشاهده بازار':'تنظیم فی مغازه');
  const note = full?(admin?'اختلاف مثبت یا منفی را برای هر واحد به تومان تعیین کنید.':customer?`نرخ هر واحد برای شما · ${e(s.shopName)}`:'فی پایه خرید و فروش از دید مشتری، به تومان'):'';
  const noItems = role==='super'?`${link('products','افزودن یا فعال‌سازی کالا')}`:'کالایی در دسترس نیست.';
  const fourth = rateEditor?'اختلاف مظنه':'تغییرات ۲۴ ساعت';
  const settings = rateEditor ? `<form class="rate-step-settings" data-form="rate-steps" aria-label="گام تغییر قیمت">
    <b>گام تغییر قیمت</b>
    <label>${icon('plus',15)}<input dir="ltr" name="plus" aria-label="گام افزایش" inputmode="numeric" maxlength="18" value="${n(s.rateSteps.plus)}" required></label>
    <label>${icon('minus',15)}<input dir="ltr" name="minus" aria-label="گام کاهش" inputmode="numeric" maxlength="18" value="${n(s.rateSteps.minus)}" required></label>
    <button class="btn small" type="submit">ذخیره</button>
  </form>` : '';
  return `<section class="card rates">${head(title,action,note)}${settings}${table(['نام کالا',buy,sell,fourth,...(full?['آخرین تغییر']:[]),'عملیات'],rows,noItems,rateEditor?'rates-table rates-with-gap':'rates-table')}</section>`;
}
export function orderTable(s,orders,daily=false) {
  const customer=s.user.role==='customer';
  const rows=orders.map(o=>{
    const shopId=o.shopId??s.users.find(u=>u.id===o.customerId)?.owner;
    const shop=shopId==='super'?'مستقیم عیار':s.users.find(u=>u.id===shopId)?.name;
    const buyer=daily&&shop?`${e(o.customer)}<small class="sub">${e(shop)}</small>`:e(o.customer);
    const description=daily?`<bdi>${e(o.code)}</bdi> · <bdi>${time(o.createdAt)}</bdi>`:stamp(o.createdAt);
    const mithqal=daily?orderMithqalQuote(o):null;
    const rate=mithqal===null?tomans(o.rate):stackedRate(mithqal,o.rate);
    return [
      instrument(o,description),...(customer?[]:[buyer]),
      `<span class="side ${o.side}">${icon(o.side==='buy'?'rise':'fall',15)} ${labels[o.side]}</span>`,
      `${n(o.quantity/1000)} ${e(o.unit)}`,...(daily?[rate]:[]),tomans(o.total),
      o.reviewedAt?`<span data-order-result="${e(o.id)}">${status(o.status)}</span>`:status(o.status),
      daily?smallBtn('details',o.id,'جزئیات'):iconBtn('details','prev',`جزئیات ${o.code}`,18,`data-id="${o.id}"`)
    ];
  });
  return table(['کالا',...(customer?[]:['مشتری']),'نوع معامله','مقدار',...(daily?['فی واحد']:[]),'مبلغ کل','وضعیت',daily?'عملیات':'جزئیات'],rows,
    'معامله‌ای برای نمایش وجود ندارد.','orders-table');
}
const finalOrderTones = [['approved','green'],['rejected','red']];
const finalOrders = orders => orders.filter(order=>finalOrderTones.some(([status])=>order.status===status));
function home(s) {
  if (s.user.role==='super') return rates(s);
  const showcase=s.showcase?`<section class="card showcase-note"><h2>ویترین مغازه</h2><p>${e(s.showcase)}</p></section>`:'';
  return `${showcase}<div class="overview">${portfolio(s)}${chart(s)}</div>${rates(s)}
    <section class="card">${head('آخرین معاملات',link('orders','همه معاملات'))}${orderTable(s,finalOrders(s.orders).slice(0,5))}</section>`;
}
function filterBar(s,placeholder,fields,live=false) {
  return `<form class="filters" data-form="${live?'directory-filter':'filter'}">
    <label class="search">${icon('search',18)}<input name="query" aria-label="جست‌وجو" placeholder="${placeholder}" value="${e(s.filters.query)}"></label>
    ${fields.map(([name,title,options])=>select(name,s.filters[name],[['',title],...options],`aria-label="${title}"`)).join('')}
    ${live?'':'<button class="btn small" type="submit">اعمال فیلتر</button>'}${live||Object.values(s.filters).some(Boolean)?iconBtn('clear','close','پاک کردن فیلترها',17):''}</form>`;
}
const matches = (item,query) => !query || latin(item).toLowerCase().includes(latin(query).toLowerCase());
const orderStatuses = finalOrderTones.map(([key])=>[key,labels[key]]);

function dailyOrders(s, orders, detailed) {
  if (!orders.length) return empty('معامله‌ای با این فیلترها پیدا نشد.');
  const groups = new Map();
  for (const order of orders) {
    const day=orderDay(order.createdAt);
    if (!groups.has(day)) groups.set(day,[]);
    groups.get(day).push(order);
  }
  const todayKey=orderDay(Date.now());
  return `<div class="daily-orders">${[...groups].map(([day,items],index)=>{
    const dayLabel = `${day===todayKey?'امروز · ':''}${today(items[0].createdAt)}`;
    const counters = finalOrderTones.map(([key,tone])=>
      tag(`${labels[key]} ${n(items.filter(item=>item.status===key).length)}`,tone)).join('');
    const open = s.orderDays?.get(day) ?? (index===0&&!s.unseenOrderDays?.has(day));
    return `<details class="order-day" data-order-day="${day}" ${open?'open':''}>
      <summary><span class="order-day-name">${icon('down',16)}<b>${dayLabel}</b><span class="count" data-order-count="${day}" hidden></span></span><span class="order-day-status">${counters}</span></summary>
      ${orderTable(s,items,detailed)}
    </details>`;
  }).join('')}</div>`;
}

function orders(s) {
  const f=s.filters;
  const daily=s.user.role==='super';
  const users=new Map(s.users.map(user=>[user.id,user]));
  const shopOfOrder=order=>order.shopId??users.get(order.customerId)?.owner;
  const accountPage=s.page==='account-orders';
  const selectedAccount=accountPage?users.get(s.orderAccountId):null;
  if (accountPage&&!selectedAccount) return empty('این حساب پیدا نشد.');
  const source=finalOrders(s.orders).filter(order=>!selectedAccount||order.customerId===selectedAccount.id||
    (selectedAccount.role==='admin'&&shopOfOrder(order)===selectedAccount.id));
  if (daily) source.sort((a,b)=>b.createdAt-a.createdAt);
  const dates = [...new Map(source.map(o=>[daily?orderDay(o.createdAt):date(o.createdAt),date(o.createdAt)]))];
  const subset = source.filter(o=>(!f.status||o.status===f.status) && (!f.client||f.client===o.customerId) &&
    (!f.shop||f.shop===shopOfOrder(o)) &&
    (!f.product||f.product===o.productId) && (!f.day||date(o.createdAt)===f.day) &&
    (!f.side||o.side===f.side) && (!f.from||orderDay(o.createdAt)>=f.from) && (!f.to||orderDay(o.createdAt)<=f.to) &&
    matches([o.code,users.get(o.customerId)?.name??o.customer,o.name,users.get(o.customerId)?.accountingCode,
      users.get(shopOfOrder(o))?.name,users.get(shopOfOrder(o))?.accountingCode].join(' '),f.query));
  const refresh = iconBtn('refresh','refresh','به‌روزرسانی');
  const action=selectedAccount?link(selectedAccount.role==='admin'?'admins':'customers','بازگشت به فهرست'):
    daily?addBtn('manual-order','افزودن دستی معامله'):alertButton;
  const title=selectedAccount?`معاملات ${e(selectedAccount.name)}`:'سوابق معاملات';
  const accountingCode=selectedAccount?.accountingCode?`کد حسابداری <bdi>${e(selectedAccount.accountingCode)}</bdi>`:'';
  return `<section class="card">${head(`${title} (${n(subset.length)})`,`<div class="actions">${action}${refresh}</div>`,accountingCode)}
    ${filterBar(s,s.user.role==='customer'?'کد یا نام کالا':'نام، کد حسابداری، کد معامله یا کالا',[
      ...(daily?[
        ['from','از تاریخ',dates],['to','تا تاریخ',dates],['side','خرید یا فروش',['buy','sell'].map(key=>[key,labels[key]])],
      ]:[]),
      ['status','همه وضعیت‌ها',orderStatuses],
      ['product','همه کالاها',[...new Map(source.map(o=>[o.productId,o.name]))]],
      ...(!daily?[['day','همه تاریخ‌ها',dates]]:[]),
      ...(!selectedAccount&&s.user.role!=='customer'?[['client','همه مشتریان',s.users.filter(u=>u.role==='customer').map(u=>[u.id,`${u.name} · ${u.accountingCode||u.code}`])]]:[]),
      ...(!selectedAccount&&daily?[['shop','همه مغازه‌ها',[['super','مستقیم عیار'],...s.users.filter(u=>u.role==='admin').map(u=>[u.id,u.name])]]]:[])
    ])}${dailyOrders(s,subset,daily)}</section>`;
}
function shopCustomers(s) {
  const f=s.filters;
  const all=s.users.filter(u=>u.role==='customer');
  const rows=all.filter(u=>(!f.active||String(u.active)===f.active) && (!f.group||u.group===f.group) &&
    matches([u.name,u.username,u.code,u.accountingCode,u.phone].join(' '),f.query));
  const groups=[...new Set(all.map(u=>u.group))].map(group=>[group,group]);
  return `<section class="card">${head(`مشتریان (${n(rows.length)})`,addBtn('user','افزودن مشتری','customer'))}
    ${filterBar(s,'نام، کد یا شماره همراه',[
      ['active','همه وضعیت‌ها',[['true','فعال'],['false','غیرفعال']]],['group','همه گروه‌ها',groups],
    ])}
    ${table(['نام','نام کاربری','تلفن همراه','گروه','وضعیت','عملیات'],rows.map(u=>[
      `<button type="button" class="item-btn" title="مشاهده معاملات" data-action="user-orders" data-id="${u.id}"><b>${e(u.name)}</b>${u.code?`<small class="sub"><bdi>${e(u.accountingCode||u.code)}</bdi></small>`:''}</button>`,`<bdi>${e(u.username)}</bdi>`,
      `<bdi dir="ltr">${e(u.phone)}</bdi>`,e(u.group),
      tag(u.active?'فعال':u.suspended?'مسدود':'در انتظار فعال‌سازی',u.active?'green':u.suspended?'red':'amber'),
      !u.active&&!u.suspended?smallBtn('user-status',u.id,'فعال‌سازی'):smallBtn('user-orders',u.id,'معاملات')
    ]),'حسابی برای نمایش وجود ندارد.')}</section>`;
}
const customerStatuses = {
  active:['فعال','green'], pending:['در انتظار فعال‌سازی','amber'], suspended:['غیرفعال','red'],
};
const customerStatus = user => user.active?'active':user.suspended?'suspended':'pending';

const accountGroup=(s,user)=>s.priceGroups?.find(group=>group.id===user.priceGroupId)?.name??user.group??'—';
function customerResults(s) {
  const {status:filterStatus,group,owner,query}=s.filters;
  const rows=s.users.filter(user=>user.role==='customer' &&
    (!filterStatus||customerStatus(user)===filterStatus) && (!group||accountGroup(s,user)===group) && (!owner||user.owner===owner) &&
    matches([user.name,user.code,user.accountingCode,user.phone].join(' '),query)).map(user=>[
      `<b>${e(user.name)}</b><small class="sub"><bdi>${e(user.accountingCode||user.code)}</bdi></small>`,
      `<bdi dir="ltr">${e(user.phone)}</bdi>`,
      `${e(accountGroup(s,user))}<small class="sub">${e(ownerName(s,user))}</small>`,
      `<div class="customer-status">${tag(...customerStatuses[customerStatus(user)])}
        ${user.active&&user.tradingEnabled===false?tag('معامله متوقف','amber'):''}</div>`,
      `<div class="actions directory-actions">${smallBtn('customer-edit',user.id,'ویرایش')}
        ${smallBtn('user-orders',user.id,'معاملات')}${smallBtn('user-status',user.id,user.active?'توقف حساب':'فعال‌سازی')}</div>`,
    ]);
  return table(['مشتری','شماره همراه','گروه و مغازه','وضعیت','عملیات'],rows,'مشتری‌ای با این فیلترها پیدا نشد.','customers-table');
}

function shopResults(s) {
  const {status:filterStatus,query,group}=s.filters;
  const customerCounts=new Map();
  for (const user of s.users) {
    if (user.role==='customer') customerCounts.set(user.owner,(customerCounts.get(user.owner)??0)+1);
  }
  const rows=s.users.filter(user=>user.role==='admin' &&
    (!filterStatus||filterStatus===(user.active?'active':'suspended')) &&
    (!group||accountGroup(s,user)===group) &&
    matches([user.name,user.username,user.accountingCode].join(' '),query)).map(shop=>[
      `<b>${e(shop.name)}</b><small class="sub"><bdi>${e(shop.accountingCode||shop.username)}</bdi></small>`,
      smallBtn('shop-customers',shop.id,`${n(customerCounts.get(shop.id)??0)} مشتری`),
      e(accountGroup(s,shop)),
      `<div class="shop-status">${tag(...customerStatuses[shop.active?'active':'suspended'])}
        ${smallBtn('user-status',shop.id,shop.active?'توقف':'فعال‌سازی')}</div>`,
      `<div class="actions directory-actions">${smallBtn('shop-edit',shop.id,'ویرایش')}
        ${smallBtn('shop-rates',shop.id,'فی مغازه')}${smallBtn('shop-orders',shop.id,'معاملات')}</div>`,
    ]);
  return table(['مغازه‌دار','مشتریان','گروه','وضعیت','عملیات'],rows,'مغازه‌داری با این فیلترها پیدا نشد.','shops-table');
}

export function directoryResults(s) {
  return s.page==='admins'?shopResults(s):customerResults(s);
}
function directory(s,role,title,placeholder,fields) {
  return `<section class="card">
    <div class="card-head directory-toolbar"><div class="actions">${addBtn('user',title,role)}
      ${link('price-groups','گروه‌های تعرفه')}</div></div>
    ${filterBar(s,placeholder,fields,true)}
    <div data-directory-results>${directoryResults(s)}</div>
  </section>`;
}
function customers(s) {
  if (s.user.role!=='super') return shopCustomers(s);
  const groups=[...new Set(s.users.filter(user=>user.role==='customer').map(user=>accountGroup(s,user)))];
  const shops=s.users.filter(user=>user.role==='admin').map(user=>[user.id,user.name]);
  return directory(s,'customer','افزودن مشتری','نام، کد حسابداری یا شماره همراه',[
      ['status','همه وضعیت‌ها',Object.entries(customerStatuses).map(([key,[label]])=>[key,label])],
      ['group','همه گروه‌ها',groups.map(group=>[group,group])],
      ['owner','همه مغازه‌ها',[['super','مستقیم عیار'],...shops]],
  ]);
}
function shops(s) {
  const groups=(s.priceGroups??[]).map(group=>[group.name,group.name]);
  return directory(s,'admin','افزودن مغازه‌دار','نام، نام کاربری یا کد حسابداری',[
    ['status','همه وضعیت‌ها',[['active','فعال'],['suspended','غیرفعال']]],
    ['group','همه گروه‌ها',groups],
  ]);
}
function priceGroups(s) {
  const groups=s.priceGroups??[];
  const selected=groups.find(group=>group.id===s.selectedPriceGroup)??groups[0];
  const rows=s.products.map(product=>[
    instrument(product),
    `<form class="rate-gap" data-form="group-rate" data-id="${e(product.id)}" data-group="${e(selected?.id)}" data-version="${selected?.version}">
      <input aria-label="اختلاف فی ${e(product.name)}" name="amount" dir="ltr" inputmode="numeric" required maxlength="18" value="${n(selected?.fees[product.id]??0)}">
      <button class="btn small" type="submit">ذخیره</button>
    </form>`,
    product.unit==='گرم'?'هر مثقال':'هر عدد',
  ]);
  return `<section class="card">${head('گروه‌های تعرفه',addBtn('price-group','افزودن گروه'))}
    ${selected?`<div class="filters"><label>گروه تعرفه ${select('priceGroup',selected.id,groups.map(group=>[group.id,group.name]),'data-select-price-group')}</label></div>
      ${table(['کالا','اختلاف فی به تومان','واحد'],rows,'کالایی برای تنظیم تعرفه وجود ندارد.')}`
      :empty('هنوز گروه تعرفه‌ای ایجاد نشده است.')}</section>`;
}
function products(s) {
  const rows=s.products.map(p=>[
    instrument(p),tag(p.active?'فعال':'غیرفعال',p.active?'green':'amber'),
    `<div class="actions product-actions">${smallBtn('product-edit',p.id,'ویرایش کالا','edit')}
        ${smallBtn('product-status',p.id,p.active?'توقف':'فعال‌سازی')}
        <button class="btn small danger" data-action="product-delete" data-id="${e(p.id)}">حذف کالا</button></div>`]);
  return `<section class="card"><div class="card-head product-toolbar">${addBtn('product','افزودن کالا')}</div>
    ${table(['کالا','وضعیت','عملیات'],rows,'هنوز کالایی اضافه نشده است.','products-table',s.products.map(p=>p.active?'':'product-paused'))}</section>`;
}
function managerLedger(s) {
  const {client,shop,product,query}=s.filters;
  const customers=new Map(s.users.map(user=>[user.id,user]));
  const orderShop=order=>order.shopId??customers.get(order.customerId)?.owner??'super';
  const selected=s.orders.filter(order=>order.status==='approved' &&
    (!client||order.customerId===client) && (!shop||shop===orderShop(order)) &&
    (!product||order.productId===product) && matches([order.code,order.customer,order.name].join(' '),query));
  const rows=tradingBalances(selected,s.products,s.ledger,order=>order.customerId===orderShop(order)?'super':orderShop(order));
  const profit=s.ledgerView==='profit';
  return `<section class="card ledger-filters"><div class="card-head">
      <div class="actions ledger-switch" role="group" aria-label="نوع گزارش">
        <button class="btn small" data-action="ledger-view" data-id="balance" aria-pressed="${!profit}">${icon('wallet',17)}تراز کل</button>
        <button class="btn small" data-action="ledger-view" data-id="profit" aria-pressed="${profit}">${icon('chart',17)}سود و زیان</button>
      </div>${iconBtn('refresh','refresh','به‌روزرسانی')}
    </div>
    ${filterBar(s,'جست‌وجوی مشتری، کد یا کالا',[
      ['client','همه مشتریان',s.users.filter(u=>u.role==='customer').map(u=>[u.id,u.name])],
      ['shop','همه مغازه‌ها',[['super','مستقیم عیار'],...s.users.filter(u=>u.role==='admin').map(u=>[u.id,u.name])]],
      ['product','همه کالاها',[...new Map(s.orders.map(order=>[order.productId,order.name]))]],
    ])}
    </section>
    ${profit?profitReport(rows):balanceReport(rows)}`;
}

function reportStats(items) {
  return `<div class="stats ledger-stats">${items.map(([mark,title,value])=>
    `<article class="card"><span>${icon(mark,18)}${title}</span><b>${value}</b></article>`).join('')}</div>`;
}

function balanceReport(rows) {
  const grams=rows.filter(row=>row.item.unit==='گرم').reduce((sum,row)=>sum+row.quantity,0);
  const pieces=rows.filter(row=>row.item.unit==='عدد').reduce((sum,row)=>sum+row.quantity,0);
  const cash=rows.reduce((sum,row)=>sum+row.cash,0n);
  return `${reportStats([
    ['gold','تراز وزنی مشتریان',`${signed(grams/1000)} <small>گرم</small>`],
    ['box','تراز کالای تعدادی',`${signed(pieces/1000)} <small>عدد</small>`],
    ['wallet','خالص نقدی مشتریان',`${signed(cash)} <small>تومان</small>`],
  ])}
  <section class="card">${head('تراز به تفکیک کالا')}
    ${table(['کالا','تراز مقدار','مظنهٔ بستن تراز','خالص نقدی مشتریان','تعداد تأییدشده'],rows.map(row=>{
      const {item,quantity}=row;
      const quote=quantity&&item.active&&!isExpired(item)?displayedQuote(item,quantity>0?'sell':'buy'):null;
      return [instrument(item),`${signed(quantity/1000)} ${e(item.unit)}`,
        quote===null?'—':`${tomans(quote)} <small>${item.unit==='گرم'?'مثقال':'هر عدد'}</small>`,
        `${signed(row.cash)} تومان`,n(row.count)];
    }),'ترازی برای این فیلترها وجود ندارد.')}
  </section>`;
}

function profitReport(rows) {
  const closed=rows.reduce((sum,row)=>sum+row.closed,0n);
  const open=rows.some(row=>row.open===null)?null:rows.reduce((sum,row)=>sum+row.open,0n);
  const money=value=>value===null?'—':`<strong class="${value>0n?'green-text':value<0n?'red-text':''}">${signed(value)}</strong> <small>تومان</small>`;
  return `${reportStats([
    ['check','سود و زیان بسته',money(closed)],
    ['clock','برآورد سود و زیان باز',money(open)],
    ['chart','برآورد سود و زیان کل',money(open===null?null:closed+open)],
  ])}
  <section class="card">${head('سود و زیان به تفکیک کالا','',
    'سمت مقابل ثبت‌کننده · در محدودهٔ فیلترها · تطبیق از قدیمی‌ترین معامله برای هر کالا و مغازه · برآورد باز با مظنهٔ پایهٔ فعلی')}
    ${table(['کالا','جمع خرید','جمع فروش','بسته','باز','کل'],rows.map(row=>[
      instrument(row.item),tomans(row.buy),tomans(row.sell),money(row.closed),money(row.open),money(row.open===null?null:row.closed+row.open),
    ]),'معاملهٔ تأییدشده‌ای برای این فیلترها وجود ندارد.')}
  </section>`;
}

function ledger(s) {
  if (s.user.role==='super') return managerLedger(s);
  const b=balances(s);
  const stats=[['gold','تراز وزنی طلا',n(b.grams),'گرم'],['box','تراز سکه',n(b.coins),'عدد'],['wallet','خالص دریافتی مشتری',signed(b.cash),'تومان']];
  const holdings = [...b.units].map(([id,qty])=>{
    const p=s.products.find(v=>v.id===id);
    const item=p??s.orders.find(o=>o.productId===id);
    const priced=p?.active&&!isExpired(p);
    return [instrument(item),`<span>${signed(qty/1000)} ${e(item.unit)}</span>`,priced?tomans(p.sell):'—',priced?tomans(Math.sign(qty)*total(p.sell,Math.abs(qty))):'—'];
  });
  return `<div class="stats">${stats.map(([mark,title,value,unit])=>`<article class="card"><span>${icon(mark)}${title}</span><b>${value} <small>${unit}</small></b></article>`).join('')}</div>
    ${s.user.role==='customer'&&holdings.length?`<section class="card">${head('دارایی به تفکیک کالا')}${table(['کالا','تراز مقدار','فی فروش هر واحد','ارزش تقریبی'],holdings)}</section>`:''}`;
}
function settings() {
  const shortcut = (attributes, mark, title) => `<button class="role-btn" ${attributes}><span class="role-icon">${icon(mark,21)}</span><b>${title}</b>${icon('prev',17)}</button>`;
  return `<section class="card settings-menu">
    <nav class="settings-links" aria-label="گزینه‌های منو">
      ${shortcut('data-page="products"',...menu.products)}
      ${accountPages.map(key=>shortcut(`data-page="${key}"`,...menu[key])).join('')}
      ${shortcut('data-page="price-groups"',...menu['price-groups'])}
      ${shortcut('data-page="showcase"',...menu.showcase)}
      ${shortcut('data-action="profile"','user','حساب کاربری')}
      ${shortcut('data-page="display"',...menu.display)}
      ${shortcut('data-action="logout"','logout','خروج از حساب')}
    </nav>
  </section>`;
}
function display(s) {
  return `<section class="card settings-menu">
    <div class="settings-display">
      <div class="row"><b>حالت شب و روز</b><button class="btn small" data-action="theme">${icon(s.dark?'sun':'moon',18)}${s.dark?'حالت روز':'حالت شب'}</button></div>
      <div class="row"><label for="font-size">اندازه فونت</label>${select('fontSize',s.fontSize,fontSizes,'id="font-size"')}</div>
    </div>
  </section>`;
}
const alertButton=`<button class="btn small" data-action="enable-order-alerts">${icon('bell',17)}فعال‌کردن اعلان پس‌زمینه</button>`;
function notifications(s) {
  const queue=s.orders.filter(order=>order.status==='pending').sort((a,b)=>a.approvalExpiresAt-b.approvalExpiresAt);
  return `<section class="card">${head('مهلت تأیید درخواست‌ها',alertButton)}
    <form class="filters approval-settings" data-form="approval-settings">
      <label>مهلت (ثانیه)<input name="seconds" type="number" min="1" step="1" value="${s.approvalSeconds}" required></label>
      <button class="btn small" type="submit">ذخیره</button>
    </form>
  </section>
  <section class="card">${head(`درخواست‌های خرید و فروش (${n(queue.length)})`)}
    ${table(['درخواست‌دهنده','کالا','نوع','مقدار','مبلغ','مهلت','عملیات'],queue.map(o=>[
      e(o.customer),instrument(o,''),labels[o.side],`${n(o.quantity/1000)} ${e(o.unit)}`,tomans(o.total),
      approvalTimer(o),
      `<div class="actions">
        <button class="btn small primary" data-action="order-approve" data-id="${e(o.id)}">تأیید</button>
        <button class="btn small danger" data-action="order-reject" data-id="${e(o.id)}">رد</button>
        ${smallBtn('details',o.id,'جزئیات')}
      </div>`,
    ]),'درخواست بازی وجود ندارد.')}</section>
  <details class="card notice-results-fold" data-notice-results ${s.noticeResultsOpen!==false?'open':''}>
    <summary class="card-head"><h2>نتیجه‌های اخیر ${icon('down',18)}</h2></summary>
    <div class="notice-results">${noticeItems(s,false)}</div>
  </details>`;
}
function approvalTimer(order) {
  const duration=Math.max(1,order.approvalExpiresAt-order.createdAt);
  const left=Math.max(0,Math.min(duration,order.approvalExpiresAt-Date.now()));
  return `<span class="approval-timer" data-approval-deadline="${order.approvalExpiresAt}">
    <span>${n(Math.ceil(left/1000))} ثانیه</span>
    <progress max="${duration}" value="${left}" aria-label="مهلت باقی‌ماندهٔ بررسی"></progress>
  </span>`;
}
function noticeItems(s, compact) {
  const recent=s.orders.filter(order=>order.reviewedAt||(compact&&s.user.role==='super'&&order.status==='pending'))
    .sort((a,b)=>(b.reviewedAt??b.createdAt)-(a.reviewedAt??a.createdAt)).slice(0,8);
  const states={pending:['amber','clock','درخواست جدید'],approved:['green','check','تأیید شد'],rejected:['red','close','رد شد']};
  return recent.length?recent.map(o=>{
    const customer=o.customer??(o.customerId===s.user.id?s.user.name:'');
    const [tone,symbol,label]=states[o.status];
    const mithqal=compact?null:orderMithqalQuote(o);
    const at=o.reviewedAt??o.createdAt;
    return `<button type="button" class="notice-order notice-${tone}${compact?' notice-compact':''}" data-action="notice-order" data-id="${e(o.id)}"
      aria-label="${e(orderNoticeTitle({...o,customer}))}">
      <span class="notice-symbol">${icon(symbol,18)}</span>
      <strong class="notice-person">${e(customer||'مشتری')}</strong>
      <span class="notice-status">${label}</span>
      <span class="notice-time"><small>ساعت</small> <time datetime="${new Date(at).toISOString()}" title="${e(date(at))}"><bdi>${timeSeconds(at)}</bdi></time></span>
      ${compact?'':`<span class="notice-product"><small>کالا</small> ${n(o.quantity/1000)} ${e(o.unit)} <b class="${o.side}">${labels[o.side]}</b> ${e(o.name)}</span>
      <span class="notice-quote"><small>مظنه${mithqal!==null?' مثقال':''}</small> <b class="${o.side}">${tomans(mithqal??o.rate)}</b></span>
      <span class="notice-total"><small>مبلغ کل</small> <b class="${o.side}">${tomans(o.total)}</b></span>`}
    </button>`;
  }).join(''):'<p>اعلانی برای نمایش وجود ندارد.</p>';
}
function recentNotices(s) {
  return `<section id="order-notices" class="notices-popover" aria-labelledby="notices-heading">
    <div class="row"><h2 id="notices-heading">آخرین اعلان‌ها</h2>${iconBtn('close-notices','close','بستن اعلان‌ها',18)}</div>
    ${noticeItems(s,true)}
  </section>`;
}
function showcase(s) {
  return `<section class="card showcase-note"><form class="stack" data-form="showcase-settings">
    <label>متن ویترین<textarea name="message" rows="5" maxlength="1000">${e(s.showcase)}</textarea></label>
    <button class="btn primary" type="submit">ذخیرهٔ ویترین</button>
  </form></section>`;
}
const views = {home,market:s=>rates(s,true),orders,'account-orders':orders,'price-groups':priceGroups,
  notifications,customers,admins:shops,products,ledger,display,showcase,settings};
export function panel(s) {
  if (!routes[s.user.role].includes(s.page)) s.page='home';
  return shell(s,views[s.page](s));
}

