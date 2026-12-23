import test from 'node:test'
import assert from 'node:assert/strict'
import {Cart} from '../src/systems/cart.js'
import {Checkout} from '../src/systems/checkout.js'
import {GameClock} from '../src/systems/clock.js'
import {guestOrder,tenderFor,guests} from '../src/systems/cashier.js'
import {Business,goods,profit} from '../src/systems/business.js'
import {SaveSlot,saveKey,snapshot,restore,validate} from '../src/systems/save.js'
import {products,setPrice} from '../src/systems/products.js'

const {milk,bread}=products
function game(){
  for(const p of goods)setPrice(p,p.base)
  const cart=new Cart()
  return new Business(cart,new Checkout(cart),new GameClock())
}
function save(business){
  return JSON.parse(JSON.stringify(snapshot({business,look:{gender:1,hair:3,dye:4,outfit:2},pose:[0,5,1,0,.3]})))
}
function scan(b,guest){
  assert.ok(b.pos.start(1,guest))
  while(!b.pos.ready)b.pos.scan()
  return tenderFor(b.pos.totals.due)
}
test('import does not carry unrelated fields into later backups',()=>{
  const data=save(game())
  for(const target of [data,data.book,data.look,data.book.today,data.stock]){
    target.note='unrelated'
    assert.throws(()=>validate(data))
    delete target.note
  }
  validate(data)
})
function serve(b){
  const paid=scan(b,guestOrder(b.stock,b.pos.served))
  assert.ok(b.pos.pay('cash',paid,b.clock.date,paid-b.pos.totals.due).sale)
}
const memory=()=>{
  const data=new Map()
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
}
test('save with overlapping cart, unpaid guest and wrong change releases only temporary stock',()=>{
  const b=game()
  b.cart.add(milk)
  const tender=scan(b,guestOrder(b.stock,0))
  assert.equal(b.pos.pay('cash',tender,b.clock.date,0).deduction,30)
  const payload=save(b),next=game()
  restore(next,payload)
  assert.equal(next.cart.balance,1970)
  assert.equal(next.cart.count,1)
  assert.equal(next.stock.left(milk),9)
  assert.equal(next.stock.left(bread),8)
  assert.equal(next.pos.deductions,30)
  assert.equal(next.pos.stats.revenue,0)
  serve(next)
  const saved=save(next),again=game()
  restore(again,saved)
  assert.equal(again.cart.balance,1985)
  assert.equal(again.pos.stats.revenue,115)
  assert.equal(again.pos.served,1)
  assert.equal(again.stock.left(milk),7)
  assert.deepEqual(again.pos.receipts,next.pos.receipts)
  again.cart.clear()
  assert.equal(again.stock.left(milk),8)
  assert.equal(again.pos.pay('cash',tender).sale,undefined)
})
test('unpaid self checkout keeps basket, and paid reload does not pay twice',()=>{
  const b=game()
  b.cart.add(bread)
  scan(b)
  const a=save(b),next=game()
  restore(next,a)
  assert.equal(next.cart.total,45)
  scan(next)
  next.pos.pay('card')
  const paid=save(next),last=game()
  restore(last,paid)
  assert.equal(last.cart.balance,1955)
  assert.equal(last.cart.count,0)
  assert.equal(last.stock.left(bread),7)
  assert.equal(last.pos.stats.transactions,1)
})
test('conflicting tabs, bad data, backup, quota and disabled storage',()=>{
  const m=memory(),a=new SaveSlot(()=>m),b=new SaveSlot(()=>m)
  const g=game()
  assert.equal(a.write(save(g)),'')
  assert.ok(b.write(save(g)))
  g.cart.add(milk)
  assert.equal(a.write(save(g)),'')
  const damaged=save(g)
  damaged.stock.milk=10
  assert.throws(()=>validate(damaged))
  m.setItem(saveKey,'{')
  const recovered=new SaveSlot(()=>m)
  assert.ok(recovered.saved)
  assert.ok(recovered.warning)
  assert.deepEqual(recovered.saved.cart,{})
  assert.equal(recovered.write(save(game()),true),'')
  assert.equal(new SaveSlot(()=>m).warning,undefined)
  assert.ok(new SaveSlot(()=>{throw Error()}).write(save(g)))
  m.setItem=()=>{throw Error()}
  assert.ok(recovered.write(save(g)))
})
test('delivery fee once, rush once, stock, prices, payroll, daily report and placement reload',()=>{
  const b=game()
  serve(b)
  b.s.zone=2
  b.invest('lights')
  b.hire('clerk',1)
  b.rate(milk,1)
  b.order({milk:2,bread:1})
  assert.equal(b.capacity(milk),0)
  assert.equal(b.s.today.fees,8)
  assert.equal(b.s.today.purchases,milk.cost*2+bread.cost)
  const data=save(b),next=game()
  restore(next,data)
  assert.equal(milk.price,39)
  const [shipment]=next.s.deliveries
  next.receive(shipment,true)
  next.receive(shipment,true)
  assert.equal(next.stock.left(milk),10)
  assert.equal(next.s.today.fees,28)
  assert.equal(next.s.zone,2)
  assert.equal(next.s.assets.lights,true)
  assert.ok(next.working('clerk'))
  const day=next.closeDay()
  assert.equal(profit(day),115-2*milk.cost-bread.cost-28-95-160)
  assert.ok(!next.working('clerk'))
  validate(save(next))
})
test('queue reserves once, can leave or be served without paying a player wage',()=>{
  const b=game()
  b.arrive()
  const g=b.s.people[0],p=products[g.id]
  b.s.nextArrival=400
  for(let i=0;i<8;i++)b.step()
  assert.equal(b.waiting.length,1)
  assert.equal(b.stock.left(p),p.stock-1)
  const data=save(b),next=game()
  restore(next,data)
  for(let i=0;i<20;i++)b.step()
  assert.equal(b.s.today.lost,1)
  assert.equal(b.stock.left(p),p.stock)
  next.hire('clerk',0)
  next.step()
  next.step()
  assert.equal(next.s.today.served,1)
  assert.equal(next.pos.served,0)
  assert.equal(next.cart.balance,2000)
  assert.equal(next.pos.stats.revenue,p.price)
  validate(save(next))
})
test('expiry protects player reservations, applies markdown and disallows overselling',()=>{
  const b=game()
  b.cart.add(milk)
  b.closeDay()
  b.s.clearance=true
  b.reprice()
  assert.equal(milk.price,35)
  assert.equal(bread.price,32)
  b.closeDay()
  assert.equal(b.stock.left(milk),0)
  assert.equal(b.stock.left(bread),0)
  assert.equal(b.capacity(milk),9)
  assert.ok(b.s.reports[1].waste)
  b.cart.remove(milk)
  b.discardExpired()
  assert.equal(b.stock.left(milk),0)
  validate(save(b))
})
test('five days of NPC, logistics, expansion, breakdown and repeated restore',()=>{
  let b=game()
  for(let i=0;i<3;i++)serve(b)
  assert.ok(b.s.today.claimed)
  b.invest('kiosk')
  b.invest('warehouse')
  for(let day=0;day<5;day++){
    b.hire('packer',0)
    for(let i=0;i<145;i++){
      b.clock.advance(5)
      b.update()
      if(i%17===0){
        const state=save(b)
        b=game()
        restore(b,state)
      }
      if(b.s.jam)b.s.jam=false
    }
    b.closeDay()
  }
  assert.equal(b.level,4)
  assert.ok(b.s.autoCount>=4)
  assert.ok(b.s.reports.length===5)
  validate(save(b))
})
test('walk-in customer, queued customer and next cashier have separate identities',()=>{
  const b=game()
  const first=b.customer()
  const paid=scan(b,first)
  b.arrive()
  const g=b.s.people[0]
  assert.notEqual(g.serial%guests.length,0)
  b.pos.pay('cash',paid,b.clock.date,paid-b.pos.totals.due)
  const second=b.customer()
  assert.notEqual(second.guest.name,first.guest.name)
  assert.notEqual(second.guest.name,'小桃')
  second.clear()
  validate(save(b))
})
test('empty shop can recover without an infinite grant loop',()=>{
  const b=game()
  for(let i=0;i<8;i++)b.closeDay()
  b.s.cash=0
  assert.ok(b.needsHelp)
  b.rescue()
  const cash=b.s.cash
  b.rescue()
  assert.equal(b.s.cash,cash)
  for(let i=0;i<18;i++)b.step()
  assert.ok(b.stock.left(products.water))
  validate(save(b))
})
