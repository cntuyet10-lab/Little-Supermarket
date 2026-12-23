import * as T from 'three'
import {boutique} from './boutique.js'
import {Appearance,defaultLook,dyes,genders,hairNames,outfits} from '../player/appearance.js'
import {shadow,tube} from '../world/shapes.js'

const el=id=>document.getElementById(id)
const hex=color=>'#'+color.toString(16).padStart(6,'0')
const hairArt=[
  '<path d="M6 21Q6 4 24 4T42 21Z" fill="#ff5943"/><rect x="2" y="18" width="44" height="6" rx="3" fill="#d93829"/><circle cx="24" cy="12" r="4" fill="#fff7d5"/>',
  '<circle cx="11" cy="17" r="7"/><circle cx="19" cy="12" r="8"/><circle cx="29" cy="12" r="8"/><circle cx="37" cy="18" r="7"/>',
  '<circle cx="10" cy="11" r="9"/><circle cx="38" cy="11" r="9"/><path d="M7 23Q23 21 25 11Q28 21 41 22V14H7Z"/>',
  '<path d="M5 38V23C5 9 15 4 24 4S43 10 43 23V38H36V21H12V38Z"/><path d="M33 15l5-2" stroke="#ffcd43" stroke-width="3"/>'
]
hairArt.push(
  '<circle cx="31" cy="8" r="8"/><path d="M12 21Q28 14 34 18L29 8Z"/><path d="M18 7l11 6V6L18 13Z" fill="#ff6381"/>',
  '<path d="M8 23Q20 22 24 12Q27 22 40 23V12H8Z"/>'+[10,38].map(x=>[23,29,35].map(y=>'<circle cx="'+x+'" cy="'+y+'" r="5"/>').join('')+'<circle cx="'+x+'" cy="40" r="3" fill="#ffb825"/>').join(''),
  '<path d="M6 20L8 2L19 9H29L40 2L42 20Z" fill="#432a57"/><path fill="#fca4ba" d="M9 14l1-8 5 4M39 14l-1-8-5 4"/>',
  '<path d="M4 40V18Q23-7 44 18V40H37V20H11V40Z"/><path d="M9 16Q24 7 39 16" stroke="#ff88a9" stroke-width="8" stroke-dasharray="1 7" stroke-linecap="round"/>'
)
function head(i){
  return '<svg viewBox="0 0 48 46" aria-hidden="true" fill="var(--hair)"><circle cx="24" cy="23" r="18"/><ellipse fill="#ffc396" cx="24" cy="26" rx="14" ry="15"/>'+hairArt[i]+
    '<g fill="#442820"><ellipse cx="18" cy="28" rx="1.7" ry="2.4"/><ellipse cx="30" cy="28" rx="1.7" ry="2.4"/><path d="M21 33q3 4 6 0" fill="none" stroke="#442820" stroke-width="1.5"/></g></svg>'
}
function shirt(i){
  const {shirt,pants,trim}=outfits[i]
  const details=['<path d="M19 13v8m10-8v8" stroke="#fff8e9" stroke-width="2"/>',
    '<path d="M16 9v17h16V9M14 22h20v18H14" fill="'+hex(pants)+'" stroke="'+hex(pants)+'" stroke-width="4"/>',
    '<path d="M13 28h22l5 14H8ZM17 13l14 8v-8l-14 8Z" fill="'+hex(trim)+'"/>',
    '<path d="M24 10v30M14 26l6 5m8 0l6-5" stroke="#ffffe5" stroke-width="3"/>',
    '<path d="M14 8l10 13L34 8M14 34h20" stroke="#2c539b" stroke-width="4" fill="none"/><path d="M21 21h6v8h-6Z" fill="#ec5365"/>',
    '<g fill="#974827"><circle cx="17" cy="19" r="4"/><circle cx="31" cy="19" r="4"/><circle cx="24" cy="25" r="10"/></g><ellipse cx="24" cy="28" rx="6" ry="4" fill="#ffeda8"/><path d="M19 23h2m6 0h2m-7 4h4" stroke="#48211c" stroke-width="2"/>',
    '<path d="M15 24h18l8 18H7Z" fill="#eb638b"/><path d="M10 38h28" stroke="#fff" stroke-width="3" stroke-dasharray="4 2"/>',
    '<path d="M14 9l10 31 10-31" stroke="#c5aaff" stroke-width="4" fill="#473580"/><path d="M24 12v20m-7-10h14" stroke="#ffda51" stroke-width="3"/>'][i]
  return '<svg viewBox="0 0 48 46" aria-hidden="true"><path fill="'+hex(shirt)+'" stroke="'+hex(trim)+'" stroke-width="2" d="M16 6Q24 16 32 6L46 16L39 24L35 21V40H13V21L9 24L2 16Z"/>'+details+'</svg>'
}

export function choices(parent,title,names,onSelect,icon=()=>'',compact=false){
  const field=document.createElement('fieldset'),legend=document.createElement('legend')
  legend.textContent=title
  field.append(legend)
  const row=document.createElement('div')
  row.className='choices'+(compact?' swatches':'')
  const buttons=names.map((name,i)=>{
    const b=document.createElement('button')
    b.setAttribute('aria-label',name)
    b.innerHTML=icon(i)
    if(!compact)b.append(name)
    b.onclick=()=>{select(i);onSelect(i)}
    row.append(b)
    return b
  })
  function select(index){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  }
  field.append(row)
  parent.append(field)
  return select
}

export class Welcome {
  constructor(hud,player,clerk,slot,onStart){
    const dialog=this.dialog=el('welcome')
    const preview=player.model.clone()
    const actors=[new Appearance(player.model,player.materials),new Appearance(clerk)]
    this.look={...defaultLook}
    const portrait=new Appearance(preview)
    const parent=el('looks')
    const refresh=()=>{
      portrait.apply(this.look)
      parent.style.setProperty('--hair',hex(dyes[this.look.dye]))
    }
    const selectors={}
    const option=(key,...args)=>{
      const [title,names,...options]=args
      const select=choices(parent,title,names,i=>{this.look[key]=i;refresh()},...options)
      selectors[key]=select
      select(this.look[key])
    }
    option('gender','性別',genders)
    option('hair','髮型',hairNames.slice(0,4),head)
    option('dye','髮色',['可可棕','黑色','栗子紅','蜂蜜金','葡萄紫'],
      i=>'<i style="background:'+hex(dyes[i])+'"></i>',true)
    option('outfit','穿搭',outfits.slice(0,4).map(o=>o.name),shirt)
    refresh()
    const stage=this.stage=new T.Scene()
    this.camera=new T.PerspectiveCamera(28,1,.1,20)
    this.camera.position.set(0,2.17,5.25)
    this.camera.lookAt(0,.731,0)
    stage.add(new T.HemisphereLight(0xfffdf5,0xffe7e4,1.92))
    const key=new T.DirectionalLight(0xfff2db,2.18),rim=new T.DirectionalLight(0xfffaef,2.08)
    key.position.set(-3,5,4)
    rim.position.set(2,3,-4)
    stage.add(key,rim,preview)
    tube(stage,0x108b80,0,-.151,0,1.91,.119,1.01,72)
    tube(stage,0xffae2e,0,-.09,0,1.956,.081,1,72)
    tube(stage,0xfff1c7,0,-.042,0,1.972,.087,.986,72)
    shadow(stage,0,.007,0,1.72,1.31,.58)
    shadow(stage,0,.01,0,.92,.62,.68)
    this.preview=preview
    this.motion=!matchMedia('(prefers-reduced-motion:reduce)').matches
    this.turn=Math.PI-.19
    preview.rotation.y=this.turn
    el('turnLeft').onclick=()=>this.turn-=Math.PI/2
    el('turnRight').onclick=()=>this.turn+=Math.PI/2
    dialog.oncancel=e=>e.preventDefault()
    let {saved,warning}=slot
    let mode=saved?.mode==='cashier'?'manager':saved?.mode??'shopper'
    const selectMode=value=>{
      mode=value
      for(const b of el('identity').children)b.setAttribute('aria-pressed',String(b.dataset.mode===value))
      el('identityHint').textContent=({shopper:'買齊清單、帶食材回廚房，解鎖料理圖鑑',manager:'親自收銀或安排員工，巡店補貨、挑戰獲利目標'})[value]
    }
    for(const b of el('identity').children)b.onclick=()=>selectMode(b.dataset.mode)
    selectMode(mode)
    let hasSave=!!saved||!!slot.raw
    let playing=false
    const selectLook=look=>{
      this.look={...look}
      for(const [key,select] of Object.entries(selectors))select(look[key])
      refresh()
    }
    const summary=()=>{
      selectLook(saved.look)
      el('savedGame').hidden=false
      el('openBoutique').hidden=false
      el('looks').hidden=el('backSave').hidden=el('startGame').hidden=true
      el('dressTitle').textContent='歡迎回來！'
      const minutes=Math.floor(saved.clock.minutes)
      const time=[Math.floor(minutes/60)%24,minutes%60].map(n=>String(n).padStart(2,'0')).join(':')
      const count=Object.values(saved.cart).reduce((n,q)=>n+q,0)
      el('savedSummary').textContent='第 '+(saved.book.reports.length+1)+' 天　'+time+'\n錢包 NT$'+saved.balance.toLocaleString('zh-TW')+'　購物車 '+count+' 件\n已完成 '+saved.sales.length+' 筆交易'
    }
    const edit=()=>{
      el('savedGame').hidden=true
      el('openBoutique').hidden=!playing
      el('looks').hidden=el('startGame').hidden=false
      el('backSave').hidden=playing||!saved
      el('dressTitle').textContent='打造你的角色'
      el('startGame').firstElementChild.textContent=playing?'繼續遊戲':'開始遊戲'
    }
    const enter=(data,shopping=false)=>{
      actors.forEach(a=>a.apply(this.look))
      dialog.close()
      const alreadyPlaying=playing
      playing=true
      onStart(data,alreadyPlaying,mode,shopping)
      hud.chime()
    }
    this.choose=(customize=false,message='')=>{
      hud.onPause()
      hud.panel.close()
      selectMode(hud.business.mode)
      if(message)el('identityHint').textContent=message
      this.turn=Math.PI-.19
      edit()
      el('dressTitle').textContent=customize?'打造你的角色':'今天想做什麼？'
      parent.hidden=!customize
      el('breakOffice').hidden=customize
      el('cloudStart').hidden=false
      this.show()
    }
    el('changeLook').onclick=()=>this.choose(true)
    const shop=boutique(hud,this,portrait,{hair:head,outfit:shirt},()=>{
      const pending=mode
      selectLook(this.look)
      this.choose()
      selectMode(pending)
    })
    el('openBoutique').onclick=()=>{
      if(!playing){enter(saved,true);this.choose()}
      el('boutique').style.setProperty('--hair',hex(dyes[this.look.dye]))
      shop()
    }
    el('buyLook').onclick=()=>{this.choose();el('openBoutique').click()}
    el('role').onclick=()=>this.choose()
    el('breakOffice').onclick=()=>hud.office.show(true)
    el('saveWarning').hidden=!warning
    el('saveWarning').textContent=warning??''
    el('newGame').onclick=()=>{selectLook(defaultLook);edit()}
    el('backSave').onclick=summary
    el('continueGame').onclick=()=>enter(saved)
    el('startGame').onclick=()=>{
      if(!playing&&hasSave)el('replaceSave').showModal()
      else enter()
    }
    el('keepSave').onclick=()=>el('replaceSave').close()
    el('replaceGame').onclick=()=>{el('replaceSave').close();enter()}
    if(saved)summary()
    this.show()
  }
  get open(){return this.dialog.open}
  show(){
    this.dialog.showModal()
    this.dialog.scrollTop=0
    el(el('savedGame').hidden?'startGame':'continueGame').focus({preventScroll:true})
  }
  render(renderer,dt,now){
    const {width,height,left,bottom}=el('portrait').getBoundingClientRect()
    if(!width||!height)return
    const c=this.camera
    c.aspect=width/height
    c.fov=2*Math.atan(Math.max(1.31,1.14/c.aspect)/5.35)*180/Math.PI
    c.updateProjectionMatrix()
    this.preview.rotation.y+=(this.turn-this.preview.rotation.y)*(this.motion?1-Math.exp(-dt*12):1)
    if(this.motion)this.preview.getObjectByName('Head').rotation.z=.043*Math.sin(now*.002)
    renderer.setViewport(left,innerHeight-bottom,width,height)
    renderer.render(this.stage,c)
    renderer.setViewport(0,0,innerWidth,innerHeight)
  }
}
