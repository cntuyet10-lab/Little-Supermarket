import {weatherNames,hours} from '../systems/clock.js'
import {choices} from './welcome.js'

const el=id=>document.getElementById(id)
function icon(type,night=false){
  const cloud='<path fill="#a2bccd" d="M9 32a8 8 0 0 1-1-16A12 12 0 0 1 31 14a9 9 0 1 1 5 18Z"/>'
  const sun='<circle cx="22" cy="21" r="12" fill="#ffb41b"/><path d="M22 2v3m0 32v3M3 21h3m32 0h3M9 8l2 2m22 22 2 2M9 34l2-2m22-22 2-2" stroke="#ff9a1b" stroke-width="4"/>'
  const moon='<path fill="#e5a422" d="M28 4A19 19 0 1 0 44 29A17 17 0 0 1 28 4"/>'
  const sky=night?moon:sun
  const art=['',sky,sky+cloud,cloud+'<path stroke="#3394d3" stroke-width="4" d="M14 36l-3 6m14-6-3 6m14-6-3 6"/>',
    cloud+'<g fill="#53bcd3"><circle cx="13" cy="38" r="3"/><circle cx="24" cy="42" r="3"/><circle cx="35" cy="38" r="3"/></g>']
  return '<svg viewBox="0 0 48 48" aria-hidden="true" style="stroke:none">'+art[type]+'</svg>'
}

export class Forecast {
  constructor(hud,clock){
    this.clock=clock
    this.dialog=el('forecast')
    const panel=el('presets')
    let hour,mode
    const selectTime=choices(panel,'時段',['維持','清晨','中午','黃昏','夜晚'],i=>hour=hours[i-1])
    const selectSky=choices(panel,'天氣',weatherNames,i=>mode=i,i=>i?icon(i):'')
    el('clock').onclick=()=>{
      hud.onPause()
      hour=undefined
      mode=clock.mode
      selectTime(0)
      selectSky(mode)
      el('dateLine').textContent='第 '+(clock.day+1)+' 天　'+clock.time+'　'+weatherNames[clock.weather]
      this.dialog.showModal()
    }
    this.dialog.querySelector('.close').onclick=()=>this.dialog.close()
    el('applySky').onclick=()=>{
      clock.set(hour,mode)
      hud.business.minute=Math.floor(clock.minutes)
      hud.save()
      this.update()
      this.dialog.close()
    }
    this.update()
  }
  get open(){return this.dialog.open}
  update(){
    const {time,weather,night}=this.clock
    const key=time+weather
    if(this.last===key)return
    this.last=key
    el('skyIcon').innerHTML=icon(weather,night)
    el('clock').querySelector('time').textContent=time
    const label=weather===1&&night?'晴夜':weatherNames[weather]
    el('skyName').textContent=label
    el('clock').setAttribute('aria-label','時間與天氣，'+time+'，'+label)
  }
}
