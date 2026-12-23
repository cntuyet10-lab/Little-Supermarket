import {box,tube,group,shadow,batch} from '../world/shapes.js'
import {fruit,product} from '../world/packaging.js'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const axle=.755, handleZ=.362, handleY=.866
const radius=.432
export function clearAt(x,z,fixtures){
  if(Math.abs(x)>9.88-radius||Math.abs(z)>10.68-radius) return false
  if(Math.abs(Math.abs(x)-3.83)<.43+radius&&z>9.8-radius) return false
  return !fixtures.some(({bounds:b,footprint:r})=>{
    if(!r)return x>b.min.x-radius+.12&&x<b.max.x+radius-.12&&z>b.min.z-radius+.12&&z<b.max.z+radius-.12
    const dx=x-r.x,dz=z-r.z
    return Math.abs(dx*r.c-dz*r.s)<r.w/2+radius&&Math.abs(dx*r.s+dz*r.c)<r.d/2+radius
  })
}

// Feet, handle and basket share one heading. Sweep the turn first, then
// limit translation so a blocked basket never swings round to the player's side.
function pose(pos,angle){
  return {x:pos.x-Math.sin(angle)*axle,z:pos.z-Math.cos(angle)*axle,angle}
}
export function steer(position,yaw,previous,fixtures,dt){
  let current=pose(position,previous??yaw)
  if(!clearAt(current.x,current.z,fixtures)){
    // Recover a valid stance after a spawn or a physics correction.
    for(let i=1;i<=96;i++){
      const p=pose(position,yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/48)
      if(clearAt(p.x,p.z,fixtures))return p
    }
    return null
  }
  const start=current.angle
  const delta=wrap(yaw-start)*(1-Math.exp(-17*dt))
  const steps=Math.ceil(Math.abs(delta)/.05)
  for(let i=1;i<=steps;i++){
    const p=pose(position,start+delta*i/steps)
    if(!clearAt(p.x,p.z,fixtures))break
    current=p
  }
  return current
}

export class Trolley {
  constructor(scene,fixtures) {
    this.fixtures=fixtures
    this.node=group(scene)
    const g=group(this.node),metal=0x9fb6b8,rim=0x19ada1
    shadow(g,0,.012,0,.86,1.07,.49)
    for(const s of [-1,1]){
      for(const end of [-1,1]){
        const x=s*.208,z=end*.245
        tube(g,0x344444,x,.075,z,.146,.065).rotation.z=Math.PI/2
        tube(g,0xffcb55,x+s*.035,.075,z,.074,.012).rotation.z=Math.PI/2
        box(g,metal,x,.185,z,.041,.16,.042)
        box(g,rim,x,.48,z,.046,.52,.045)
      }
      box(g,metal,s*.21,.212,0,.042,.046,.56)
      box(g,metal,s*.22,.758,.321,.036,.251,.043).rotation.x=.31
      box(g,rim,s*.24,.713,0,.052,.064,.64,.017)
      box(g,rim,0,.713,s*.294,.5,.064,.054,.017)
      for(let i=-3;i<=3;i++){
        box(g,metal,s*.237,.568,i*.076,.02,.26,.022)
        box(g,metal,i*.061,.568,s*.29,.021,.26,.02)
      }
      box(g,rim,s*.24,.478,0,.032,.097,.61)
      box(g,rim,0,.478,s*.292,.48,.097,.033)
    }
    box(g,0x0e887f,0,.41,0,.508,.066,.619,.023)
    box(g,0xff694b,0,handleY,handleZ,.558,.073,.07,.03)
    batch(g)
    this.contents=group(this.node)
  }
  fill(cart) {
    this.contents.clear()
    let i=0
    for(const [p,q] of cart.items){
      for(let j=0;j<q;j++) {
        if(i===4)return
        const item=group(this.contents,(i%2-.5)*.216,.5,((i>>1)-.5)*.23)
        item.scale.setScalar(.75)
        item.rotation.z=i%2?.11:-.11
        if(p.type==='fruit')fruit(item,p,0,.203,0,i)
        else product(item,p,0,0,0)
        i++
      }
    }
  }
  drive(pos,yaw,dx,dz,dt){
    const spot=steer(pos,yaw,this.angle??0,this.fixtures,dt)
    if(!spot)return {dx:0,dz:0}
    this.angle=spot.angle
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.025))
    let {x,z}=spot
    for(let i=0;i<steps;i++){
      if(clearAt(x+dx/steps,z,this.fixtures))x+=dx/steps
      if(clearAt(x,z+dz/steps,this.fixtures))z+=dz/steps
    }
    return {dx:x-spot.x,dz:z-spot.z}
  }
  update(pos){
    const spot=pose(pos,this.angle??0)
    this.node.visible=true
    this.node.position.set(spot.x,0,spot.z)
    this.node.rotation.y=spot.angle
  }
}
