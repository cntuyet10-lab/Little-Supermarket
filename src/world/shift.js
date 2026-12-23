import {fitFringe} from '../player/appearance.js'
import {TorusGeometry,ConeGeometry,Mesh} from 'three'
import {guests} from '../systems/cashier.js'
import {group,shadow,box,ball,paint} from './shapes.js'

export function wardrobe(head){
  const styles={}
  for(const {look:key} of guests){
    const g=styles[key]=group(head)
    g.visible=false
  }
  const ring=new TorusGeometry(.119,.014,8,32)
  const band=new Mesh(new TorusGeometry(.461,.043,8,32,Math.PI),paint(0x423361))
  band.position.y=.01
  styles.phones.add(band)
  box(styles.sprout,0x357347,0,.66,0,.036,.23,.038,.013)
  ball(styles.bow,0xffbe34,0,.44,-.34,.151,.157,.113)
  for(const side of [-1,1]){
    ball(styles.sprout,side===1?0x51c946:0x8ad12e,.11*side,.755,0,.284,.133,.121,16).rotation.z=side*.55
    ball(styles.bow,0xf3496b,.146*side,.46,-.318,.24,.263,.13,16).rotation.z=side*.32
    const tip=new Mesh(new ConeGeometry(.17,.31,4),paint(0xff8624))
    tip.position.set(.315*side,.54,.012)
    tip.rotation.z=-side*.32
    styles.cat.add(tip)
    ball(styles.cat,0xffc4b5,.319*side,.538,-.087,.113,.126,.048,14)
    ball(styles.phones,0xa275f3,.442*side,.003,-.043,.189,.307,.304,16)
    ball(styles.phones,0xffd73c,.512*side,.003,-.043,.086,.18,.181,12)
    const ear=group(styles.rabbit,side*.175,.502,.04)
    ear.rotation.z=-side*.19
    ball(ear,0xfff5ee,0,.108,0,.177,.445,.126,18)
    ball(ear,0xff94aa,0,.117,-.043,.089,.31,.066,16)
    ball(styles.rabbit,0x87402c,side*.407,-.097,.13,.221,.38,.203,16)
    const glass=new Mesh(ring,paint(0x263548))
    glass.position.set(side*.17,-.035,-.432)
    styles.glasses.add(glass)
    ball(styles.glasses,0x2e1f21,side*.288,.29,-.011,.307,.31,.38,18)
    for(const key of ['bear','panda']){
      const panda=key==='panda'
      const outer=panda?0x30253b:0xb26737
      ball(styles[key],outer,side*.336,.48,.05,.294,.291,.177,20)
      ball(styles[key],panda?0x635b6d:0xffc993,side*.336,.48,-.016,.178,.175,.062,18)
      if(panda)ball(styles[key],outer,side*.17,.315,-.418,.171,.216,.073,16).rotation.z=side*.4
    }
    ball(styles.flower,0x482531,side*.392,.186,.061,.342,.344,.337,18)
  }
  box(styles.glasses,0x263548,0,-.02,-.433,.098,.025,.024)
  for(let i=-2;i<=2;i++)ball(styles.glasses,0x2e1f21,i*.114,.37,-.173,.25,.246,.221,16)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    ball(styles.flower,0xffe99b,.31+Math.cos(a)*.104,.258+Math.sin(a)*.104,-.268,.133,.135,.093,16)
  }
  ball(styles.flower,0xff8c24,.31,.258,-.318,.139,.139,.098,16)
  ball(styles.panda,0x332638,0,.254,-.481,.087,.058,.049,12)
  return styles
}

// Reuse the existing shopper rig without moving the shopper's Rapier body.
export class Shift {
  constructor(model){
    this.root=group(null)
    this.fabrics=[]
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
          const part=({'49251f':'hair',ffb518:'shirt',f79717:'shirt',f59619:'shirt',
            f44336:'color',bf2824:'color',d63129:'color',d82c25:'color',d12c25:'color'})[color.getHexString()]
          if(part)this.fabrics.push({color,part})
        }
      })
      base.add(copy)
      shadow(base,0,.015,0,1.18,.83)
      return copy
    }
    this.customer=actor(-.79,-1.15,Math.PI+.29,true)
    this.head=this.customer.getObjectByName('Head')
    this.head.rotation.x=.32
    this.cap=this.head.children.find(child=>child.children.length>10)
    fitFringe(this.head,true)
    this.styles=wardrobe(this.head)
    this.clerk=actor(1.06,1.06,.84,false)
    const body=this.clerk.getObjectByName('Body')
    box(body,0x118975,0,.65,-.168,.388,.362,.048,.022)
    box(body,0xfff6dd,.078,.735,-.196,.127,.072,.016,.007)
  }
  dress(guest){
    for(const {color,part} of this.fabrics)color.setHex(guest[part])
    if(this.cap)this.cap.visible=!['glasses','flower','phones'].includes(guest.look)
    fitFringe(this.head,this.cap?.visible)
    for(const [key,group] of Object.entries(this.styles))group.visible=key===guest.look
    this.arrival=null
  }
  update(time,scan){
    this.arrival??=time
    const entering=Math.max(0,1-(time-this.arrival)/.55)
    this.customer.position.z=-.43*entering**2
    this.customer.position.y=.037*entering*Math.abs(Math.sin(entering*9))
    this.head.rotation.y=.14*Math.sin(time*1.5)
    this.clerk.getObjectByName('Head').rotation.x=-.12-.08*Math.sin(time*2)
    this.clerk.getObjectByName('ArmL').rotation.x=.83+scan*.57
    this.clerk.getObjectByName('ArmR').rotation.x=1.12-scan*.22
  }
}
