import * as T from 'three'

const hidden=new T.Matrix4().makeScale(0,0,0)

// Keep instance handles during batching so that stock changes need no scene rebuild.
export function displayUnit(slot,parent,draw){
  const start=parent.children.length
  draw()
  const parts=[]
  for(let i=start;i<parent.children.length;i++){
    parent.children[i].traverse(o=>{if(o.isMesh)o.userData.parts=parts})
  }
  slot.units.push({
    visible:true,
    show(visible) {
      if (visible===this.visible) return
      this.visible=visible
      for(const {mesh,index,matrix} of parts) {
        mesh.setMatrixAt(index,visible?matrix:hidden)
        mesh.instanceMatrix.needsUpdate=true
      }
    }
  })
}

export function display(root,side,product,x,y,z,row,height=.46) {
  root.updateWorldMatrix(true,false)
  const local=new T.Vector3(x*side,y,z*side)
  const center=root.localToWorld(local)
  const normal=new T.Vector3(0,0,side).transformDirection(root.matrixWorld)
  const slot={product,center,normal,row,units:[],height}
  const slots=root.userData.slots
  const first=slots.find(s=>s.normal.dot(normal)>.99 && Math.abs(center.x-s.center.x)<.01 && Math.abs(center.z-s.center.z)<.01)
  slot.stack=first?.stack??[]
  slot.stack.push(slot)
  slots.push(slot)
  return slot
}

export class Selection {
  constructor(scene) {
    const g=this.group=new T.Group()
    const material=new T.MeshBasicMaterial({color:0xffda39,transparent:true,opacity:.14,depthWrite:false})
    const glow=new T.Mesh(new T.BoxGeometry(.98,1,.34),material)
    glow.position.z=-.14
    g.add(glow)
    const wire=new T.LineSegments(new T.EdgesGeometry(glow.geometry),new T.LineBasicMaterial({color:0xfff35a}))
    wire.position.copy(glow.position)
    g.add(wire)
    const gold=new T.MeshBasicMaterial({color:0xffcb1a})
    for(const s of [-1,1]){
      const bar=new T.Mesh(new T.BoxGeometry(1,.042,.045),gold)
      bar.position.set(0,s*.49,.037)
      g.add(bar)
      const rail=new T.Mesh(new T.BoxGeometry(.021,1,.045),gold)
      rail.position.set(s*.488,0,.037)
      g.add(rail)
    }
    // A shelf-top pointer stays visible even when the shopper is directly in front.
    const pin=this.pin=new T.Group()
    const tip=new T.Mesh(new T.ConeGeometry(.148,.215,4),gold)
    tip.rotation.z=Math.PI
    const trim=new T.Mesh(new T.ConeGeometry(.175,.254,4),new T.MeshBasicMaterial({color:0x79461f,side:T.BackSide}))
    trim.rotation.z=Math.PI
    pin.add(trim,tip)
    g.add(pin)
    this.material=material
    g.visible=false
    scene.add(g)
  }
  update(slot,time,empty) {
    const g=this.group
    g.visible=!!slot
    if(!slot)return
    g.position.copy(slot.center)
    g.rotation.y=Math.atan2(slot.normal.x,slot.normal.z)
    g.scale.y=slot.height
    this.pin.scale.y=1/slot.height
    const offset=slot.product.type==='fruit'?1.74:2.57
    this.pin.position.set(0,(offset+.047*Math.sin(time*4)-slot.center.y)/slot.height,.085)
    this.pin.rotation.y=time*1.5
    this.material.color.setHex(empty?0xff6145:0xffed53)
    this.material.opacity=.16+.055*Math.sin(time*5)
  }
}
