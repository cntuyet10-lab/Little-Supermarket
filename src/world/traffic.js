import * as T from 'three'
import {group,box,ball,face,shadow,batch} from './shapes.js'
import {guestAt,guests} from '../systems/cashier.js'
import {wardrobe} from './shift.js'
import {fitFringe} from '../player/appearance.js'
import {signArt} from './packaging.js'
import {clearAt} from '../player/trolley.js'

const crowded=(point,avoid)=>avoid?.some((obstacle,i)=>point.distanceToSquared(obstacle)<(i===0?1.21:.81))

// Walking graph at quarter-metre intervals. Every edge stays inside a free aisle.
export function aisles(fixtures){
  const cells=new Map()
  for(let i=-37;i<=37;i++)for(let j=-40;j<=40;j++){
    if(clearAt(i/4,j/4,fixtures))cells.set(i*100+j,new T.Vector3(i/4,0,j/4))
  }
  function nearest(point,avoid){
    let best,dist=Infinity
    for(const [key,v] of cells){
      const d=v.distanceToSquared(point)
      if(d<dist&&!crowded(v,avoid)){dist=d;best=key}
    }
    return best
  }
  const connected=new Map([[nearest(new T.Vector3(0,0,9)),true]])
  for(const key of connected.keys()){
    for(const n of [key+100,key-100,key+1,key-1])if(cells.has(n))connected.set(n,true)
  }
  for(const key of cells.keys())if(!connected.has(key))cells.delete(key)
  return function findPath(start,end,avoid){
    const a=nearest(start)
    const goals=Array.isArray(end)?end:[end]
    const targets=new Set(goals.map(p=>nearest(p,avoid)))
    let b
    const queue=[a],parent=new Map([[a,null]])
    for(const key of queue){
      if(targets.has(key)){b=key;break}
      for(const n of [key+100,key-100,key+1,key-1]){
        if(cells.has(n)&&!parent.has(n)){
          if(crowded(cells.get(n),avoid)&&!crowded(cells.get(key),avoid))continue
          queue.push(n)
          parent.set(n,key)
        }
      }
    }
    // Keep service moving even if the shopper blocks an entire narrow aisle.
    if(!parent.has(b))return avoid?findPath(start,end):[]
    const route=[]
    for(let key=b;key!==null;key=parent.get(key))route.push(cells.get(key))
    return route.reverse()
  }
}

function shopper(root,model,index,job){
  const guest=guestAt(index)
  const actor=group(root),body=model.clone()
  body.rotation.y=0
  const palette=new Map([[0xf44336,guest.color],[0xffb518,guest.shirt],[0x49251f,guest.hair]])
  body.traverse(m=>{
    if(!m.isMesh)return
    const color=m.material.color.getHex()
    m.material=m.material.clone()
    m.material.opacity=1
    m.material.transparent=false
    if(palette.has(color)){
      m.material.color.setHex(palette.get(color))
    }
  })
  const head=body.getObjectByName('Head')
  const cap=head.children.find(c=>c.children.length>10)
  const useCap=job||!['glasses','flower','phones'].includes(guest.look)
  fitFringe(head,useCap)
  if(!useCap)cap?.removeFromParent()
  if(!job){
    const choices=wardrobe(head)
    for(const [key,part] of Object.entries(choices)){
      if(key!==guest.look)part.removeFromParent()
    }
  }else{
    box(body,0x128578,0,.66,-.18,.42,.385,.045,.015)
    box(body,0xffdd5c,.09,.734,-.215,.124,.066,.019)
  }
  const lod=new T.LOD()
  actor.add(lod)
  lod.addLevel(body,0)
  const basket=group(actor,.38,.43,-.06)
  box(basket,0x0d9c91,0,0,0,.24,.2,.43,.035)
  box(basket,0xffcf4d,0,.117,0,.27,.042,.46,.02)
  for(let i=0;i<3;i++)ball(basket,i===1?0xffba3c:0xf45543,0,.135,(i-1)*.13,.126)
  const bag=group(actor,.39,.44,-.08)
  box(bag,0xffc979,0,0,0,.29,.35,.41,.03)
  box(bag,0x098d78,0,.035,-.21,.18,.14,.012,.006)
  for(const sign of [-1,1])box(bag,0xb77437,0,.214,sign*.084,.027,.12,.026)
  box(bag,0xb77437,0,.272,0,.027,.027,.19)
  bag.visible=false
  batch(basket)
  batch(body)
  const far=group(null)
  ball(far,guest.shirt,0,.65,0,.58,.59,.48,8)
  ball(far,0xffbc87,0,1.22,0,.88,.76,.88,10)
  ball(far,useCap?guest.color:guest.hair,0,1.46,.05,1,.56,1,10)
  for(const side of [-1,1]){
    ball(far,0x314767,side*.124,.26,0,.2,.5,.19,8)
    ball(far,0x321b1a,side*.16,1.22,-.414,.065,.095,.04,6)
  }
  lod.addLevel(batch(far),12,.08)
  shadow(actor,0,.012,0,1.25,.86)
  actor.scale.setScalar(job?.93:.86+(index%4)*.044)
  actor.visible=false
  return {actor,body,basket,bag,route:[]}
}

export class Traffic {
  constructor(scene,model,fixtures,avoid){
    this.avoid=avoid
    this.root=group(scene)
    this.model=model.clone()
    this.model.traverse(m=>{if(m.isMesh)m.material=m.material.clone()})
    this.pool=new Map()
    this.fixtures=fixtures
    this.outlet=fixtures.find(f=>f.node.userData.outlet).node
    this.board=group(scene,9.49,0,.42)
    box(this.board,0x298677,0,1.22,0,.9,2.44,2)
    face(this.board,signArt('準備中','#27877a','apple'),-.46,1.45,0,1.8,.51,-Math.PI/2)
    this.light=new T.PointLight(0xffdc98,9,7)
    this.light.position.set(0,3.4,4.8)
    scene.add(this.light)
    this.promo=group(scene)
    face(this.promo,signArt('店長推薦','#f46b38','apple'),0,0,0,1.53,.43)
    this.kiosk=group(scene,6.57,2.58,.42)
    this.relayout()
    face(this.kiosk,signArt('自助結帳','#198376','chips'),0,0,0,2,.56)
  }
  relayout(){
    this.route=aisles(this.fixtures)
    this.shelves=new Map()
    this.stops=[]
    for(const {node,slots} of this.fixtures){
      if(node===this.outlet)continue
      const fronts=slots.filter(slot=>slot.row===0)
      const start=fronts[Math.floor(fronts.length*.28)]
      if(start){
        const point=start.center.clone().addScaledVector(start.normal,1.05).setY(0)
        const end=this.route(new T.Vector3(0,0,9),point).at(-1)
        if(end)this.stops.push(end)
      }
      for(const slot of slots){
        const target=slot.center.clone().addScaledVector(slot.normal,.72).setY(0)
        if(this.shelves.has(slot.product.id)&&!clearAt(target.x,target.z,this.fixtures))continue
        this.shelves.set(slot.product.id,target)
      }
    }
    const world=(node,x,z,y=0)=>node.localToWorld(new T.Vector3(x,y,z))
    this.counter=this.fixtures.find(f=>f.node.userData.checkout===2).node
    this.till=this.fixtures.find(f=>f.node.userData.checkout===1).node
    this.kiosk.position.copy(world(this.counter,0,0,2.58))
    this.kiosk.rotation.y=this.counter.rotation.y+Math.PI
    this.board.position.copy(this.outlet.position)
    this.board.rotation.y=this.outlet.rotation.y+Math.PI/2
    const movable=this.fixtures.filter(f=>f.slots.length||f.node.userData.checkout)
    this.promos=[[0,1.74],[1,2.64],[12,2.98]].map(([i,h])=>{
      const n=movable[i].node
      return {pos:i===12?world(n,0,.7,h):world(n,i===0?-2.95:2.95,0,h),
        angle:n.rotation.y+(i===0?-Math.PI/2:i===1?Math.PI/2:0)}
    })
    for(const npc of this.pool.values()){npc.serial=null;npc.leaving=false}
    if(this.packer)this.packer.key=null
  }
  sync(s){
    if(this.today!==s.today){
      this.today=s.today
      this.opening=true
    }
    this.outlet.visible=s.assets.outlet
    this.board.visible=!s.assets.outlet
    this.kiosk.visible=s.assets.kiosk
    this.kiosk.rotation.z=s.jam?.22:0
    this.light.visible=s.assets.lights
    const promo=this.promos[s.zone]
    this.promo.position.copy(promo.pos)
    this.promo.rotation.y=promo.angle
  }
  depart({guest}){
    const npc=this.pool.get(guest.serial%guests.length)
    if(npc?.serial!==guest.serial)return
    this.plan(npc,new T.Vector3(0,0,9.8))
    npc.leaving=true
    npc.bag.visible=true
    npc.basket.visible=false
  }
  plan(npc,goal){
    npc.goal=goal
    npc.route=this.route(npc.actor.position,goal,this.avoid)
    npc.lastPlayer=this.avoid?.[0].clone()
  }
  walk(npc,dt,time){
    // Replan only when the player moves across this path, never block the player's controls.
    if(npc.lastPlayer&&npc.lastPlayer.distanceToSquared(this.avoid[0])>.16){
      const nearby=npc.actor.position.distanceToSquared(this.avoid[0])<6.25
      if(nearby||npc.route.some(p=>crowded(p,this.avoid)))this.plan(npc,npc.goal)
      else npc.lastPlayer.copy(this.avoid[0])
    }
    const {actor,body,route}=npc
    let step=dt*2.4
    while(route.length&&step>0){
      const next=route[0],distance=actor.position.distanceTo(next)
      if(distance>.001)actor.rotation.y=Math.atan2(actor.position.x-next.x,actor.position.z-next.z)
      if(distance<=step){actor.position.copy(next);route.shift();step-=distance}
      else{actor.position.lerp(next,step/distance);break}
    }
    body.position.y=route.length?Math.abs(Math.sin(time*9))*.041:0
    body.rotation.z=route.length?Math.sin(time*9)*.045:0
  }
  update(business,dt,time){
    const s=business.s
    const lane=business.guestLane===2?this.counter:this.till
    let arrived=false
    const used=new Set()
    let index=0
    for(const g of s.people){
      const slot=g.serial%guests.length
      if(!this.pool.has(slot))this.pool.set(slot,shopper(this.root,this.model,slot))
      const npc=this.pool.get(slot)
      const {actor}=npc
      used.add(slot)
      const pick=g.phase==='pick'
      const visit=pick?Math.max(0,Math.floor((g.at-s.tick)/4)):0
      const stop=(slot+visit*3)%this.stops.length
      const target=pick?(visit?this.stops[stop]:this.shelves.get(g.id)):
        lane.localToWorld(new T.Vector3(.43,0,1.34+1.11*index++))
      if(npc.serial!==g.serial){
        // The initial crowd starts in separate aisles. Later arrivals use the door.
        const stops=this.stops.filter(p=>!crowded(p,this.avoid))
        if(stops.length&&(npc.serial===null||this.opening))actor.position.copy(stops[slot%stops.length])
        else actor.position.set(0,0,9)
        npc.leaving=npc.bag.visible=false
        npc.basket.visible=true
        npc.serial=g.serial
        npc.key=null
      }
      actor.visible=true
      const key=pick?(visit?'visit-'+stop:g.id):lane.id+'-'+index
      if(npc.key!==key){
        npc.key=key
        this.plan(npc,target)
      }
      this.walk(npc,dt,time)
      if(pick&&!npc.route.length)actor.rotation.y+=Math.sin(time*1.8+slot)*dt*.45
      if(!pick&&!npc.route.length){
        actor.rotation.y=lane.rotation.y
        if(index===1&&g.phase==='wait')arrived=true
      }
    }
    for(const [key,npc] of this.pool)if(!used.has(key)){
      if(npc.leaving&&npc.route.length){
        this.walk(npc,dt,time)
        npc.actor.visible=true
      }else npc.actor.visible=false
    }
    this.opening=false
    this.arrived=arrived
    if(!business.working('packer')){
      if(this.packer)this.packer.actor.visible=false
      return
    }
    const npc=this.packer??=shopper(this.root,this.model,4,'packer')
    const a=npc.actor
    a.visible=true
    const key=Math.floor(time/14)%this.shelves.size
    if(npc.key!==key){
      if(npc.key==null)a.position.set(0,0,9)
      this.plan(npc,[...this.shelves.values()][key])
      npc.key=key
    }
    this.walk(npc,dt,time)
    npc.body.rotation.x=.06*Math.sin(time*4)
  }
}
