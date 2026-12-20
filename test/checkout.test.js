import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Cart} from '../src/systems/cart.js'
import {Checkout,quote} from '../src/systems/checkout.js'
import {products} from '../src/systems/products.js'

const {milk,bread,water,cocoa}=products
const clock=new Date(2026,11,20,9,7)
const empty={revenue:0,items:0,transactions:0}

function basket(...items){
  const cart=new Cart()
  for(const p of items)assert.ok(cart.add(p))
  return {cart,pos:new Checkout(cart)}
}

function scanAll(pos,lane=1){
  assert.ok(pos.start(lane))
  for(let i=0;i<pos.count;i++)assert.ok(pos.scan())
  assert.ok(pos.ready)
}

test('empty cart, invalid register and duplicate start are rejected',()=>{
  const {pos,cart}=basket()
  assert.equal(pos.start(1),false)
  assert.equal(pos.scan(),null)
  cart.add(bread)
  assert.equal(pos.start(3),false)
  assert.ok(pos.start(2))
  assert.equal(pos.start(1),false)
  assert.deepEqual(pos.stats,empty)
})

test('one scan per unit updates the real cart lines and locks payment until complete',()=>{
  const {pos,cart}=basket(milk,milk,bread)
  assert.ok(pos.start(1))
  assert.equal(pos.next,milk)
  assert.equal(pos.count,cart.count)
  assert.deepEqual(pos.lines.map(l=>[l.product.id,l.qty,l.subtotal]),[['milk',2,70],['bread',1,45]])
  for(const [index,expected] of [35,70,115].entries()){
    assert.ok(pos.pay('card').error)
    assert.equal(pos.select('fixed'),false)
    assert.equal(pos.scan(),index===2?bread:milk)
    assert.equal(pos.scanned,index+1)
    assert.equal(pos.totals.due,expected)
  }
  assert.equal(pos.scan(),null)
  assert.deepEqual(pos.lines.map(l=>l.scanned),[2,1])
  assert.equal(pos.totals.original,cart.total)
  assert.deepEqual(pos.stats,empty)
})

test('both partial and fully scanned cancellation preserve reservations without revenue',()=>{
  const {pos,cart}=basket(milk,milk)
  for(const scans of [1,2]){
    assert.ok(pos.start(1))
    assert.equal(pos.scanned,0)
    for(let n=0;n<scans;n++)pos.scan()
    pos.cancel()
    assert.ok(pos.pay('digital').error)
    assert.deepEqual(pos.stats,empty)
    assert.equal(cart.balance,2000)
    assert.equal(cart.count,2)
    assert.equal(cart.stock.left(milk),8)
  }
  cart.clear()
  assert.equal(cart.stock.left(milk),10)
})

test('one discount per sale, nearest dollar, invalid coupon and zero floor',()=>{
  assert.equal(quote(85,'percent').discount,9)
  assert.equal(quote(84,'percent').due,76)
  assert.equal(quote(15,'fixed').due,0)
  assert.throws(()=>quote(-1),RangeError)
  const {pos,cart}=basket(water)
  scanAll(pos)
  assert.equal(pos.select('coupon','bad'),false)
  assert.equal(pos.totals.due,15)
  assert.ok(pos.select('percent'))
  assert.ok(pos.select('coupon',' little30 '))
  assert.deepEqual(pos.totals,{original:15,discount:15,due:0,offer:'coupon'})
  assert.equal(pos.pay('cash',0,clock).sale.change,0)
  assert.deepEqual(pos.stats,{revenue:0,items:1,transactions:1})
  assert.equal(cart.balance,2000)
  assert.equal(cart.count,0)
})

test('cash rejects malformed, insufficient and unavailable tender, then issues one receipt',()=>{
  const {pos,cart}=basket(milk,milk,bread)
  scanAll(pos,2)
  pos.select('coupon','LITTLE30')
  for(const amount of [undefined,NaN,-1,85.5,'85',84,2001]){
    assert.ok(pos.pay('cash',amount,clock).error)
    assert.deepEqual(pos.stats,empty)
    assert.equal(cart.count,3)
    assert.equal(cart.balance,2000)
  }
  const {sale}=pos.pay('cash',100,clock)
  assert.match(sale.id,/^LS-.+-0001$/)
  assert.equal(sale.store,'Little Supermarket')
  assert.deepEqual([sale.date,sale.time,sale.lane,sale.method],['2026/12/20','09:07',2,'cash'])
  assert.deepEqual([sale.original,sale.discount,sale.due,sale.paid,sale.change],[115,30,85,100,15])
  assert.deepEqual(sale.lines[0],{id:'milk',name:milk.name,unit:35,qty:2,subtotal:70})
  assert.throws(()=>{sale.lines[0].qty=0},TypeError)
  assert.ok(pos.pay('cash',100,clock).error)
  assert.equal(cart.balance,1915)
  assert.equal(cart.stock.left(milk),8)
  assert.equal(cart.stock.left(bread),7)
  assert.equal(cart.count,0)
  assert.deepEqual(pos.stats,{revenue:85,items:3,transactions:1})
})

test('declined payment can be retried, card and digital debit exactly once across lanes',()=>{
  const {pos,cart}=basket(cocoa)
  scanAll(pos)
  pos.select('percent')
  cart.balance=75
  assert.ok(pos.pay('card').error)
  assert.ok(pos.pay('unknown').error)
  assert.equal(cart.balance,75)
  assert.equal(cart.count,1)
  assert.deepEqual(pos.stats,empty)
  cart.balance=2000
  const first=pos.pay('card',undefined,clock).sale
  assert.equal(first.paid,76)
  assert.equal(cart.balance,1924)
  assert.ok(cart.add(cocoa))
  scanAll(pos,2)
  assert.equal(pos.totals.due,85)
  pos.select('fixed')
  const second=pos.pay('digital',undefined,clock).sale
  assert.notEqual(first.id,second.id)
  assert.equal(second.paid,65)
  assert.ok(pos.pay('digital').error)
  assert.deepEqual(pos.receipts,[first,second])
  assert.deepEqual(pos.stats,{revenue:141,items:2,transactions:2})
  assert.equal(cart.balance,1859)
  assert.equal(cart.count,0)
  assert.equal(cart.stock.left(cocoa),5)
})

test('a stale scan cannot be paid even for a substitution at the same price',()=>{
  const {pos,cart}=basket(milk)
  scanAll(pos)
  cart.remove(milk)
  cart.add(products.chips)
  assert.equal(cart.total,pos.totals.original)
  assert.ok(pos.pay('card').error)
  assert.deepEqual(pos.stats,empty)
  assert.equal(cart.count,1)
  assert.equal(cart.balance,2000)
})
