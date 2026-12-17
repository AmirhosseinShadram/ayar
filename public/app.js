import {n, latin, milli, integer, icon, canTrade, isExpired} from './ui.js';
import {panel, loginView} from './panels.js';
import {chart, bindChart} from './chart.js';
import {modal, openDialog, previewDialog, tick, adjustments, refreshNumbers} from './dialogs.js';

const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const offline = document.querySelector('#offline');
const ui = {page:'home', days:1, focus:null, filters:{}, mask:false, connected:navigator.onLine,
  dark: localStorage.getItem('ayar-theme') === 'dark', demo:false};
let state, preview, submission, timer, busy=false, requestId=0, snapshot='', chartId;
const current = () => ({...ui,...state});
const product = id => state.products.find(p=>p.id===id);
const account = id => state.users.find(u=>u.id===id);
const nowExpired = products => products.filter(isExpired).map(p=>p.id).join(',');
const pendingKey = accountId => `ayar-pending-${accountId}`;
function notify(message, error=false) {
  if (error && modal.open) {
    const target=modal.querySelector('.form-error');
    target.hidden=false;
    target.textContent=message;
    target.scrollIntoView({block:'nearest'});
    return;
  }
  clearTimeout(timer);
  toast.hidden=false;
  toast.classList.toggle('error',error);
  toast.textContent=message;
  timer=setTimeout(()=>toast.hidden=true,4000);
}
function connect(ok) {
  ui.connected=ok;
  offline.hidden=ok;
}
async function api(path, body) {
  let res, result;
  try {
    if (!navigator.onLine) throw new Error();
    res=await fetch('/api/'+path,body===undefined?{cache:'no-store'}:{
      method:'POST', headers:{'Content-Type':'application/json',...(state?{'X-Ayar-User':state.user.id}:{})},
      body:JSON.stringify(body),signal:AbortSignal.timeout(15000)
    });
    result=await res.json();
  } catch {
    connect(false);
    throw new Error('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.');
  }
  connect(true);
  if (!res.ok) throw Object.assign(new Error(result.error),{status:res.status});
  return result;
}
function render() {
  document.documentElement.dataset.theme=ui.dark?'dark':'light';
  document.querySelector('meta[name=theme-color]').content=ui.dark?'#15171a':'#f6f7f9';
  app.innerHTML=state?panel(current()):loginView(ui.demo);
  document.title=`${app.querySelector('.topbar h1')?.textContent??'ورود'} | عیار`;
  if (state) bindChart(current(),app);
}
function close() {
  if (modal.open) modal.close();
  modal.replaceChildren();
  preview=submission=chartId=null;
}
function navigate(page, filters={}) {
  close();
  Object.assign(ui,{page,filters});
  render();
  window.scrollTo(0,0);
}
function setState(next, reset=false) {
  const different = state?.user.id!==next?.user.id;
  state=next;
  if (next) ui.demo=next.demo;
  snapshot=signature(next);
  if (different||reset) {
    Object.assign(ui,{focus:null,days:1,mask:false});
    navigate('home');
  } else render();
  if (state?.user.role==='customer') {
    const key=pendingKey(state.user.id);
    const pending=sessionStorage.getItem(key);
    if (pending) {
      const saved=state.orders.find(order=>order.key===pending);
      if (saved) {
        sessionStorage.removeItem(key);
        navigate('orders');
        notify(`درخواست ${saved.code} قبلاً ثبت شده است.`);
      }
    }
  }
}
// Sample history moves with the clock. Refresh only when the actual server data changes.
function signature(data) {
  if(!data) return '';
  return JSON.stringify({...data,products:data.products.map(({series,...p})=>p),expired:nowExpired(data.products)});
}
async function refresh(quiet=false) {
  const ticket=++requestId;
  const connected=ui.connected;
  const next=await api('state');
  if (ticket!==requestId) return;
  if (quiet && (busy||modal.open||app.querySelector('.filters :focus')||app.querySelector('.layout.expanded'))) return;
  if (!quiet||!connected||signature(next)!==snapshot||state?.user.id!==next?.user.id) setState(next);
}
async function signIn(username,password) {
  requestId++;
  const result=await api('login',{username,password});
  setState(result,true);
}
async function perform(path,body,message,page) {
  const result=await api(path,body);
  if (path==='orders') sessionStorage.removeItem(pendingKey(state.user.id));
  close();
  if (page) Object.assign(ui,{page,filters:{}});
  try { await refresh(); }
  catch { notify(message+' دریافت اطلاعات جدید ناموفق بود.',true);return; }
  notify(message);
  return result;
}
function updateChart() {
  const root=modal.open?modal:app;
  const s={...current(),focus:modal.open?chartId:ui.focus};
  root.querySelector('.chart').outerHTML=chart(s);
  bindChart(s,root);
}
function drawer(show) {
  app.querySelector('.layout')?.classList.toggle('expanded',show);
  app.querySelector('[aria-controls=sidebar]')?.setAttribute('aria-expanded',String(show));
  if (show) app.querySelector('.switch')?.focus();
}
function problem(error) {
  if(error.status===401 && state) setState(null);
  notify(error.message,true);
  if(error.status===409 && modal.open) {
    modal.querySelector('.form-error').insertAdjacentHTML('beforeend','<button type="button" class="link" data-action="reload">دریافت اطلاعات جدید</button>');
  }
}

async function click(button) {
  const {action,id,side,shop,page}=button.dataset;
  if (page) return navigate(page);
  if (action==='menu') return drawer(!app.querySelector('.expanded'));
  drawer(false);
  switch(action) {
    case 'quick':
      if (!ui.demo) return;
      if (state?.user.id===id) return close();
      return signIn(id,'Ayar-demo-1405');
    case 'logout':
      await api('logout',{});
      setState(null,true);
      return;
    case 'install':await ui.install?.prompt(); ui.install=null;render();return;
    case 'theme':ui.dark=!ui.dark;localStorage.setItem('ayar-theme',ui.dark?'dark':'light');render();return;
    case 'mask':ui.mask=!ui.mask;render();return;
    case 'close':return close();
    case 'clear':return navigate(ui.page);
    case 'user-orders':return navigate('orders',{client:id});
    case 'shop-orders':return navigate('orders',{shop:id});
    case 'refresh':await refresh();notify('اطلاعات به‌روز شد.');return;
    case 'reload':case 'retry': {
      const old=preview;
      await refresh();
      close();
      if(old && state && canTrade(current(),product(old.productId),old.side)) {
        return openDialog(current(),'trade',old.productId,old.side,null,n(old.quantity/1000));
      }
      return;
    }
    case 'password': {
      const input=button.previousElementSibling;
      const hidden=input.type==='password';
      input.type=hidden?'text':'password';
      button.innerHTML=icon(hidden?'hidden':'eye');
      button.title=hidden?'پنهان کردن رمز':'نمایش رمز عبور';
      button.setAttribute('aria-label',button.title);
      return;
    }
    case 'range':ui.days=Number(id);updateChart();return;
    case 'zero': {
      for (const key of ['buy','sell']) {
        button.form.elements[key+'Offset'].value='۰';
        button.form.elements[key+'Sign'].value='+';
      }
      refreshNumbers(product(button.form.dataset.id));
      return;
    }
    case 'chart':chartId=id;break;
    case 'trade': {
      const qty=modal.querySelector('[name=quantity]')?.value;
      if (!canTrade(current(),product(id),side)) throw new Error('در حال حاضر امکان معامله با این قیمت وجود ندارد.');
      return openDialog(current(),action,id,side,shop,qty);
    }
  }
  openDialog(current(),action,id,side,shop);
}

async function submit(form, submitter) {
  const fields=Object.fromEntries(new FormData(form,submitter));
  const {form:type,id,shop,side}=form.dataset;
  const p=id&&state?product(id):null;
  switch(type) {
    case 'login':return signIn(fields.username,fields.password);
    case 'filter':ui.filters=fields;render();return;
    case 'market':return perform('market',{open:!state.marketOpen},'وضعیت بازار به‌روز شد.');
    case 'user':return perform('users',{...fields,phone:latin(fields.phone),role:id},id==='customer'?'مشتری ایجاد شد. حساب را از فهرست فعال کنید.':'مغازه‌دار ایجاد شد.',id==='customer'?'customers':'admins');
    case 'user-status':return perform('users/status',{id,active:!account(id).active},'وضعیت حساب به‌روز شد.');
    case 'product-status':return perform('products/status',{id,active:!p.active,version:p.version},'وضعیت کالا به‌روز شد.');
    case 'rate':case 'product': {
      const values={...fields,id,version:p?.version,buy:integer(fields.buy),sell:integer(fields.sell),minutes:integer(fields.minutes),
        buyOpen:!!fields.buyOpen,sellOpen:!!fields.sellOpen};
      if(type==='product') values.days=integer(fields.days);
      for(const field of ['buyMin','buyMax','sellMin','sellMax']) values[field]=milli(fields[field]);
      if(Object.values(values).some(Number.isNaN)) throw new Error('فی و زمان باید عدد صحیح باشند. مقدار حداکثر سه رقم اعشار دارد.');
      return perform(type==='product'?'products':'rates',values,type==='rate'?'فی پایه منتشر شد.':'کالا ایجاد شد. برای نمایش، آن را فعال کنید.');
    }
    case 'offset': {
      const a=adjustments(form);
      if(!Object.values(a).every(Number.isSafeInteger)) throw new Error('مبلغ تغییر را با عدد صحیح و بدون علامت وارد کنید.');
      if(p.baseBuy+a.buyOffset<p.baseSell+a.sellOffset) throw new Error('فی خرید مشتری نمی‌تواند از فی فروش کمتر باشد.');
      return perform('offsets',{id,...a,version:p.version,offsetVersion:p.offsetVersion},'فی جدید برای مشتریان این مغازه منتشر شد.');
    }
    case 'reset': {
      const row=state.offsets.find(r=>r.shopId===shop&&r.productId===id);
      return perform('offsets/reset',{id,shopId:shop,offsetVersion:row.offsetVersion,version:p.version},'نرخ مغازه به فی پایه برگشت.');
    }
    case 'preview': {
      const quantity=milli(fields.quantity);
      if (!Number.isSafeInteger(quantity)||quantity<p[side+'Min']||quantity>p[side+'Max']||(p.unit==='عدد'&&quantity%1000)) {
        throw new Error(p.unit==='عدد'?'تعداد صحیح در بازهٔ مجاز وارد کنید.':'وزن در بازهٔ مجاز با حداکثر سه رقم اعشار وارد کنید.');
      }
      preview=await api('preview',{productId:id,side,quantity,rate:p[side],version:p.version});
      submission={previewId:preview.id,key:crypto.randomUUID()};
      previewDialog(preview);
      return;
    }
    case 'confirm-trade': {
      // Only a random reference survives a lost response. Never queue a financial request.
      const key=pendingKey(state.user.id);
      sessionStorage.setItem(key,submission.key);
      try {
        const result=await perform('orders',submission,'درخواست برای تأیید ارسال شد.','orders');
        if (result) window.scrollTo(0,0);
      } catch(error) {
        if (error.status) {
          sessionStorage.removeItem(key);
          throw error;
        }
        try { await refresh(); } catch { /* Reconcile after reconnection. */ }
        if(sessionStorage.getItem(key)) throw new Error('پاسخ قطعی نرسید. اتصال را بررسی کنید و همین درخواست را دوباره بفرستید.');
      }
      return;
    }
    case 'review':
      if(fields.decision==='rejected'&&!fields.reason.trim()) throw new Error('علت رد درخواست را بنویسید.');
      return perform('orders/status',{id,action:fields.decision,reason:fields.decision==='rejected'?fields.reason:''},'نتیجهٔ بررسی ثبت شد.');
    case 'settle':return perform('orders/status',{id,action:'settled'},'تسویه در دفتر آزمایشی ثبت شد.');
  }
}

async function run(button,fn) {
  if (busy) return;
  busy=true;
  requestId++;
  if(button) button.setAttribute('aria-busy','true');
  const err=modal.querySelector('.form-error');
  if (err) err.hidden=true;
  try { await fn(); } catch(error) { problem(error); }
  finally { busy=false;button?.removeAttribute('aria-busy'); }
}
document.addEventListener('click', event=>{
  const button=event.target.closest('[data-action],[data-page]') ??
    event.target.closest('.orders-table tbody tr')?.querySelector('[data-action=details]');
  if(button&&!button.disabled) run(button,()=>click(button));
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  run(event.submitter,()=>submit(event.target,event.submitter));
});
document.addEventListener('change',event=>{
  if(event.target.name==='instrument') {
    if(modal.open) chartId=event.target.value;else ui.focus=event.target.value;
    if(modal.open) updateChart();else render();
  }
});
modal.addEventListener('input',event=>{
  const form=event.target.form;
  if (form && ['preview','offset'].includes(form.dataset.form)) refreshNumbers(product(form.dataset.id));
});
modal.addEventListener('cancel',event=>{event.preventDefault();if(!busy)close();});
modal.addEventListener('click',event=>{
  if(event.target!==modal||busy) return;
  const r=modal.getBoundingClientRect();
  if (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) close();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')drawer(false);});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();ui.install=event;if(state&&!modal.open&&!busy)render();});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
window.addEventListener('offline',()=>{connect(false);if(state)render();});
async function poll() {
  if(busy||modal.open||document.hidden||!navigator.onLine||(!state&&ui.connected)) return;
  try {
    if(!state) {
      ui.demo=(await api('config')).demo;
      await refresh();
    } else await refresh(true);
  } catch {if(state&&!app.querySelector('.filters :focus'))render();}
}
window.addEventListener('online',()=>{
  if(modal.open && !busy) {
    // Keep an open editor bound to its original price/version until explicitly refreshed.
    const recovering=submission && sessionStorage.getItem(pendingKey(state.user.id))===submission.key;
    (recovering ? refresh() : api('config').then(render)).catch(problem);
  }
  else poll();
});
document.addEventListener('visibilitychange',poll);
setInterval(poll,10000);
setInterval(()=>tick(preview),500);
async function start() {
  try {
    ui.demo=(await api('config')).demo;
    await refresh();
    const url=new URL(location.href);
    if(ui.demo && url.searchParams.get('demo')==='customer') {
      history.replaceState(null,'',url.pathname);
      if(!state) await signIn('customer','Ayar-demo-1405');
    }
  } catch(error) {render();problem(error);}
}
start();
