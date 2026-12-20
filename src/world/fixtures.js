import {group,box,ball,tube,face,shadow,flat,art} from './shapes.js'
import {plant,product,fruit,label,signArt,poster} from './packaging.js'
import {display,displayUnit} from './display.js'
import {products} from '../systems/products.js'

const cream=0xfff3d5, oak=0xe39953, dark=0x97532d, teal=0x188d82
function base(g,w,d,color) {
  shadow(g,0,.012,0,w*1.6,d*1.8,.64)
  box(g,0x63423a,0,.116,0,w-.115,.231,d-.114)
  box(g,color,0,.227,0,w,.18,d,.044)
}
export function produce(g,stock) {
  base(g,6,1.83,dark)
  box(g,oak,0,.455,0,5.97,.42,1.79)
  box(g,dark,0,.95,0,5.97,.94,.1)
  for(const side of [-1,1]){
    const f=group(g)
    f.rotation.y=side===1?0:Math.PI
    for(let j=0;j<3;j++){
      box(f,0xf1af66,0,.323+.109*j,.906,5.98,.096,.05)
    }
    for(let i=0;i<6;i++){
      const x=i-2.5,p=products[stock[side===1?i:5-i][side===1?0:1]]
      const slot=display(g,side,p,x,1.09,.965,0,.78)
      const count=p.id==='melon'?3:4
      for(let tier=0;tier<2;tier++){
        const y=.694+tier*.343,z=.68-tier*.432
        box(f,0x9c5a29,x,y,z,.99,.238,.452)
        box(f,0xfcb666,x,y+.077,z+.214,.98,.218,.06,.014)
        box(f,0xc8773e,x,y+.19,z+.216,.984,.039,.064)
        for(let j=0;j<count;j++) for(let k=0;k<2;k++)
          displayUnit(slot,f,()=>fruit(f,p,x+(j-(count-1)/2)*.91/count,y+.22+Math.sin(i+3*j+k)*.014,z+(k-.5)*.2,j+k+i))
        for(let j=0;j<count-1;j++)
          displayUnit(slot,f,()=>fruit(f,p,x+(j-(count-2)/2)*.89/count,y+.39,z+.019,j+i))
        for(let s of [-1,1])box(f,oak,x+s*.48,y+.109,z,.05,.323,.47)
      }
      label(f,p,x,.76,.932,.511)
    }
  }
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) box(g,oak,s*2.99,.393+i*.153,0,.075,.142,1.82)
    for(let i=0;i<3;i++) box(g,0xf8bc72,s*3.028,.68,(i-1)*.81,.048,.85,.1)
  }
}
export function rack(g,stock,{cold=false,wall=false}={}) {
  const w=stock.length, d=wall?.91:1.46, trim=cold?teal:0xf19942
  base(g,w,d,trim)
  box(g,cold?0x8bc8ca:0xe4bd8b,0,1.18,wall?-.392:0,w-.085,2,.088)
  for(const side of wall?[1]:[1,-1]){
    const f=group(g)
    f.rotation.y=side===1?0:Math.PI
    for(let row=0;row<4;row++){
      const y=.29+row*.502
      box(f,cream,0,y,d*.25,w,.078,d*.5)
      box(f,trim,0,y-.009,d*.5,w,.083,.039)
      box(f,0xffe8a5,0,y+.03,d*.5+.018,w,.019,.015)
      for(let col=0;col<w;col++){
        const x=col-(w-1)*.5
        const section=stock[side===1?col:w-1-col]
        const p=products[section[row%section.length]]
        const slot=display(g,side,p,x,y+.255,d/2+.066,row)
        const n=['carton','bottle'].includes(p.type)?4:3
        for(let i=0;i<n;i++){
          const px=x+(i-(n-1)/2)*.935/n
          displayUnit(slot,f,()=>product(f,p,px,y+.04,d*.5-(p.type==='loaf'?.204:.143)))
          if(row===3 && !wall && p.type!=='loaf') displayUnit(slot,f,()=>product(f,p,px,y+.04,d*.5-.433,true))
        }
        label(f,p,x,y,d*.5+.032,.345)
      }
    }
    if(cold) for(let i=0;i<=w;i++){
      const x=i-w*.5
      box(f,0xcbf5ef,x,1.23,.459,.047,2.08,.071)
      box(f,flat(0xe5ffff),x+.025,1.3,.433,.025,1.81,.04)
      if(i<w) box(f,0x527a77,x+.086,1.24,.52,.044,.56,.069,.017)
    }
  }
  for (const s of [-1,1]){
    box(g,cream,s*(w*.5-.022),1.212,0,.083,2.044,d,.033)
    const category=stock[0][0]==='toast'?'bread':stock[0][0]==='water'?'drinks':stock[0][0]==='rice'?'pantry':'snacks'
    face(g,poster(category),s*(w*.5+.024),1.243,0,d*.895,1.856,s*Math.PI/2)
  }
  box(g,cream,0,2.286,0,w+.054,.128,d+.039,.036)
  box(g,trim,0,2.363,0,w+.065,.046,d+.049,.016)
  if(cold) {
    box(g,teal,0,2.508,0,w+.055,.272,d,.044)
    box(g,flat(0xfff9d6),0,2.508,.464,w-.143,.113,.047,.016)
  }
}
export function till(g) {
  base(g,2.6,1.22,teal)
  box(g,teal,0,.608,0,2.57,.768,1.2,.061)
  box(g,cream,0,1,0,2.676,.144,1.293,.069)
  box(g,0x39454a,-.329,1.079,0,1.836,.035,.924)
  for(const s of [-1,1])box(g,0x80959b,-.329,1.115,s*.477,1.845,.075,.066)
  box(g,0x394550,.951,1.165,0,.582,.184,.717,.045)
  box(g,0x26313b,.95,1.425,0,.108,.353,.101)
  box(g,0x1f3640,.95,1.583,0,.756,.48,.117,.056)
  box(g,0x5ce2bf,.95,1.584,.064,.66,.387,.014)
  for(let i=0;i<3;i++) box(g,cream,.833,1.486+.094*i,.076,.28,.032,.018)
  tube(g,teal,-1.115,1.91,-.471,.055,1.68)
  box(g,teal,-1.115,2.71,-.471,.99,.486,.116,.063)
  const mat=art('pay',384,160,c=>{
    c.fillStyle='#178e7b';c.fillRect(0,0,384,160)
    c.fillStyle='white'; c.font='900 83px "Noto Sans TC", sans-serif'
    c.textAlign='center';c.fillText('收銀台',192,112)
  })
  for(const s of [-1,1])face(g,mat,-1.115,2.71,-.471+s*.06,.909,.382,s===1?0:Math.PI)
}
export function sign(p,x,y,z,name,color,icon,w=2.82,angle=0) {
  const g=group(p,x,y,z)
  g.rotation.y=angle
  const h=w*.28125
  for(const s of [-1,1])tube(g,0x936745,s*w*.34,(5.52-y)/2,0,.032,5.52-y)
  box(g,0xb56938,0,0,0,w+.148,h+.163,.159,.076)
  box(g,0xfffee4,0,0,0,w+.103,h+.113,.179,.069)
  for (const s of [-1,1])face(g,signArt(name,color,icon),0,0,s*.091,w,h,s===1?0:Math.PI)
}
export function installFixtures(store) {
  const {decor,fixture}=store
  const produceStock=[['apple','greens'],['orange','banana'],['greenApple','greens'],['lemon','banana'],['peach','greens'],['melon','banana']]
  const snackStock=[
    ['mint','puffs','oat','cocoa'],['berry','chips','cocoa','mint'],
    ['chips','berry','oat','puffs'],['chocolate','chips','cocoa','oat'],
    ['oat','mint','chips','berry'],['puffs','oat','berry','chips']
  ]
  const pantry=[['rice','oil'],['noodles','rice'],['oil','coffee'],['jam','chocolate'],['oat','cocoa'],['berry','mint']]
  const coldStock=[['milk','cheese'],['straw','plain'],['eggs','milk'],['milk','yogurt'],['cheese','eggs'],['plain','straw']]
  const freezer=[['ice'],['ice'],['ice'],['ice'],['ice'],['ice']]
  const drinks=['water','tea','juice','cola','water','soy'].map(id=>[id])
  const bakery=[['toast','jam'],['bread','toast'],['jam','bread'],['coffee','oat'],['bread','coffee'],['toast','bread']]
  const halfPi=Math.PI/2
  const sections=produceStock
  produce(fixture(-3.11,4.91,6,1.83,halfPi,sections,1.58),produceStock)
  rack(fixture(3.04,4.91,6,1.46,-halfPi,snackStock),snackStock)
  sign(decor,-3.24,3.04,2.44,'新鮮蔬果','#419b50','apple',2.52,.14)
  sign(decor,3.24,3.04,2.44,'休閒零食','#f47926','chips',2.52,-.14)
  for(const side of [-1,1]) {
    const x=side*3.06,rot=-side*halfPi
    const stock=side===1?drinks:bakery
    rack(fixture(x,-3.97,6,1.46,rot,stock),stock)
    for(const end of [-1,1]) plant(decor,x,2.4,-3.97+end*2.39,.67)
    for (const z of [4.86,-3.97]){
      const data=z>0?pantry:coldStock
      rack(fixture(side*9.49,z,6,.91,rot,data,2.65,true),data,{wall:true,cold:z<0})
      for(const k of [-1,1])plant(decor,side*9.5,z+k*2.6,2.652-(z>0?.25:0),.76)
    }
    const checkout=fixture(side*6.57,.42,2.6,1.22,side===1?Math.PI:0,[],1.84)
    checkout.userData.checkout=true
    till(checkout)
    for(const z of [8.95,-8.66]) plant(fixture(side*8.98,z,.8,.8,0,[],1.4),0,0,0,1.36)
  }
  for(let i=-1;i<=1;i++){
    const data=[drinks,coldStock,freezer][i+1]
    rack(fixture(i*6.21,-10.49,6,.91,0,data,2.65,true),data,{cold:true,wall:true})
  }
  sign(decor,6.21,3.38,-9.75,'冷凍甜點','#9063bd','ice',3.2)
  sign(decor,-6.21,3.38,-9.75,'清涼飲品','#398db7','juice',3.2)
  sign(decor,0,3.32,-9.75,'冷藏乳品','#159896','milk',3.45)
  for(const x of [-6.3,-3.65,3.65,6.3])plant(decor,x,2.65,-10.52,.82)
}
