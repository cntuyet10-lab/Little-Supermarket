import test from 'node:test'
import assert from 'node:assert/strict'
import {Business} from '../src/systems/business.js'
import {Cart} from '../src/systems/cart.js'
import {Checkout} from '../src/systems/checkout.js'
import {GameClock} from '../src/systems/clock.js'
import {guestOrder,tenderFor} from '../src/systems/cashier.js'
import {products} from '../src/systems/products.js'
import {snapshot,restore,validate} from '../src/systems/save.js'
import {catalog,equip} from '../src/systems/boutique.js'
import {recipes,cook,pantry,special} from '../src/systems/kitchen.js'
import {defaultLook} from '../src/player/styles.js'

function game(mode='manager'){
  const cart=new Cart(),b=new Business(cart,new Checkout(cart),new GameClock())
  b.mode=mode
  return b
}
function save(business,look=defaultLook){
  return structuredClone(validate(snapshot({business,look,pose:[0,5.55,0,0,.295]})))
}
function reload(b,look){
  const next=game(b.mode)
  restore(next,save(b,look))
  return next
}
function scan(b,cart){
  assert.ok(b.pos.start(1,cart))
  while(!b.pos.ready)b.pos.scan()
  return tenderFor(b.pos.totals.due)
}
function serve(b,miss=false){
  const paid=scan(b,b.customer())
  if(miss){
    assert.equal(b.pos.pay('cash',paid,b.clock.date,0).deduction,30)
    assert.equal(b.cashierTask.run,0)
  }
  const result=b.pos.pay('cash',paid,b.clock.date,paid-b.pos.totals.due)
  assert.ok(result.sale)
  return result.sale
}

test('personal and store challenges settle independently, survive reload and reset at day end',()=>{
  let b=game()
  for(let i=0;i<5;i++)serve(b)
  assert.deepEqual(b.cashierTask,{count:5,run:5,tips:30})
  b=reload(b)
  assert.equal(serve(b,true).firstTry,false)
  assert.equal(b.cashierTask.run,0)
  assert.equal(b.s.today.managerWon,true)
  for(let i=0;i<4;i++)serve(b)
  assert.deepEqual(b.cashierTask,{count:10,run:4,tips:160})
  assert.equal(b.cart.balance,2000+150+160-30+120)
  assert.equal(b.s.today.revenue,b.pos.stats.revenue)
  b=reload(b)
  const before=b.cart.balance
  assert.ok(!b.pos.pay('cash',100).sale)
  serve(b)
  assert.equal(b.cart.balance,before+15)
  b.closeDay()
  assert.deepEqual(b.cashierTask,{count:0,run:0,tips:0})
  assert.equal(b.s.today.managed,undefined)
  save(b)
})

test('a scheduled second till serves its own guest during a real first-till scan without changing personal stats',()=>{
  const b=game()
  b.openShopping()
  for(let i=0;i<4;i++)b.step()
  assert.equal(b.waiting.length,1)
  assert.equal(b.serveQueue(5,true),false)
  b.hire('clerk',1)
  assert.equal(b.s.today.wages,95)
  b.hire('clerk',1)
  assert.equal(b.s.today.wages,95)
  b.serveQueue(.2,true)
  const g=b.service.guest,customer=b.customer()
  assert.ok(b.s.people.includes(g))
  const paid=scan(b,customer)
  assert.equal(b.service.lane,2)
  assert.ok(b.serveQueue(6,true))
  assert.equal(b.pos.receipts[0].role,'staff')
  assert.equal(b.cashierTask.count,0)
  assert.equal(b.cart.balance,2000)
  assert.equal(b.s.today.managed,1)
  assert.equal(b.pos.lane,1)
  save(b)
  assert.ok(b.pos.pay('cash',paid,b.clock.date,paid-b.pos.totals.due).sale)
  assert.equal(b.cashierTask.count,1)
  assert.equal(b.s.today.managed,2)
  assert.equal(b.cart.balance,2015)
  b.clock.set(12,1)
  assert.equal(b.working('clerk'),false)
  b.hire('clerk',1)
  assert.equal(b.s.today.wages,95)
  b.hire('clerk',2)
  assert.equal(b.s.today.wages,190)
  assert.equal(reload(b).working('clerk'),true)
})

test('outfits and hair cost wallet money once only, stay equipped, and rollback on write failure',()=>{
  let b=game()
  const look={...defaultLook}
  const persist=()=>{save(b,look);return ''}
  assert.equal(catalog.length,8)
  for(const item of catalog){
    const before=b.cart.balance
    assert.equal(equip(b,look,item.id,()=> '存檔失敗'),'存檔失敗')
    assert.equal(b.cart.balance,before)
    assert.equal(equip(b,look,item.id,persist),'')
    assert.equal(look[item.key],item.index)
    b=reload(b,look)
    assert.equal(equip(b,look,item.id,persist),'')
    assert.equal(b.cart.balance,before-item.price)
  }
  assert.equal(b.s.cash,3000)
  const bad=save(b,look)
  bad.book.owned=[]
  assert.throws(()=>validate(bad))
  b=game()
  b.cart.balance=1
  assert.match(equip(b,{...defaultLook},catalog[0].id,persist),/不足/)
  assert.equal(b.cart.balance,1)
})

test('only paid shopper food enters the pantry, each purchase is consumed once, daily and first dish rewards cannot repeat',()=>{
  let b=game('shopper')
  const persist=()=>{save(b);return ''}
  b.pos.assist(guestOrder(b.stock,0),'staff',b.clock.date)
  for(let i=0;i<2;i++)for(const id of ['banana','milk'])b.cart.add(products[id])
  assert.equal(pantry(b.pos.receipts).size,0)
  assert.ok(cook(b,'shake',persist).error)
  scan(b,b.cart)
  assert.ok(b.pos.pay('digital').sale)
  assert.equal(b.cart.balance,1890)
  assert.ok(cook(b,'shake',()=> '無法存檔').error)
  assert.equal(b.cart.balance,1890)
  assert.deepEqual(cook(b,'shake',persist),{prize:35,delivery:45})
  b=reload(b)
  assert.deepEqual(cook(b,'shake',persist),{prize:0,delivery:0})
  assert.equal(b.cart.balance,1970)
  assert.ok(cook(b,'shake',persist).error)
  assert.equal(pantry(b.pos.receipts,b.s.cooked).get('milk'),0)
  const bad=save(b)
  bad.book.cooked.shake++
  assert.throws(()=>validate(bad))
  b.closeDay()
  assert.equal(b.s.today.delivered,undefined)
  assert.notEqual(special(1),special(0))
  assert.equal(b.s.cooked.shake,2)
  assert.deepEqual(new Set(recipes.flatMap(r=>r.items)),new Set(Object.keys(products)))
})

test('all recipe orders are fulfillable, earn the correct amount and persist in the album',()=>{
  for(const [day,recipe] of recipes.entries()){
    const b=game('shopper')
    assert.equal(special(day),recipe)
    for(const id of recipe.items)assert.ok(b.cart.add(products[id]))
    scan(b,b.cart)
    b.pos.pay('digital')
    assert.equal(cook(b,recipe.id,()=> '').prize,35)
    const next=reload(b)
    assert.equal(next.s.cooked[recipe.id],1)
    assert.ok([...pantry(next.pos.receipts,next.s.cooked).values()].every(v=>v===0))
  }
})
