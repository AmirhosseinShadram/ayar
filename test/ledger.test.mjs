import assert from 'node:assert/strict';
import test from 'node:test';
import {tradingBalances} from '../public/ledger.js';

const product={id:'gold',name:'آب‌شده',unit:'گرم',buy:140,sell:160,active:true};
const trade=(index,side,quantity,total,shopId='shop')=>({
  id:`order-${index}`,code:`A-${index}`,createdAt:index,productId:product.id,
  side,quantity,total,shopId,status:'approved',
});
const report=(orders,productQuote=product)=>tradingBalances(orders,[productQuote],[],order=>order.shopId)[0];

test('realizes FIFO gain on the matched quantity and values the remaining long position',()=>{
  const row=report([
    trade(3,'buy',1500,195),trade(2,'sell',1000,120),trade(1,'sell',1000,100),
    {...trade(4,'buy',500,200),status:'rejected'},
  ]);
  assert.equal(row.buy,220n);
  assert.equal(row.sell,195n);
  assert.equal(row.closed,35n);
  assert.equal(row.open,10n);
  assert.equal(row.count,3);
});

test('does not close positions across shops and values long and short at opposite quotes',()=>{
  const row=report([trade(1,'buy',1000,150,'first'),trade(2,'sell',1000,100,'second')]);
  assert.equal(row.closed,0n);
  assert.equal(row.open,30n);
});

test('reports closed profit even when no valid quote is available for an open position',()=>{
  const row=report([trade(1,'sell',2000,200),trade(2,'buy',1000,130)],{...product,active:false});
  assert.equal(row.closed,30n);
  assert.equal(row.open,null);
});
