import {group,box,ball,tube} from '../world/shapes.js'

export const outfits=[
  {name:'陽光',shirt:0xffb518,trim:0xf59619,pants:0x325282,shoes:0xf44336,bag:0x1cb9ac},
  {name:'牛仔',shirt:0x96e8ef,trim:0x4bd2ce,pants:0x2860a2,shoes:0x1775b8,bag:0xffa523},
  {name:'莓果',shirt:0xff8eac,trim:0xe3446c,pants:0xba3158,shoes:0xec4873,bag:0x9773d6},
  {name:'薄荷',shirt:0x34bf87,trim:0x15806e,pants:0x284c54,shoes:0x168778,bag:0xf66e44}
]
export const hairNames=['棒球帽','短捲髮','雙丸子','鮑伯頭']
export const dyes=[0x49251f,0x262233,0xc45828,0xeaa651,0x855497]
export const genders=['女生','男生','不指定']
export const defaultLook={gender:2,hair:0,dye:0,outfit:0}

function hairstyles(head) {
  const cap=head.children.find(c=>c.children.length>10)
  const waves=group(head),buns=group(head),bob=group(head)
  const brown=dyes[0]
  ball(buns,brown,0,.235,-.175,.806,.444,.444,28)
  for(let i=-3;i<=3;i++){
    const a=i*.41
    ball(waves,brown,Math.sin(a)*.363,.26+.045*Math.cos(i*3),-.308*Math.cos(a),.29,.29,.288,20)
    ball(bob,brown,Math.sin(a)*.418,-.135,.327*Math.cos(a)+.052,.22,.42,.29,20)
    ball(bob,brown,Math.sin(a)*.332,.189,-.346*Math.cos(a),.203,.247,.145,20)
  }
  for(const s of [-1,1]){
    ball(buns,0xff6962,s*.333,.297,.04,.292,.234,.294,20)
    ball(buns,brown,s*.403,.393,.067,.378,.356,.362,24)
    ball(buns,brown,s*.402,-.021,-.168,.118,.38,.169,18)
    ball(buns,0xffdd63,s*.364,.277,-.122,.078)
    ball(bob,brown,s*.402,-.028,-.119,.176,.533,.239,22)
  }
  for(let i=0;i<2;i++)box(bob,0xffdc62,.331,.19-i*.062,-.233,.134,.03,.049,.014).rotation.y=-.76
  return [cap,waves,buns,bob]
}

function details(body,head){
  const lashes=group(head),brows=group(head)
  const denim=group(body),berry=group(body),mint=group(body)
  const blue=outfits[1].pants
  box(denim,blue,0,.589,-.156,.376,.262,.096,.04)
  box(denim,0x4986cb,0,.577,-.211,.177,.094,.023,.011)
  tube(berry,0xe24771,0,.461,0,.601,.173,.75,40).scale.z=.477
  box(mint,0xfff7d9,0,.677,-.171,.026,.36,.018)
  for(const s of [-1,1]){
    box(lashes,0x321b1a,s*.204,-.01,-.401,.041,.015,.016,.006).rotation.z=s*.51
    box(brows,0x49251f,s*.169,.054,-.395,.097,.026,.023,.01).rotation.z=s*.12
    box(denim,blue,s*.139,.736,-.18,.067,.21,.043,.019).rotation.z=-s*.17
    ball(denim,0xffd453,s*.132,.68,-.21,.046)
    ball(berry,0xcf214e,s*.054,.751,-.202,.119,.109,.057).rotation.z=s*.45
    box(mint,0xfff7d9,s*.105,.606,-.175,.115,.027,.022,.008).rotation.z=-s*.71
  }
  ball(berry,0xffdf60,0,.756,-.236,.053)
  return {gender:[lashes,brows,null],outfit:[null,denim,berry,mint]}
}

// Tuck the two front locks under the brim on both the GLB and procedural head.
export function fitFringe(head,cap){
  for(const lock of head.children){
    if(lock.isMesh&&Math.abs(lock.position.y-.198)<.001){
      lock.position.z=cap?-.238:-.324
    }
  }
}

// Keep each actor's materials independent, including newly added meshes on the fallback rig.
export class Appearance {
  constructor(model,materials){
    const head=model.getObjectByName('Head'),body=model.getObjectByName('Body')
    this.head=head
    this.layers={hair:hairstyles(head),...details(body,head)}
    this.colors=[]
    model.traverse(m=>{
      if(!m.isMesh)return
      if(!materials?.has(m.material)){
        m.material=m.material.clone()
        materials?.add(m.material)
      }
      const color=m.material.color
      if(m.parent!==head||m.position.z>-.405||color.getHex()!==dyes[0])this.colors.push([color,color.getHex()])
    })
  }
  apply(look){
    fitFringe(this.head,look.hair===0)
    for(const [key,options] of Object.entries(this.layers)){
      options.forEach((node,i)=>{if(node)node.visible=look[key]===i})
    }
    const {shirt,trim,pants,shoes,bag}=outfits[look.outfit]
    const palette=new Map([[0x49251f,dyes[look.dye]]])
    if(look.outfit){
      for(const [part,colors] of [[shirt,[0xffb518]],[trim,[0xf59619,0xf79717]],
        [pants,[0x325282,0x335584]],[shoes,[0xf44336,0xf24a39,0xfb4934]],
        [bag,[0x1cb9ac,0x36cebc]]]){
        for(const key of colors)palette.set(key,part)
      }
    }
    for(const [color,original] of this.colors)color.setHex(palette.get(original)??original)
  }
}
