import * as T from 'three'
import {group,box,tube,face,flat,art,shadow} from './shapes.js'
import {fruit,product} from './packaging.js'
import {Shift} from './shift.js'
import {Clerk,clerks} from './clerk.js'
import {products,money} from '../systems/products.js'

const ink=0x233f45,light=0xeffdf1,silver=0x9ababe,accent=0xffb52d

// Static components are batched with the existing checkout fixture.
export function countertop(g) {
  // Rubber belt, cleats and edge rails.
  box(g,ink,-.74,1.09,.08,1.03,.046,.83,.018)
  for(let i=0;i<13;i++)box(g,0x45565c,-1.21+i*.078,1.114,.08,.011,.004,.80)
  for(const s of [-1,1]){
    box(g,silver,-.74,1.12,.08+s*.43,1.08,.082,.053,.018)
    box(g,0xf9da7a,-.74,1.162,.08+s*.43,1,.006,.016)
  }
  // Barcode window and upright reader.
  box(g,silver,-.035,1.098,.08,.393,.064,.7,.022)
  box(g,0x123444,-.035,1.13,.08,.32,.015,.52,.007)
  for(const dx of [-.067,0,.067])box(g,flat(0xff4b4c),dx-.035,1.14,.08,.012,.005,.396)
  box(g,ink,-.054,1.337,-.268,.338,.491,.127,.048)
  box(g,0x486369,-.054,1.40,-.195,.263,.239,.037,.018)
  box(g,flat(0xff5552),-.054,1.41,-.171,.19,.021,.013)
  // Drawer, key, receipt printer and monitor.
  box(g,0x326169,.479,1.165,-.28,.637,.179,.575,.042)
  box(g,ink,.479,1.157,.008,.557,.098,.02,.01)
  box(g,silver,.479,1.17,.021,.18,.032,.018,.006)
  box(g,ink,.459,1.435,-.32,.108,.38,.101,.012)
  box(g,ink,.459,1.679,-.32,.775,.487,.099,.045)
  box(g,0x164844,.459,1.68,-.266,.675,.376,.014)
  box(g,0x26ba9a,.459,1.461,-.267,.094,.012,.006)
  box(g,0x2d4b50,.68,1.31,-.107,.179,.148,.187,.026)
  box(g,light,.68,1.433,-.077,.128,.138,.01).rotation.x=.18
  for(let i=0;i<3;i++)box(g,0x98b0a9,.68,1.414+i*.025,-.073+i*.005,.082,.006,.01)
  // Angled payment terminal with keypad and a contactless reader.
  const terminal=group(g,.395,1.166,.35)
  terminal.rotation.x=-.34
  box(terminal,ink,0,0,0,.29,.105,.447,.034)
  box(terminal,flat(0x85edca),0,.055,-.091,.222,.014,.158,.007)
  for(let x=-1;x<=1;x++)for(let z=0;z<4;z++){
    const key=z<3?light:[0xfb6553,accent,0x27c78c][x+1]
    box(terminal,key,x*.073,.057,.037+z*.045,.057,.024,.031,.008)
  }
  box(terminal,0x101d28,0,0,.225,.183,.017,.009)
  // Kraft bag with an open top, handles, gussets and a printed logo.
  box(g,0xf3c279,.967,1.09,.121,.64,.044,.864,.02)
  for(const s of [-1,1]){
    box(g,0xe6a550,.971+s*.244,1.327,.111,.028,.444,.431,.013)
    box(g,0xffcc83,.971,1.327,.111+s*.222,.51,.444,.024,.012)
    const handle=group(g,.971,1.55,.111+s*.191)
    for(const x of [-.088,.088])box(handle,0xae6032,x,.073,0,.021,.156,.023,.01)
    box(handle,0xae6032,0,.15,0,.19,.023,.025,.011)
  }
  const logo=art('bag-logo',192,196,c=>{
    c.fillStyle='#ffcd84';c.fillRect(0,0,192,196)
    c.fillStyle='#168275';c.beginPath();c.arc(96,98,78,0,Math.PI*2);c.fill()
    c.fillStyle='#ffefc9';c.font='700 61px Fredoka';c.textAlign='center'
    c.fillText('Little',96,118,129)
  })
  face(g,logo,.971,1.326,.347,.299,.305)
  for(const s of [-1,1]){
    box(g,0x0a7467,0,.62,s*.601,2.42,.542,.024,.012)
    box(g,0xfbd45a,0,.862,s*.617,2.39,.048,.02,.009)
    for(let j=-8;j<=8;j++)box(g,0x158b79,j*.137,.558,s*.62,.079,.32,.019,.009)
  }
}

// Keep the overhead sign out of the close-up camera without changing the aisle view.
function laneSign(counter){
  const g=group(counter)
  const lane=counter.userData.checkout
  const paint=label=>art('pay'+lane+label,480,160,c=>{
    c.fillStyle='#178e7b';c.fillRect(0,0,480,160)
    c.fillStyle='white';c.font='900 83px "Noto Sans TC", sans-serif'
    c.textAlign='center';c.fillText('0'+lane+' 收銀台',240,89)
    c.font='900 43px "Noto Sans TC", sans-serif'
    c.fillStyle='#ffec93';c.fillText(label,240,142,458)
  })
  tube(g,0x178e7b,-1.115,1.91,-.471,.055,1.68)
  box(g,0x178e7b,-1.115,2.71,-.471,.99,.486,.116,.063)
  const active=paint(clerks[lane].name+' · 服務中')
  const idle=paint(lane===1?'店長專用':'等待排班')
  const panels=[-1,1].map(s=>face(g,active,-1.115,2.71,-.471+s*.06,.909,.382,s===1?0:Math.PI))
  g.markOpen=open=>{for(const panel of panels)panel.material=open?active:idle}
  return g
}

function monitor(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=288
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const material=new T.MeshBasicMaterial({map})
  return {material,write(title,amount){
    const c=canvas.getContext('2d')
    c.fillStyle='#10393b';c.fillRect(0,0,512,288)
    c.textAlign='center';c.fillStyle='#86e5c9';c.font='800 58px "Noto Sans TC",sans-serif'
    c.fillText(title,256,92,458)
    c.fillStyle='#ffec93';c.font='900 98px Nunito,sans-serif'
    c.fillText(amount,256,221,458)
    map.needsUpdate=true
  }}
}

class Conveyor {
  constructor(){
    this.moving=group(null)
    this.beam=box(this.moving,flat(0xff484e),-.035,1.28,.084,.014,.013,.48)
    this.item=group(this.moving)
    this.contact=shadow(this.moving,0,1.144,.082,.41,.39)
  }
  load(p){
    this.item.clear()
    this.item.visible=true
    if(p.type==='fruit')fruit(this.item,p,0,p.id==='melon'?.15:.117,0,0)
    else product(this.item,p,0,0,0)
    this.move(0)
  }
  move(t){
    this.progress=t
    const item=this.item
    const u=Math.max(0,(t-.5)*2)
    // Clear the terminal and bag rim, then drop vertically into the open bag.
    const lift=u?Math.sin(Math.PI*u)*.68:0
    const x=-.035+(t<.5?(t-.5)*2.01:Math.min(1,u*1.45)*1.006)
    item.position.set(x,1.142+lift,.083)
    item.rotation.set(0,Math.sin(t*Math.PI)*.39,-u*.2)
    this.beam.visible=t>.425&&t<.57
    this.beam.position.y=1.18+.23*Math.max(0,(t-.425)/.145)
    this.contact.position.x=x
    this.contact.visible=t<.63
  }
}

// Runtime objects mount after batching. They live on the selected physical counter.
export class RegisterView extends Conveyor {
  constructor(fixtures,model){
    super()
    if(model)this.shift=new Shift(model)
    this.camera=new T.PerspectiveCamera(44,1,.05,48)
    this.displays=new Map()
    for(const {node} of fixtures){
      if(!node.userData.checkout)continue
      const display=monitor()
      display.sign=laneSign(node)
      if(model)display.clerk=new Clerk(node,model)
      face(node,display.material,.459,1.68,-.257,.677,.376)
      display.write('歡迎光臨','Little')
      this.displays.set(node,display)
    }
    this.background=new Conveyor()
  }
  // Animate the other lane from the real customer's reserved SKU and quantity.
  staff(business,near,time){
    const task=business.service
    const belt=this.background
    for(const [counter,display] of this.displays){
      const clerk=display.clerk
      const lane=counter.userData.checkout
      clerk.root.visible=business.mode==='shopper'||business.mode==='manager'&&lane===2&&(business.working('clerk')||!!task)
      display.sign.markOpen(clerk.root.visible)
      if(!clerk.root.visible)continue
      const playerHere=this.counter===counter
      let scan=playerHere?this.progress:null
      if(task?.lane===lane&&!playerHere){
        const p=products[task.guest.id]
        const position=Math.max(0,(task.elapsed-.25)/1.3)
        const unit=Math.floor(position)
        if(this.task!==task||this.unit!==unit){
          this.task=task
          this.unit=unit
          this.read=false
          counter.add(belt.moving)
          if(unit<task.guest.qty){
            belt.load(p)
            display.write('商品掃描中',money(p.price*unit))
          }else{
            belt.moving.visible=false
            display.write('行動支付',money(p.price*task.guest.qty))
          }
        }
        if(unit<task.guest.qty){
          scan=position-unit
          belt.moving.visible=true
          belt.move(scan)
          if(!this.read&&scan>=.5){
            this.read=true
            display.write(p.name,money(p.price*(unit+1)))
          }
        }
      }else if(belt.moving.parent===counter){
        belt.moving.removeFromParent()
        if(!playerHere)display.write('歡迎光臨','Little')
      }
      clerk.animate(time,scan,near===counter&&!playerHere&&task?.lane!==lane,playerHere&&this.thanks)
    }
    if(!task)belt.moving.removeFromParent()
  }
  begin(counter,cashier=false) {
    this.thanks=false
    this.progress=null
    this.staffed=cashier
    if(cashier)counter.add(this.shift.root)
    this.counter=counter
    this.screen=this.displays.get(counter)
    this.screen.sign.visible=false
    this.screen.write('準備掃描',money(0))
    counter.add(this.moving)
    this.item.clear()
    this.beam.visible=this.contact.visible=false
    this.resize()
  }
  resize(){
    if(!this.counter)return
    const w=innerWidth,h=innerHeight
    const drawer=document.getElementById('posBox').getBoundingClientRect()
    const narrow=matchMedia('(max-width: 680px)').matches
    const width=narrow?w:Math.max(1,w-drawer.width-40)
    const height=narrow?h*.36:h
    const cam=this.camera
    const fov=2*Math.atan(Math.max(1.36,2.29*height/width)/3.25*h/height)
    cam.fov=T.MathUtils.radToDeg(fov)
    cam.aspect=w/h
    const target=this.counter.localToWorld(new T.Vector3(0,this.staffed?1.14:1.27,.034))
    cam.position.copy(this.counter.localToWorld(new T.Vector3(-.61,this.staffed?3.45:2.91,2.37)))
    cam.lookAt(target)
    cam.setViewOffset(w,h,(w-width)/2,(h-height)/2,w,h)
    cam.updateProjectionMatrix()
  }
  scanned(p,total) {this.screen.write(p.name,money(total))}
  finish(due){
    this.progress=null
    this.item.visible=this.beam.visible=this.contact.visible=false
    this.screen.write('應付金額',money(due))
  }
  paid(amount){ this.thanks=true;this.screen.write('付款成功',money(amount)) }
  end(){
    this.shift?.root.removeFromParent()
    this.staffed=false
    this.moving.removeFromParent()
    this.item.clear()
    this.screen.sign.visible=true
    this.screen.write('歡迎光臨','Little')
    this.counter=null
  }
}
