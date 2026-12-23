import * as T from 'three'
import {Physics} from './physics.js'
import {controls} from './input.js'
import {FollowCamera} from '../player/camera.js'
import {Player} from '../player/player.js'
import {buildStore} from '../world/store.js'
import {Interaction} from '../systems/interaction.js'
import {Cart} from '../systems/cart.js'
import {Trolley} from '../player/trolley.js'
import {Selection} from '../world/display.js'
import {RegisterView} from '../world/register.js'
import {CheckoutView} from '../ui/checkout-view.js'
import {Learning} from '../education/learning.js'
import {GameClock} from '../systems/clock.js'
import {Sky} from '../world/sky.js'
import {Forecast} from '../ui/forecast.js'
import {session} from './session.js'
import {HUD} from '../ui/hud.js'

export async function start(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  scene.background=new T.Color(0xffecc4)
  scene.fog=new T.FogExp2(0xfff2da,.018)
  const ambient=new T.HemisphereLight(0xfffbfa,0xffdeca,1.66)
  scene.add(ambient)
  const sun=new T.DirectionalLight(0xfff5e7,1.84)
  sun.position.set(-5,10,3)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-13,right:13,top:14,bottom:-14,near:.1,far:33})
  sun.shadow.normalBias=.019
  sun.shadow.bias=-.00022
  scene.add(sun)
  const fill=new T.DirectionalLight(0xe4f6ff,.72)
  fill.position.set(4,3,-5)
  scene.add(fill)
  const camera=new FollowCamera()
  let register
  const resize=()=>{
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.resize(innerWidth,innerHeight)
    register?.resize()
  }
  resize()
  window.addEventListener('resize',resize)
  const physics=await Physics.create()
  const player=await Player.create(scene,physics)
  await Promise.all([document.fonts.load('600 36px Fredoka'),document.fonts.load('900 36px Nunito')])
  const clock=new GameClock()
  const sky=new Sky(clock,sun,ambient,scene)
  const fixtures=buildStore(scene,physics,sky.material)
  register=new RegisterView(fixtures,player.model)
  const interaction=new Interaction(fixtures),cart=new Cart()
  cart.stock.attach(fixtures)
  const marker=new Selection(scene)
  const trolley=new Trolley(scene,fixtures)
  // Face the entrance aisle diagonally so the initial view shows the grip.
  player.heading=trolley.angle=-.82
  const pick=()=>{
    if(hud.business.mode==='manager')return hud.manager.pick()
    if(interaction.atTill) return hud.checkout.start()
    const p=interaction.product
    if(!p) return hud.toast('靠近貨架或收銀台即可互動')
    if(!cart.add(p)) return hud.toast(p.name+' · '+cart.issue(p))
    player.reach=1
    hud.refresh(true)
    hud.chime()
    hud.toast(p.name+'  +1  ·  '+(cart.stock.left(p)?'剩 '+cart.stock.left(p)+' 件':'已售完'))
  }
  const hud=new HUD(cart,interaction,camera,pick,()=>input.reset(),()=>trolley.fill(cart))
  let last=performance.now(),time=0
  const gameDate=()=>clock.date
  hud.checkout=new CheckoutView(hud,register,gameDate)
  hud.learning=new Learning(hud)
  const input=controls(canvas,camera,hud,interaction,pick)
  hud.forecast=new Forecast(hud,clock)
  const tick=session({hud,clock,scene,player,camera,trolley,register,fixtures})
  document.addEventListener('visibilitychange',()=>{last=performance.now()})
  renderer.setAnimationLoop(now=>{
    const elapsed=Math.max(0,(now-last)/1000)
    const dt=Math.max(.001,Math.min(elapsed,.09))
    last=now
    if(hud.menu.open)return hud.menu.render(renderer,dt,now)
    if(hud.designer.open||hud.cloud?.open||hud.office.open||hud.kitchen.open||hud.panel.open||hud.learning.open||hud.forecast.open||document.hidden)return
    time+=dt
    clock.advance(elapsed*hud.manager.speed)
    tick(elapsed,dt,time)
    sky.update(time,dt)
    if(hud.checkout.open){
      hud.list.guide.root.visible=false
      player.node.visible=trolley.node.visible=false
      marker.group.visible=false
      hud.checkout.update(dt)
      if(register.staffed)register.shift.update(time,hud.checkout.scanning?Math.sin(hud.checkout.elapsed*4):0)
      renderer.render(scene,register.camera)
      return
    }
    player.node.visible=true
    player.update(dt,input.keys,camera.yaw,time,trolley,hud.business.mode==='manager')
    const pos=player.node.position
    camera.update(dt,pos,fixtures)
    const yaw=player.heading??0
    interaction.update(pos,camera.aiming?camera.yaw:yaw,camera.pitch)
    hud.list.navigate(pos,camera.yaw,time)
    player.revealSelection(dt,camera.camera,interaction.selected)
    marker.update(interaction.selected,time,interaction.product&&!cart.stock.left(interaction.product))
    hud.prompt()
    renderer.render(scene,camera.camera)
  })
}
