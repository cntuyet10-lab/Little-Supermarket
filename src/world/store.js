import * as T from 'three'
import {box,group,ball,tube,art,face,flat,batch} from './shapes.js'
import {installFixtures} from './fixtures.js'
import {plant} from './packaging.js'

function room(g,sky) {
  const tile=art('floor',512,512,c=>{
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
      c.fillStyle=i===j?'#ffefd3':'#f4d7b3'
      c.fillRect(i*256,j*256,256,256)
      c.strokeStyle='#c8a78166'
      c.lineWidth=2
      c.strokeRect(i*256,j*256,256,256)
      c.strokeStyle='#fff4dc'
      c.strokeRect(i*256+2,j*256+2,252,252)
    }
  }).map
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.repeat.set(10,11)
  const floor=new T.Mesh(new T.PlaneGeometry(20.2,22.2),new T.MeshStandardMaterial({map:tile}))
  floor.rotation.x=-Math.PI/2
  floor.receiveShadow=true
  g.add(floor)
  box(g,0xffe7bd,0,5.62,0,20.4,.19,22.4)
  for(const s of [-1,1]){
    box(g,0xffebba,10.1*s,2.76,0,.2,5.52,22.2)
    box(g,0xffe9bd,0,2.76,11.1*s,20,5.52,.2)
    box(g,0x78cfb2,s*9.972,1.55,0,.067,3.1,22)
    box(g,0x7ccfac,0,1.55,s*10.968,20,3.1,.073)
    box(g,0xe69853,0,4.51,s*10.941,20,.225,.169)
    box(g,0xe69853,s*9.93,4.51,0,.163,.225,22)
    for(const z of [-6,6]){
      face(g,sky,s*9.9,3.76,z,7.6,1.306,-s*Math.PI/2)
      for(let i=-4;i<=4;i++)box(g,0xffffe8,s*9.873,3.76,z+i*.95,.123,1.42,.075)
    }
    for(const z of [-8.59,.51,8.55]){
      box(g,0xf8c880,9.8*s,2.74,z,.414,5.48,.46)
    }
  }
  for(let i=-10;i<=10;i+=2) box(g,0xf3d5ac,i,5.48,0,.046,.061,22)
  for(let i=-10;i<=10;i+=2) box(g,0xf3d5ac,0,5.48,i,20,.069,.047)
  for(let x=-8;x<=8;x+=4)for(let z=-8;z<=8;z+=4){
    box(g,0xbda98a,x,5.396,z,2.83,.119,.56,.055)
    box(g,flat(0xfffff2),x,5.334,z,2.7,.057,.458,.025)
  }
  for(const x of [-6.5,-1.56,1.56,6.5])for(const z of [-8.7,-.36,8.9]){
    tube(g,0x694e36,x,4.91,z,.024,1.27)
    tube(g,0xffb735,x,4.218,z,.646,.312,.318,24)
    tube(g,0xf79725,x,4.071,z,.681,.089,1,24)
    ball(g,flat(0xfffee3),x,4.016,z,.399,.163,.399)
  }
  // The striped awning runs above the refrigerated wall.
  for(let i=0;i<40;i++) {
    const x=-9.75+i*.5,c=i%2?0xfffae6:0xf55e44
    box(g,c,x,4.38,-10.42,.504,.12,1.22).rotation.x=.32
    box(g,c,x,4.105,-9.86,.502,.255,.114)
    ball(g,c,x,3.988,-9.86,.502,.27,.113)
  }
  face(g,sky,0,2.28,10.88,18.92,4.38,Math.PI)
  for(let i=-5;i<=5;i++){
    const x=i*1.72
    box(g,0x288a89,x+.857,2.28,10.822,.097,4.48,.112)
    box(g,0xf2fff3,x,1.41,10.814,1.72,.146,.071)
    box(g,0x348f88,x,3.23,10.814,1.72,.116,.071)
    box(g,0x98d979,x,.547,10.854,1.64,1.078,.02)
    for(let j=0;j<5;j++)ball(g,j%2?0x5bbc74:0x7aca74,x-.632+j*.321,.89,10.832,.41,.7+Math.cos(i*j)*.43,.049)
  }
  for(const x of [-3.83,3.83])plant(g,x,0,10.23,1.42)
}
export function buildStore(scene,physics,sky=flat(0xb2eaff)) {
  const decor=group(scene)
  const shell=group(scene)
  room(shell,sky)
  batch(shell).children.forEach(m=>{ m.castShadow=false })
  const fixtures=[]
  function fixture(x,z,width,depth,angle,sections,height=2.39,oneSided=false) {
    const node=group(scene,x,0,z)
    node.rotation.y=angle
    const across=Math.abs(Math.sin(angle))>.5
    const w=across?depth:width,d=across?width:depth
    const bounds=new T.Box3(new T.Vector3(x-w/2-.12,0,z-d/2-.12),new T.Vector3(x+w/2+.12,height+.14,z+d/2+.12))
    const collider=physics.obstacle(x,z,w,d)
    const slots=node.userData.slots=[]
    fixtures.push({node,collider,width,depth,sections,bounds,oneSided,slots})
    return node
  }
  installFixtures({decor,fixture})
  for(const s of [-1,1]){
    physics.obstacle(10.11*s,0,.3,22)
    physics.obstacle(0,10.93*s,20,.38)
    physics.obstacle(3.83*s,10.23,.86,.86)
  }
  // Signs and shelf-top plants use their original world pose as local offsets.
  scene.updateMatrixWorld(true)
  for(const child of [...decor.children]){
    const nearest=fixtures.filter(f=>f.slots.length).sort((a,b)=>{
      const distance=f=>Math.hypot(child.position.x-f.node.position.x,child.position.z-f.node.position.z)
      return distance(a)-distance(b)
    })[0]
    nearest.node.attach(child)
  }
  batch(decor)
  fixtures.forEach(({node})=>batch(node))
  return fixtures
}
