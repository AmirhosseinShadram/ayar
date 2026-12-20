import {icon,iconBtn,labels,select,n,e,signed,tomans,stackedRate,stamp,time,date,orderDay,tag,status,instrument,canTrade,empty,integer,milli,total,displayedQuote,quoteFactor,orderMithqalQuote} from './ui.js';
import {roleOptions} from './panels.js';
import {chart,bindChart} from './chart.js';

export const modal = document.querySelector('#modal');
function dialog(title,content,subtitle='',wide=false) {
  modal.classList.toggle('wide',wide);
  modal.innerHTML=`<header class="dialog-head"><div><h2 id="modal-title">${title}</h2>${subtitle?`<p>${subtitle}</p>`:''}</div>${iconBtn('close','close','بستن')}</header>
    <div class="dialog-body">${content}<p role="alert" class="form-error" hidden></p></div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
}
const submit = (text,cancel='انصراف')=>`<div class="actions"><button type="submit" class="btn primary">${text}</button><button type="button" class="btn" data-action="close">${cancel}</button></div>`;
const input = (label,name,value='',attr='')=>`<label>${label}<input name="${name}" value="${e(value)}" ${attr}></label>`;
const numeric = (label,name,value='',decimal=false)=>input(label,name,value,`inputmode="${decimal?'decimal':'numeric'}" dir="ltr" required maxlength="18"`);
const details = rows=>`<dl class="details">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
function classificationFields(s,user={}) {
  const groups=(s.priceGroups??[]).map(group=>[group.id,group.name]);
  return `<label>گروه تعرفه${select('priceGroupId',user.priceGroupId??'',[['','بدون گروه تعرفه'],...groups])}</label>
    ${input('کد حسابداری','accountingCode',user.accountingCode,'dir="ltr" maxlength="32"')}`;
}
function confirm(title,description,form,id='',more='') {
  dialog(title,`<form class="stack" data-form="${form}" data-id="${id}" ${more}><p>${description}</p>${submit('تأیید')}</form>`);
}
function personDialog(s,role) {
  const customer=role==='customer';
  const owners=[['super','مستقیم عیار (فی پایه)'],...s.users.filter(u=>u.role==='admin'&&u.active).map(u=>[u.id,u.name])];
  dialog(customer?'افزودن مشتری':'افزودن مغازه‌دار',`<form class="stack" data-form="user" data-id="${role}">
    <div class="form-grid">${input(customer?'نام و نام خانوادگی':'نام مغازه یا مغازه‌دار','name','','required maxlength="80"')}
    ${customer?input('شماره همراه','phone','','dir="ltr" inputmode="tel" placeholder="09…" maxlength="11" required'):''}
    ${input('نام کاربری لاتین','username','','dir="ltr" required minlength="3" maxlength="40" autocomplete="off"')}
    ${input('رمز اولیه (حداقل ۸ نویسه)','password','','type="password" dir="ltr" minlength="8" maxlength="120" required autocomplete="new-password"')}
    ${s.user.role==='super'?classificationFields(s):customer?input('گروه مشتری','group','عادی','maxlength="30"'):''}
    ${customer&&s.user.role==='super'?`<label>مغازه‌دار مسئول${select('owner','super',owners)}</label>`:''}</div>
    ${customer?'<p class="notice">پس از ثبت، حساب مشتری را از فهرست مشتریان فعال کنید.</p>':''}${submit('ایجاد حساب')}</form>`);
}
function customerEditor(s,customer) {
  dialog('ویرایش مشتری', `<form class="stack" data-form="customer-edit" data-id="${e(customer.id)}" data-version="${customer.detailsVersion??0}">
    ${details([['کد مشتری',`<bdi>${e(customer.code)}</bdi>`],['نام کاربری',`<bdi>${e(customer.username)}</bdi>`]])}
    ${input('نام و نام خانوادگی','name',customer.name,'required maxlength="80"')}
    <div class="form-grid">
      ${input('شماره همراه','phone',customer.phone,'dir="ltr" inputmode="tel" maxlength="11" required')}
      ${classificationFields(s,customer)}
    </div>
    <label class="check"><input type="checkbox" name="tradingEnabled" ${customer.tradingEnabled!==false?'checked':''}>اجازهٔ ثبت معامله</label>
    ${submit('ذخیره تغییرات')}</form>`);
}
function shopEditor(s,shop) {
  dialog('ویرایش مغازه‌دار', `<form class="stack" data-form="shop-edit" data-id="${e(shop.id)}" data-version="${shop.detailsVersion??0}">
    ${details([['نام کاربری',`<bdi>${e(shop.username)}</bdi>`]])}
    ${input('نام مغازه یا مغازه‌دار','name',shop.name,'required maxlength="80"')}
    <div class="form-grid">${classificationFields(s,shop)}</div>
    ${submit('ذخیره تغییرات')}</form>`);
}
function productFields(product) {
  return `<div class="form-grid">${input('نام کالا','name',product?.name,'required maxlength="80"')}
    ${input('دسته','category',product?.category,'maxlength="80"')}${input('عیار','purity',product?.purity,'maxlength="20"')}
    ${product?'':`<label>واحد معامله${select('unit','گرم',[['گرم','گرم'],['عدد','عدد']])}</label>`}</div>`;
}

function rateDialog(product,lockGap=false) {
  const p=product??{id:'',buyOpen:true,sellOpen:true,buyMin:1000,sellMin:1000,buyMax:1e6,sellMax:1e6};
  const priceUnit=p.unit==='گرم'?'مثقال':p.unit;
  const gap = lockGap?displayedQuote(p,'buy')-displayedQuote(p,'sell'):null;
  dialog(product?`فی پایهٔ ${e(p.name)}`:'افزودن کالا',
    `<form class="stack" data-form="${product?'rate':'product'}" data-id="${p.id}" ${gap===null?'':`data-rate-gap="${gap}"`}>
    ${!product?productFields():''}
    <div class="form-grid">${['buy','sell'].map(side=>`<div class="stack rate-column">
      <label class="check"><input type="checkbox" name="${side}Open" ${p[side+'Open']?'checked':''}>${labels[side]} مشتری</label>
      ${numeric(`فی ${labels[side]} مشتری${priceUnit?' هر '+e(priceUnit):''} (تومان)`,side,p[side]>0?n(displayedQuote(p,side)):'')}
      ${numeric('کف '+labels[side],side+'Min',n(p[side+'Min']/1000),true)}
      ${numeric('سقف '+labels[side],side+'Max',n(p[side+'Max']/1000),true)}
    </div>`).join('')}</div>
    ${submit(product?'انتشار فی پایه':'ایجاد کالا')}</form>`,product?.buy>0?`حداقل و حداکثر مقدار معامله به ${e(p.unit)} · نسخهٔ ${n(p.version)}`:'پس از ثبت فی، کالا را از فهرست فعال کنید.');
}
function offsetDialog(p) {
  const column = side=>{
    const diff=p[side+'Offset'];
    return `<section class="stack rate-column">
      <b>${labels[side]} مشتری</b><div><small>فی پایه</small><br>${tomans(side==='buy'?p.baseBuy:p.baseSell)}</div>
      <label>نوع تغییر${select(side+'Sign',diff<0?'-':'+',[['+','افزایش (+)'],['-','کاهش (−)']])}</label>
      ${numeric('مبلغ تغییر (تومان)',side+'Offset',n(Math.abs(diff)))}
      <div class="result"><small>فی نهایی مشتری</small><br><output id="${side}Result"></output></div></section>`;
  };
  dialog(`تنظیم فی ${e(p.name)}`,`<form class="stack" data-form="offset" data-id="${p.id}">
    <div class="form-grid">${column('buy')}${column('sell')}</div>
    <p class="notice">مشتری فقط فی نهایی را می‌بیند. با تغییر فی پایه، همین اختلاف روی قیمت جدید اعمال می‌شود.</p>
    <button class="link" data-action="zero" type="button">${icon('refresh',16)}بازگشت به فی پایه</button>${submit('انتشار برای مشتریان')}</form>`,
    `تغییر به تومان برای هر ${e(p.unit)} · فقط مشتریان مغازهٔ شما`);
  refreshNumbers(p);
}
export function adjustments(form) {
  const offset = side=>{
    const value=integer(form.elements[side+'Offset'].value);
    return value<0 ? NaN : value*(form.elements[side+'Sign'].value==='-'?-1:1);
  };
  return {buyOffset:offset('buy'),sellOffset:offset('sell')};
}
function shopRates(s,shop) {
  const offsets=new Map(s.offsets.filter(item=>item.shopId===shop.id).map(item=>[item.productId,item]));
  const products=s.products.filter(product=>product.active||offsets.get(product.id)?.buyOffset||offsets.get(product.id)?.sellOffset);
  dialog(`فی مغازهٔ ${e(shop.name)}`,`<div class="stack">${products.map(p=>{
    const a=offsets.get(p.id);
    return `<section class="shop-rate"><div class="row"><b>${e(p.name)}</b>${(a?.buyOffset||a?.sellOffset)?`<button class="link" data-action="reset" data-id="${p.id}" data-shop="${shop.id}">صفر کردن اختلاف</button>`:tag('فی پایه')}</div>
      ${details(['buy','sell'].map(side=>[labels[side]+' مشتری',`${tomans(p[side]+(a?.[side+'Offset']??0))} <small>(${signed(a?.[side+'Offset']??0)})</small>`]))}</section>`;
  }).join('')||empty('فی قابل نمایشی وجود ندارد.')}</div>`,'مبالغ داخل پرانتز اختلاف با فی پایه به تومان هستند.');
}
export function refreshNumbers(p) {
  const form=modal.querySelector('form');
  if (form?.dataset.form==='offset') {
    const {buyOffset,sellOffset}=adjustments(form);
    const buy=p.baseBuy+buyOffset, sell=p.baseSell+sellOffset;
    form.querySelector('#buyResult').innerHTML=buy>0?tomans(buy):'—';
    form.querySelector('#sellResult').innerHTML=sell>0?tomans(sell):'—';
    form.querySelector('.result').classList.toggle('red-text',buy<sell);
  }
  if(form?.dataset.form==='preview') {
    const qty=milli(form.elements.quantity.value);
    form.querySelector('output').innerHTML=Number.isSafeInteger(qty)&&qty>0&&qty<=1e6?tomans(total(Number(form.dataset.rate),qty)):'—';
  }
}
function trade(s,p,side,quantity) {
  const min = p[side+'Min'], max=p[side+'Max'];
  const atStart = Math.max(min,Math.min(1000,max));
  dialog('معاملهٔ '+e(p.name),`<form class="stack" data-form="preview" data-id="${p.id}" data-side="${side}" data-rate="${p[side]}">
    <div class="trade-sides">${['buy','sell'].map(key=>`<button type="button" data-action="trade" data-side="${key}" data-id="${p.id}" aria-pressed="${key===side}" class="${key}" ${canTrade(s,p,key)?'':'disabled'}><b>${labels[key]} شما</b>${tomans(p[key])}</button>`).join('')}</div>
    <div>${numeric(`مقدار ${labels[side]} (${e(p.unit)})`,'quantity',quantity??n(atStart/1000),true)}
      <small>حد مجاز ${n(min/1000)} تا ${n(max/1000)} ${e(p.unit)}${p.unit==='عدد'?' · فقط تعداد صحیح':' · حداکثر سه رقم اعشار'}</small></div>
    <div class="row estimate"><span>مبلغ تقریبی</span><output></output></div>${submit('پیش‌نمایش '+labels[side])}</form>`,'فی هر '+e(p.unit)+' به تومان');
  refreshNumbers(p);
}
function manualOrderDialog(s) {
  const customers = s.users.filter(user=>user.role==='customer');
  const firstProduct = s.products.find(product=>product.active) ?? s.products[0];
  if (!customers.length || !firstProduct) {
    return dialog('افزودن دستی معامله',empty(!customers.length?'ابتدا یک مشتری اضافه کنید.':'ابتدا یک کالا اضافه کنید.'));
  }
  const currentDay = orderDay(Date.now());
  dialog('افزودن دستی معامله',`<form class="stack manual-order" data-form="manual-order" data-key="${crypto.randomUUID()}">
    <fieldset class="manual-sides"><legend>نوع معامله</legend>
      <label><input type="radio" name="side" value="sell" checked>خرید از مشتری</label>
      <label><input type="radio" name="side" value="buy">فروش به مشتری</label>
    </fieldset>
    <div class="form-grid">
      <label>تاریخ معامله<input name="tradeDate" type="date" value="${currentDay}" max="${currentDay}" required><small data-manual-date></small></label>
      <label>کالا${select('productId',firstProduct.id,s.products.map(product=>[product.id,product.name]),'required')}<small data-manual-purity></small></label>
    </div>
    <label>مشتری${select('customerId','',[['','انتخاب مشتری'],...customers.map(user=>[user.id,user.code?`${user.name} · ${user.code}`:user.name])],'required')}</label>
    <label>وضعیت معامله${select('status','approved',[['approved','تأییدشده'],['rejected','ردشده']])}</label>
    <div class="form-grid">
      <label><span data-manual-quote></span><input name="quote" dir="ltr" inputmode="numeric" maxlength="18" required></label>
      <label><span data-manual-quantity></span><input name="quantity" dir="ltr" inputmode="decimal" maxlength="18" required></label>
    </div>
    <label>توضیحات داخلی <textarea name="note" rows="2" maxlength="250"></textarea></label>
    <div class="row estimate"><span>مبلغ کل</span><output aria-live="polite">—</output></div>
    ${submit('ثبت معامله')}</form>`,'',true);
  refreshManualOrder(s,modal.querySelector('form'),true);
}

export function refreshManualOrder(s,form,resetQuote=false) {
  const {productId,customerId,side,tradeDate,quote,quantity}=form.elements;
  const product=s.products.find(item=>item.id===productId.value);
  if (!product) return;
  const byWeight=product.unit==='گرم';
  const factor=quoteFactor(product.unit);
  form.querySelector('[data-manual-quote]').textContent=`فی هر ${byWeight?'مثقال':product.unit} (تومان)`;
  form.querySelector('[data-manual-quantity]').textContent=`مقدار (${product.unit})`;
  form.querySelector('[data-manual-purity]').textContent=product.purity?`عیار ${product.purity}`:'';
  form.querySelector('[data-manual-date]').textContent=tradeDate.value?date(Date.parse(tradeDate.value+'T12:00:00+03:30')):'';
  quantity.inputMode=byWeight?'decimal':'numeric';
  if (resetQuote) {
    const owner=s.users.find(user=>user.id===customerId.value)?.owner;
    const offset=s.offsets?.find(item=>item.productId===product.id&&item.shopId===owner)?.[side.value+'Offset']??0;
    const base=product[side.value];
    quote.value=base>0 && base+offset>0?n(offset?Math.round((base+offset)*factor):displayedQuote(product,side.value)):'';
  }
  const rate=Math.round(integer(quote.value)/factor);
  const amount=milli(quantity.value);
  const valid=rate>0&&rate<=10_000_000_000&&amount>0&&amount<=1_000_000&&(byWeight||amount%1000===0);
  form.querySelector('output').innerHTML=valid?tomans(total(rate,amount)):'—';
}
export function previewDialog(preview) {
  dialog('تأیید درخواست '+labels[preview.side],`<form class="stack" data-form="confirm-trade">
    ${instrument(preview)}${details([
      ['مقدار',`${n(preview.quantity/1000)} ${e(preview.unit)}`],['فی هر '+e(preview.unit),tomans(preview.rate)],
      ['کارمزد',tomans(preview.fee)],['مبلغ کل',tomans(preview.total)]
    ])}
    <div class="notice">مهلت ثبت <b id="remaining"></b></div>
    <div class="actions"><button type="submit" class="btn primary">ارسال درخواست معامله</button>
    <button type="button" class="btn" data-action="retry">بازبینی</button></div></form>`);
  tick(preview);
}
export function tick(preview) {
  const remaining = document.querySelector('#remaining');
  if (!remaining || !modal.open || !preview) return;
  const seconds=Math.max(0,Math.ceil((preview.expiresAt-Date.now())/1000));
  remaining.textContent=seconds?`${n(seconds)} ثانیه`:'به پایان رسید';
  if(!seconds) {
    modal.querySelector('[type=submit]').disabled=true;
    modal.querySelector('[data-action=retry]').textContent='دریافت نرخ جدید';
  }
}
function order(s,o) {
  const manager = s.user.role==='super';
  const mithqal = orderMithqalQuote(o);
  const suffix = mithqal===null?'':' هر مثقال';
  const baseRate = mithqal===null?o.baseRate:Math.round(o.baseRate*quoteFactor(o.unit));
  dialog(`معامله <bdi>${e(o.code)}</bdi>`,`${instrument(o,stamp(o.createdAt))}${details([
    ...(o.customer?[['درخواست‌دهنده',e(o.customer)]]:[]),['نوع و مقدار',`${labels[o.side]} ${n(o.quantity/1000)} ${e(o.unit)}`],
    ...(o.manual?[['روش ثبت','دستی']]:[]),...(mithqal===null&&o.manualQuote&&o.unit==='گرم'?[['فی ثبت‌شدهٔ هر مثقال',tomans(o.manualQuote)]]:[]),
    ...(o.manualNote?[['توضیحات داخلی',e(o.manualNote)]]:[]),
    ...(o.baseRate?[[`فی پایه${suffix}`,tomans(baseRate)],[`اختلاف مغازه${suffix}`,`${signed(mithqal===null?o.offset:mithqal-baseRate)} تومان`]]:[]),
    ['فی معامله',mithqal===null?tomans(o.rate):stackedRate(mithqal,o.rate)],['کارمزد',tomans(o.fee)],['مبلغ کل',tomans(o.total)],
    ['وضعیت معامله',status(o.status)],...(o.status==='pending'?[['پایان مهلت تأیید',stamp(o.approvalExpiresAt)]]:[]),
    ...(o.reviewedAt?[['زمان بررسی',stamp(o.reviewedAt)]]:[]),...(o.reason?[['علت',e(o.reason)]]:[])
  ])}
  ${manager?`<div class="actions">${o.status==='pending'?`<button class="btn primary" data-action="order-approve" data-id="${e(o.id)}">تأیید معامله</button>`:''}
    ${o.status!=='rejected'?`<button class="btn" data-action="order-reject" data-id="${e(o.id)}">رد معامله</button>`:''}
    <button class="btn danger" data-action="order-delete" data-id="${e(o.id)}">حذف معامله</button></div>`:''}`);
}
export function openDialog(s,action,id,side,shopId,quantity) {
  const p=s.products.find(v=>v.id===id);
  const u=s.users.find(v=>v.id===id);
  switch(action) {
    case 'manual-order':return manualOrderDialog(s);
    case 'user':return personDialog(s,id);
    case 'customer-edit':return customerEditor(s,u);
    case 'shop-edit':return shopEditor(s,u);
    case 'price-group':return dialog('افزودن گروه تعرفه',`<form class="stack" data-form="price-group">
      ${input('نام گروه','name','','required maxlength="40"')}${submit('ایجاد گروه')}</form>`);
    case 'user-status':return confirm(u.active?'غیرفعال‌سازی حساب':'فعال‌سازی حساب',`دسترسی «${e(u.name)}» ${u.active?'قطع':'فعال'} می‌شود.${u.role==='admin'&&u.active?' ثبت درخواست برای مشتریان این مغازه نیز متوقف می‌شود.':''}`,action,id);
    case 'market':return confirm(s.marketOpen?'توقف بازار':'باز کردن بازار',`پذیرش درخواست‌های جدید برای همهٔ مغازه‌ها ${s.marketOpen?'متوقف':'فعال'} می‌شود.`,action);
    case 'product-status':
      if (!p.active && (!p.buy || !p.sell)) return rateDialog(p);
      return confirm(p.active?'توقف کالا':'فعال‌سازی کالا',`معاملهٔ «${e(p.name)}» برای همهٔ مشتریان ${p.active?'متوقف':'فعال'} می‌شود.`,action,id);
    case 'product-edit':return dialog('ویرایش کالا',
      `<form class="stack" data-form="product-edit" data-id="${e(p.id)}" data-version="${p.version}">
        ${productFields(p)}${submit('ذخیره تغییرات')}</form>`,`واحد معامله: ${e(p.unit)}`);
    case 'product-delete':return confirm('حذف کالا',
      `«${e(p.name)}» از فهرست کالاها و تابلوی قیمت برداشته می‌شود. سفارش‌ها و سوابق آن در دسترس می‌مانند.`,
      action,p.id,`data-version="${p.version}"`);
    case 'product':return rateDialog(p);
    case 'rate':return rateDialog(p,s.page==='home'&&p.buy>0&&p.sell>0);
    case 'offset':return offsetDialog(p);
    case 'shop-rates':return shopRates(s,u);
    case 'reset':return confirm('صفر کردن اختلاف فی',`مشتریان «${e(s.users.find(item=>item.id===shopId).name)}» برای ${e(p.name)} از این پس فی پایهٔ خرید و فروش را می‌بینند.`,action,id,`data-shop="${shopId}"`);
    case 'trade':return trade(s,s.user.role==='admin'?{...p,buy:p.tradeBuy??p.baseBuy,sell:p.tradeSell??p.baseSell}:p,side,quantity);
    case 'details':return order(s,s.orders.find(o=>o.id===id));
    case 'order-delete':return confirm('حذف معامله',
      'معامله از فهرست حذف می‌شود و اثر آن از تراز برداشته می‌شود.',action,id);
    case 'chart':
      if (!p.active) return rateDialog(p);
      dialog('نمودار قیمت',chart({...s,focus:id}),'',true);
      return bindChart({...s,focus:id}, modal);
    case 'switch':return dialog('تغییر پنل آزمایشی',`<div class="role-list">${roleOptions(s.user.id)}</div><button class="btn" data-action="logout">ورود با نام کاربری دیگر</button>`,'هر پنل از حساب نمونهٔ همان نقش استفاده می‌کند.');
    case 'profile':return dialog('حساب کاربری',`${details([
      ['نام',e(s.user.name)],['نام کاربری',`<bdi>${e(s.user.username)}</bdi>`],['نوع حساب',labels[s.user.role]],...(s.shopName?[['مغازه‌دار',e(s.shopName)],['کد مشتری',e(s.user.code)]]:[]),
      ['وضعیت',tag('فعال','green')]
    ])}<div class="actions">${s.demo?'<button class="btn primary" data-action="switch">تغییر پنل آزمایشی</button>':''}<button class="btn" data-action="logout">خروج از حساب</button></div>`);
    case 'help':return dialog('راهنمای عیار',`<div class="stack guide">
      <section><h3>سوپرادمین</h3><p>در تابلوی قیمت‌ها یا مدیریت کالا، فی پایه و حدود مجاز را منتشر کنید. در مغازه‌داران و مشتریان حساب بسازید. جزئیات و وضعیت هر معامله در بخش معاملات دیده می‌شود.</p></section>
      <section><h3>مغازه‌دار</h3><p>در تنظیم فی مغازه، اختلاف هر سمت را از قیمت پایه کم یا به آن اضافه کنید. مشتری‌های خودتان را در بخش مشتریان اضافه و فعال کنید.</p></section>
      <section><h3>مشتری</h3><p>کالا، جهت معامله و مقدار را انتخاب کنید. پس از بررسی مبلغ نهایی معامله را ثبت کنید. تراز با معاملات تأییدشده محاسبه می‌شود.</p></section>
      <p class="notice">همهٔ قیمت‌ها به تومان هستند. نمودارهای نمونه شامل سابقهٔ شبیه‌سازی‌شده‌اند. هیچ پرداخت یا تحویل واقعی در این نسخه انجام نمی‌شود.</p></div>`);
  }
}

