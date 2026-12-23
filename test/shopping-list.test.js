import test from 'node:test'
import assert from 'node:assert/strict'
import {Business,goods} from '../src/systems/business.js'
import {Cart} from '../src/systems/cart.js'
import {GameClock} from '../src/systems/clock.js'
import {Checkout} from '../src/systems/checkout.js'
import {guests} from '../src/systems/cashier.js'
import {products} from '../src/systems/products.js'
import {drawList,forecast} from '../src/systems/shopping-list.js'
import {snapshot,restore,validate} from '../src/systems/save.js'

function game(hour=6){
  const cart=new Cart(),b=new Business(cart,new Checkout(cart),new GameClock())
  b.clock.set(hour,1)
  b.mode='shopper'
  b.openShopping()
  return b
}
const save=business=>structuredClone(validate(snapshot({business,look:{gender:0,hair:1,dye:0,outfit:1},pose:[0,5.55,0,0,.295]})))
function reload(b){
  const next=game()
  restore(next,save(b))
  next.openShopping()
  return next
}
function scan(b,...ids){
  for(const id of ids)assert.ok(b.cart.add(products[id]))
  b.pos.start(1)
  while(!b.pos.ready)b.pos.scan()
}
const list=()=>({ids:['milk','bread','apple'],budget:90,start:0})

test('a shopping task spans receipts and restores, pays once at exactly the budget, separate from stamps',()=>{
  let b=game()
  b.s.today.list=list()
  scan(b,'milk')
  assert.ok(b.pos.pay('cash',20).error)
  b.pos.cancel()
  assert.equal(b.shopping.spent,0)
  scan(b)
  b.pos.pay('digital')
  b=reload(b)
  assert.equal(b.shopping.spent,35)
  assert.deepEqual([...b.shopping.bought],['milk'])
  b.pos.assist(b.customer(),'staff',b.clock.date)
  assert.equal(b.shopping.spent,35)
  scan(b,'bread','apple')
  assert.match(forecast(b.shopping,b.cart),/超出預算 NT\$20/)
  b.pos.select('fixed')
  assert.match(forecast(b.shopping,b.cart,b.pos.totals.due),/獲得 NT\$50/)
  const sale=b.pos.pay('card').sale
  assert.equal(b.shopping.last,sale.id)
  assert.equal(b.shopping.status,'won')
  assert.equal(b.cart.balance,1985)
  b=reload(b)
  scan(b,'water')
  b.pos.pay('card')
  assert.equal(b.shopping.spent,90)
  assert.equal(b.cart.balance,1970)
  assert.equal(reload(b).shopping.last,sale.id)
})
test('extra goods count, exceeding the budget ends the task, a new game day resets it',()=>{
  let b=game()
  b.s.today.list=list()
  scan(b,'water','apple','milk','bread')
  b.pos.select('fixed')
  b.pos.pay('digital')
  b=reload(b)
  assert.equal(b.shopping.status,'over')
  assert.equal(b.shopping.spent,105)
  assert.equal(b.cart.balance,1920)
  assert.equal(b.closeDay().lost,0)
  assert.equal(b.shopping.spent,0)
  assert.ok(b.shopping.ids.every(id=>!list().ids.includes(id)))
  assert.notEqual(b.shopping.budget,90)
  validate(save(b))
})
test('draw avoids yesterday, respects the wallet and shelf and never requires more than a fixed discount',()=>{
  const b=game()
  for(const rand of [0,.25,.5,.999]){
    let previous
    for(let i=0;i<15;i++){
      const current=drawList(b.cart,previous,0,()=>rand)
      assert.equal(new Set(current.ids).size,3)
      assert.ok(current.ids.every(id=>!previous?.ids.includes(id)))
      assert.notEqual(current.budget,previous?.budget)
      assert.ok(current.budget>=current.ids.reduce((sum,id)=>sum+products[id].price,0)-20)
      previous=current
    }
  }
  b.cart.balance=1
  assert.equal(drawList(b.cart),null)
  const cheap=goods.slice().sort((a,b)=>a.price-b.price).slice(0,3)
  b.cart.balance=cheap.reduce((n,p)=>n+p.price,0)
  for(const p of goods)if(!cheap.includes(p))while(b.stock.left(p))b.stock.reserve(p)
  const draw=drawList(b.cart)
  assert.ok(draw.budget<=b.cart.balance)
  assert.deepEqual(new Set(draw.ids),new Set(cheap.map(p=>p.id)))
  while(b.stock.left(cheap[0]))b.stock.reserve(cheap[0])
  assert.equal(drawList(b.cart),null)
})
test('last required unit is protected, shoppers rotate through the busy store without spending player funds',()=>{
  let b=game(12)
  b.s.today.list=list()
  const milk=products.milk
  while(b.stock.left(milk)>1){b.stock.reserve(milk);b.consume(milk,1)}
  assert.equal(b.availableForGuests(milk),0)
  b.s.assets.brand=true
  assert.equal(b.s.people.length,7)
  b.arrive()
  b=reload(b)
  assert.equal(b.s.people.length,8)
  const seen=new Set()
  for(let i=0;i<75;i++){
    b.step()
    b.serveQueue(5,true)
    const ids=b.s.people.map(g=>g.serial%guests.length)
    assert.equal(new Set(ids).size,ids.length)
    ids.forEach(id=>seen.add(id))
    assert.ok(ids.length<=8)
  }
  assert.equal(seen.size,10)
  assert.ok(b.pos.receipts.length>=10)
  assert.equal(b.shopping.spent,0)
  assert.equal(b.cart.balance,2000)
  assert.equal(b.stock.left(milk),1)
  validate(save(b))
})
test('legacy saves start the list after existing payments and invalid list data is rejected',()=>{
  const b=game()
  scan(b,'milk')
  b.pos.pay('card')
  delete b.s.today.list
  delete b.s.today.opened
  const next=reload(b)
  assert.equal(next.shopping.spent,0)
  assert.equal(next.shopping.start,1)
  const data=save(next)
  for(const invalid of [{ids:['milk','milk','rice']},{ids:['rice','water','xyz']},{budget:-100},{start:2}]){
    data.book.today.list={...list(),...invalid}
    assert.throws(()=>validate(data))
  }
})
