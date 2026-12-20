import {art, ball, box, tube, face, group, shadow} from './shapes.js'
import {money} from '../systems/products.js'

function oval(c,color,x,y,w,h,a=0) {
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,w,h,a,0,Math.PI*2)
  c.fill()
}
function text(c,s,x,y,size,color,width,font='Fredoka',weight=600) {
  c.fillStyle=color
  c.textAlign='center'
  c.textBaseline='middle'
  c.font=weight+' '+size+'px '+font+', "Noto Sans TC", sans-serif'
  c.fillText(s,x,y,width)
}
export function signArt(name,color,icon) {
  return art('sign'+name,768,216,c=>{
    c.fillStyle=color
    c.fillRect(0,0,768,216)
    c.strokeStyle='#ffffff60'
    c.lineWidth=4
    c.beginPath()
    c.roundRect(10,10,748,196,22)
    c.stroke()
    oval(c,'#fff9df',122,108,79,79)
    c.save()
    c.translate(122,108)
    c.rotate(-.18)
    if(icon==='apple'){
      oval(c,'#f44930',-17,8,35,41,-.24)
      oval(c,'#ff5737',17,8,35,41,.24)
      oval(c,'#724328',0,-32,5,16,-.22)
      oval(c,'#5cad36',19,-44,21,10,-.45)
      oval(c,'#ffffffaa',-29,-7,6,12,.5)
    }else if(icon==='chips'){
      c.fillStyle='#f3492c'
      c.fillRect(-42,-52,84,104)
      for(const y of [-50,41]){
        c.fillStyle='#f99d26'
        c.fillRect(-46,y,92,10)
      }
      oval(c,'#ffe047',0,0,32,24,-.43)
      text(c,'Chips',0,0,26,'#9e3017',64)
    }else if(icon==='ice'||icon==='juice'){
      c.fillStyle=icon==='ice'?'#9a62b7':'#f6a729'
      c.fillRect(-38,-24,76,74)
      oval(c,'#ffda9e',0,-26,38,30)
      if(icon==='ice')oval(c,'#fff8eb',-10,-39,23,22)
      else oval(c,'#51a440',15,-47,20,8,-.5)
    }else if(icon==='bread'){
      for(let i=-1;i<=1;i++) oval(c,'#e68323',i*29,Math.abs(i)*12,21,35,-i*.48)
      oval(c,'#ffb644',0,0,22,34)
    }else{
      c.fillStyle='#7bc7fc'
      c.fillRect(-35,-29,70,81)
      c.fillStyle='#297ac9'
      c.fillRect(-35,-45,70,18)
      c.fillRect(-31,-56,61,10)
      text(c,'Milk',0,10,29,'white',62)
    }
    c.restore()
    text(c,name,457,112,113,'#fffcef',471,'Fredoka',900)
  })
}
export function packArt(p) {
  return art('pack'+p.id,256,336,(c,w,h)=>{
    c.fillStyle=p.color
    c.fillRect(0,0,w,h)
    for(let i=0;i<32;i++) oval(c,'#ffffff32',(i*53)%w,(i*87)%h,4+i%6,4+i%6)
    c.fillStyle='#ffffff45'
    c.fillRect(0,9,w,5)
    c.fillRect(0,h-15,w,5)
    c.save()
    c.rotate(-.07)
    oval(c,'#fffcdd',121,105,117,57)
    text(c,p.label,121,106,76,p.id==='chips'?'#e44127':p.color,207)
    c.restore()
    if (['chips','puffs'].includes(p.id)) {
      for(let i=-1;i<=1;i++){
        oval(c,'#c46a20',130+50*i,233+i*3,42,57,i*.75-.3)
        oval(c,'#ffe16b',130+50*i,226+i*3,41,54,i*.75-.3)
        oval(c,'#fff5b3',122+50*i,212+i*3,27,31,i*.75-.3)
      }
    }else if (['coffee','rice','chocolate','cheese','noodles'].includes(p.id)){
      for(let i=0;i<14;i++){
        const x=68+i%5*29,y=186+Math.floor(i/5)*31
        if(p.id==='chocolate'||p.id==='cheese'){
          c.fillStyle=p.id==='cheese'?'#ffe683':'#4c201d'
          c.fillRect(x-12,y-12,25,25)
        } else oval(c,p.id==='coffee'?'#5c261c':p.id==='rice'?'#fffbe8':'#ffdf8a',x,y,11,17,i*.3)
      }
    }else if (p.type==='box'){
      oval(c,'#8c4029',132,228,65,65)
      oval(c,'#ffbe62',128,222,65,65)
      for(let i=0;i<9;i++) oval(c,'#8b4c2c',128+Math.cos(i*2.4)*i*6,222+Math.sin(i*2.4)*i*6,8,8)
    }else {
      oval(c,'#ffffff',128,332,207,124)
      oval(c,p.color,128,238,36,38)
      oval(c,'#39753e',147,197,21,11,-.5)
    }
    text(c,'LITTLE   ★   MARKET',128,306,16,p.type==='carton'?'#23525a':'#fff',180)
  })
}
const tags=new Map()
export function updateTags(){
  for(const [p,entry] of tags){
    if(entry.price===p.price)continue
    entry.draw(entry.tag.map.image.getContext('2d'))
    entry.tag.map.needsUpdate=true
    entry.price=p.price
  }
}
export function label(g,p,x,y,z,w=.43) {
  const draw=c=>{
    c.fillStyle='#fffef2'
    c.fillRect(0,0,320,112)
    c.fillStyle='#ffd24a'
    c.fillRect(0,0,320,13)
    text(c,p.name,79,61,37,'#40352e',136,'Fredoka',800)
    text(c,money(p.price),231,64,54,'#da3e24',139,'Nunito',900)
  }
  const tag=art('price'+p.id,320,112,draw)
  tags.set(p,{tag,draw,price:p.price})
  box(g,0xe9c794,x,y,z,w+.022,w*.35+.017,.024)
  face(g,tag,x,y,z+.014,w,w*.35)
}
export function fruit(g,p,x,y,z,i) {
  if(p.id==='banana'){
    for(let j=-1;j<=1;j++)ball(g,p.color,x+j*.036,y+.028*j,z,.076,.247,.076,9).rotation.z=-.8+j*.18
    ball(g,0x784927,x+.109,y+.091,z,.038,.052,.043,7)
    return
  }
  if(p.id==='greens'){
    ball(g,0xd6ef93,x,y-.044,z,.132,.155,.128,8)
    for(let j=-1;j<=1;j++)ball(g,j?p.color:0x31873a,x+.043*j,y+.046,z,.117,.216,.137,8).rotation.z=-j*.52
    return
  }
  const s=p.id==='melon'?.32:.226
  const seg=p.id==='melon'?12:9
  ball(g,p.color,x,y,z,s,s*.95,s,seg)
  if(p.id==='apple'||p.id==='greenApple'||p.id==='peach'){
    ball(g,p.color,x+.047,y+.046,z,.143,.14,.175,8)
    tube(g,0x683c1c,x,y+.116,z,.018,.069,1,5).rotation.z=.25
  }
  if(i%3!==1) ball(g,i%2?0x509d22:0x387931,x+.038,y+s*.52,z,.111,.035,.067,7).rotation.z=.5
}
export function product(g,p,x,y,z,back=false) {
  if(p.type==='eggs'){
    box(g,p.color,x,y+.06,z,.294,.12,.21,.023)
    for(let i=-1;i<=1;i++) for(const j of [-1,1])
      ball(g,0xffe9c9,x+i*.092,y+.139,z+j*.047,.088,.135,.086,8)
    return
  }
  if(p.type==='cup'){
    tube(g,p.color,x,y+.13,z,.209,.26,1.24)
    tube(g,0xfff5db,x,y+.277,z,.278,.044)
    if(!back)face(g,packArt(p),x,y+.135,z+.13,.176,.211)
    return
  }
  if (p.type==='loaf'){
    ball(g,p.color,x,y+.123,z,.29,.246,.381)
    for(let i=-1;i<=1;i++) ball(g,0xffde94,x+i*.065,y+.209-Math.abs(i)*.014,z,.023,.071,.205,8).rotation.y=.25
    return
  }
  if(p.type==='bottle'){
    tube(g,p.color,x,y+.143,z,.182,.27,1,10)
    tube(g,p.color,x,y+.302,z,.182,.066,.46,10)
    tube(g,0xfff6da,x,y+.355,z,.098,.055,1,10)
    if(!back) face(g,packArt(p),x,y+.138,z+.092,.152,.18)
  }else{
    const bag=p.type==='bag', milk=p.type==='carton'
    const w=bag?.302:milk?.214:.263,h=bag?.367:.384,d=milk?.216:p.type==='bar'?.08:.17
    if (bag) {
      box(g,p.color,x,y+.192,z,w,.354,d,.042)
      for(const offset of [.029,.36]) box(g,p.color,x,y+offset,z,w+.011,.053,d*.84)
    } else box(g,p.color,x,y+h/2,z,w,h,d)
    if(milk){
      box(g,0xfefbee,x,y+.401,z,.213,.036,.216)
      tube(g,0xfff5e8,x,y+.435,z,.084,.038)
    }
    if(!back)face(g,packArt(p),x,y+h/2+.005,z+d/2+.002,bag?w*.94:w,h*.975)
  }
}
export function poster(category) {
  const [name,tag,tint,accent]={
    bread:['每日烘焙','BAKERY','#ffbc59','#a24a21'],
    drinks:['冰涼飲品','DRINKS','#65d5e5','#126798'],
    pantry:['日常食品','PANTRY','#6ab992','#21694a'],
    snacks:['休閒零食','SNACKS','#fb8964','#a63432']
  }[category]
  return art('poster'+category,384,550,c=>{
    c.fillStyle=tint;c.fillRect(0,0,384,550)
    for(let i=0;i<40;i++)oval(c,'#ffffff48',(i*53)%384,(i*97)%550,7,7)
    oval(c,'#fff5d7',192,270,152,152)
    c.save()
    c.translate(192,265)
    c.rotate(-.21)
    if(category==='bread') {
      for(let i=-2;i<=2;i++)oval(c,'#ba521c',i*46,Math.abs(i)*19,40,85-i*i*11,-i*.42)
      for(let i=-2;i<=2;i++)oval(c,i%2?'#e78424':'#f8a735',i*46,Math.abs(i)*19-7,37,83-i*i*11,-i*.42)
      oval(c,'#ffde78',0,-57,17,9)
    }else{
      c.fillStyle=accent;c.fillRect(-69,-94,138,199)
      c.fillStyle=tint;c.fillRect(-68,-73,136,149)
      if(category==='drinks'){
        c.fillStyle=accent;c.fillRect(-47,-119,94,30)
        oval(c,'#ff8327',0,0,57,57)
        oval(c,'#58a53b',27,-54,32,13,-.61)
      }else oval(c,'#ffda4c',0,0,56,63)
    }
    for(const s of [-1,1]) oval(c,'#592922',s*23,2,6,10)
    c.beginPath();c.strokeStyle='#592922';c.lineWidth=5;c.arc(0,14,12,0,Math.PI);c.stroke()
    c.restore()
    text(c,name,192,71,69,accent,323,'Fredoka',900)
    text(c,tag,192,485,64,'#fffdf2',324)
  })
}
export function plant(parent,x,y,z,s=1) {
  const g=group(parent,x,y,z)
  g.scale.setScalar(s)
  shadow(g,0,.009,0,1,1)
  tube(g,0xf8c792,0,.254,0,.44,.51,1.31)
  tube(g,0xffe7ba,0,.47,0,.61,.115)
  tube(g,0x795032,0,.53,0,.53,.01)
  for(let i=0;i<13;i++){
    const branch=group(g,0,.48,0)
    branch.rotation.y=i*2.4
    const leaf=ball(branch,[0x31985e,0x80bf47,0x149069][i%3],.19,.33+(i%4)*.08,0,.285,.85,.128)
    leaf.rotation.z=-.85+(i%4)*.18
  }
}
