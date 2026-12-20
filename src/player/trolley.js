import * as T from 'three'
import {box,tube,group,shadow,batch} from '../world/shapes.js'
import {fruit,product} from '../world/packaging.js'

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const radius=.49
export function clearAt(x,z,fixtures){
  if(Math.abs(x)>9.88-radius||Math.abs(z)>10.68-radius) return false
  if(Math.abs(Math.abs(x)-3.83)<.43+radius&&z>9.8-radius) return false
  return !fixtures.some(({bounds:b})=>x>b.min.x-radius+.12&&x<b.max.x+radius-.12&&
    z>b.min.z-radius+.12&&z<b.max.z+radius-.12)
}

// Sample a collision-free arc around the player. In tight spaces steer to the
// side of the avatar instead of forcing the camera or player through a shelf.
export function steer(position,yaw,previous,fixtures,dt){
  const desired=yaw-.86
  const start=previous??desired
  const step=wrap(desired-start)*(1-Math.exp(-9*dt))
  let best=null
  for(const length of [.86,.73]){
    for(let i=0;i<48;i++){
      const angle=start+step+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/24
      const x=position.x-Math.sin(angle)*length,z=position.z-Math.cos(angle)*length
      if(!clearAt(x,z,fixtures)) continue
      const cost=Math.abs(wrap(angle-start-step))+.26*Math.abs(wrap(angle-desired))+(.86-length)*2
      if(!best||cost<best.cost)best={x,z,angle,cost}
      if(cost<.06)return best
    }
  }
  return best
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
      box(g,metal,s*.22,.785,.321,.036,.289,.043).rotation.x=.31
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
    box(g,0xff694b,0,.922,.362,.558,.073,.07,.03)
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
  update(dt,pos,yaw){
    const spot=steer(pos,yaw,this.angle,this.fixtures,dt)
    this.node.visible=!!spot
    if(!spot)return
    this.angle=spot.angle
    this.node.position.set(spot.x,0,spot.z)
    this.node.rotation.y+=wrap(yaw-this.node.rotation.y)*(1-Math.exp(-dt*10))
  }
}
