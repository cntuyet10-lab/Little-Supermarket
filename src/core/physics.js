import RAPIER from '@dimforge/rapier3d-compat'

export class Physics {
  static async create(){
    await RAPIER.init()
    return new Physics()
  }
  constructor() {
    this.world=new RAPIER.World({x:0,y:0,z:0})
    this.controller=this.world.createCharacterController(.015)
    this.controller.setSlideEnabled(true)
    this.body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0,.87,5.55))
    this.shape=this.world.createCollider(RAPIER.ColliderDesc.capsule(.265,.59),this.body)
  }
  obstacle(x,z,w,d) {
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,2.8,d/2).setTranslation(x,2.8,z))
  }
  move(dx,dz) {
    const p=this.body.translation()
    this.controller.computeColliderMovement(this.shape,{x:dx,y:0,z:dz})
    const m=this.controller.computedMovement()
    this.body.setNextKinematicTranslation({x:p.x+m.x,y:.87,z:p.z+m.z})
    this.world.step()
    return this.body.translation()
  }
}
