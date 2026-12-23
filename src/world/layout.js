import * as T from 'three'
import {clearAt} from '../player/trolley.js'

const radians=Math.PI/180
const vector=(x,z)=>new T.Vector3(x,0,z)
function rect(x,z,w,d,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle)
  return {x,z,c,s,w,d,u:[c,-s],v:[s,c]}
}
function radius(r,[x,z]){
  return (r.w*Math.abs(x*r.c-z*r.s)+r.d*Math.abs(x*r.s+z*r.c))/2
}
function overlaps(a,b,gap=.035){
  return [a.u,a.v,b.u,b.v].every(axis=>
    Math.abs(axis[0]*(a.x-b.x)+axis[1]*(a.z-b.z))<radius(a,axis)+radius(b,axis)+gap)
}
function anchor(r,x,z){return vector(r.x+x*r.c+z*r.s,r.z-x*r.s+z*r.c)}
const fixed=[rect(3.83,10.23,.86,.86),rect(-3.83,10.23,.86,.86),rect(0,9.55,1.75,2.3),rect(0,5.55,2.2,2.2)]

export class Layout {
  constructor(fixtures,physics){
    this.physics=physics
    this.fixtures=fixtures
    this.objects=fixtures.filter(f=>f.slots.length||f.node.userData.checkout)
    this.blockers=fixtures.filter(f=>!this.objects.includes(f)).map(f=>rect(f.node.position.x,f.node.position.z,f.width,f.depth))
    this.defaults=this.objects.map((f,i)=>{
      const {node,slots}=f
      f.name=node.userData.checkout?'收銀台 0'+node.userData.checkout:node.userData.outlet?'特賣區':
        ({apple:'蔬果架',mint:'零食架',toast:'烘焙架',water:f.oneSided?'飲料冷藏櫃':'飲料架',rice:'雜貨架',milk:'冷藏櫃',ice:'冷凍櫃'})[f.sections[0][0]]??'貨架'
      f.cold=f.name.endsWith('櫃')
      f.number=i+1
      const inv=node.matrixWorld.clone().invert()
      for(const slot of slots){
        slot.local=slot.center.clone().applyMatrix4(inv)
        slot.direction=slot.normal.clone().transformDirection(inv)
      }
      return [node.position.x,node.position.z,Math.round(-node.rotation.y/radians)]
    })
    this.current=structuredClone(this.defaults)
  }
  shapes(plan){
    return this.objects.map(({width,depth},i)=>rect(plan[i][0],plan[i][1],width,depth,-plan[i][2]*radians))
  }
  check(plan,paths=true){
    if(!Array.isArray(plan)||plan.length!==this.objects.length||
      !plan.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&Math.abs(v[2])<=360))return '佈局格式不符'
    const shapes=this.shapes(plan)
    const obstacles=[...fixed,...this.blockers]
    for(const [i,r] of shapes.entries()){
      const label=this.objects[i].name+' '
      if(Math.abs(r.x)+radius(r,[1,0])>9.951||Math.abs(r.z)+radius(r,[0,1])>10.951)return label+'超出牆面'
      if(obstacles.some(o=>overlaps(r,o)))return label+'與其他設備或入口重疊'
      obstacles.push(r)
    }
    if(!paths)return ''
    const proxies=[...shapes,...this.blockers].map(footprint=>({footprint}))
    // Flood from the spawn point. Do not accept a floor plan that strands a SKU.
    const reached=new Set(),queue=[[0,22]]
    for(let i=0;i<queue.length;i++){
      const [x,z]=queue[i],id=x*200+z
      if(reached.has(id)||!clearAt(x/4,z/4,proxies))continue
      reached.add(id)
      queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
    }
    function accessible(point){
      const x=Math.round(point.x*4),z=Math.round(point.z*4)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(reached.has((x+i)*200+z+j))return true
      return false
    }
    if(!accessible(vector(0,9)))return '請留出通往入口的走道'
    const found=new Set(),all=new Set()
    for(const [i,f] of this.objects.entries()){
      const r=shapes[i]
      if(f.node.userData.checkout){
        for(const p of [[-.79,-1.25],[1.06,1.25],[0,-1.35],[0,1.35]]){
          const q=anchor(r,...p)
          if(!clearAt(q.x,q.z,proxies)||!accessible(q))return f.name+' 前後需要保留服務空間'
        }
        const eye=anchor(r,-.61,2.37)
        if(Math.abs(eye.x)>9.83||Math.abs(eye.z)>10.7)return f.name+' 鏡頭太靠近牆面'
        continue
      }
      let usable=false
      for(const {product,local,direction} of f.slots){
        all.add(product)
        const q=anchor(r,local.x+direction.x*.65,local.z+direction.z*.65)
        if(accessible(q)){
          usable=true
          if(!f.node.userData.outlet)found.add(product)
        }
      }
      if(!usable)return f.name+' 前方需要走道'
    }
    for(const p of all)if(!found.has(p))return p.name+' 沒有可抵達的貨架'
    return ''
  }
  apply(plan){
    const issue=this.check(plan)
    if(issue)return issue
    const shapes=this.shapes(plan)
    this.current=structuredClone(plan)
    this.objects.forEach((f,i)=>{
      const [x,z,angle]=plan[i],r=shapes[i]
      const {node,collider,bounds}=f
      node.position.set(x,0,z)
      node.rotation.y=-angle*radians
      node.updateMatrixWorld(true)
      r.inverse=node.matrixWorld.clone().invert()
      const w=r.w/2+.12,d=r.d/2+.12
      r.box=new T.Box3(new T.Vector3(-w,0,-d),new T.Vector3(w,bounds.max.y,d))
      f.footprint=r
      bounds.copy(r.box).applyMatrix4(node.matrixWorld)
      if(collider){
        collider.setHalfExtents({x:f.width/2,y:2.8,z:f.depth/2})
        collider.setTranslation({x,y:2.8,z})
        collider.setRotation(node.quaternion)
      }
      for(const slot of f.slots){
        slot.center.copy(slot.local).applyMatrix4(node.matrixWorld)
        slot.normal.copy(slot.direction).transformDirection(node.matrixWorld)
      }
    })
    this.physics?.world.step()
    return ''
  }
}
