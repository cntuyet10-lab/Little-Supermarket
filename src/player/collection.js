import {group,box,ball,tube} from '../world/shapes.js'
import {dyes} from './styles.js'

const cream=0xfff8dc,coral=0xef4966,gold=0xffcc45,ink=0x382031

function flower(parent,x,y,z,size,tint){
  const pin=group(parent,x,y,z)
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5
    ball(pin,tint,Math.sin(a)*.61,Math.cos(a)*.61,0,.91,.91,.51)
  }
  ball(pin,gold,0,0,-.22,.83,.83,.5)
  pin.scale.setScalar(size)
}

export function salon(head){
  const hair=dyes[0]
  const pony=group(head),braids=group(head),cat=group(head),long=group(head)
  ball(pony,hair,0,.41,.25,.32,.32,.36,24)
  ball(pony,coral,0,.42,.345,.36,.206,.31,20)
  ball(pony,hair,0,.318,.495,.415,.632,.368,24).rotation.x=-.46
  ball(pony,hair,0,.061,.611,.32,.457,.266,22).rotation.x=-.22
  for(const side of [-1,1]){
    const s=side
    ball(pony,hair,s*.365,.012,-.218,.138,.373,.175,18).rotation.z=s*.19
    ball(pony,coral,s*.11,.456,.213,.261,.18,.135).rotation.z=s*.38
    ball(braids,hair,s*.385,.025,.053,.289,.434,.301,20)
    for(let i=0;i<5;i++){
      const width=.208-i*.014
      ball(braids,hair,s*(.446+.025*(i%2)),.008-i*.091,.03-i*.042,width,.196,width,18).rotation.z=s*(i%2?.52:-.52)
    }
    ball(braids,gold,s*.445,-.401,-.143,.149,.081,.126)
    ball(braids,hair,s*.431,-.47,-.158,.132,.165,.131)
    flower(braids,s*.385,.113,-.27,.083,cream)
    const ear=group(cat,s*.32,.389,.033)
    ear.rotation.z=-s*.35
    tube(ear,0x452b51,0,0,0,.336,.329,.145,24).scale.z=.67
    tube(ear,0xff98b0,0,-.025,-.04,.203,.21,.074,20).scale.z=.76
    ball(cat,hair,s*.402,-.022,-.04,.204,.411,.302,20)
    ball(long,hair,s*.413,-.12,-.047,.164,.621,.267,20)
    ball(long,hair,s*.389,-.355,.02,.197,.327,.264,18)
  }
  ball(pony,gold,0,.453,.158,.108)
  for(let i=-3;i<=3;i++){
    const a=i*.425
    ball(cat,hair,.33*Math.sin(a),.204+.024*Math.abs(i),-.334*Math.cos(a),.22,.24,.174,18)
    ball(long,hair,.387*Math.sin(a),-.144,.342*Math.cos(a)+.058,.239,.782,.236,20)
    const pin=group(long,.432*Math.sin(a),.252+.04*Math.cos(a),-.392*Math.cos(a))
    pin.rotation.y=-a
    flower(pin,0,0,0,.102,i%2?0xff94ae:cream)
  }
  return [pony,braids,cat,long]
}

export function tailoring(body){
  const navy=0x2357a5,pink=0xe45588,violet=0x48327e
  const sailor=group(body),bear=group(body),dress=group(body),night=group(body)
  for(const s of [-1,1]){
    box(sailor,navy,s*.087,.763,-.193,.097,.27,.037,.016).rotation.z=-s*.71
    box(sailor,coral,s*.037,.601,-.212,.064,.15,.035,.014).rotation.z=s*.34
    ball(bear,0x9f5124,s*.105,.757,-.202,.103,.102,.058,18)
    ball(bear,0xffd59d,s*.105,.756,-.223,.063,.065,.027)
    ball(bear,ink,s*.054,.675,-.244,.029)
    ball(dress,pink,s*.081,.58,-.207,.178,.122,.067).rotation.z=-s*.29
    box(night,0xbfa5ff,s*.13,.681,-.186,.09,.344,.052,.021).rotation.z=-s*.24
    box(night,gold,s*.109,.575,-.211,.091,.027,.026,.01).rotation.z=s*.48
  }
  ball(sailor,coral,0,.687,-.231,.099)
  for(const y of [.536,.585])box(sailor,navy,0,y,-.171,.411,.027,.027,.01)
  ball(bear,0xb96527,0,.661,-.19,.311,.246,.103,24)
  ball(bear,cream,0,.625,-.242,.139,.087,.037,20)
  ball(bear,ink,0,.645,-.265,.046,.033,.023)
  tube(dress,pink,0,.454,0,.664,.196,.686,40).scale.z=.652
  tube(dress,cream,0,.36,0,.674,.052,.94,40).scale.z=.66
  for(let i=-2;i<=2;i++)flower(dress,i*.116,.43,-.202+Math.abs(i)*.034,.037,cream)
  flower(dress,0,.58,-.25,.048,cream)
  box(night,violet,0,.68,-.164,.212,.41,.055,.024)
  box(night,gold,0,.68,-.203,.018,.407,.018)
  // The back of the jacket carries a pair of shooting stars above the pack pocket.
  for(const s of [-1,1]){
    const x=s*.128
    for(const angle of [0,Math.PI/2])box(night,gold,x,.749,.373,.025,.096,.022,.01).rotation.z=angle
  }
  return [sailor,bear,dress,night]
}
