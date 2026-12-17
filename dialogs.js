import {icon,iconBtn,labels,select,n,e,signed,tomans,stamp,time,date,tag,status,instrument,canTrade,empty,integer,milli,total} from './ui.js';
import {roleOptions,notices} from './panels.js';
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
    ${customer?input('گروه مشتری','group','عادی','maxlength="30"'):''}
    ${customer&&s.user.role==='super'?`<label>مغازه‌دار مسئول${select('owner','super',owners)}</label>`:''}</div>
    ${customer?'<p class="notice">پس از ثبت، حساب مشتری را از فهرست مشتریان فعال کنید.</p>':''}${submit('ایجاد حساب')}</form>`);
}
function rateDialog(product) {
  const p=product??{id:'',buyOpen:true,sellOpen:true,buyMin:1000,sellMin:1000,buyMax:1e6,sellMax:1e6};
  const remaining = p.expiresAt ? Math.max(1,Math.ceil((p.expiresAt-Date.now())/60000)) : 0;
  dialog(product?`فی پایهٔ ${e(p.name)}`:'افزودن کالا',
    `<form class="stack" data-form="${product?'rate':'product'}" data-id="${p.id}">
    ${!product?`<div class="form-grid">${input('نام کالا','name','','required maxlength="80"')}${input('دسته','category')}${input('عیار','purity')}
       <label>واحد معامله${select('unit','گرم',[['گرم','گرم'],['عدد','عدد']])}</label>${numeric('سررسید (روز تقویمی)','days',1)}</div>`:''}
    <div class="form-grid">${['buy','sell'].map(side=>`<div class="stack rate-column">
      <label class="check"><input type="checkbox" name="${side}Open" ${p[side+'Open']?'checked':''}>${labels[side]} مشتری</label>
      ${numeric(`فی ${labels[side]} (تومان)`,side,p[side]===undefined?'':n(p[side]))}
      ${numeric('کف '+labels[side],side+'Min',n(p[side+'Min']/1000),true)}
      ${numeric('سقف '+labels[side],side+'Max',n(p[side+'Max']/1000),true)}
    </div>`).join('')}</div>
    ${numeric('اعتبار از زمان انتشار (دقیقه) · صفر برای بدون انقضا','minutes',remaining)}
    <p class="notice">فی خرید مشتری باید برابر یا بیشتر از فی فروش باشد. اختلاف‌های مغازه‌ها روی فی جدید اعمال می‌شوند.</p>
    ${submit(product?'انتشار فی پایه':'ایجاد کالا')}</form>`,product?`قیمت‌ها و حدود برای یک ${e(p.unit)} · نسخهٔ ${n(p.version)}`:'پس از ثبت، کالا را از فهرست فعال کنید.');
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
  dialog(`فی مغازهٔ ${e(shop.name)}`,`<div class="stack">${s.products.map(p=>{
    const a=s.offsets.find(r=>r.productId===p.id&&r.shopId===shop.id);
    return `<section class="shop-rate"><div class="row"><b>${e(p.name)}</b>${(a?.buyOffset||a?.sellOffset)?`<button class="link" data-action="reset" data-id="${p.id}" data-shop="${shop.id}">صفر کردن اختلاف</button>`:tag('فی پایه')}</div>
      ${details(['buy','sell'].map(side=>[labels[side]+' مشتری',`${tomans(p[side]+(a?.[side+'Offset']??0))} <small>(${signed(a?.[side+'Offset']??0)})</small>`]))}</section>`;
  }).join('')}</div>`,'مبالغ داخل پرانتز اختلاف با فی پایه به تومان هستند.');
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
    form.querySelector('output').innerHTML=Number.isSafeInteger(qty)&&qty>0&&qty<=1e6?tomans(total(p[form.dataset.side],qty)):'—';
  }
}
function trade(s,p,side,quantity) {
  const min = p[side+'Min'], max=p[side+'Max'];
  const atStart = Math.max(min,Math.min(1000,max));
  dialog('معاملهٔ '+e(p.name),`<form class="stack" data-form="preview" data-id="${p.id}" data-side="${side}">
    <div class="trade-sides">${['buy','sell'].map(key=>`<button type="button" data-action="trade" data-side="${key}" data-id="${p.id}" aria-pressed="${key===side}" class="${key}" ${canTrade(s,p,key)?'':'disabled'}><b>${labels[key]} شما</b>${tomans(p[key])}</button>`).join('')}</div>
    <div>${numeric(`مقدار ${labels[side]} (${e(p.unit)})`,'quantity',quantity??n(atStart/1000),true)}
      <small>حد مجاز ${n(min/1000)} تا ${n(max/1000)} ${e(p.unit)}${p.unit==='عدد'?' · فقط تعداد صحیح':' · حداکثر سه رقم اعشار'}</small></div>
    <div class="row estimate"><span>مبلغ تقریبی</span><output></output></div>${submit('پیش‌نمایش '+labels[side])}</form>`,'فی هر '+e(p.unit)+' به تومان');
  refreshNumbers(p);
}
export function previewDialog(preview) {
  dialog('تأیید درخواست '+labels[preview.side],`<form class="stack" data-form="confirm-trade">
    ${instrument(preview)}${details([
      ['مقدار',`${n(preview.quantity/1000)} ${e(preview.unit)}`],['فی هر '+e(preview.unit),tomans(preview.rate)],
      ['کارمزد',tomans(preview.fee)],['سررسید',date(preview.dueAt)],['مبلغ کل',tomans(preview.total)]
    ])}
    <div class="notice">مهلت تأیید <b id="remaining"></b> · معامله پس از تأیید سوپرادمین ثبت نهایی می‌شود.</div>
    <div class="actions"><button type="submit" class="btn primary">ارسال درخواست آزمایشی</button>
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
  const review = s.user.role==='super'&&o.status==='pending';
  const settle = s.user.role==='super'&&o.settlement==='due';
  dialog(`معامله <bdi>${e(o.code)}</bdi>`,`${instrument(o,stamp(o.createdAt))}${details([
    ...(o.customer?[['مشتری',e(o.customer)]]:[]),['نوع و مقدار',`${labels[o.side]} ${n(o.quantity/1000)} ${e(o.unit)}`],
    ...(o.baseRate?[['فی پایه',tomans(o.baseRate)],['اختلاف مغازه',`${signed(o.offset)} تومان`]]:[]),
    ['فی معامله',tomans(o.rate)],['کارمزد',tomans(o.fee)],['مبلغ کل',tomans(o.total)],
    ['وضعیت معامله',status(o.status)],['تسویه',status(o.settlement)],['سررسید',date(o.dueAt)],
    ...(o.reviewedAt?[['زمان بررسی',stamp(o.reviewedAt)]]:[]),...(o.settledAt?[['زمان تسویه',stamp(o.settledAt)]]:[]),...(o.reason?[['علت',e(o.reason)]]:[])
  ])}
  ${review?`<form class="stack" data-form="review" data-id="${o.id}">${input('علت رد (برای رد درخواست الزامی است)','reason','','maxlength="250"')}
    <div class="actions"><button class="btn primary" name="decision" value="approved">تأیید آزمایشی</button><button class="btn danger" name="decision" value="rejected">رد درخواست</button></div></form>`:''}
  ${settle?`<form class="stack" data-form="settle" data-id="${o.id}"><p class="notice">تسویه فقط در دفتر آزمایشی ثبت می‌شود.</p>${submit('ثبت تسویه آزمایشی')}</form>`:''}`);
}
export function openDialog(s,action,id,side,shopId,quantity) {
  const p=s.products.find(v=>v.id===id);
  const u=s.users.find(v=>v.id===id);
  switch(action) {
    case 'user':return personDialog(s,id);
    case 'user-status':return confirm(u.active?'غیرفعال‌سازی حساب':'فعال‌سازی حساب',`دسترسی «${e(u.name)}» ${u.active?'قطع':'فعال'} می‌شود.${u.role==='admin'&&u.active?' ثبت درخواست برای مشتریان این مغازه نیز متوقف می‌شود.':''}`,action,id);
    case 'market':return confirm(s.marketOpen?'توقف بازار':'باز کردن بازار',`پذیرش درخواست‌های جدید برای همهٔ مغازه‌ها ${s.marketOpen?'متوقف':'فعال'} می‌شود.`,action);
    case 'product-status':return confirm(p.active?'توقف کالا':'فعال‌سازی کالا',`معاملهٔ «${e(p.name)}» برای همهٔ مشتریان ${p.active?'متوقف':'فعال'} می‌شود.`,action,id);
    case 'product':case 'rate':return rateDialog(p);
    case 'offset':return offsetDialog(p);
    case 'shop-rates':return shopRates(s,u);
    case 'reset':return confirm('صفر کردن اختلاف فی',`مشتریان «${e(s.users.find(item=>item.id===shopId).name)}» برای ${e(p.name)} از این پس فی پایهٔ خرید و فروش را می‌بینند.`,action,id,`data-shop="${shopId}"`);
    case 'trade':return trade(s,p,side,quantity);
    case 'details':return order(s,s.orders.find(o=>o.id===id));
    case 'chart':
      if (!p.active) return rateDialog(p);
      dialog('نمودار قیمت',chart({...s,focus:id}),'',true);
      return bindChart({...s,focus:id}, modal);
    case 'switch':return dialog('تغییر پنل آزمایشی',`<div class="role-list">${roleOptions(s.user.id)}</div><button class="btn" data-action="logout">ورود با نام کاربری دیگر</button>`,'هر پنل از حساب نمونهٔ همان نقش استفاده می‌کند.');
    case 'profile':return dialog('حساب کاربری',`${details([
      ['نام',e(s.user.name)],['نام کاربری',`<bdi>${e(s.user.username)}</bdi>`],['نوع حساب',labels[s.user.role]],...(s.shopName?[['مغازه‌دار',e(s.shopName)],['کد مشتری',e(s.user.code)]]:[]),
      ['وضعیت',tag('فعال','green')]
    ])}<div class="actions">${s.demo?'<button class="btn primary" data-action="switch">تغییر پنل آزمایشی</button>':''}<button class="btn" data-action="logout">خروج از حساب</button></div>`);
    case 'notices':return dialog('اعلان‌ها',notices(s).map(o=>`<button class="alert-item" data-action="details" data-id="${o.id}">${instrument(o,`${labels[o.side]} · <bdi>${e(o.code)}</bdi>`)}${status(o.status==='pending'?'pending':'due')}</button>`).join('')||empty('درخواست یا تسویهٔ بازی وجود ندارد.'));
    case 'help':return dialog('راهنمای عیار',`<div class="stack guide">
      <section><h3>سوپرادمین</h3><p>در مدیریت مظنه، فی پایه و حدود مجاز را منتشر کنید. در مغازه‌داران و مشتریان حساب بسازید. بررسی سفارش و تسویه در بخش معاملات انجام می‌شود.</p></section>
      <section><h3>مغازه‌دار</h3><p>در تنظیم فی مغازه، اختلاف هر سمت را از قیمت پایه کم یا به آن اضافه کنید. مشتری‌های خودتان را در بخش مشتریان اضافه و فعال کنید.</p></section>
      <section><h3>مشتری</h3><p>کالا، جهت معامله و مقدار را انتخاب کنید. پس از بررسی مبلغ نهایی درخواست را ارسال کنید. ماندهٔ حساب بعد از تسویه تغییر می‌کند.</p></section>
      <p class="notice">همهٔ قیمت‌ها به تومان هستند. نمودارهای نمونه شامل سابقهٔ شبیه‌سازی‌شده‌اند. هیچ پرداخت یا تحویل واقعی در این نسخه انجام نمی‌شود.</p></div>`);
  }
}
