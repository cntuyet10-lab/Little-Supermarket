import {group,shadow,box} from './shapes.js'

// Reuse the existing shopper rig without moving the shopper's Rapier body.
export class Shift {
  constructor(model){
    this.root=group(null)
    const actor=(x,z,yaw,customer)=>{
      const base=group(this.root,x,0,z)
      base.rotation.y=yaw
      const copy=model.clone()
      copy.traverse(m=>{
        if(!m.isMesh)return
        m.material=m.material.clone()
        m.material.opacity=1
        m.material.transparent=false
        if(customer){
          const color=m.material.color
          if(color.r>.69&&color.g<.14)color.setHex(0x4979d2)
          else if(color.g>.28&&color.b<.045)color.setHex(0x40bd98)
        }
      })
      base.add(copy)
      shadow(base,0,.015,0,1.18,.83)
      return copy
    }
    this.customer=actor(-.79,-1.15,Math.PI+.29,true)
    this.customer.getObjectByName('Head').rotation.x=.32
    this.clerk=actor(1.06,1.06,.84,false)
    const body=this.clerk.getObjectByName('Body')
    box(body,0x118975,0,.65,-.168,.388,.362,.048,.022)
    box(body,0xfff6dd,.078,.735,-.196,.127,.072,.016,.007)
  }
  update(time,scan){
    this.customer.getObjectByName('Head').rotation.y=.14*Math.sin(time*1.5)
    this.clerk.getObjectByName('Head').rotation.x=-.12-.08*Math.sin(time*2)
    this.clerk.getObjectByName('ArmL').rotation.x=.83+scan*.57
    this.clerk.getObjectByName('ArmR').rotation.x=1.12-scan*.22
  }
}
