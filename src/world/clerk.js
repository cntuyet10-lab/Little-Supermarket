import {group,box,ball,shadow,batch} from './shapes.js'
import {fitFringe} from '../player/appearance.js'

export const clerks={
  1:{name:'小柚',cap:0x00a68e,trim:0x087c70,hair:0x522a20,shirt:0xffce52},
  2:{name:'阿栗',cap:0xf26152,trim:0xc63e36,hair:0x352030,shirt:0x63dac8}
}

// Mount in counter space so the clerk, belt and register always rotate together.
export class Clerk{
  constructor(counter,model){
    this.style=clerks[counter.userData.checkout]
    const {cap,trim,hair,shirt}=this.style
    const root=this.root=group(counter,-.675,0,-1.14)
    root.rotation.y=Math.PI+.15
    const rig=model.clone()
    rig.rotation.y=0
    rig.scale.setScalar(1.16)
    root.add(rig)
    shadow(root,0,.012,0,1.18,.83)
    this.head=rig.getObjectByName('Head')
    this.left=rig.getObjectByName('ArmL')
    this.right=rig.getObjectByName('ArmR')
    this.body=rig.getObjectByName('Body')
    const palette=new Map([[0x49251f,hair],[0xffb518,shirt],[0xf44336,cap],[0xbf2824,trim],
      [0xd63129,trim],[0xd82c25,trim],[0xd12c25,trim],[0x117576,trim]])
    rig.traverse(m=>{
      if(!m.isMesh)return
      m.material=m.material.clone()
      m.material.opacity=1
      m.material.transparent=false
      const color=m.material.color
      if(palette.has(color.getHex()))color.setHex(palette.get(color.getHex()))
    })
    fitFringe(this.head,true)
    const apron=group(this.body,0,.659,-.18)
    box(apron,trim,0,0,0,.428,.379,.052,.025)
    box(apron,0xfff2c4,.077,.069,-.035,.155,.079,.018,.008)
    for(const sign of [-1,1]){
      box(apron,trim,.153*sign,.166,.023,.061,.153,.053,.015)
      if(counter.userData.checkout===1)ball(this.head,hair,.409*sign,-.13,.114,.245,.322,.237,16)
    }
    box(apron,cap,0,-.09,-.03,.266,.113,.021,.009)
    // Keep the three animated joints independent of the static uniform.
    const moving=[this.head,this.left,this.right]
    for(const part of moving){part.removeFromParent();batch(part)}
    batch(this.body)
    this.body.add(...moving)
    root.visible=false
  }
  animate(time,scan,near,thanks){
    const swing=Math.sin(time*2.3)
    const reach=scan===null?0:Math.sin(Math.PI*scan)
    this.body.position.y=.021*swing
    this.head.rotation.x=.31+.032*swing-(thanks?.145*Math.abs(swing):.12*reach)
    this.head.rotation.y=scan===null?.09*swing:(scan-.5)*.52
    this.body.rotation.y=scan===null?0:(scan-.5)*.48
    this.left.rotation.x=1.14+.13*swing+reach*.94
    this.right.rotation.x=1.17-.09*swing+reach*.78
    this.right.rotation.z=near&&scan===null?2.36+.31*Math.sin(6*time):.27
    this.left.rotation.z=-.28-.34*reach
  }
}
