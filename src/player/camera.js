import * as T from 'three'

function obstacle(ray,fixture,hit){
  const f=fixture.footprint
  if(!f)return ray.intersectBox(fixture.bounds,hit)
  const local=ray.clone().applyMatrix4(f.inverse)
  if(!local.intersectBox(f.box,hit))return null
  return hit.applyMatrix4(fixture.node.matrixWorld)
}
export class FollowCamera {
  constructor() {
    this.camera=new T.PerspectiveCamera(51,1,.055,75)
    this.yaw=this.targetYaw=0
    this.pitch=this.targetPitch=.295
    this.focus=new T.Vector3(0,1.62,5.55)
    this.sensitivity=1
  }
  rotate(dx,dy) {
    this.targetYaw-=dx*.006*this.sensitivity
    this.targetPitch=T.MathUtils.clamp(this.targetPitch+dy*.004*this.sensitivity,.068,.72)
  }
  resize(w,h){
    this.camera.aspect=w/h
    this.camera.fov=54+Math.max(0,1.48-w/h)*16
    this.camera.updateProjectionMatrix()
  }
  update(dt,position,fixtures) {
    const blend=1-Math.exp(-17*dt)
    this.yaw+=(this.targetYaw-this.yaw)*blend
    this.pitch+=(this.targetPitch-this.pitch)*blend
    this.focus.lerp(position.clone().setY(1.62),blend)
    const dir=new T.Vector3(Math.sin(this.yaw),0,Math.cos(this.yaw))
    let distance=4.48*Math.cos(this.pitch)
    for(const [axis,limit] of [['x',9.7],['z',10.6]]){
      if(Math.abs(dir[axis])>.001) distance=Math.min(distance,(Math.sign(dir[axis])*limit-this.focus[axis])/dir[axis])
    }
    // Move above the avatar when backed against a fixture instead of removing the shelf.
    const origin=position.clone().setY(1)
    const ray=new T.Ray(origin,dir)
    const hit=new T.Vector3()
    for(const f of fixtures){
      if(obstacle(ray,f,hit)) distance=Math.min(distance,origin.distanceTo(hit))
    }
    distance=Math.max(.09,distance)
    this.radius??=distance
    this.radius+=(distance-this.radius)*(1-Math.exp(-dt*(distance<this.radius?19:6)))
    const radius=Math.min(distance+.42,this.radius)
    const close=T.MathUtils.smoothstep(4.32-radius,0,3.95)
    const eye=this.camera.position
    eye.copy(this.focus).addScaledVector(dir,radius)
    eye.y=Math.min(4.86,1.62+4.48*Math.sin(this.pitch)+1.63*close)
    const aim=this.focus.clone().addScaledVector(dir,-.56*close)
    aim.y-=.74*close
    // An over-the-shoulder sight line keeps the basket visible while pushing.
    const side=new T.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw))
    const shoulder=new T.Ray(eye,side)
    let offset=.95*(1-close)
    for(const f of fixtures){
      if(obstacle(shoulder,f,hit))offset=Math.min(offset,Math.max(0,hit.distanceTo(eye)-.12))
    }
    eye.addScaledVector(side,offset)
    eye.x=T.MathUtils.clamp(eye.x,-9.63,9.63)
    eye.z=T.MathUtils.clamp(eye.z,-10.55,10.55)
    aim.y-=.39*(1-close)
    this.camera.lookAt(aim)
    // In the overhead view, clip suspended signs above the shopper's head.
    this.camera.near=Math.max(1.15,(eye.y-2.12)*close)
    this.camera.updateProjectionMatrix()
  }
}
