import {Business} from '../systems/business.js'
import {snapshot,restore,SaveSlot} from '../systems/save.js'
import {Welcome} from '../ui/welcome.js'
import {Office} from '../ui/office.js'
import {Traffic} from '../world/traffic.js'
import {updateTags} from '../world/packaging.js'
import {clearAt} from '../player/trolley.js'

export function session({hud,clock,scene,player,camera,trolley,register,fixtures}){
  const slot=new SaveSlot()
  const traffic=new Traffic(scene,player.model,fixtures)
  const business=hud.business=new Business(hud.cart,hud.checkout.pos,clock,msg=>hud.toast(msg))
  hud.office=new Office(hud,business)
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
  const role=document.getElementById('role')
  let active=false,replace=false,timer=0,warning=''
  hud.sync=()=>{
    updateTags()
    traffic.sync(business.s)
    hud.forecast.update()
    const count=business.waiting.length
    badge.textContent=business.s.jam||business.s.misplaced||business.low.length?'!':''
    role.lastChild.textContent=count?'收銀 '+count+' 人':'當收銀員'
  }
  hud.save=()=>{
    if(!active||hud.menu.open)return
    const {x,z}=player.node.position
    const pose=[x,z,trolley.angle,camera.yaw,camera.pitch]
    const error=slot.write(snapshot({business,look:hud.menu.look,pose}),replace)
    if(!error)replace=false
    status.textContent=error||'已自動存檔 · 第 '+(business.day+1)+' 天 '+clock.time+' · 本機瀏覽器'
    status.classList.toggle('problem',!!error)
    if(error&&warning!==error)hud.toast(error)
    warning=error
    timer=0
  }
  function enter(data,playing){
    if(data){
      restore(business,data)
      const [x,z,angle,yaw,pitch]=data.pose
      if(clearAt(x,z,fixtures)){
        player.physics.body.setTranslation({x,y:.87,z},true)
        player.physics.body.setNextKinematicTranslation({x,y:.87,z})
        player.physics.world.step()
        player.node.position.set(x,0,z)
        player.heading=trolley.angle=angle
        camera.focus.set(x,1.62,z)
        camera.yaw=camera.targetYaw=yaw
        camera.pitch=camera.targetPitch=pitch
      }
      business.discardExpired()
    }
    replace=!playing&&!data
    active=true
    hud.sync()
    hud.refresh(true)
    if(!playing&&!warning)hud.toast(data?'已恢復進度 · M 店務中心':'靠近貨架按 E · R 收銀 · M 店務')
  }
  hud.menu=new Welcome(hud,player,register.shift.clerk,slot,enter)
  window.addEventListener('pagehide',()=>hud.save())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hud.save()})
  return (elapsed,dt,time)=>{
    timer+=elapsed
    if(business.update()){
      hud.sync()
      hud.refresh()
    }else if(timer>=5)hud.save()
    traffic.root.visible=!hud.checkout.open
    if(traffic.root.visible)traffic.update(business,dt,time)
  }
}
