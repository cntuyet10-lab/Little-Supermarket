import * as T from 'three'
import {group,box,ball,face,shadow,batch} from './shapes.js'
import {guestAt} from '../systems/cashier.js'
import {wardrobe} from './shift.js'
import {fitFringe} from '../player/appearance.js'
import {signArt} from './packaging.js'
import {clearAt} from '../player/trolley.js'

// Walking graph at half-metre intervals. Every edge stays inside a free aisle.
export function aisles(fixtures){
  const cells=new Map()
  for(let i=-18;i<=18;i++)for(let j=-20;j<=20;j++){
    if(clearAt(i/2,j/2,fixtures))cells.set(i*100+j,new T.Vector3(i/2,0,j/2))
  }
  function nearest(point){
    let best,dist=Infinity
    for(const [key,v] of cells){
      const d=v.distanceToSquared(point)
      if(d<dist){dist=d;best=key}
    }
    return best
  }
  return (start,end)=>{
    const a=nearest(start),b=nearest(end)
    const queue=[a],parent=new Map([[a,null]])
    for(const key of queue){
      if(key===b)break
      for(const n of [key+100,key-100,key+1,key-1]){
        if(cells.has(n)&&!parent.has(n)){
          queue.push(n)
          parent.set(n,key)
        }
      }
    }
    if(!parent.has(b))return []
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
  const useCap=job||!['glasses','flower'].includes(guest.look)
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
  const basket=group(body,.38,.43,-.06)
  box(basket,0x0d9c91,0,0,0,.24,.2,.43,.035)
  box(basket,0xffcf4d,0,.117,0,.27,.042,.46,.02)
  for(let i=0;i<3;i++)ball(basket,i===1?0xffba3c:0xf45543,0,.135,(i-1)*.13,.126)
  if(job==='clerk')basket.removeFromParent()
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
  actor.scale.setScalar(.89)
  actor.visible=false
  return {actor,body,route:[]}
}

export class Traffic {
  constructor(scene,model,fixtures){
    this.root=group(scene)
    this.model=model.clone()
    this.model.traverse(m=>{if(m.isMesh)m.material=m.material.clone()})
    this.staff={}
    this.pool=new Map()
    this.route=aisles(fixtures)
    this.shelves=new Map()
    for(const {node,slots} of fixtures){
      if(node.userData.outlet){this.outlet=node;continue}
      for(const slot of slots)if(!this.shelves.has(slot.product.id)){
        this.shelves.set(slot.product.id,slot.center.clone().addScaledVector(slot.normal,.76).setY(0))
      }
    }
    this.board=group(scene,9.49,0,.42)
    box(this.board,0x298677,0,1.22,0,.9,2.44,2)
    face(this.board,signArt('準備中','#27877a','apple'),-.46,1.45,0,1.8,.51,-Math.PI/2)
    this.light=new T.PointLight(0xffdc98,9,7)
    this.light.position.set(0,3.4,4.8)
    scene.add(this.light)
    this.promo=group(scene)
    face(this.promo,signArt('店長推薦','#f46b38','apple'),0,0,0,1.53,.43)
    this.kiosk=group(scene,6.57,2.58,.42)
    face(this.kiosk,signArt('自助結帳','#198376','chips'),0,0,0,2,.56)
  }
  sync(s){
    this.outlet.visible=s.assets.outlet
    this.board.visible=!s.assets.outlet
    this.kiosk.visible=s.assets.kiosk
    this.kiosk.rotation.z=s.jam?.22:0
    this.light.visible=s.assets.lights
    this.promo.position.set(...[[-3.1,1.74,7.86],[3.04,2.64,7.86],[0,2.98,-9.79]][s.zone])
  }
  update(business,dt,time){
    const s=business.s
    const used=new Set()
    let index=0
    for(const g of s.people){
      const slot=g.serial%6
      if(!this.pool.has(slot))this.pool.set(slot,shopper(this.root,this.model,slot))
      const npc=this.pool.get(slot)
      const {actor,body}=npc
      used.add(slot)
      if(npc.serial!==g.serial){
        actor.position.set(0,0,9)
        npc.serial=g.serial
        npc.key=null
      }
      actor.visible=true
      const pick=g.phase==='pick'
      const target=pick?this.shelves.get(g.id):new T.Vector3(-6.5,0,-.9-1.11*index++)
      const key=pick?g.id:target.z
      if(npc.key!==key){
        npc.key=key
        npc.route=this.route(actor.position,target)
      }
      if(npc.route.length){
        const next=npc.route[0]
        const distance=actor.position.distanceTo(next)
        if(distance>.001)actor.rotation.y=Math.atan2(actor.position.x-next.x,actor.position.z-next.z)
        if(distance<dt*2.2){actor.position.copy(next);npc.route.shift()}
        else actor.position.lerp(next,dt*2.2/distance)
      }else if(!pick)actor.rotation.y=Math.PI
      body.position.y=npc.route.length?Math.abs(Math.sin(time*9))*.041:0
      body.rotation.z=npc.route.length?Math.sin(time*9)*.045:0
    }
    for(const [key,{actor}] of this.pool)if(!used.has(key))actor.visible=false
    for(const job of ['clerk','packer']){
      if(!business.working(job)){
        if(this.staff[job])this.staff[job].actor.visible=false
        continue
      }
      const clerk=job==='clerk'
      const npc=this.staff[job]??=shopper(this.root,this.model,clerk?2:4,job)
      const a=npc.actor
      a.visible=true
      a.position.set(clerk?6.4:4.63,0,clerk?-.9:4.9+2.48*Math.sin(time*.54))
      a.rotation.y=clerk?Math.PI:Math.PI/2
      npc.body.rotation.x=.06*Math.sin(time*4)
    }
  }
}
