import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {axle,handleY,handleZ} from './trolley.js'
import {group,shadow} from '../world/shapes.js'

export class Player {
  constructor(scene,model,physics) {
    this.physics=physics
    this.node=group(scene,0,0,5.55)
    this.node.add(model)
    this.model=model
    this.materials=new Set()
    this.model.traverse(m=>{
      if(!m.isMesh)return
      m.castShadow=true
      // Isolate the avatar from shared fixture materials, including fallback geometry.
      m.material=m.material.clone()
      this.materials.add(m.material)
    })
    this.opacity=1
    this.parts=Object.fromEntries(['Body','Head','LegL','LegR','ArmL','ArmR'].map(key=>[key,model.getObjectByName(key)]))
    this.speed=new T.Vector3()
    this.phase=0
    this.reach=0
    shadow(this.node,0,.018,0,1.54,1.13,.54)
    shadow(this.node,0,.019,0,.86,.69,.49)
  }
  static async create(scene,physics){
    let model
    try {
      const embedded=import.meta.env.VITE_SHOPPER
      const asset=embedded?.startsWith('data:model/gltf-binary;base64,')?embedded:import.meta.env.BASE_URL+'shopper.glb'
      const gltf=await new GLTFLoader().loadAsync(asset)
      model=gltf.scene
      if(!['Head','Body','LegL','LegR','ArmL','ArmR'].every(name=>model.getObjectByName(name))) throw Error('Missing shopper rig')
    } catch {
      const {makeShopper}=await import('./model.js')
      model=makeShopper()
    }
    return new Player(scene,model,physics)
  }
  revealSelection(dt,camera,slot) {
    // Fade only when the eye-to-shelf segment passes through the shopper.
    let covered=false
    if(slot){
      const line=new T.Line3(camera.position,slot.center)
      const closest=new T.Vector3()
      for(const [height,radius] of [[1.4,.52],[.75,.32],[.34,.22]]){
        const center=this.node.position.clone().setY(height)
        line.closestPointToPoint(center,true,closest)
        if(closest.distanceTo(center)<radius)covered=true
      }
    }
    const desired=covered?.16:1
    if(this.opacity===desired)return
    this.opacity+=(desired-this.opacity)*(1-Math.exp(-dt*16))
    if(Math.abs(this.opacity-desired)<.012)this.opacity=desired
    for(const m of this.materials) {
      m.opacity=this.opacity
      if(m.transparent!==(this.opacity<1)){
        m.transparent=this.opacity<1
        m.needsUpdate=true
      }
    }
  }
  grip(){
    const {Body,ArmL,ArmR}=this.parts
    for(const [arm,side] of [[ArmL,-1],[ArmR,1]]){
      // Transform the grip into the animated torso frame, including walking bob.
      const goal=new T.Vector3(side*.205,handleY,handleZ-axle)
        .sub(Body.position).applyQuaternion(Body.quaternion.clone().invert()).sub(arm.position)
      arm.scale.y=Math.sqrt(goal.lengthSq()-.011**2)/.355
      const palm=new T.Vector3(0,-.355*arm.scale.y,-.011)
      arm.quaternion.setFromUnitVectors(palm.normalize(),goal.normalize())
    }
  }
  update(dt,keys,yaw,time,trolley,walking=false) {
    const input=new T.Vector3(Number(keys.has('KeyD'))-Number(keys.has('KeyA')),0,Number(keys.has('KeyS'))-Number(keys.has('KeyW')))
    input.normalize().applyAxisAngle(new T.Vector3(0,1,0),yaw).multiplyScalar(3.72)
    this.speed.lerp(input,1-Math.exp(-18*dt))
    if(input.lengthSq())this.heading=Math.atan2(-input.x,-input.z)
    if(walking)trolley.angle=this.heading??0
    const move=walking?{dx:this.speed.x*dt,dz:this.speed.z*dt}:trolley.drive(this.node.position,this.heading??0,this.speed.x*dt,this.speed.z*dt,dt)
    const p=this.physics.move(move.dx,move.dz)
    this.model.rotation.y=trolley.angle??0
    const pos=this.node.position
    const distance=Math.hypot(pos.x-p.x,pos.z-p.z)
    pos.set(p.x,0,p.z)
    const stride=Math.min(1,distance/Math.max(.0001,dt*3.5))
    this.phase+=distance*4.1
    const wave=Math.sin(this.phase)*stride, b=this.parts
    b.LegL.rotation.x=wave*.66
    b.LegR.rotation.x=-wave*.66
    b.Body.position.y=Math.abs(wave)*.065+Math.sin(time*3)*.006
    b.Body.rotation.z=wave*.026
    b.Head.rotation.y=Math.sin(time*1.48)*.047
    if(walking){
      for(const [arm,side] of [[b.ArmL,1],[b.ArmR,-1]]){
        arm.scale.y=1
        arm.rotation.set(-wave*.55*side,0,-side*.21)
      }
    }else this.grip()
    if(this.reach>0){
      b.ArmR.rotation.x+=Math.sin(this.reach*Math.PI)*.48
      this.reach=Math.max(0,this.reach-dt*3)
    }
    trolley.node.visible=!walking
    if(!walking)trolley.update(pos)
  }
}
