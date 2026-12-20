import * as T from 'three'
import { group, ball, box, tube } from '../world/shapes.js'

export function makeShopper() {
  const red=0xf44336, hair=0x49251f, skin=0xffbc87, yellow=0xffb518, cream=0xfff4d8
  const root=group(null,0,0,0,'Shopper')
  const torso=group(root,0,0,0,'Body')
  for (const side of [-1,1]) {
    const leg=group(torso,side*.115,.47,0,side<0?'LegL':'LegR')
    ball(leg,0x325282,0,-.078,0,.222,.266,.24,20)
    tube(leg,skin,0,-.21,0,.144,.14)
    tube(leg,cream,0,-.283,0,.158,.128)
    tube(leg,0xf24a39,0,-.242,0,.161,.021)
    box(leg,red,0,-.363,-.033,.208,.165,.302,.075)
    box(leg,cream,0,-.432,-.039,.218,.074,.318,.035)
    box(leg,cream,0,-.355,.116,.123,.04,.009,.004)
    for (const z of [-.11,-.045]) box(leg,cream,0,-.293,z,.145,.023,.033,.01)
    const arm=group(torso,side*.247,.825,0,side<0?'ArmL':'ArmR')
    arm.rotation.z=side*.21
    ball(arm,yellow,0,-.137,0,.215,.404,.247,20)
    tube(arm,0xf79717,0,-.284,0,.168,.072)
    ball(arm,skin,0,-.355,-.011,.158,.188,.173,20)
    ball(arm,skin,-side*.041,-.348,-.075,.085,.105,.092)
  }
  box(torso,0x335584,0,.477,0,.412,.19,.292,.076)
  box(torso,yellow,0,.684,0,.489,.468,.347,.148)
  box(torso,0xf59619,0,.505,0,.47,.077,.346,.038)
  ball(torso,yellow,0,.844,.08,.59,.254,.445,24)
  for(const side of [-1,1]){
    box(torso,0x117576,side*.187,.706,0,.069,.418,.371,.034)
    tube(torso,cream,side*.06,.786,-.18,.019,.108)
  }
  const bag=group(torso,0,.673,.219)
  box(bag,0x0b6566,0,.222,.015,.152,.119,.05,.025)
  box(bag,0x106463,0,0,0,.457,.471,.224,.087)
  box(bag,0x1cb9ac,0,0,.028,.438,.459,.235,.085)
  box(bag,0x087675,0,-.075,.14,.356,.208,.108,.05)
  box(bag,0x36cebc,0,-.083,.153,.348,.18,.114,.049)
  box(bag,0xffbd20,.122,-.031,.215,.03,.073,.025,.01)
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const r=i%2?.037:.066,a=i*Math.PI/5
    star[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  const patch=new T.Mesh(new T.ExtrudeGeometry(star,{depth:.006,bevelSize:.004,bevelThickness:.004,bevelSegments:2}),new T.MeshStandardMaterial({color:0xffdf54}))
  patch.position.set(0,.102,.148)
  bag.add(patch)
  const head=group(torso,0,1.22,0,'Head')
  ball(head,skin,0,0,-.038,.848,.749,.79,36)
  ball(head,hair,0,.095,.063,.894,.741,.822,36)
  for(let i=-4;i<=4;i++) {
    const a=i*.365
    ball(head,hair,.364*Math.sin(a),-.054+.038*Math.abs(a),.34*Math.cos(a)+.042,.213,.316+(i%2)*.045,.185,20)
  }
  for(const s of [-1,1]){
    ball(head,skin,s*.405,-.047,-.076,.155,.19,.125,20)
    ball(head,0xf49370,s*.446,-.046,-.122,.073,.104,.048)
    ball(head,hair,s*.367,.035,-.196,.14,.315,.153,20)
    ball(head,hair,s*.197,.198,-.324,.399,.216,.14,24).rotation.z=s*.23
    ball(head,0x321b1a,s*.168,-.039,-.392,.062,.109,.046,20)
    ball(head,0xffffff,s*.175,-.015,-.411,.019)
    ball(head,0xff8675,s*.252,-.101,-.34,.113,.052,.041).rotation.y=-s*.61
  }
  const smile=new T.Mesh(new T.TorusGeometry(.048,.009,6,16,Math.PI),new T.MeshStandardMaterial({color:hair}))
  smile.rotation.z=Math.PI
  smile.position.set(0,-.115,-.409)
  head.add(smile)
  const hat=group(head,0,.156,.019)
  hat.rotation.x=-.085
  ball(hat,0xbf2824,0,.008,-.29,1.025,.106,.746,36)
  ball(hat,red,0,.026,-.285,1.027,.11,.737,36)
  // A seamed crown, rolled band and adjustable strap.
  const crown=new T.Mesh(new T.SphereGeometry(1,48,20,0,2*Math.PI,0,Math.PI/2),new T.MeshStandardMaterial({color:red}))
  crown.scale.set(.512,.403,.51)
  crown.position.y=.041
  hat.add(crown)
  tube(hat,red,0,.024,0,1.025,.086,.999,48)
  tube(hat,0xd63129,0,-.012,0,1.028,.024,1,48)
  for (let i=0;i<6;i++){
    const a=i*Math.PI/3
    const pts=Array.from({length:15},(_,k)=>{
      const t=k*Math.PI/28
      return new T.Vector3(.512*Math.sin(a)*Math.sin(t),.04+.403*Math.cos(t),.51*Math.cos(a)*Math.sin(t))
    })
    hat.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),16,.004,5),new T.MeshStandardMaterial({color:0xd82c25})))
  }
  ball(hat,0xd12c25,0,.446,0,.103,.062,.103,20)
  ball(hat,hair,0,.008,.498,.321,.222,.047,24)
  box(hat,0xfb4934,0,-.003,.522,.343,.075,.031,.015)
  for(let i=-2;i<=2;i++) ball(hat,0x9f2623,i*.042,-.003,.539,.016,.016,.006)
  box(hat,0xffcc55,-.11,-.003,.542,.039,.084,.021,.009)
  ball(hat,cream,0,.186,-.469,.25,.235,.048,24).rotation.x=.45
  ball(hat,0xf83922,0,.176,-.501,.136,.123,.035)
  ball(hat,0x14985a,.029,.247,-.476,.088,.043,.036).rotation.z=.56
  return root
}
