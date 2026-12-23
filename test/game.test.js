import {Layout} from '../src/world/layout.js'
import {aisles,Traffic} from '../src/world/traffic.js'
import {Guide} from '../src/world/guide.js'
import {makeShopper} from '../src/player/model.js'
import {Business} from '../src/systems/business.js'
import {Checkout} from '../src/systems/checkout.js'
import {GameClock} from '../src/systems/clock.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3,Scene} from 'three'
import {Cart} from '../src/systems/cart.js'
import {products,money} from '../src/systems/products.js'
import {Interaction} from '../src/systems/interaction.js'
import {Physics} from '../src/core/physics.js'
import {FollowCamera} from '../src/player/camera.js'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

import {RegisterView} from '../src/world/register.js'
import {buildStore} from '../src/world/store.js'
import {Player} from '../src/player/player.js'
import {Trolley,steer,clearAt,handleY,handleZ} from '../src/player/trolley.js'
import {Selection} from '../src/world/display.js'
import {readFileSync} from 'node:fs'

// Three builds real geometry and instance buffers. Only canvas text and paint are
// stubbed for Node; the browser checks the final labels and the visual layout.
function withCanvas(fn){
  const gradient={addColorStop(){}}
  const context=new Proxy({createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try {
    return fn()
  } finally {
    delete globalThis.document
  }
}
const {fixtures,register}=withCanvas(()=>{
  const fixtures=buildStore(new Scene(),{obstacle(){}})
  return {fixtures,register:new RegisterView(fixtures)}
})

test('all product models cross the beam and land at the bag on either register',()=>{
  for(const {node} of fixtures.filter(f=>f.node.userData.checkout)){
    // Exercise the physical path independently of viewport sizing.
    const screen=register.displays.get(node)
    assert.ok(screen.sign.visible)
    node.add(register.moving)
    for(const product of Object.values(products)){
      register.load(product)
      assert.ok(register.item.children.length>0)
      assert.ok(register.item.position.x<-.9)
      register.move(.5)
      assert.equal(register.beam.visible,true)
      assert.equal(register.item.position.x,register.beam.position.x)
      register.move(.8)
      assert.ok(register.item.position.y>1.55)
      register.move(1)
      assert.equal(register.beam.visible,false)
      assert.ok(Math.abs(register.item.position.x-.971)<.01)
      assert.ok(register.item.position.y<1.16)
    }
    register.moving.removeFromParent()
  }
})

test('all 34 products have distinct IDs, categories, prices, models and reachable positions',()=>{
  const cart=new Cart()
  cart.stock.attach(fixtures)
  const catalog=Object.values(products)
  assert.equal(catalog.length,34)
  assert.equal(new Set(catalog.map(p=>p.id)).size,catalog.length)
  for(const id of 'milk bread eggs apple banana juice water cola chips chocolate noodles rice cheese plain ice berry oat coffee greens oil'.split(' ')) assert.ok(products[id],id)
  const eligible=new Set()
  const interaction=new Interaction(fixtures)
  for(const f of fixtures) for(const slot of f.slots) {
    assert.ok(slot.units.length>0)
    const position=slot.center.clone().addScaledVector(slot.normal,.94).setY(0)
    const yaw=Math.atan2(slot.normal.x,slot.normal.z)
    interaction.update(position,yaw)
    for(const selected of interaction.options) eligible.add(selected.product.id)
  }
  for(const p of catalog){
    assert.ok(p.name&&p.category&&p.type&&Number.isInteger(p.price)&&p.price>0)
    assert.ok(Number.isInteger(p.stock)&&p.stock>0)
    assert.ok(cart.stock.positions(p).length&&eligible.has(p.id),p.id)
  }
})
test('NT$ totals use integer dollars and insufficient funds do not change stock',()=>{
  const cart=new Cart(80)
  assert.equal(cart.checkout(),false)
  assert.ok(cart.add(products.milk))
  assert.ok(cart.add(products.bread))
  assert.equal(money(cart.total),'NT$80')
  assert.equal(cart.add(products.apple),false)
  assert.equal(cart.stock.left(products.apple),products.apple.stock)
  assert.equal(cart.count,2)
  assert.ok(cart.checkout())
  assert.equal(cart.balance,0)
  assert.equal(cart.stock.left(products.milk),9)
  assert.equal(cart.stock.left(products.bread),7)
  assert.equal(cart.count,0)
  assert.equal(cart.total,0)
})
test('sold-out stock blocks purchase at all positions and restored stock reappears',()=>{
  const cart=new Cart()
  cart.stock.attach(fixtures)
  const p=products.milk
  const slots=fixtures.flatMap(f=>f.slots.filter(s=>s.product===p))
  assert.ok(slots.length>1)
  for(let i=0;i<10;i++)assert.ok(cart.add(p))
  assert.ok(slots.every(s=>s.units.every(u=>!u.visible)))
  assert.equal(cart.stock.left(p),0)
  assert.equal(cart.add(p),false)
  assert.equal(cart.count,10)
  assert.equal(cart.total,350)
  assert.ok(cart.remove(p))
  assert.ok(slots.every(s=>s.units.some(u=>u.visible)))
  assert.equal(cart.stock.left(p),1)
  assert.equal(cart.items.get(p),9)
  assert.ok(cart.add(products.bread))
  cart.clear()
  assert.ok(slots.every(s=>s.units.every(u=>u.visible)))
  assert.equal(cart.stock.left(p),10)
  assert.equal(cart.stock.left(products.bread),8)
  assert.equal(cart.remove(p),false)
  assert.equal(cart.count,0)
  assert.equal(cart.total,0)
})
test('approach, look, highlight, cycle and leave a real rotated shelf',()=>{
  const interaction=new Interaction(fixtures)
  const marker=new Selection(new Group())
  const near=new Vector3(1.67,0,5.55)
  interaction.update(near,Math.PI/2)
  assert.equal(interaction.product,undefined)
  interaction.update(near,-Math.PI/2)
  assert.equal(interaction.product,products.cocoa)
  marker.update(interaction.selected,1,false)
  assert.ok(marker.group.visible)
  assert.ok(marker.group.position.equals(interaction.selected.center))
  interaction.cycle(1)
  assert.equal(interaction.product,products.chips)
  interaction.update(new Vector3(0,0,5.55),-Math.PI/2)
  marker.update(interaction.selected,2,false)
  assert.equal(marker.group.visible,false)
  assert.equal(interaction.product,undefined)
  interaction.update(new Vector3(4.65,0,.45),-Math.PI/2)
  assert.ok(interaction.atTill)
})
test('each register resolves to the nearest physical lane and clears outside reach',()=>{
  const interaction=new Interaction(fixtures)
  for(const [x,lane] of [[-4.65,1],[4.65,2]]){
    interaction.update(new Vector3(x,0,.45),0)
    assert.equal(interaction.counter?.userData.checkout,lane)
    assert.equal(interaction.product,undefined)
    interaction.update(new Vector3(0,0,.45),0)
    assert.equal(interaction.counter,null)
  }
})
test('trolley footprint remains clear near shelves, checkout, wall and plants',()=>{
  for(const [x,z] of [[1.69,5.5],[-1.58,5],[4.65,.4],[0,10.11],[0,-9.39],[8.4,-4],[3.8,9.14],[-8,8.72]]){
    let angle
    for(let i=0;i<60;i++){
      const spot=steer(new Vector3(x,0,z),i*.13,angle,fixtures,1/60)
      assert.ok(spot&&clearAt(spot.x,spot.z,fixtures))
      assert.ok(Math.hypot(x-spot.x,z-spot.z)<.9)
      angle=spot.angle
    }
  }
})
test('GLB hand centres stay on the animated handle through turns, shelf stops and reversing',async()=>{
  const bytes=await readFile('public/shopper.glb')
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const scene=new Scene()
  const physics=await Physics.create()
  const player=withCanvas(()=>new Player(scene,gltf.scene,physics))
  const trolley=withCanvas(()=>new Trolley(scene,fixtures))
  for(const f of fixtures){
    const {x,z}=f.node.position
    const rotated=Math.abs(Math.sin(f.node.rotation.y))>.5
    physics.obstacle(x,z,rotated?f.depth:f.width,rotated?f.width:f.depth)
  }
  physics.world.step()
  trolley.angle=player.heading=-.82
  for(const [code,frames] of [['KeyA',55],['KeyD',70],['KeyW',82],['KeyA',95],['KeyD',140],['KeyS',60]]){
    for(let frame=0;frame<frames;frame++){
      player.update(1/60,new Set([code]),0,frame/60,trolley)
      const {x,z}=trolley.node.position
      assert.ok(clearAt(x,z,fixtures),code+' '+frame+' '+x+','+z)
      for(const [side,arm] of [[-1,'ArmL'],[1,'ArmR']]){
        const grip=trolley.node.localToWorld(new Vector3(side*.205,handleY,handleZ))
        const hand=player.parts[arm].localToWorld(new Vector3(0,-.355,-.011))
        assert.ok(hand.distanceTo(grip)<.001)
      }
    }
  }
  physics.world.free()
})
test('no HTML interpolation in the HUD and distribution carries third-party licenses',()=>{
  for(const path of ['src/ui/hud.js','src/ui/cart-view.js','src/ui/checkout-view.js','src/education/learning.js']){
    const source=readFileSync(path,'utf8')
    assert.doesNotMatch(source,/innerHTML|insertAdjacentHTML|eval\(/)
  }
  const notices=readFileSync('THIRD_PARTY_NOTICES.txt','utf8')
  for(const phrase of ['Three.js','Apache License','Fredoka Project','Nunito Project','SIL OPEN FONT LICENSE'])assert.ok(notices.includes(phrase),phrase)
})
test('Rapier stops at shelves, slides past corners and stops at the wall',async()=>{
  const physics=await Physics.create()
  physics.obstacle(3.04,4.91,1.46,6)
  physics.obstacle(0,-11,20,.4)
  physics.world.step()
  for(let i=0;i<80;i++) physics.move(.09,0)
  let p=physics.body.translation()
  assert.ok(p.x>1.65&&p.x<1.73)
  for(let i=0;i<80;i++) physics.move(.046,-.095)
  p=physics.body.translation()
  assert.ok(p.x>2.6&&p.z<1)
  for(let i=0;i<150;i++) physics.move(0,-.1)
  p=physics.body.translation()
  assert.ok(p.z> -10.22&&p.z< -10.14)
  physics.world.free()
})
test('GLB contains animated body parts and the camera remains indoors',async()=>{
  const bytes=await readFile('public/shopper.glb')
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  for(const part of ['Head','Body','ArmL','ArmR','LegL','LegR'])assert.ok(scene.getObjectByName(part))
  const follow=new FollowCamera()
  for(let i=0;i<70;i++)follow.update(.016,new Vector3(0,0,10.1),[])
  assert.ok(follow.camera.position.z<10.65&&follow.camera.position.y>3)
})
test('all NPC picking routes connect entrance to product and register via free aisles',()=>{
  const route=aisles(fixtures)
  const entrance=new Vector3(0,0,9),counter=new Vector3(-6.5,0,-1)
  for(const f of fixtures)for(const slot of f.slots){
    const target=slot.center.clone().addScaledVector(slot.normal,.76).setY(0)
    const path=route(entrance,target)
    assert.ok(path.length&&path.at(-1).distanceTo(target)<.56,slot.product.id)
    assert.ok(route(target,counter).at(-1).distanceTo(counter)<.26)
    for(let i=1;i<path.length;i++){
      assert.equal(path[i].distanceTo(path[i-1]),.25)
      assert.ok(clearAt(path[i].x,path[i].z,fixtures))
    }
  }
})
test('clerks stay on rotated registers and scan a real NPC basket before the shopper walks out',()=>withCanvas(()=>{
  const scene=new Scene(),model=makeShopper()
  const racks=buildStore(scene,{obstacle(){}})
  const view=new RegisterView(racks,model)
  const layout=new Layout(racks)
  const edit=structuredClone(layout.defaults)
  edit[5][2]=90
  assert.equal(layout.apply(edit),'')
  const avoid=[new Vector3(0,0,5.55),new Vector3(.55,0,5.04)]
  const traffic=new Traffic(scene,model,racks,avoid)
  const cart=new Cart()
  const b=new Business(cart,new Checkout(cart),new GameClock())
  b.mode='shopper'
  b.onDeparture=task=>traffic.depart(task)
  b.openShopping()
  traffic.sync(b.s)
  traffic.update(b,0,0)
  assert.equal(traffic.pool.size,5)
  assert.equal(new Set([...traffic.pool.values()].map(n=>n.actor.position.toArray().join())).size,5)
  const guide=new Guide(scene,traffic)
  for(const p of Object.values(products)){
    guide.track(p)
    const info=guide.update(new Vector3(0,0,5.55),0,0)
    assert.ok(info?.distance>0,p.id)
    assert.ok(guide.dots.count>0)
    assert.ok(guide.path.every(v=>clearAt(v.x,v.z,racks)))
  }
  guide.track(null)
  assert.equal(guide.root.visible,false)
  view.staff(b,null,0)
  for(const [lane,{clerk}] of view.displays){
    assert.equal(clerk.root.parent,lane)
    assert.ok(clerk.root.visible)
  }
  cart.add(products.milk)
  b.pos.start(2)
  let scanned=false,exited=false
  for(let i=1;i<=790;i++){
    if(i%100===0)b.step()
    traffic.update(b,.05,i*.05)
    for(const {actor} of traffic.pool.values())if(actor.visible){
      assert.ok(actor.position.distanceTo(avoid[0])>1)
      assert.ok(actor.position.distanceTo(avoid[1])>.8)
    }
    b.serveQueue(.05,traffic.arrived)
    view.staff(b,null,i*.05)
    if(view.background.beam.visible&&view.background.moving.parent){
      assert.equal(view.background.moving.parent.userData.checkout,1)
      assert.equal(b.pos.stats.transactions,0)
      scanned=true
    }
    const npc=traffic.pool.get(0)
    if(npc?.leaving&&npc.bag.visible&&npc.route.length)exited=true
  }
  assert.ok(scanned&&exited)
  assert.equal(b.pos.stats.transactions,1)
  assert.equal(b.pos.receipts[0].lane,1)
  assert.equal(cart.count,1)
  assert.ok(b.pos.active)
  b.mode='cashier'
  view.staff(b,null,30)
  for(const {clerk} of view.displays.values())assert.equal(clerk.root.visible,false)
}))
test('layout moves store, refrigerated stock, shopping constraints and Rapier together',async()=>{
  const physics=await Physics.create()
  const objects=withCanvas(()=>buildStore(new Scene(),physics))
  const layout=new Layout(objects,physics)
  assert.equal(layout.check(layout.defaults),'')
  const edit=structuredClone(layout.defaults)
  const [produce,,,,cold,till]=layout.objects
  const local=produce.slots[0].local.clone()
  edit[0]=[-3.11,4.91,-75]
  edit[4]=[-9.2,-3.97,-90]
  edit[5]=[-6.57,.42,90]
  assert.equal(layout.apply(edit),'')
  assert.ok(produce.node.localToWorld(local).distanceTo(produce.slots[0].center)<.001)
  assert.ok(Math.abs(cold.collider.translation().x+9.2)<.001)
  assert.ok(Math.abs(till.collider.rotation().y+Math.SQRT1_2)<.001)
  assert.ok(!clearAt(-6.57,1.91,objects))
  assert.ok(clearAt(-5.2,.42,objects))
  const invalid=structuredClone(edit)
  invalid[0]=edit[1]
  assert.ok(layout.apply(invalid))
  assert.deepEqual(layout.current,edit)
  invalid[0]=[0,9,0]
  assert.ok(layout.check(invalid))
  invalid[0]=[-10,4,0]
  assert.ok(layout.check(invalid))
  assert.equal(layout.apply(layout.defaults),'')
  assert.ok(clearAt(-6.57,1.91,objects))
  physics.world.free()
})
