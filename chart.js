import { e, n, icon, photo, time, shortDate, stamp, select, tomans, empty, isExpired } from './ui.js';

const ranges = [[1,'۲۴ ساعت'],[7,'یک هفته'],[30,'یک ماه']];
function points(p, days) {
  const all = p.series;
  if (all.length < 2) return all;
  // Hold the most recently published price until the next publication.
  const last = all.at(-1);
  const end = Math.max(last.time, Math.min(p.expiresAt??Infinity,Date.now()));
  const start = end - days * 86_400_000;
  const index = all.findLastIndex(point => point.time <= start);
  const items = all.slice(Math.max(index,0));
  if (index >= 0) items[0] = {...items[0], time:start};
  if (last.time < end) items.push({...last,time:end});
  return items;
}
function scale(items, width, height, pad) {
  const data = items.map(i => i.buy);
  const low = Math.min(...data), high = Math.max(...data);
  const gap = high === low ? Math.max(2,low * .001) / pad : high - low;
  const min = Math.max(0,low - gap * pad), max = high + gap * pad;
  const first = items[0].time, duration = items.at(-1).time - first;
  const xy = items.map((item, index) => [
    duration ? (item.time - first)/duration*width : index/(items.length-1)*width,
    (max-item.buy)/(max-min)*height
  ]);
  const path = xy.map(([x,y],i) => `${i?'L':'M'}${x.toFixed(2)},${y.toFixed(2)}`).join('');
  return {xy,path,min,max,first,duration};
}
function change(items) {
  const start = items[0]?.buy;
  if (!start || items.length < 2) return '<span class="muted">—</span>';
  const diff = (items.at(-1).buy/start-1)*100;
  const tone = diff>0 ? 'up' : diff<0 ? 'down' : '';
  return `<span class="change ${tone}" dir="ltr">${icon(diff>0?'rise':diff<0?'fall':'minus',14)}<bdi>${n(Math.round(Math.abs(diff)*100)/100)}٪</bdi></span>`;
}
export function trend(p) {
  const data = points(p,1);
  return `<div class="trend">${change(data)}${data.length>1 ? `<svg class="spark" viewBox="0 0 96 32" width="96" height="32" aria-hidden="true"><path d="${scale(data,96,32,.08).path}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`:''}</div>`;
}
export function selected(s) {
  return s.products.find(p=>p.id === s.focus && p.active) ?? s.products.find(p=>p.active && p.name.includes('۱۸')) ?? s.products.find(p=>p.active);
}
export function chart(s) {
  const p = selected(s);
  if (!p) return `<section class="card chart">${empty('کالای فعالی برای نمایش وجود ندارد.')}</section>`;
  const items = points(p,s.days);
  const options = s.products.filter(i=>i.active).map(item=>[item.id,item.name]);
  const unit = s.user.role === 'super' ? 'خرید پایه' : 'خرید';
  const heading = `<header class="chart-head"><div class="product-picker">${photo(p)}<div>
    <div class="pick-name">${e(p.name)} ${icon('down',16)}</div><small>${isExpired(p)?'منقضی':`قیمت ${unit} هر ${e(p.unit)}`}${p.groupPriced?' · پیش از اختلاف گروه':''}${p.sampleHistory?' · نمودار نمونه':''}</small></div>
    ${select('instrument',p.id,options,'aria-label="کالای نمودار"')}</div>
    <div class="tabs">${ranges.map(([key,title])=>`<button data-action="range" data-id="${key}" aria-pressed="${s.days===key}">${title}</button>`).join('')}</div></header>
    <div class="chart-price">${tomans(p.buy)}${change(items)}</div>`;
  if (items.length < 2) return `<section class="card chart">${heading}${empty('پس از انتشار قیمت بعدی، نمودار نمایش داده می‌شود.')}</section>`;
  const {path,min,max,first,duration} = scale(items,650,174,.08);
  const axis = Array.from({length:5}, (_,i)=>n(Math.round(max - (max-min)*i/4)));
  const x = Array.from({length:5},(_,i)=>(s.days===1?time:shortDate)(first+duration*i/4));
  return `<section class="card chart">${heading}
    <div class="plot" dir="ltr">
      <div class="graph" tabindex="0" role="group" aria-label="نمودار قیمت به تومان، برای بررسی نقاط از کلیدهای چپ و راست استفاده کنید">
        <svg viewBox="0 0 650 174" preserveAspectRatio="none" class="curve" aria-hidden="true">
          <defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffbc28" stop-opacity=".34"/><stop offset="1" stop-color="#ffbf35" stop-opacity=".01"/></linearGradient></defs>
          ${axis.map((_,i)=>`<path d="M0 ${i*43.5}H650" stroke="var(--line)" stroke-dasharray="4 5"/>`).join('')}
          <path d="${path}V174H0Z" fill="url(#wash)"/>
          <path d="${path}" fill="none" stroke="var(--chart)" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        </svg><span class="cursor"><i class="pin"></i></span><div class="tip" dir="rtl" hidden></div>
      </div>
      <div class="y-axis">${axis.map(label=>`<span>${label}</span>`).join('')}</div>
      <div class="x-axis">${x.map(label=>`<span>${label}</span>`).join('')}</div>
    </div></section>`;
}
export function bindChart(s, root = document) {
  const graph = root.querySelector('.graph');
  if (!graph) return;
  const items = points(selected(s),s.days);
  const {xy} = scale(items,650,174,.08);
  const tip = graph.querySelector('.tip');
  let index = items.length-1;
  function show(i, hide=false) {
    index = i;
    const [x,y] = xy[i];
    graph.querySelector('.cursor').style.left = x/650*100+'%';
    graph.querySelector('.pin').style.top = y/174*100+'%';
    tip.hidden = hide;
    if (hide) return;
    tip.innerHTML = `<small>${stamp(items[i].time)}</small>${tomans(items[i].buy)}`;
    tip.style.left = Math.max(0,Math.min(graph.clientWidth-tip.offsetWidth, x/650*graph.clientWidth-tip.offsetWidth/2))+'px';
    tip.style.top = (y/174*graph.clientHeight + (y<70?14:-tip.offsetHeight-12))+'px';
  }
  show(index,true);
  graph.onpointermove = graph.onpointerdown = event => {
    const x = (event.clientX - graph.getBoundingClientRect().left)*650/graph.clientWidth;
    show(xy.reduce((best,[v],i)=>Math.abs(x-v)<Math.abs(x-xy[best][0])?i:best,0));
  };
  graph.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(Math.min(items.length-1,Math.max(0,index+(event.key==='ArrowRight'?1:-1))));
  };
  graph.onpointerleave = event => {
    if(event.pointerType!=='touch') show(items.length-1,true);
  };
  graph.onblur = () => show(items.length-1,true);
}
