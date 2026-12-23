import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {products} from '../src/systems/products.js'
import {Cart} from '../src/systems/cart.js'
import {Checkout} from '../src/systems/checkout.js'
import {guestAt,guests,guestOrder,tenderFor,checkChange} from '../src/systems/cashier.js'
import {catalog,exercises} from '../src/education/tasks.js'
import {Progress} from '../src/education/progress.js'
import {validRequest,validReply,demo,openings} from '../src/ai/contract.js'
import {Assistant} from '../src/ai/service.js'
import {prompt} from '../server/prompts.js'
import {generate,learningEndpoint} from '../server/learning.js'

test('insufficient budget asks for the positive shortfall',()=>{
  const cart=new Cart()
  cart.add(products.milk)
  cart.balance=12
  assert.equal(exercises(cart)[2].answer,23)
})

test('cashier cancellation frees only guest reservations, including overlapping SKUs',()=>{
  const cart=new Cart()
  cart.add(products.milk)
  const pos=new Checkout(cart)
  const guest=guestOrder(cart.stock,0)
  assert.equal(cart.stock.left(products.milk),7)
  assert.ok(pos.start(2,guest))
  pos.scan()
  pos.cancel()
  pos.cancel()
  assert.equal(guest.count,0)
  assert.equal(cart.count,1)
  assert.equal(cart.stock.left(products.milk),9)
  assert.equal(cart.stock.left(products.bread),8)
  assert.equal(pos.stats.transactions,0)
})

test('two roles share sales and shelf stock but never charge the wrong wallet',()=>{
  const cart=new Cart()
  cart.add(products.greenApple)
  cart.add(products.greenApple)
  const pos=new Checkout(cart)
  const guest=guestOrder(cart.stock,0)
  assert.ok(pos.start(1,guest))
  assert.equal(pos.count,3)
  for(let i=0;i<3;i++)assert.ok(pos.scan())
  const due=pos.totals.due
  const cash=tenderFor(due)
  assert.equal(checkChange(due,cash,80),false)
  assert.ok(checkChange(due,cash,85))
  const sale=pos.pay('cash',cash,new Date(),85).sale
  assert.equal(sale.role,'cashier')
  assert.equal(sale.change,85)
  assert.ok(pos.pay('cash',cash).error)
  assert.equal(guest.balance,385)
  assert.equal(sale.reward,15)
  assert.equal(cart.balance,2015)
  assert.equal(cart.total,56)
  assert.equal(cart.stock.left(products.milk),8)
  assert.ok(pos.start(2))
  pos.scan()
  pos.scan()
  pos.select('fixed')
  assert.equal(pos.pay('cash',36).sale.role,'shopper')
  assert.equal(cart.balance,1979)
  assert.deepEqual(pos.stats,{transactions:2,items:5,revenue:151})
})

test('cashier handles unavailable goods and never makes a phantom order',()=>{
  const cart=new Cart()
  for(const p of Object.values(products))while(cart.stock.left(p))cart.stock.reserve(p)
  assert.equal(guestOrder(cart.stock,0),null)
  cart.stock.restore(products.tea,1)
  assert.equal(guestOrder(cart.stock,0).total,products.tea.price)
})

test('four learning topics use deterministic snapshots without mutating money or stock',()=>{
  const cart=new Cart()
  const first=exercises(cart)
  assert.deepEqual(first.map(t=>t.answer),[115,85,85,46,2,20,7,2])
  assert.equal(new Set(first.map(t=>t.topic)).size,4)
  assert.equal(cart.count,0)
  cart.add(products.milk)
  const next=exercises(cart,{due:115})
  assert.deepEqual(next.map(t=>t.answer),[35,65,1965,46,2,20,6,2])
  assert.equal(cart.stock.left(products.milk),9)
  assert.equal(cart.balance,2000)
  assert.equal(first[0].answer,115)
})

test('progress counts retries and hints but never counts a task twice',()=>{
  const p=new Progress()
  p.answer('total',false)
  p.hint('total')
  p.answer('total',true)
  p.answer('total',true)
  p.answer('change',true)
  assert.deepEqual(p.report,{completed:2,attempts:4,correct:3,incorrect:1,hints:1})
  assert.equal(p.row('total').level,'基礎')
  assert.throws(()=>p.answer('missing',true))
  assert.equal(new Progress().report.attempts,0)
})

const input={task:'budget',topic:'理財',kind:'tutor',attempts:3,incorrect:1,hints:1}
test('every prompt and task combination has a complete schema and explicit offline demo',async()=>{
  const offline=new Assistant(false,()=>assert.fail('offline must not fetch'))
  for(const kind of Object.keys(openings))for(const [task,[topic]] of Object.entries(catalog)){
    const data={...input,task,topic,kind}
    const spec=prompt(data)
    for(const k of ['role','context','objective','rules','input','expected'])assert.ok(spec[k])
    const out=await offline.ask(data)
    assert.equal(out.mode,'demo')
    assert.ok(validReply(out.reply,data))
  }
})

test('unknown fields, incorrect task/topic, excessive length and unsuitable text fail closed',()=>{
  for(const patch of [{task:'bad'},{topic:'數學'},{kind:'other'},{name:'x'},{attempts:-1},{incorrect:5}])
    assert.equal(validRequest({...input,...patch}),false)
  for(const patch of [{task:'profit'},{topic:'數學'},{money:20},{opening:'xxx'},{question:'x'.repeat(200)}, {opening:''}])
    assert.equal(validReply({...demo(input),...patch},input),false)
})

test('mock Responses API uses server credentials and validates structured output',async()=>{
  const output=text=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text}]}]})
  const result=await generate(input,{key:'mock-only',send:async(url,init)=>{
    assert.equal(url,'https://api.openai.com/v1/responses')
    assert.equal(init.headers.Authorization,'Bearer mock-only')
    assert.ok(init.signal)
    const request=JSON.parse(init.body)
    assert.equal(request.store,false)
    assert.equal(request.text.format.strict,true)
    assert.ok(!init.body.includes('mock-only'))
    return output(JSON.stringify(demo(input)))
  }})
  assert.equal(result.mode,'live')
  assert.deepEqual(result.reply,demo(input))
  for(const value of ['',null,'bad JSON','{}',JSON.stringify({...demo(input),task:'stock'})]){
    await assert.rejects(generate(input,{key:'mock-only',send:async()=>output(value)}))
  }
})

test('identical requests share a promise, invalid, empty, offline and timeout responses use labelled local material',async()=>{
  let calls=0
  const service=new Assistant(true,async()=>{
    calls++
    return Response.json({mode:'live',reply:demo(input)})
  })
  const results=await Promise.all([service.ask(input),service.ask(input)])
  assert.equal(results[1].mode,'live')
  assert.equal(calls,1)
  for(const send of [async()=>new Response(''),async()=>new Response('',{status:503}),
    async()=>Response.json({mode:'live',reply:{}}),async()=>{throw new TypeError('network')},
    async()=>{throw new DOMException('timeout','TimeoutError')}]){
    const out=await new Assistant(true,send).ask(input)
    assert.equal(out.mode,'unavailable')
    assert.deepEqual(out.reply,demo(input))
  }
})

test('local HTTP endpoint serves demo without a key and rejects bad contexts or other origins',async t=>{
  const server=createServer(learningEndpoint({}))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const post=(data,from=origin)=>fetch(origin+'/api/learning',{method:'POST',
    headers:{origin:from,'Content-Type':'application/json'},body:JSON.stringify(data)})
  assert.equal((await (await post(input)).json()).mode,'demo')
  assert.equal((await post({...input,answer:14})).status,400)
  assert.equal((await post(input,'https://example.org')).status,403)
})

test('wrong numeric change deducts twice the reward, errors cannot create sales',()=>{
  const cart=new Cart()
  const pos=new Checkout(cart)
  const guest=guestOrder(cart.stock,0)
  pos.start(1,guest)
  const pay=change=>pos.pay('cash',200,new Date(),change)
  assert.ok(pay(80).error)
  while(!pos.ready)pos.scan()
  for(const invalid of [undefined,NaN,-1,1.4,''])assert.ok(pay(invalid).error)
  assert.equal(cart.balance,2000)
  assert.equal(pay(80).deduction,30)
  assert.equal(cart.balance,1970)
  assert.equal(pos.deductions,30)
  assert.equal(pos.stats.revenue,0)
  assert.equal(guest.balance,500)
  assert.equal(pos.served,0)
  assert.equal(pay(85).sale.reward,15)
  assert.equal(pos.stats.revenue,115)
  assert.ok(pay(85).error)
  assert.equal(cart.balance,1985)
  assert.equal(pos.served,1)
})

test('wallet floors at zero and cancellation never refunds mistakes or pays a wage',()=>{
  const cart=new Cart(20)
  const pos=new Checkout(cart)
  pos.start(1,guestOrder(cart.stock,0))
  while(!pos.ready)pos.scan()
  assert.equal(pos.pay('cash',200,new Date(),20).deduction,20)
  assert.equal(pos.pay('cash',200,new Date(),21).deduction,0)
  pos.cancel()
  assert.equal(pos.served,0)
  assert.equal(pos.deductions,20)
  assert.equal(cart.balance,0)
  assert.equal(cart.stock.left(products.milk),10)
})

test('ten distinct guests rotate with no consecutive repeats and rewards never inflate revenue',()=>{
  assert.equal(new Set(guests.map(g=>g.look)).size,10)
  assert.equal(new Set(guests.map(g=>g.name)).size,10)
  const cart=new Cart()
  const pos=new Checkout(cart)
  let total=0,previous
  for(let i=0;i<guests.length+3;i++){
    const guest=guestOrder(cart.stock,pos.served)
    pos.start(2,guest)
    while(!pos.ready)pos.scan()
    const cash=tenderFor(guest.total)
    total+=guest.total
    const {sale}=pos.pay('cash',cash,new Date(),cash-guest.total)
    assert.equal(sale.guest,guestAt(i).name)
    assert.notEqual(sale.guest,previous)
    previous=sale.guest
    assert.equal(cart.balance,2000+15*(i+1))
    assert.equal(pos.stats.revenue,total)
  }
})
