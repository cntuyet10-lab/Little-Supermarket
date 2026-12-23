import {Manager} from '../ui/manager.js'
import {Kitchen} from '../ui/kitchen.js'
import {Cloud} from '../ui/cloud.js'
import {Layout} from '../world/layout.js'
import {Designer} from '../ui/designer.js'
import {Business} from '../systems/business.js'
import {snapshot,restore,SaveSlot} from '../systems/save.js'
import {Welcome} from '../ui/welcome.js'
import {Office} from '../ui/office.js'
import {Traffic} from '../world/traffic.js'
import {ListView} from '../ui/list-view.js'
import {updateTags} from '../world/packaging.js'
import {clearAt} from '../player/trolley.js'

export function session({hud,clock,scene,player,camera,trolley,register,fixtures}){
  const slot=new SaveSlot()
  const layout=new Layout(fixtures,player.physics)
  hud.cloud=new Cloud(hud,slot,layout)
  const walking=[player.node.position],pushing=[...walking,trolley.node.position]
  const traffic=new Traffic(scene,player.model,fixtures,pushing)
  const business=hud.business=new Business(hud.cart,hud.checkout.pos,clock,msg=>hud.toast(msg))
  business.onDeparture=task=>traffic.depart(task)
  hud.list=new ListView(hud,traffic,scene)
  hud.office=new Office(hud,business)
  hud.manager=new Manager(hud)
  hud.kitchen=new Kitchen(hud)
  business.onBreak=()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const target=hud.checkout.open?document.getElementById('pos'):document.body
    for(let i=0;i<10;i++){
      const chip=document.createElement('i')
      chip.className='breakChip'
      target.append(chip)
      const angle=i*Math.PI/5
      chip.animate([{transform:'translate(0,0)'},{transform:'translate('+Math.cos(angle)*75+'px,'+Math.sin(angle)*54+'px) rotate(160deg)',opacity:0}],
        {duration:570,easing:'ease-out'}).onfinish=()=>chip.remove()
    }
  }
  const status=document.getElementById('saveStatus')
  const badge=document.getElementById('queueBadge')
  let active=false,replace=false,timer=0,warning=''
  hud.sync=()=>{
    business.openShopping()
    updateTags()
    traffic.sync(business.s)
    hud.forecast.update()
    badge.textContent=business.s.jam||business.s.misplaced||business.low.length?'!':''
  }
  hud.save=()=>{
    if(!active)return
    const {x,z}=player.node.position
    const pose=[x,z,trolley.angle,camera.yaw,camera.pitch]
    const error=slot.write(snapshot({business,look:hud.menu.look,pose,layout:layout.current}),replace)
    if(!error)replace=false
    status.textContent=error||'已自動存檔 · 第 '+(business.day+1)+' 天 '+clock.time+' · 本機瀏覽器'
    if(!error){
      if(hud.cloud.connected)status.textContent+=' · 正在同步'
      if(hud.cloud.failure)status.textContent+=' · '+hud.cloud.failure
      hud.cloud.enqueue(slot.raw)
    }
    status.classList.toggle('problem',!!error)
    if(error&&warning!==error)hud.toast(error)
    warning=error
    timer=0
    return error
  }
  function locate([x,z,angle,yaw,pitch]){
    if(!clearAt(x,z,fixtures)||!clearAt(x-.755*Math.sin(angle),z-.755*Math.cos(angle),fixtures)){
      x=0;z=5.55;angle=-.82;yaw=0;pitch=.295
    }
    player.physics.body.setTranslation({x,y:.87,z},true)
    player.physics.body.setNextKinematicTranslation({x,y:.87,z})
    player.physics.world.step()
    player.node.position.set(x,0,z)
    player.heading=trolley.angle=angle
    trolley.update(player.node.position)
    player.speed.set(0,0,0)
    camera.focus.set(x,1.62,z)
    camera.yaw=camera.targetYaw=yaw
    camera.pitch=camera.targetPitch=pitch
    camera.radius=undefined
    hud.interaction.target=null
    hud.interaction.options=[]
  }
  hud.designer=new Designer(hud,layout,()=>{
    business.service=null
    hud.checkout.waitingFor=null
    traffic.relayout()
    const {x,z}=player.node.position
    locate([x,z,trolley.angle,camera.yaw,camera.pitch])
    hud.sync()
    hud.refresh()
    if(!warning)hud.toast('已套用佈局，商品與動線同步更新')
  })
  function enter(data,playing,mode,shopping=false){
    if(mode!==business.mode)business.service=null
    hud.checkout.waitingFor=null
    business.mode=mode
    hud.manager.speed=1
    if(data){
      restore(business,data)
      if(data.layout){
        const issue=layout.apply(data.layout)
        if(!issue)traffic.relayout()
        else hud.toast('佈局不適用，已採用預設擺設')
      }
      locate(data.pose)
      business.discardExpired()
    }
    replace=!playing&&!data
    if(replace)hud.cloud.stop()
    active=true
    register.staff(business,null,0)
    trolley.update(player.node.position)
    hud.sync()
    hud.refresh(true)
    if(shopping)return
    if(mode==='manager')hud.toast('按 C 排班 · E 補貨 · 隨時點「我來收銀」')
    else if(!playing&&!warning)hud.toast(data?'已恢復進度 · M 店務中心':'靠近貨架按 E · B 佈局 · M 店務')
  }
  hud.menu=new Welcome(hud,player,register.shift.clerk,slot,enter)
  const saveBeforeLeaving=()=>{if(timer>0&&!hud.menu.open)hud.save()}
  window.addEventListener('pagehide',saveBeforeLeaving)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)saveBeforeLeaving()})
  return (elapsed,dt,time)=>{
    timer+=elapsed
    if(business.update()){
      hud.sync()
      hud.refresh()
    }else if(timer>=5)hud.save()
    traffic.root.visible=business.mode!=='cashier'
    traffic.avoid=business.mode==='manager'?walking:pushing
    if(traffic.root.visible){
      traffic.update(business,dt*hud.manager.speed,time)
      if(business.serveQueue(dt*hud.manager.speed,traffic.arrived)){
        hud.sync()
        hud.refresh()
      }
      hud.checkout.continueQueue()
      register.staff(business,hud.interaction.counter,time)
    }
  }
}
