import * as T from 'three'

// Reuse the walkable graph for the shopper. All markers share one draw call.
export class Guide{
  constructor(scene,traffic){
    this.traffic=traffic
    this.root=new T.Group()
    this.root.visible=false
    scene.add(this.root)
    const paint=new T.MeshBasicMaterial({color:0xffce31})
    this.dots=new T.InstancedMesh(new T.CylinderGeometry(.106,.106,.026,12),paint,180)
    this.dots.frustumCulled=false
    this.arrow=new T.Mesh(new T.ConeGeometry(.19,.32,6),paint)
    this.arrow.rotation.z=Math.PI
    this.root.add(this.dots,this.arrow)
    this.motion=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  }
  track(product){
    this.product=product
    this.origin=null
    this.root.visible=false
  }
  plan(position){
    this.origin=position.clone()
    this.route=this.traffic.route
    const targets=[]
    for(const f of this.traffic.fixtures){
      if(!f.node.visible)continue
      for(const slot of f.slots){
        if(slot.product!==this.product)continue
        const goal=slot.center.clone().addScaledVector(slot.normal,1.24).setY(0)
        if(!targets.some(t=>t.goal.distanceToSquared(goal)<.01))targets.push({goal,slot})
      }
    }
    // Ignore destinations beyond a wall. A slot may have other accessible facings.
    const reachable=targets.filter(t=>this.route(t.goal,t.goal).at(-1)?.distanceTo(t.goal)<.5)
    const candidates=reachable.length?reachable:targets
    this.path=this.route(position,candidates.map(t=>t.goal))
    const end=this.path.at(-1)
    if(!end)return
    const best=candidates.sort((a,b)=>a.goal.distanceToSquared(end)-b.goal.distanceToSquared(end))[0]
    this.point=best.slot.center.clone().addScaledVector(best.slot.normal,.22)
    const matrix=new T.Matrix4()
    let i=0
    for(let k=1;k<this.path.length&&i<this.dots.instanceMatrix.count;k+=2){
      const p=this.path[k]
      this.dots.setMatrixAt(i++,matrix.makeTranslation(p.x,.04,p.z))
    }
    this.dots.count=i
    this.dots.instanceMatrix.needsUpdate=true
  }
  update(position,yaw,time){
    if(!this.product)return null
    if(!this.origin||this.route!==this.traffic.route||this.origin.distanceToSquared(position)>.55)this.plan(position)
    this.root.visible=!!this.path.length
    if(!this.root.visible)return null
    this.arrow.position.copy(this.point)
    this.arrow.position.y+=.46+(this.motion?.068*Math.sin(4*time):0)
    const dest=this.path.length<6?this.point:this.path[Math.min(7,this.path.length-1)]
    const dx=dest.x-position.x,dz=dest.z-position.z
    const angle=Math.atan2(dx,-dz)+yaw
    return {angle,distance:Math.round((this.path.length-1)/4)}
  }
}
