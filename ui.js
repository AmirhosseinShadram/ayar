// Shared visual vocabulary, Persian formatting and fixed-point input.
const lines = {
  dashboard: 'M3 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM14 4a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1ZM3 16a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1ZM14 13a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1Z',
  chart: 'M3 3v15q0 3 3 3h15M7 14l4-5 4 3 6-8M16 4h5v5',
  orders: 'M5 22V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-3.5-2-3.5 2-3.5-2ZM9 7h6m-6 4h6m-6 4h3',
  wallet: 'M20 9V7H5a2 2 0 0 1-.2-4L17 2v5M3 5v13a3 3 0 0 0 3 3h14v-5M21 11h-5a2.5 2.5 0 1 0 0 5h5ZM16 13.5h.3',
  shop: 'M4 13v8h16v-8M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0ZM9 21v-6h6v6',
  users:'M3 21v-2a6 6 0 0 1 6-6h1a6 6 0 0 1 6 6v2M9.5 3a4 4 0 1 0 .01 0M16 3a4 4 0 0 1 0 8m1 3a6 6 0 0 1 4 6',
  user:'M12 3a4.25 4.25 0 1 0 .01 0M4 21a8 7 0 0 1 16 0',
  admin:'M12 2c4 3 6 3.5 8 4v5c0 5-3 9-8 11-5-2-8-6-8-11V6c2-.5 4-1 8-4ZM8.5 12l2.5 2.5 5-5',
  box:'M12 2 2.8 7v10l9.2 5 9.2-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  history:'M3 12a9 9 0 1 0 2-6L3 9M3 4v5h5M12 7v5l3 2',
  clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2m3-3v6m8-6v6M3 11h18M8 15h.2M12 15h.2M16 15h.2',
  bell:'M5 9a7 7 0 0 1 14 0c0 4 2 5.5 2 7.5l-2 .5H5l-2-.5C3 14.5 5 13 5 9ZM9 20a4 4 0 0 0 6 0',
  sun:'M12 7a5 5 0 1 0 .01 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon:'M21 14A9 9 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z',
  help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1-1 2M12 17h.1',
  logout:'M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m-1-9h12m-5-5 5 5-5 5',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 9a3 3 0 1 1-.01 0',
  hidden:'M3 3l18 18M10 5q7-1 12 7l-3 4M6 6l-4 6q6 9 14 6M10 10a3 3 0 0 0 4 4',
  swap:'M3 7h17l-4-4M21 17H4l4 4',
  sliders:'M3 7h8m6 0h4M3 17h4m6 0h8M14 4a3 3 0 1 0 .01 0M10 14a3 3 0 1 0 .01 0',
  edit:'M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1ZM15 5l4 4M13 21h8',
  refresh:'M3 11a9 9 0 0 1 16-5l2 3m0-5v5h-5m5 4a9 9 0 0 1-16 5l-2-3m0 5v-5h5',
  search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
  check:'M4 12l5 5L20 6', close:'M6 6l12 12M6 18 18 6', down:'M6 9l6 6 6-6', prev:'M15 5l-7 7 7 7',
  menu:'M3 5h18M3 12h18M3 19h18', more:'M5 12h.2m6.8 0h.2m6.8 0h.2',
  plus:'M12 4v16M4 12h16', minus:'M4 12h16', left:'M20 12H4m7-7-7 7 7 7',
  rise:'M5 19 19 5M6 5h13v13', fall:'M5 5l14 14m-13 0h13V6',
  download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5', pause:'M8 5v14M16 5v14',
  gold:'M5 8 2 18h14l3-10ZM16 18h6L19 8M5 8l4-3h10v3',
};
export const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${lines[name]}"/></svg>`;
export const brand = '<div class="brand"><img src="./mark.svg" alt="" width="44" height="42"><strong>عیار</strong></div>';
export const labels = { super:'سوپرادمین', admin:'مغازه‌دار', customer:'مشتری', buy:'خرید', sell:'فروش', pending:'در انتظار تأیید', approved:'تأییدشده', rejected:'ردشده' };
export function orderNoticeTitle(order) {
  const person=order.customer?` ${order.customer}`:'';
  if (order.status==='approved') return `معامله${person} تأیید شد`;
  if (order.status==='rejected') return `معامله${person} رد شد`;
  return `درخواست ${labels[order.side]??'معامله'}${person}`;
}
export const roleIcons = {super:'admin', admin:'shop', customer:'user'};
export const fontSizes = [['small','کوچک'],['normal','معمولی'],['large','بزرگ']];
const format = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 });
export const n = value => format.format(value);
export const signed = value => `<bdi dir="ltr">${value > 0 ? '+' : ''}${n(value)}</bdi>`;
export const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
export const latin = value => String(value ?? '').trim().replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) % 16)).replace(/[٬,‌\u200e\u200f]/g,'').replace(/٫/g,'.').replace(/−/g,'-');
export function integer(value) {
  const num = latin(value);
  return /^[+-]?\d+$/.test(num) && Number.isSafeInteger(Number(num)) ? Number(num) : NaN;
}
export function milli(value) {
  const num = latin(value);
  return /^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/.test(num) ? Math.round(Number(num)*1000) : NaN;
}
export const total = (rate, qty) => Number((BigInt(rate)*BigInt(qty)+500n)/1000n);
const formatter = options => new Intl.DateTimeFormat('fa-IR-u-ca-persian', {timeZone:'Asia/Tehran', ...options}).format;
export const date = formatter({dateStyle:'medium'});
export const orderDay = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Tehran', year:'numeric', month:'2-digit', day:'2-digit'}).format;
export const today = formatter({year:'numeric', month:'long', day:'numeric', weekday:'long'});
export const time = formatter({hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
export const timeSeconds = formatter({hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'});
export const shortDate = formatter({month:'short', day:'numeric'});
export const stamp = t => `${date(t)} · <bdi>${time(t)}</bdi>`;
export const tomans = value => `<span class="money"><bdi>${n(value)}</bdi> <small>تومان</small></span>`;
export const stackedRate = (amount, perGram) => `<span><bdi class="money">${n(amount)}</bdi>${perGram===undefined?'':`<small class="sub"><bdi>${n(perGram)}</bdi></small>`}</span>`;
export const quoteFactor = unit => unit==='گرم'?4.6083:1;
export const displayedQuote = (product, side) => product.mithqalRates?.[side] ?? Math.round(product[side]*quoteFactor(product.unit));
export function orderMithqalQuote(order) {
  const name=order.name.replace(/[\s\u200c]/g,'');
  if (order.unit!=='گرم'||!/^آبشدهنقد(?:فردا|پسفردا)$/.test(name)) return null;
  return order.manualQuote ?? Math.round(order.rate*quoteFactor(order.unit));
}
export const tag = (text, tone='') => `<span class="tag ${tone}">${e(text)}</span>`;
export const status = key => tag(labels[key],key==='pending'?'amber':key==='approved'?'green':'red');
export const empty = text => `<div class="empty">${icon('box',29)}${text}</div>`;
const isSilver = p => p.category==='نقره' || p.name.includes('نقره');
export const art = p => isSilver(p) || p.name.startsWith('شمش') || p.category==='شمش طلا' ? 'ingot'
  : p.unit === 'عدد' ? 'coin' : p.name.includes('۱۸') || p.name.includes('18') ? 'ring' : p.name.includes('پس') ? 'ingots' : 'ingot';
export const photo = p => `<img class="product-art${isSilver(p)?' silver-art':''}" width="46" height="46" src="./${art(p)}.svg" alt="">`;
export const instrument = (p, sub='') => `<span class="instrument">${photo(p)}<span><b>${e(p.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span></span>`;
export const isExpired = p => p.expiresAt != null && p.expiresAt <= Date.now();
export const canTrade = (s,p,side) => !!p && navigator.onLine && s.connected && s.marketOpen && s.user.tradingEnabled!==false && p.active && !isExpired(p) && p[side+'Open'];
export const select = (name, value, options, extra='') => `<select name="${name}" ${extra}>${options.map(([key,title]) => `<option value="${e(key)}" ${key===value?'selected':''}>${e(title)}</option>`).join('')}</select>`;
export const iconBtn = (action, name, title, size=20, more='') => `<button type="button" class="icon-btn" data-action="${action}" aria-label="${title}" title="${title}" ${more}>${icon(name,size)}</button>`;
export const link = (page,text) => `<button class="link" data-page="${page}">${text}${icon('left',17)}</button>`;
export function table(head, rows, message='موردی پیدا نشد.', cls='', rowClasses=[]) {
  if (!rows.length) return empty(message);
  return `<div class="table-wrap ${cls}"><table><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((row,index)=>`<tr${rowClasses[index]?` class="${e(rowClasses[index])}"`:''}>${row.map((cell,i)=>`<td data-label="${e(head[i])}">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

