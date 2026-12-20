import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const materials = new Map(), geometries = new Map()
function cached(bank, id, factory) {
  if (!bank.has(id)) bank.set(id, factory())
  return bank.get(id)
}
export function paint(color) {
  if (color?.isMaterial) return color
  return cached(materials, color, () => new T.MeshStandardMaterial({ color, roughness: .74 }))
}
export function flat(color) {
  return cached(materials, 'flat'+color, () => new T.MeshBasicMaterial({ color }))
}
export function group(parent, x=0,y=0,z=0, name='') {
  const g = new T.Group()
  g.position.set(x,y,z)
  g.name = name
  parent?.add(g)
  return g
}
function place(parent, geo, material, x,y,z,w,h,d) {
  const m = new T.Mesh(geo,paint(material))
  m.position.set(x,y,z)
  m.scale.set(w,h,d)
  m.castShadow = m.receiveShadow = !m.material.isMeshBasicMaterial
  parent.add(m)
  return m
}
const cube = new T.BoxGeometry()
export function box(p, c, x,y,z,w,h,d, r=0) {
  if (!r) return place(p,cube,c,x,y,z,w,h,d)
  const geo = cached(geometries,[w,h,d,r].join(), () => new RoundedBoxGeometry(w,h,d,1,r))
  return place(p,geo,c,x,y,z,1,1,1)
}
export function ball(p,c,x,y,z,w,h=w,d=w,n=12) {
  const geo = cached(geometries,'s'+n, () => new T.SphereGeometry(.5,n,Math.ceil(n*.67)))
  return place(p,geo,c,x,y,z,w,h,d)
}
export function tube(p,c,x,y,z,diam,h,top=1,n=16) {
  const geo = cached(geometries,'c'+top+','+n, () => new T.CylinderGeometry(.5*top,.5,1,n))
  return place(p,geo,c,x,y,z,diam,h,diam)
}
const plane = new T.PlaneGeometry()
export function face(p,c,x,y,z,w,h,rot=0) {
  const m = place(p,plane,c,x,y,z,w,h,1)
  m.rotation.y = rot
  return m
}
export function art(id,w,h,draw,alpha=false) {
  return cached(materials,'art'+id,()=>{
    const canvas = document.createElement('canvas')
    canvas.width=w
    canvas.height=h
    draw(canvas.getContext('2d'),w,h)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    return new T.MeshBasicMaterial({map,transparent:alpha,depthWrite:!alpha})
  })
}
export function shadow(p,x,y,z,w,d,strength=.44) {
  const mat=art('shadow'+strength,128,128,ctx=>{
    const f=ctx.createRadialGradient(64,64,0,64,64,64)
    f.addColorStop(0,'rgba(65,32,21,'+strength+')')
    f.addColorStop(.52,'rgba(78,37,18,'+(strength*.54)+')')
    f.addColorStop(1,'rgba(80,43,32,0)')
    ctx.fillStyle=f
    ctx.fillRect(0,0,128,128)
  },true)
  const o=face(p,mat,x,y,z,w,d)
  o.rotation.x=-Math.PI/2
  return o
}

// Batch by geometry and material while preserving handles for product displays.
export function batch(root) {
  root.updateWorldMatrix(true,true)
  const inv=root.matrixWorld.clone().invert()
  const batches=new Map()
  root.traverse(obj=>{
    if (!obj.isMesh) return
    const id=obj.geometry.id+':'+(obj.material.isMeshStandardMaterial&&!obj.material.map?'solid':obj.material.id)
    if (!batches.has(id)) batches.set(id,[])
    batches.get(id).push(obj)
  })
  root.clear()
  for (const objects of batches.values()) {
    const {geometry,material,castShadow,receiveShadow}=objects[0]
    const solid=material.isMeshStandardMaterial&&!material.map
    const mesh=new T.InstancedMesh(geometry,solid?paint(0xffffff):material,objects.length)
    objects.forEach((o,i)=>{
      const matrix=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)
      mesh.setMatrixAt(i,matrix)
      o.userData.parts?.push({mesh,index:i,matrix})
      if(solid) mesh.setColorAt(i,o.material.color)
    })
    mesh.castShadow=castShadow
    mesh.receiveShadow=receiveShadow
    root.add(mesh)
  }
  return root
}
