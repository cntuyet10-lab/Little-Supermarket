import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {driveEndpoint} from '../server/drive.js'
import {Business} from '../src/systems/business.js'
import {Checkout} from '../src/systems/checkout.js'
import {Cart} from '../src/systems/cart.js'
import {GameClock} from '../src/systems/clock.js'
import {snapshot,restore,validate} from '../src/systems/save.js'
import {products} from '../src/systems/products.js'

function game(){
  const cart=new Cart()
  const b=new Business(cart,new Checkout(cart),new GameClock())
  b.mode='shopper'
  return b
}
function save(business){
  return snapshot({business,look:{gender:0,hair:2,dye:2,outfit:3},pose:[0,5.55,0,0,.295]})
}
test('shopper never has to staff a till even during a live payment',()=>{
  const b=game()
  b.cart.add(products.milk)
  b.pos.start(1)
  b.pos.scan()
  for(let i=0;i<55;i++)b.step()
  assert.ok(b.pos.active)
  assert.equal(b.pos.totals.due,35)
  assert.equal(b.cart.balance,2000)
  assert.equal(b.waiting.length,0)
  assert.equal(b.s.today.lost,0)
  assert.equal(b.pos.served,0)
  assert.ok(b.pos.receipts.length>=3)
  assert.ok(b.pos.receipts.every(r=>r.role==='staff'))
  b.pos.pay('card')
  assert.equal(b.cart.balance,1965)
  validate(save(b))
})
test('cashier chooses when to scan, and switching away clears a waiting queue without penalties',()=>{
  const b=game()
  b.mode='cashier'
  for(let i=0;i<11;i++)b.step()
  assert.equal(b.waiting.length,1)
  assert.equal(b.pos.stats.transactions,0)
  b.mode='shopper'
  b.serveQueue()
  assert.equal(b.waiting.length,0)
  b.step()
  assert.equal(b.pos.stats.transactions,1)
  assert.equal(b.pos.served,0)
  assert.equal(b.cart.balance,2000)
})
test('two devices sharing a drive round trip, stale updates and invalid data',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'ls-drive-test-'))
  const machines=[]
  t.after(async()=>{
    for(const machine of machines)machine.close()
    await rm(dir,{recursive:true,force:true})
  })
  async function connect(){
    const api=driveEndpoint(dir)
    const server=createServer((req,res)=>api(req,res,()=>res.end()))
    machines.push(server)
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
    const origin='http://127.0.0.1:'+server.address().port
    return async (payload,source=origin)=>fetch(origin+'/api/drive',{method:'POST',headers:{origin:source,
      'content-type':'application/json'},body:JSON.stringify(payload)})
  }
  const first=await connect(),second=await connect()
  const ask={action:'read'}
  assert.equal((await first(ask,'https://other.invalid')).status,403)
  assert.equal((await (await first(ask)).json()).data,null)
  const b=game()
  b.cart.add(products.bread)
  const data=save(b)
  assert.equal((await first({action:'write',previous:null,data})).status,200)
  const remote=(await (await second(ask)).json()).data
  const loaded=game()
  restore(loaded,remote)
  assert.equal(loaded.cart.count,1)
  assert.equal(loaded.stock.left(products.bread),7)
  assert.equal(remote.look.hair,2)
  const newer=save(loaded)
  assert.equal((await second({action:'write',previous:data.revision,data:newer})).status,200)
  assert.equal((await first({action:'write',previous:data.revision,data})).status,409)
  assert.equal((await first({action:'write',previous:newer.revision,data:{...data,layout:[1]}})).status,400)
  assert.equal((await (await first(ask)).json()).data.revision,newer.revision)
})
