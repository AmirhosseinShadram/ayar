import {isExpired} from './ui.js';

function openCost(book) {
  let cost=0n;
  for (const lot of book.lots.slice(book.first)) {
    const quantity=BigInt(lot.quantity);
    const portion=(lot.amount*BigInt(lot.remaining)+quantity/2n)/quantity;
    cost+=lot.direction===1?portion:-portion;
  }
  return cost;
}

export function tradingBalances(orders,products,entries,bookForOrder) {
  const groups=new Map();
  const quotes=new Map(products.map(product=>[product.id,product]));
  const ledger=new Map(entries.map(entry=>[entry.orderId,entry]));
  const chronological=[...orders].sort((a,b)=>a.createdAt-b.createdAt||a.code.localeCompare(b.code,'en',{numeric:true}));
  for (const order of chronological) {
    if (order.status!=='approved') continue;
    const product=quotes.get(order.productId);
    if (!groups.has(order.productId)) groups.set(order.productId,{
      item:product??order,quantity:0,cash:0n,count:0,buy:0n,sell:0n,closed:0n,open:0n,books:new Map(),
    });
    const row=groups.get(order.productId);
    const entry=ledger.get(order.id);
    row.quantity+=entry?.quantity??0;
    row.cash+=BigInt(entry?.cash??0);
    row.count++;

    // Order sides are recorded from the requester's perspective.
    const direction=order.side==='sell'?1:-1;
    const amount=BigInt(order.total);
    if (direction===1) row.buy+=amount;
    else row.sell+=amount;
    const account=bookForOrder(order);
    if (!row.books.has(account)) row.books.set(account,{lots:[],first:0,cash:0n,quantity:0});
    const book=row.books.get(account);
    book.cash+=direction===1?-amount:amount;
    book.quantity+=direction*order.quantity;
    let remaining=order.quantity;
    while (remaining&&book.first<book.lots.length) {
      const lot=book.lots[book.first];
      if (lot.direction===direction) break;
      const matched=Math.min(remaining,lot.remaining);
      remaining-=matched;
      lot.remaining-=matched;
      if (!lot.remaining) book.first++;
    }
    if (remaining) book.lots.push({direction,amount,quantity:order.quantity,remaining});
  }

  for (const [productId,row] of groups) {
    const product=quotes.get(productId);
    for (const book of row.books.values()) {
      const cost=openCost(book);
      row.closed+=book.cash+cost;
      if (row.open===null||!book.quantity) continue;
      const rate=book.quantity>0?product?.buy:product?.sell;
      if (!product?.active||isExpired(product)||!Number.isSafeInteger(rate)||rate<=0) {
        row.open=null;
      } else {
        const value=(BigInt(rate)*BigInt(Math.abs(book.quantity))+500n)/1000n;
        row.open+=(book.quantity>0?value:-value)-cost;
      }
    }
  }
  return [...groups.values()];
}
