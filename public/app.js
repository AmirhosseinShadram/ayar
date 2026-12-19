import {n, latin, milli, integer, icon, canTrade, isExpired, quoteFactor, displayedQuote, fontSizes, orderDay, orderNoticeTitle} from './ui.js';
import {panel, loginView, directoryResults} from './panels.js';
import {chart, bindChart} from './chart.js';
import {modal, openDialog, previewDialog, tick, adjustments, refreshNumbers, refreshManualOrder} from './dialogs.js';

const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const offline = document.querySelector('#offline');
const maxRate = 10_000_000_000;
const validRateStep = value => Number.isSafeInteger(value) && value>=1 && value<=maxRate;
const [savedPlus,savedMinus] = (localStorage.getItem('ayar-rate-steps')??'').split(',').map(integer);
const savedFontSize = localStorage.getItem('ayar-font-size');
const ui = {page:'home', days:1, focus:null, filters:{}, ledgerView:'balance', mask:false, noticesOpen:false, noticeResultsOpen:true, connected:navigator.onLine, orderDays:new Map(),
  rateSteps:{plus:validRateStep(savedPlus)?savedPlus:1000,minus:validRateStep(savedMinus)?savedMinus:1000},
  dark: localStorage.getItem('ayar-theme') === 'dark',
  fontSize:fontSizes.some(([key])=>key===savedFontSize)?savedFontSize:'normal', demo:false};
let state, preview, submission, timer, busy=false, requestId=0, snapshot='', chartId;
let orderEvents,orderAudio,alertKey,eventAccount,decisionReceipts;
let announcedDecisions=new Map();
let seenRequests=new Set(),unreadRequests=new Set();
let noticeReadAt=0,openedNotices=new Map();
const pushEndpointKey='ayar-order-push-endpoint';
const pushOwnerKey='ayar-order-push-owner';
const hasOrderPush=()=>typeof Notification!=='undefined'&&Notification.permission==='granted'&&
  !!localStorage.getItem(pushEndpointKey)&&(localStorage.getItem(pushOwnerKey)??'super')===state?.user.id;
const current = () => ({...ui,...state,unseenOrderDays:new Set(unseenOrderResults().map(order=>orderDay(order.createdAt)))});
const product = id => state.products.find(p=>p.id===id);
const account = id => state.users.find(u=>u.id===id);
const editing = () => app.querySelector('.filters :focus, .rate-gap :focus, .rate-step-settings :focus');
const nowExpired = products => products.filter(isExpired).map(p=>p.id).join(',');
const pendingKey = accountId => `ayar-pending-${accountId}`;
function notify(message, error=false, outcome='',orderId) {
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
  toast.classList.toggle('approved',outcome==='approved');
  toast.classList.toggle('rejected',outcome==='rejected');
  toast.textContent=message;
  if (orderId) {
    const link=document.createElement('button');
    link.type='button';
    link.dataset.action='notice-order';
    link.dataset.id=orderId;
    link.textContent=message;
    toast.replaceChildren(link);
  }
  timer=setTimeout(()=>toast.hidden=true,outcome?6500:4000);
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
  const noticeScroll=app.querySelector('#order-notices')?.scrollTop;
  document.documentElement.dataset.theme=ui.dark?'dark':'light';
  document.documentElement.dataset.fontSize=ui.fontSize;
  document.querySelector('meta[name=theme-color]').content=ui.dark?'#15171a':'#f6f7f9';
  app.innerHTML=state?panel(current()):loginView(ui.demo);
  if (ui.noticesOpen && noticeScroll) app.querySelector('#order-notices').scrollTop=noticeScroll;
  document.title=`${app.querySelector('.topbar h1')?.textContent??'ورود'} | عیار`;
  if (state) bindChart(current(),app);
  syncNoticeBadge();
  watchOrderResults();
}
function drawOrderBadges() {
  const pending=state?.orders.filter(order=>order.status==='pending'&&order.approvalExpiresAt>Date.now()).length??0;
  app.querySelector('.alarm')?.classList.toggle('unread',!!unreadRequests.size);
  for (const badge of app.querySelectorAll('[data-request-badge]')) {
    badge.hidden=!pending;
    badge.textContent=n(pending);
  }
}
function saveAlertState() {
  localStorage.setItem(alertKey,JSON.stringify({seen:[...seenRequests].slice(-200),unread:[...unreadRequests].slice(-100),
    lastRead:noticeReadAt,opened:[...openedNotices].slice(-100)}));
}
function syncNoticeBadge() {
  if (!state) return;
  for (const order of state.orders) {
    const time=order.reviewedAt??(state.user.role==='super'&&order.status==='pending'?order.createdAt:0);
    if (time>noticeReadAt&&time!==openedNotices.get(order.id)) unreadRequests.add(order.id);
  }
  if (ui.noticesOpen&&!document.hidden) {
    if (unreadRequests.size) {
      noticeReadAt=Date.now();
      unreadRequests.clear();
      openedNotices.clear();
      saveAlertState();
    }
  }
  drawOrderBadges();
}
const decisionKey=()=>`ayar-order-receipts-${state.demo?'demo':'private'}-${state.user.id}`;
function playOrderAlert(kind='request') {
  if (orderAudio?.state!=='running') return false;
  const tones={request:[660,990,660,990],approved:[522,660,880],rejected:[494,370,262]}[kind];
  for (const [index,hz] of tones.entries()) {
    const sound=orderAudio.createOscillator(), volume=orderAudio.createGain();
    const start=orderAudio.currentTime+index*.24;
    sound.frequency.value=hz;
    sound.type=kind==='request'?'triangle':'sine';
    volume.gain.setValueAtTime(.001,start);
    volume.gain.exponentialRampToValueAtTime(kind==='request'?.62:.5,start+.025);
    volume.gain.exponentialRampToValueAtTime(.001,start+.22);
    sound.connect(volume).connect(orderAudio.destination);
    sound.start(start);
    sound.stop(start+.23);
  }
  return true;
}
function showOrderAlert(order) {
  const outcome=order.status==='approved'||order.status==='rejected';
  if (outcome) {
    if (announcedDecisions.get(order.id)===order.reviewedAt) return;
    announcedDecisions.set(order.id,order.reviewedAt);
    if (order.reviewedAt!==openedNotices.get(order.id)) {
      unreadRequests.add(order.id);
      saveAlertState();
      drawOrderBadges();
    }
  }
  const customer=order.customer??account(order.customerId)?.name??(order.customerId===state.user.id?state.user.name:'');
  const title=orderNoticeTitle({...order,customer});
  const audible=playOrderAlert(outcome?order.status:'request');
  notify(title,false,outcome?order.status:'request',order.id);
  if (!hasOrderPush() && typeof Notification!=='undefined'&&Notification.permission==='granted') {
    navigator.serviceWorker?.ready.then(registration=>registration.showNotification(
      outcome?`${order.status==='approved'?'🟢':'🔴'} ${title}`:title,{
        icon:'/icon-192.png',tag:`ayar-trade-request-${order.id}-${order.status}`,
        silent:audible,requireInteraction:!outcome,data:{orderId:order.id},
      })).catch(()=>{});
  }
}
function watchOrderResults() {
  decisionObserver.disconnect();
  drawDecisionBadges();
  if ((ui.page==='orders'||ui.page==='account-orders') && !document.hidden) {
    for (const row of app.querySelectorAll('[data-order-result]')) decisionObserver.observe(row);
  }
}
function unseenOrderResults() {
  return state?.orders.filter(order=>order.reviewedAt>=(decisionReceipts?.since??Infinity)&&
    decisionReceipts.seen[order.id]!==order.reviewedAt)??[];
}
function drawDecisionBadges() {
  const orders=unseenOrderResults();
  const dayCounts=new Map();
  const accountOrders=ui.page==='account-orders'?new Set(Array.from(app.querySelectorAll('[data-order-result]'),row=>row.dataset.orderResult)):null;
  for (const order of orders) {
    if (accountOrders&&!accountOrders.has(order.id)) continue;
    const day=orderDay(order.createdAt);
    dayCounts.set(day,(dayCounts.get(day)??0)+1);
  }
  for (const badge of app.querySelectorAll('[data-order-count]')) {
    const count=badge.dataset.orderCount?dayCounts.get(badge.dataset.orderCount)??0:orders.length;
    badge.hidden=!count;
    badge.textContent=n(count);
  }
}
const decisionObserver=new IntersectionObserver(entries=>{
  if (!decisionReceipts || !['orders','account-orders'].includes(ui.page) || document.hidden) return;
  for (const entry of entries) {
    if (entry.intersectionRatio<.6 || !app.contains(entry.target)) continue;
    const order=state.orders.find(order=>order.id===entry.target.dataset.orderResult);
    if (order?.reviewedAt) decisionReceipts.seen[order.id]=order.reviewedAt;
    decisionObserver.unobserve(entry.target);
  }
  localStorage.setItem(decisionKey(),JSON.stringify(decisionReceipts));
  drawDecisionBadges();
},{threshold:.6});
async function enableOrderAlerts(askPermission=false) {
  if (typeof AudioContext!=='undefined') {
    orderAudio??=new AudioContext();
    orderAudio.resume().then(()=>{if (askPermission) playOrderAlert();}).catch(()=>{});
  }
  if (!askPermission) return;
  localStorage.setItem('ayar-order-sound','enabled');
  if (!('PushManager' in window) || !navigator.serviceWorker || typeof Notification==='undefined') {
    return notify('اعلان پس‌زمینه در این مرورگر در دسترس نیست. هشدار داخل عیار فعال است.',true);
  }
  const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
  if (permission!=='granted') return notify('برای اعلان پس‌زمینه، مجوز اعلان عیار را در مرورگر فعال کنید.',true);
  const registration=await navigator.serviceWorker.getRegistration();
  if (!registration?.active) return notify('صفحه را تازه کنید و دوباره هشدار را فعال کنید.',true);
  const {publicKey}=await api('push/config',{});
  const encodedKey=publicKey.replace(/-/g,'+').replace(/_/g,'/');
  const applicationServerKey=Uint8Array.from(atob(encodedKey),char=>char.charCodeAt(0));
  let subscription=await registration.pushManager.getSubscription();
  const subscribedKey=new Uint8Array(subscription?.options.applicationServerKey);
  if (subscription && !applicationServerKey.every((byte,index)=>byte===subscribedKey[index])) {
    await subscription.unsubscribe();
    subscription=null;
  }
  subscription??=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
  await api('push/subscriptions',subscription.toJSON());
  localStorage.setItem(pushOwnerKey,state.user.id);
  localStorage.setItem(pushEndpointKey,subscription.endpoint);
  notify('اعلان عیار برای زمان بسته بودن تب هم فعال شد.');
}
function syncOrderEvents() {
  if (eventAccount===state?.user.id) return;
  orderEvents?.close();
  eventAccount=state?.user.id;
  unreadRequests.clear();
  decisionReceipts=undefined;
  if (!state) return;
  try {decisionReceipts=JSON.parse(localStorage.getItem(decisionKey()));} catch {}
  decisionReceipts??={since:Date.now(),seen:{}};
  localStorage.setItem(decisionKey(),JSON.stringify(decisionReceipts));
  announcedDecisions=new Map(state.orders.filter(order=>order.reviewedAt).map(order=>[order.id,order.reviewedAt]));
  alertKey=`ayar-order-alerts-${state.demo?'demo':'private'}${state.user.role==='super'?'':`-${state.user.id}`}`;
  let stored;
  try {stored=JSON.parse(localStorage.getItem(alertKey));} catch {}
  seenRequests=new Set(stored?.seen??[]);
  unreadRequests=new Set(stored?.unread??[]);
  noticeReadAt=stored?.lastRead??Date.now();
  openedNotices=new Map(stored?.opened??[]);
  saveAlertState();
  orderEvents=new EventSource(state.user.role==='super'?'/api/order-events':'/api/order-results');
  orderEvents.onmessage=event=>{
    const events=JSON.parse(event.data);
    const requests=events.filter(item=>item.status==='pending');
    const fresh=requests.filter(item=>!seenRequests.has(item.id)&&item.deadline>Date.now());
    for (const item of requests) seenRequests.add(item.id);
    for (const item of fresh) if (!openedNotices.has(item.id)) unreadRequests.add(item.id);
    if (state.user.role==='super') saveAlertState();
    drawOrderBadges();
    if (fresh.length) showOrderAlert(fresh[0]);
    for (const item of events.filter(item=>item.reviewedAt>=decisionReceipts.since).reverse()) showOrderAlert(item);
    poll();
  };
}
function close() {
  if (modal.open) modal.close();
  modal.replaceChildren();
  preview=submission=chartId=null;
}
function navigate(page, filters={}) {
  close();
  ui.orderDays.clear();
  Object.assign(ui,{page,filters,noticesOpen:false});
  render();
  window.scrollTo(0,0);
}
function setNotices(open,restoreFocus=false) {
  ui.noticesOpen=open;
  if (open) {
    noticeReadAt=Date.now();
    unreadRequests.clear();
    openedNotices.clear();
    saveAlertState();
    render();
  } else {
    app.querySelector('#order-notices')?.remove();
    app.querySelector('[data-action=notices]')?.setAttribute('aria-expanded','false');
  }
  if (open||restoreFocus) app.querySelector('[data-action=notices]')?.focus();
}
function openNoticeOrder(id) {
  const order=state?.orders.find(item=>item.id===id);
  if (!order) return notify('این معامله پیدا نشد.',true);
  unreadRequests.delete(id);
  openedNotices.set(id,order.reviewedAt??order.createdAt);
  saveAlertState();
  toast.hidden=true;
  if (order.status==='pending') {
    if (state.user.role==='super') navigate('notifications');
    else setNotices(false);
  } else {
    navigate('orders');
    const day=app.querySelector(`[data-order-day="${orderDay(order.createdAt)}"]`);
    if (day) day.open=true;
    app.querySelector(`[data-action=details][data-id="${CSS.escape(id)}"]`)
      ?.closest('tr')?.scrollIntoView({block:'center'});
  }
  openDialog(current(),'details',id);
}
function followNoticeLink() {
  const url=new URL(location.href);
  const id=url.searchParams.get('trade');
  if (!state || !id) return;
  url.searchParams.delete('trade');
  history.replaceState(null,'',url.pathname+url.search);
  openNoticeOrder(id);
}
function setState(next, reset=false) {
  const different = state?.user.id!==next?.user.id;
  state=next;
  syncOrderEvents();
  if (next) ui.demo=next.demo;
  snapshot=signature(next);
  if (different||reset) {
    Object.assign(ui,{focus:null,days:1,mask:false});
    navigate('home');
  } else render();
  if (['customer','admin'].includes(state?.user.role)) {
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
  if (quiet && (busy||modal.open||editing()||app.querySelector('.layout.expanded'))) return;
  if (!quiet||!connected||signature(next)!==snapshot||state?.user.id!==next?.user.id) setState(next);
}
async function signIn(username,password) {
  requestId++;
  const result=await api('login',{username,password});
  setState(result,true);
  followNoticeLink();
}
async function perform(path,body,message,page) {
  const result=await api(path,body);
  const decision=path==='orders/status'||path==='orders/manual';
  if (path==='orders') sessionStorage.removeItem(pendingKey(state.user.id));
  close();
  if (decision) showOrderAlert(result);
  if (page) Object.assign(ui,{page,filters:{}});
  try { await refresh(); }
  catch { notify(message+' دریافت اطلاعات جدید ناموفق بود.',true);return; }
  if (!decision) notify(message);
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

function saveBoardRates(p,buy,sell,message,version=p.version) {
  const factor=quoteFactor(p.unit);
  return perform('rates',{
    id:p.id,version,buy:Math.round(buy/factor),sell:Math.round(sell/factor),minutes:0,
    ...(p.unit==='گرم'?{mithqalRates:{buy,sell}}:{}),buyOpen:p.buyOpen,sellOpen:p.sellOpen,
    buyMin:p.buyMin,buyMax:p.buyMax,sellMin:p.sellMin,sellMax:p.sellMax,
  },message);
}

async function click(button) {
  const {action,id,side,shop,page}=button.dataset;
  if (page) return navigate(page);
  if (action==='menu') return drawer(!app.querySelector('.expanded'));
  drawer(false);
  switch(action) {
    case 'enable-order-alerts':return enableOrderAlerts(true);
    case 'notices':return setNotices(!ui.noticesOpen);
    case 'close-notices':return setNotices(false,true);
    case 'notice-order':return openNoticeOrder(id);
    case 'ledger-view':
      ui.ledgerView=id;
      render();
      app.querySelector('[data-action=ledger-view][aria-pressed=true]')?.focus();
      return;
    case 'order-approve':
      return perform('orders/status',{id,action:'approved'},'معامله تأیید شد.');
    case 'order-reject':
      return perform('orders/status',{id,action:'rejected'},'معامله رد شد.');
    case 'quick':
      if (!ui.demo) return;
      if (state?.user.id===id) return close();
      return signIn(id,'Ayar-demo-1405');
    case 'logout':
      await api('logout',{pushEndpoint:localStorage.getItem(pushEndpointKey)});
      if ((localStorage.getItem(pushOwnerKey)??'super')===state.user.id) {
        localStorage.removeItem(pushOwnerKey);
        localStorage.removeItem(pushEndpointKey);
      }
      setState(null,true);
      return;
    case 'install':await ui.install?.prompt(); ui.install=null;render();return;
    case 'theme':ui.dark=!ui.dark;localStorage.setItem('ayar-theme',ui.dark?'dark':'light');render();return;
    case 'mask':ui.mask=!ui.mask;render();return;
    case 'close':return close();
    case 'clear':return navigate(ui.page);
    case 'user-orders':case 'shop-orders':
      ui.orderAccountId=id;
      return navigate('account-orders');
    case 'shop-customers':return navigate('customers',{owner:id});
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
    case 'rate-step': {
      const p=product(id);
      const delta=Number(button.dataset.delta);
      const factor=quoteFactor(p.unit);
      const buy=displayedQuote(p,'buy'), sell=displayedQuote(p,'sell');
      const shift=Math.max(Math.ceil(factor/2)-sell,Math.min(Math.round(maxRate*factor)-buy,Math.round(delta*factor)));
      if (!shift) return;
      await saveBoardRates(p,buy+shift,sell+shift,'مظنهٔ خرید و فروش ذخیره شد.');
      app.querySelector(`[data-action=rate-step][data-id="${CSS.escape(id)}"][data-side="${side}"][data-delta="${delta}"]`)?.focus({preventScroll:true});
      return;
    }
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
    case 'filter':
      if (fields.from && fields.to && fields.from>fields.to) throw new Error('تاریخ شروع باید قبل از تاریخ پایان یا برابر آن باشد.');
      ui.filters=fields;
      ui.orderDays.clear();
      render();
      return;
    case 'directory-filter':return applyDirectoryFilters(form);
    case 'market':return perform('market',{open:!state.marketOpen},'وضعیت بازار به‌روز شد.');
    case 'user':return perform('users',{...fields,phone:latin(fields.phone),role:id},id==='customer'?'مشتری ایجاد شد. حساب را از فهرست فعال کنید.':'مغازه‌دار ایجاد شد.',id==='customer'?'customers':'admins');
    case 'user-status':return perform('users/status',{id,active:!account(id).active},'وضعیت حساب به‌روز شد.');
    case 'customer-edit':
      return perform('users/update',{id,version:Number(form.dataset.version),name:fields.name,
        phone:latin(fields.phone),priceGroupId:fields.priceGroupId,accountingCode:fields.accountingCode,tradingEnabled:!!fields.tradingEnabled},'مشخصات مشتری ذخیره شد.');
    case 'shop-edit':
      return perform('users/update',{id,version:Number(form.dataset.version),name:fields.name,
        priceGroupId:fields.priceGroupId,accountingCode:fields.accountingCode},'مشخصات مغازه‌دار ذخیره شد.');
    case 'price-group': {
      const group=await perform('price-groups',{name:fields.name},'گروه تعرفه ایجاد شد.');
      if (group) {ui.selectedPriceGroup=group.id;render();}
      return;
    }
    case 'group-rate': {
      const amount=integer(fields.amount);
      if (!Number.isSafeInteger(amount)||amount<0) throw new Error('اختلاف فی را به صورت عدد صحیح و نامنفی وارد کنید.');
      return perform('price-groups/rates',{id,amount,groupId:form.dataset.group,version:Number(form.dataset.version)},'اختلاف فی گروه ذخیره شد.');
    }
    case 'product-status':return perform('products/status',{id,active:!p.active,version:p.version},'وضعیت کالا به‌روز شد.');
    case 'product-edit':
      return perform('products/update',{...fields,id,version:Number(form.dataset.version)},'مشخصات کالا ذخیره شد.');
    case 'product-delete':
      return perform('products/delete',{id,version:Number(form.dataset.version)},'کالا حذف شد.');
    case 'rate-steps': {
      const plus=integer(fields.plus), minus=integer(fields.minus);
      if (!validRateStep(plus)||!validRateStep(minus)) throw new Error('گام مثبت و منفی باید عدد صحیحی بین ۱ و ۱۰ میلیارد باشد.');
      localStorage.setItem('ayar-rate-steps',`${plus},${minus}`);
      ui.rateSteps={plus,minus};
      render();
      app.querySelector('.rate-step-settings button')?.focus({preventScroll:true});
      notify('گام تغییر قیمت ذخیره شد.');
      return;
    }
    case 'rate-gap': {
      const gap=integer(fields.gap);
      const factor=quoteFactor(p.unit);
      const buy=displayedQuote(p,'buy');
      const sell=buy-gap;
      if (!Number.isSafeInteger(gap) || gap<0 || Math.round(sell/factor)<1) {
        throw new Error('اختلاف مظنه باید عدد صحیحی از صفر تا کمتر از مظنهٔ خرید باشد.');
      }
      return saveBoardRates(p,buy,sell,'اختلاف مظنه ذخیره شد.',Number(form.dataset.version));
    }
    case 'rate':case 'product': {
      const factor=type==='rate'?quoteFactor(p.unit):1;
      const buy=integer(fields.buy), sell=integer(fields.sell);
      if (form.dataset.rateGap!==undefined && buy-sell!==Number(form.dataset.rateGap)) {
        throw new Error('برای تغییر اختلاف، از ستون اختلاف مظنه در تابلو استفاده کنید.');
      }
      if (buy<sell) throw new Error('فی خرید مشتری باید برابر یا بیشتر از فی فروش باشد.');
      const values={...fields,id,version:p?.version,buy:Math.round(buy/factor),sell:Math.round(sell/factor),minutes:0,
        buyOpen:!!fields.buyOpen,sellOpen:!!fields.sellOpen};
      if (type==='rate'&&p.unit==='گرم') values.mithqalRates={buy,sell};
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
      preview=await api('preview',{productId:id,side,quantity,rate:Number(form.dataset.rate),version:p.version});
      submission={previewId:preview.id,key:crypto.randomUUID()};
      previewDialog(preview);
      return;
    }
    case 'confirm-trade': {
      // Only a random reference survives a lost response. Never queue a financial request.
      const key=pendingKey(state.user.id);
      sessionStorage.setItem(key,submission.key);
      try {
        const result=await perform('orders',submission,'درخواست برای تأیید سوپرادمین ارسال شد.','orders');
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
    case 'manual-order': {
      const {productId,customerId,side,tradeDate,note,status}=fields;
      const quantity=milli(fields.quantity), quote=integer(fields.quote);
      if (!Number.isSafeInteger(quantity)||quantity<1||quantity>1_000_000||(product(productId).unit==='عدد'&&quantity%1000)) {
        throw new Error('مقدار معتبر وارد کنید. برای کالای عددی، تعداد باید صحیح باشد.');
      }
      if (!Number.isSafeInteger(quote)||quote<1) throw new Error('فی معامله را به صورت عدد صحیح مثبت وارد کنید.');
      const order=await perform('orders/manual',{key:form.dataset.key,productId,customerId,side,tradeDate,quantity,quote,note,status},
        'معاملهٔ دستی ثبت شد.','orders');
      if (order) {
        const group=app.querySelector(`[data-order-day="${CSS.escape(tradeDate)}"]`);
        if (group) {
          group.open=true;
          group.scrollIntoView({block:'nearest'});
        }
      }
      return;
    }
    case 'order-delete':return perform('orders/delete',{id},'معامله حذف شد.');
    case 'approval-settings':return perform('settings/approval',{seconds:integer(fields.seconds)},'مهلت تأیید ذخیره شد.');
    case 'showcase-settings':return perform('settings/showcase',{message:fields.message},'متن ویترین ذخیره شد.');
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
  if (ui.noticesOpen&&!modal.open&&!event.target.closest('#order-notices,.alarm')) setNotices(false);
  const button=event.target.closest('[data-action],[data-page]') ??
    event.target.closest('.orders-table tbody tr')?.querySelector('[data-action=details]');
  if(button&&!button.disabled) run(button,()=>click(button));
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  run(event.submitter,()=>submit(event.target,event.submitter));
});
function applyDirectoryFilters(form) {
  ui.filters=Object.fromEntries(new FormData(form));
  app.querySelector('[data-directory-results]').innerHTML=directoryResults(current());
}
app.addEventListener('input',event=>{
  const form=event.target.form;
  if (form?.dataset.form==='directory-filter') applyDirectoryFilters(form);
});
app.addEventListener('toggle',event=>{
  const group=event.target;
  if (!app.contains(group)) return;
  if (group.hasAttribute('data-notice-results')) ui.noticeResultsOpen=group.open;
  if (group.dataset.orderDay) ui.orderDays.set(group.dataset.orderDay,group.open);
},true);
document.addEventListener('change',event=>{
  if (event.target.hasAttribute('data-select-price-group')) {
    ui.selectedPriceGroup=event.target.value;
    render();
    app.querySelector('[data-select-price-group]')?.focus();
    return;
  }
  if(event.target.id==='font-size' && fontSizes.some(([key])=>key===event.target.value)) {
    ui.fontSize=event.target.value;
    localStorage.setItem('ayar-font-size',ui.fontSize);
    document.documentElement.dataset.fontSize=ui.fontSize;
  }
  if(event.target.name==='instrument') {
    if(modal.open) chartId=event.target.value;else ui.focus=event.target.value;
    if(modal.open) updateChart();else render();
  }
});
modal.addEventListener('input',event=>{
  const form=event.target.form;
  const field=event.target.name;
  if (form?.dataset.rateGap!==undefined && ['buy','sell'].includes(field)) {
    const gap=Number(form.dataset.rateGap);
    const other=integer(event.target.value)+(field==='buy'?-gap:gap);
    form.elements[field==='buy'?'sell':'buy'].value=Number.isSafeInteger(other)&&other>0?n(other):'';
  }
  if (form && ['preview','offset'].includes(form.dataset.form)) refreshNumbers(product(form.dataset.id));
  if (form?.dataset.form==='manual-order') {
    refreshManualOrder(current(),form,['productId','customerId','side'].includes(event.target.name));
  }
});
modal.addEventListener('cancel',event=>{event.preventDefault();if(!busy)close();});
modal.addEventListener('click',event=>{
  if(event.target!==modal||busy) return;
  const r=modal.getBoundingClientRect();
  if (event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) close();
});
document.addEventListener('keydown',event=>{
  if (event.key!=='Escape') return;
  if (ui.noticesOpen&&!modal.open) setNotices(false,true);
  drawer(false);
});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();ui.install=event;if(state&&!modal.open&&!busy)render();});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
navigator.serviceWorker?.addEventListener('message',event=>{
  if (state&&['ayar-open-notifications','ayar-open-orders'].includes(event.data)) setNotices(true);
  if (event.data?.type==='ayar-open-order'&&typeof event.data.orderId==='string') {
    const {orderId}=event.data;
    if (state) refresh().then(()=>openNoticeOrder(orderId)).catch(problem);
    else {
      const url=new URL(location.href);
      url.searchParams.set('trade',orderId);
      history.replaceState(null,'',url.pathname+url.search);
    }
  }
});
for (const event of ['pointerdown','keydown']) document.addEventListener(event,()=>{
  if (state&&localStorage.getItem('ayar-order-sound')==='enabled'&&orderAudio?.state!=='running') enableOrderAlerts().catch(()=>{});
});
window.addEventListener('offline',()=>{connect(false);if(state)render();});
async function poll() {
  if(busy||modal.open||document.hidden||!navigator.onLine||(!state&&ui.connected)) return;
  try {
    if(!state) {
      ui.demo=(await api('config')).demo;
      await refresh();
    } else await refresh(true);
  } catch {if(state&&!editing())render();}
}
window.addEventListener('online',()=>{
  if(modal.open && !busy) {
    // Keep an open editor bound to its original price/version until explicitly refreshed.
    const recovering=submission && sessionStorage.getItem(pendingKey(state.user.id))===submission.key;
    (recovering ? refresh() : api('config').then(render)).catch(problem);
  }
  else poll();
});
document.addEventListener('visibilitychange',()=>{
  watchOrderResults();
  syncNoticeBadge();
  poll();
});
setInterval(poll,10000);
setInterval(()=>{
  let expired=false;
  for (const timer of app.querySelectorAll('[data-approval-deadline]')) {
    const remaining=Math.max(0,Number(timer.dataset.approvalDeadline)-Date.now());
    const seconds=Math.ceil(remaining/1000);
    const label=`${n(seconds)} ثانیه`;
    const text=timer.querySelector('span');
    if (!seconds && text.textContent!==label) expired=true;
    text.textContent=label;
    timer.querySelector('progress').value=remaining;
  }
  if (expired) poll();
  if (state?.user.role==='super') drawOrderBadges();
},1000);
setInterval(()=>tick(preview),500);
async function watchPreview() {
  let previous;
  for (;;) {
    try {
      const current=await (await fetch('/api/live',{cache:'no-store'})).json();
      if(previous && !busy) {
        const changes=Object.keys(current.files).filter(key=>current.files[key]!==previous.files[key]);
        if(current.pid!==previous.pid || changes.some(key=>key!=='style.css')) {
          sessionStorage.setItem('preview-view',JSON.stringify({page:ui.page,role:state?.user.id,days:ui.days,focus:ui.focus,orderAccountId:ui.orderAccountId}));
          location.reload();
          return;
        }
        if(changes.length) document.querySelector('link[rel=stylesheet]').href='/style.css?v='+Date.now();
      }
      if(!busy) previous=current;
    } catch { /* Node restarts when server.mjs changes. */ }
    await new Promise(resolve=>setTimeout(resolve,700));
  }
}
async function start() {
  try {
    const config=await api('config');
    ui.demo=config.demo;
    if(config.dev) watchPreview();
    await refresh();
    if(config.dev) {
      const saved=JSON.parse(sessionStorage.getItem('preview-view')||'null');
      sessionStorage.removeItem('preview-view');
      if(saved?.role) {
        if(!state && ['customer','admin','super'].includes(saved.role)) await signIn(saved.role,'Ayar-demo-1405');
        if(state?.user.id===saved.role) {
          ui.days=saved.days;
          ui.focus=saved.focus;
          ui.orderAccountId=saved.orderAccountId;
          navigate(saved.page);
        }
      }
    }
    const url=new URL(location.href);
    if (url.searchParams.has('notifications')&&state) {
      history.replaceState(null,'',url.pathname);
      setNotices(true);
    }
    if (url.searchParams.has('orders')&&state) {
      history.replaceState(null,'',url.pathname);
      navigate('orders');
    }
    if(ui.demo && url.searchParams.get('demo')==='customer') {
      history.replaceState(null,'',url.pathname);
      if(!state) await signIn('customer','Ayar-demo-1405');
    }
    followNoticeLink();
  } catch(error) {render();problem(error);}
}
start();
