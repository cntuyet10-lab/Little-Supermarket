import {Vector3} from 'three'

// Use the actual shelf fronts, not the back or the solid end panels.
// Rank the reachable columns by their alignment with the shopper's look direction.
export class Interaction {
  constructor(fixtures) {
    this.fixtures=fixtures
    this.options=[]
    this.index=0
  }
  update(position,yaw,pitch=.208) {
    const look=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
    let best=Infinity, column=null
    for(const f of this.fixtures){
      if(!f.node.visible)continue
      const local=f.node.worldToLocal(position.clone())
      const dx=Math.max(0,Math.abs(local.x)-f.width*.5)
      const dz=Math.max(0,Math.abs(local.z)-f.depth*.5)
      const distance=Math.hypot(dx,dz)
      if(distance>1.45)continue
      if(f.node.userData.checkout){
        if(distance<best) {best=distance;column=f.node}
        continue
      }
      if(dx>.12 || dz===0)continue
      for(const slot of f.slots){
        if(slot.row!==0)continue
        const to=slot.center.clone().sub(position).setY(0)
        if(to.dot(slot.normal)>=0 || to.length()>1.55)continue
        const alignment=to.clone().normalize().dot(look)
        if(alignment<.38 || look.dot(slot.normal)>-.18)continue
        const tracked=this.preferred&&slot.stack.some(s=>s.product===this.preferred)
        const score=to.length()+1.05*(1-alignment)-(tracked?.85:0)
        if(score<best) {best=score;column=slot}
      }
    }
    const row=Math.max(0,Math.min(3,Math.round(3.15-pitch*5)))
    if(this.target!==column || this.row!==row) {
      this.target=column
      this.row=row
      this.options=[]
      this.index=0
      if(!column||this.atTill)return
      // Collapse duplicate SKUs, preferring the row closest to the camera tilt.
      const sorted=[...column.stack].sort((a,b)=>Math.abs(a.row-row)-Math.abs(b.row-row))
      for(const slot of sorted) if(!this.options.some(s=>s.product===slot.product)) this.options.push(slot)
      this.index=Math.max(0,this.options.findIndex(slot=>slot.product===this.preferred))
    }
  }
  cycle(delta) {
    const n=this.options.length
    if(n) this.index=(this.index+delta+n)%n
  }
  get counter() {return this.target?.userData?.checkout?this.target:null}
  get selected() {return this.options[this.index]}
  get product() {return this.selected?.product}
  get atTill() {return !!this.counter}
}
