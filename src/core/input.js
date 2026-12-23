export function controls(canvas,camera,hud,interaction,pick) {
  const keys=new Set()
  let drag,stickPointer,wheel=0
  const stick=document.getElementById('stick')
  const stopStick=()=>{
    stickPointer=null
    stick.firstElementChild.style.transform=''
    keys.clear()
  }
  const reset=()=>{stopStick();drag=null}
  window.addEventListener('blur',reset)
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('keydown',e=>{
    if(e.repeat) return
    if(hud.designer?.open)return
    if(hud.paused){
      if(e.code==='KeyE'&&hud.checkout.open&&!hud.learning?.open)hud.checkout.scanNext()
      if(hud.panel.open&&e.code==='KeyC'&&hud.mode!=='settings') hud.panel.close()
      return
    }
    if(e.ctrlKey||e.metaKey||e.altKey) return
    if(e.code==='KeyM')hud.office.show()
    else if(e.code==='KeyQ'){
      if(hud.business.mode==='manager')document.getElementById('managerTitle').click()
      else hud.list.toggle()
    }
    else if(e.code==='KeyK'&&hud.business.mode==='shopper')hud.kitchen.show()
    else if(e.code==='KeyL')hud.learning.show()
    else if(e.code==='KeyR') hud.menu.choose()
    else if(e.code==='KeyB')hud.designer.show()
    else if(e.code==='KeyC')hud.business.mode==='manager'?hud.office.show(false,2):hud.open('cart')
    else if(e.code==='Escape') {e.preventDefault();hud.open('settings')}
    else if(e.code==='KeyE') pick()
    else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
      interaction.cycle(e.code==='ArrowRight'?1:-1)
      hud.prompt()
    }
    else if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) {
      camera.aiming=false
      keys.add(e.code)
    }
  })
  canvas.onpointerdown=e=>{
    if(hud.paused)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    camera.aiming=true
    camera.rotate(e.clientX-drag.x,e.clientY-drag.y)
    drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onlostpointercapture=()=>drag=null
  canvas.onwheel=e=>{
    if(!hud.paused&&performance.now()-wheel>125){
      wheel=performance.now()
      interaction.cycle(Math.sign(e.deltaY))
      hud.prompt()
    }
  }
  stick.onpointerdown=e=>{
    camera.aiming=false
    stickPointer=e.pointerId
    stick.setPointerCapture(stickPointer)
    stick.onpointermove(e)
  }
  stick.onpointermove=e=>{
    if(e.pointerId!==stickPointer)return
    const rect=stick.getBoundingClientRect()
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2
    const m=Math.max(1,Math.hypot(x,y)/38)
    stick.firstElementChild.style.transform='translate('+x/m+'px,'+y/m+'px)'
    keys.clear()
    if(Math.abs(x/m)>11)keys.add(x<0?'KeyA':'KeyD')
    if(Math.abs(y/m)>11)keys.add(y<0?'KeyW':'KeyS')
  }
  stick.onlostpointercapture=stopStick
  return {keys,reset}
}
