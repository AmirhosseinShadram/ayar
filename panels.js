import {brand, icon, iconBtn, roleIcons, e, n, latin, date, time, stamp, today, labels, tag, status, table, tomans, signed, total, instrument, select, link, canTrade, isExpired} from './ui.js';
import {chart, selected, trend} from './chart.js';

const routes = {
  customer:['home','market','orders','ledger'],
  admin:['home','market','orders','customers','ledger'],
  super:['home','market','orders','ledger','customers','admins','products','history'],
};
const menu = {
  home:['dashboard','داشبورد'], market:['chart','بازار طلا'], orders:['orders','معاملات من'], ledger:['wallet','تراز و تسویه'],
  customers:['users','مشتریان'],admins:['shop','مغازه‌داران'],products:['box','مدیریت کالاها'],history:['history','سابقه تغییرات']
};
const quick = {customer:'خرید و فروش و پیگیری معاملات',admin:'تنظیم فی و مدیریت مشتریان',super:'قیمت پایه، حساب‌ها و تسویه'};
export const roleOptions = role => Object.keys(quick).map(key=>`<button class="role-btn" data-action="quick" data-id="${key}" ${role===key?'aria-current="true"':''}>
  <span class="role-icon">${icon(roleIcons[key],23)}</span><span><b>پنل ${labels[key]}</b><small>${quick[key]}</small></span>${icon(role===key?'check':'prev',17)}</button>`).join('');
export function loginView(demo) {
  return `<main class="login"><section class="login-art">${brand}<div class="art-center"><div class="orbit"></div><img src="/ayar/bullion.webp" alt="">
    <h1>بازار طلای عیار</h1><p>از مشاهدهٔ مظنه تا ثبت معامله و تسویه</p></div>
    <div class="fineprint">${icon('admin',17)} محیط آزمایشی · بدون جابه‌جایی واقعی پول یا طلا</div></section>
    <section class="login-side"><div class="login-body">${brand}<h2>ورود به عیار</h2><p class="notice">دموی عمومی · فقط اطلاعات ساختگی وارد کنید. با بازخوانی صفحه، تغییرات پاک می‌شوند.</p>
      <form data-form="login" class="stack">
        <label>نام کاربری<input dir="ltr" name="username" autocomplete="username" required maxlength="40"></label>
        <label>رمز عبور<span class="password"><input dir="ltr" name="password" type="password" autocomplete="current-password" maxlength="120" required>${iconBtn('password','eye','نمایش رمز عبور')}</span></label>
        <button class="btn primary">ورود به حساب ${icon('left')}</button>
      </form>${demo?`<div class="or">ورود سریع به پنل‌های آزمایشی</div><div class="role-list">${roleOptions()}</div>`:''}</div></section></main>`;
}
const currentTitle = (role,key) => {
  if (key==='market') return {customer:'بازار طلا',admin:'تنظیم فی مغازه',super:'مدیریت مظنه'}[role];
  if (key==='orders' && role!=='customer') return 'معاملات';
  return menu[key][1];
};
export function notices(s) {
  return s.orders.filter(o=>o.status==='pending'||o.settlement==='due');
}
function shell(s,content) {
  const {role,name} = s.user;
  const title = currentTitle(role,s.page);
  const items = routes[role];
  const pending = s.orders.filter(o=>o.status==='pending').length;
  const nav = key=>`<button class="nav-item" data-page="${key}" ${s.page===key?'aria-current="page"':''}>${icon(menu[key][0],21)}${currentTitle(role,key)}${key==='orders'&&pending?`<span class="count">${n(pending)}</span>`:''}</button>`;
  const extra = `<button class="nav-item" data-action="profile">${icon('user')}حساب کاربری</button>
    <button class="nav-item" data-action="help">${icon('help')}راهنمای عیار</button>
    ${s.install?`<button class="nav-item" data-action="install">${icon('download')}نصب برنامه</button>`:''}`;
  return `<div class="layout"><div class="scrim" data-action="menu"></div>
    <aside class="sidebar" id="sidebar">${brand}
      <button class="switch" data-action="${s.demo?'switch':'profile'}" title="${s.demo?'تغییر پنل آزمایشی':'حساب کاربری'}">
        <span class="role-icon">${icon(roleIcons[role],21)}</span><span><b>پنل ${labels[role]}</b><small>${s.demo?'تغییر پنل آزمایشی':'اطلاعات حساب'}</small></span>${icon(s.demo?'swap':'prev',17)}</button>
      <nav aria-label="منوی پنل"><div class="nav-label">منوی اصلی</div>${items.map(nav).join('')}
        <div class="nav-label">تنظیمات</div>${extra}</nav>
      <div class="sidebar-end"><button class="nav-item exit" data-action="logout">${icon('logout')}خروج از حساب</button></div>
    </aside>
    <div class="work"><header class="topbar"><div class="top-inner">
      <div class="top-right">${iconBtn('menu','menu','منو',23,'aria-controls="sidebar" aria-expanded="false"')}<h1>${title}</h1>
        <span class="date">${icon('calendar',18)}${today(Date.now())}</span></div>
      <div class="top-left">
        ${tag(!s.connected?'قطع ارتباط':s.marketOpen?'بازار باز است':'بازار بسته است',`dot ${s.connected&&s.marketOpen?'green':'red'}`)}
        <div class="tools">${iconBtn('theme',s.dark?'sun':'moon',s.dark?'حالت روشن':'حالت تیره',21)}
        <div class="alarm ${notices(s).length?'unread':''}">${iconBtn('notices','bell','اعلان‌ها',21)}</div></div>
        <button class="profile" data-action="profile" aria-label="حساب ${e(name)}"><span class="avatar">${e(name.split(/\s+/).slice(0,2).map(v=>v[0]).join(' '))}</span><b>${e(name)}</b>${icon('down',15)}</button>
      </div></div>
    </header><main class="content">${s.shopActive===false?'<p class="notice">مغازهٔ شما غیرفعال است. امکان ثبت درخواست جدید ندارید.</p>':''}${content}
    <footer>دموی موقت عیار · فقط اطلاعات ساختگی وارد کنید</footer></main>
    <nav class="phone-nav" aria-label="میان‌برها">${items.slice(0,4).map(nav).join('')}<button class="nav-item" data-action="menu">${icon('menu')}بیشتر</button></nav>
    </div></div>`;
}
const head = (title,action='',note='') => `<div class="card-head"><div><h2>${title}</h2>${note?`<p>${note}</p>`:''}</div>${action}</div>`;
const addBtn = (action,title,id='') => `<button class="btn primary" data-action="${action}" data-id="${id}">${icon('plus',18)}${title}</button>`;
const smallBtn = (action,id,text,mark='') => `<button class="btn small" data-action="${action}" data-id="${id}">${mark?icon(mark,16):''}${text}</button>`;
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
  const customer = role==='customer', admin = role==='admin';
  const p = selected(s);
  const b = balances(s);
  const approved = s.orders.filter(o=>o.status==='approved');
  const top = customer?'ارزش تقریبی دارایی':'ارزش معاملات تأییدشده';
  const value = customer?b.value:approved.reduce((sum,o)=>sum+o.total,0);
  const info = customer?'بر اساس نرخ فروش طلا و سکه':`${n(approved.length)} معامله در مجموع`;
  const stats = customer? [['gold','طلای وزنی',n(b.grams),'گرم'],['box','سکه',n(b.coins),'عدد']]:
    [['clock','در انتظار تأیید',n(s.orders.filter(i=>i.status==='pending').length),''],['wallet','در انتظار تسویه',n(s.orders.filter(i=>i.settlement==='due').length),'']];
  const trade = (side,cls)=>`<button class="btn ${cls}" data-action="trade" data-side="${side}" data-id="${p?.id??''}" ${canTrade(s,p,side)?'':'disabled'}>${icon(side==='buy'?'plus':'minus',19)} ${labels[side]} ${p?.unit==='عدد'?'سکه':'طلا'}</button>`;
  return `<section class="summary ${s.mask?'masked':''} ${Math.abs(value)>=1_000_000_000?'long-value':''}">
    <img src="/ayar/bullion.webp" alt="" class="stack-art">
    <div class="sum-label">${top}${iconBtn('mask',s.mask?'hidden':'eye',s.mask?'نمایش موجودی':'پنهان کردن موجودی',18)}</div>
    <div class="sum-value"><span class="sensitive">${value===null?'—':tomans(value)}</span></div>
    <p>${value===null?'نرخ معتبر در دسترس نیست':info}</p>
    <div class="sum-stats">${stats.map(([mark,key,num,unit])=>`<div><span>${icon(mark,17)}${key}</span><strong class="sensitive">${num} <small>${unit}</small></strong></div>`).join('')}</div>
    <div class="sum-actions">${customer?trade('buy','primary')+trade('sell','glass'):
      `<button class="btn primary" data-page="market">${icon('sliders',17)}${admin?'تنظیم فی':'مدیریت مظنه'}</button><button class="btn glass" data-action="user" data-id="customer">${icon('plus',17)}افزودن مشتری</button>`}
    </div></section>`;
}
function rates(s, full=false) {
  const {role} = s.user;
  const products=s.products.filter(p=>p.active||full);
  const customer = role==='customer', admin = role==='admin';
  const buy=customer?'خرید شما':admin?'خرید مشتری':'خرید پایه';
  const sell=customer?'فروش شما':admin?'فروش مشتری':'فروش پایه';
  const rows=products.map(p=>{
    const trade = canTrade(s,p,'buy') || canTrade(s,p,'sell');
    const action = customer?`<button class="btn small deal" data-action="trade" data-side="${canTrade(s,p,'buy')?'buy':'sell'}" data-id="${p.id}" ${trade?'':'disabled'}>معامله ${icon('left',16)}</button>`:
      admin?smallBtn('offset',p.id,'تنظیم فی','sliders'):smallBtn('rate',p.id,'ویرایش فی','edit');
    const price = side => `${tomans(p[side])}${p[side+'Open']?'':'<small class="sub red-text">متوقف</small>'}
      ${admin && full?`<small class="sub">پایه ${n(side==='buy'?p.baseBuy:p.baseSell)} (${signed(p[side+'Offset'])})</small>`:''}`;
    const sub = !p.active?'غیرفعال':isExpired(p)?'منقضی':`هر ${e(p.unit)}${p.purity?' · عیار '+e(p.purity):''}`;
    return [`<button class="item-btn" data-action="chart" data-id="${p.id}" title="مشاهدهٔ نمودار">${instrument(p,sub)}</button>`,
      price('buy'),price('sell'),trend(p),...(full?[`<bdi>${time(p.updatedAt)}</bdi><small class="sub">${date(p.updatedAt)}</small>`]:[]),action];
  });
  const title = full ? currentTitle(role,'market'):'تابلوی قیمت‌ها';
  const action = !full?link('market',customer?'مشاهده بازار':admin?'تنظیم فی مغازه':'مدیریت مظنه'):role==='super'?`<button class="btn ${s.marketOpen?'danger':'primary'}" data-action="market">${icon(s.marketOpen?'pause':'check',17)}${s.marketOpen?'توقف بازار':'باز کردن بازار'}</button>`:iconBtn('refresh','refresh','به‌روزرسانی نرخ‌ها');
  const note = full?(admin?'اختلاف مثبت یا منفی را برای هر واحد به تومان تعیین کنید.':customer?`نرخ هر واحد برای شما · ${e(s.shopName)}`:'فی پایه خرید و فروش از دید مشتری، به تومان'):'';
  const noItems = role==='super'?`${link('products','افزودن یا فعال‌سازی کالا')}`:'کالایی در دسترس نیست.';
  return `<section class="card rates">${head(title,action,note)}${table(['نام کالا',buy,sell,'تغییرات ۲۴ ساعت',...(full?['آخرین تغییر']:[]),'عملیات'],rows,noItems,'rates-table')}</section>`;
}
export function orderTable(s,orders) {
  const customer=s.user.role==='customer';
  return table(['کالا',...(customer?[]:['مشتری']),'نوع معامله','مقدار','مبلغ کل','وضعیت','جزئیات'],orders.map(o=>[
    instrument(o,stamp(o.createdAt)),...(customer?[]:[e(o.customer)]),
    `<span class="side ${o.side}">${icon(o.side==='buy'?'rise':'fall',15)} ${labels[o.side]}</span>`,
    `${n(o.quantity/1000)} ${e(o.unit)}`,tomans(o.total),status(o.settlement==='none'?o.status:o.settlement),
    iconBtn('details','prev',`جزئیات ${o.code}`,18,`data-id="${o.id}"`)
  ]),'معامله‌ای برای نمایش وجود ندارد.','orders-table');
}
function home(s) {
  return `<div class="overview">${portfolio(s)}${chart(s)}</div>${rates(s)}
    <section class="card">${head('آخرین معاملات',link('orders','همه معاملات'))}${orderTable(s,s.orders.slice(0,5))}</section>`;
}
function filterBar(s,placeholder,fields) {
  return `<form class="filters" data-form="filter">
    <label class="search">${icon('search',18)}<input name="query" aria-label="جست‌وجو" placeholder="${placeholder}" value="${e(s.filters.query)}"></label>
    ${fields.map(([name,title,options])=>select(name,s.filters[name],[['',title],...options],`aria-label="${title}"`)).join('')}
    <button class="btn small" type="submit">اعمال فیلتر</button>${Object.values(s.filters).some(Boolean)?iconBtn('clear','close','پاک کردن فیلترها',17):''}</form>`;
}
const matches = (item,query) => !query || latin(item).toLowerCase().includes(latin(query).toLowerCase());
function orders(s) {
  const f=s.filters;
  const dates = [...new Set(s.orders.map(o=>date(o.createdAt)))];
  const subset = s.orders.filter(o=>(!f.status||o.status===f.status||o.settlement===f.status) && (!f.client||f.client===o.customerId) &&
    (!f.shop||f.shop===(o.shopId??s.users.find(u=>u.id===o.customerId)?.owner)) &&
    (!f.product||f.product===o.productId) && (!f.day||date(o.createdAt)===f.day) &&
    matches([o.code,o.customer,o.name].join(' '),f.query));
  return `<section class="card">${head(`سوابق معاملات (${n(subset.length)})`,iconBtn('refresh','refresh','به‌روزرسانی'))}
    ${filterBar(s,s.user.role==='customer'?'کد یا نام کالا':'جست‌وجوی مشتری، کد یا کالا',[
      ['status','همه وضعیت‌ها',['pending','approved','rejected','due','settled'].map(k=>[k,labels[k]])],
      ['product','همه کالاها',[...new Map(s.orders.map(o=>[o.productId,o.name]))]],['day','همه تاریخ‌ها',dates.map(d=>[d,d])],
      ...(s.user.role!=='customer'?[['client','همه مشتریان',s.users.filter(u=>u.role==='customer').map(u=>[u.id,`${u.name} · ${u.code}`])]]:[]),
      ...(s.user.role==='super'?[['shop','همه مغازه‌ها',[['super','مستقیم عیار'],...s.users.filter(u=>u.role==='admin').map(u=>[u.id,u.name])]]]:[])
    ])}${orderTable(s,subset)}</section>`;
}
function people(s,role) {
  const f=s.filters, customer=role==='customer', manager=s.user.role==='super';
  const all=s.users.filter(u=>u.role===role);
  const rows=all.filter(u=>(!f.active||String(u.active)===f.active) && (!f.group||u.group===f.group) && (!f.owner||f.owner===u.owner) &&
    matches([u.name,u.username,u.code,u.phone].join(' '),f.query));
  const options=[['active','همه وضعیت‌ها',[['true','فعال'],['false','غیرفعال']]]];
  if(customer) {
    options.push(['group','همه گروه‌ها',[...new Set(all.map(u=>u.group))].map(group=>[group,group])]);
    if(manager) options.push(['owner','همه مغازه‌ها',[['super','مستقیم عیار'],...s.users.filter(u=>u.role==='admin').map(u=>[u.id,u.name])]]);
  }
  return `<section class="card">${head(`${customer?'مشتریان':'مغازه‌داران'} (${n(rows.length)})`,addBtn('user',customer?'افزودن مشتری':'افزودن مغازه‌دار',role))}
    ${filterBar(s,customer?'نام، کد یا شماره همراه':'نام یا نام کاربری',options)}
    ${table(['نام','نام کاربری',...(customer?['تلفن همراه','گروه',...(manager?['مغازه‌دار']:[])]:['مشتریان','فی مغازه']),'وضعیت','عملیات'],rows.map(u=>[
      `<button type="button" class="item-btn" title="مشاهده معاملات" data-action="${customer?'user-orders':'shop-orders'}" data-id="${u.id}"><b>${e(u.name)}</b>${u.code?`<small class="sub"><bdi>${e(u.code)}</bdi></small>`:''}</button>`,`<bdi>${e(u.username)}</bdi>`,
      ...(customer?[`<bdi dir="ltr">${e(u.phone)}</bdi>`,e(u.group),...(manager?[e(ownerName(s,u))]:[])]:
        [n(s.users.filter(c=>c.owner===u.id).length),smallBtn('shop-rates',u.id,'مشاهده فی')]),
      tag(u.active?'فعال':u.suspended?'مسدود':'در انتظار فعال‌سازی',u.active?'green':u.suspended?'red':'amber'),
      manager||(!u.active&&!u.suspended)?smallBtn('user-status',u.id,u.active?'غیرفعال‌سازی':'فعال‌سازی'):smallBtn('user-orders',u.id,'معاملات')
    ]),'حسابی برای نمایش وجود ندارد.')}</section>`;
}
function products(s) {
  return `<section class="card">${head('فهرست کالاها',addBtn('product','افزودن کالا'))}
  ${table(['کالا','دسته','واحد','عیار','سررسید','وضعیت','عملیات'],s.products.map(p=>[instrument(p),e(p.category),e(p.unit),e(p.purity),p.days?`${n(p.days)} روز`:'همان روز',tag(p.active?'فعال':'غیرفعال',p.active?'green':'amber'),
    `<div class="actions">${smallBtn('rate',p.id,'ویرایش فی')}${smallBtn('product-status',p.id,p.active?'توقف':'فعال‌سازی')}</div>`]))}</section>`;
}
function ledger(s) {
  const b=balances(s);
  const stats=[['gold','تراز وزنی طلا',n(b.grams),'گرم'],['box','تراز سکه',n(b.coins),'عدد'],['wallet','خالص دریافتی مشتری',signed(b.cash),'تومان']];
  const due=s.orders.filter(o=>o.settlement==='due').sort((a,b)=>a.dueAt-b.dueAt);
  const holdings = [...b.units].map(([id,qty])=>{
    const p=s.products.find(v=>v.id===id);
    const item=p??s.orders.find(o=>o.productId===id);
    const priced=p?.active&&!isExpired(p);
    return [instrument(item),`<span>${signed(qty/1000)} ${e(item.unit)}</span>`,priced?tomans(p.sell):'—',priced?tomans(Math.sign(qty)*total(p.sell,Math.abs(qty))):'—'];
  });
  return `<div class="stats">${stats.map(([mark,title,value,unit])=>`<article class="card"><span>${icon(mark)}${title}</span><b>${value} <small>${unit}</small></b></article>`).join('')}</div>
    ${s.user.role==='customer'&&holdings.length?`<section class="card">${head('دارایی به تفکیک کالا')}${table(['کالا','تراز تسویه‌شده','فی فروش هر واحد','ارزش تقریبی'],holdings)}</section>`:''}
    <section class="card">${head('تعهدات باز','','به ترتیب نزدیک‌ترین سررسید')}
    ${table(['کالا',...(s.user.role==='customer'?[]:['مشتری']),'مقدار','مبلغ','سررسید','جزئیات'],due.map(o=>[
      instrument(o,labels[o.side]),...(s.user.role==='customer'?[]:[e(o.customer)]),`${n(o.quantity/1000)} ${e(o.unit)}`,tomans(o.total),date(o.dueAt),smallBtn('details',o.id,'بررسی')
    ]),'در حال حاضر تعهد بازی وجود ندارد.')}</section>
    <section class="card">${head('تسویه‌شده‌ها','','تراز از دید مشتری است. عدد منفی در دریافتی به معنی پرداخت خالص است.') }
    ${orderTable(s,s.orders.filter(o=>o.settlement==='settled'))}</section>`;
}
function history(s) {
  return `<section class="card">${head('آخرین رویدادها',iconBtn('refresh','refresh','به‌روزرسانی'))}${table(['عملیات','موضوع','عامل','زمان'],s.history.map(entry=>[
    e(entry.action),`<span class="history-note">${e(entry.target)}</span>`,e(entry.actor),stamp(entry.time)
  ]))}</section>`;
}
const views = {home,market:s=>rates(s,true),orders,customers:s=>people(s,'customer'),admins:s=>people(s,'admin'),products,ledger,history};
export function panel(s) {
  if (!routes[s.user.role].includes(s.page)) s.page='home';
  return shell(s,views[s.page](s));
}
