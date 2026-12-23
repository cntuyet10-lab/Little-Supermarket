import './ui/style.css'
import './ui/checkout.css'
import './ui/learning.css'
import './ui/welcome.css'
import './ui/office.css'
import './ui/play.css'
import './ui/list.css'
import './ui/activities.css'
import {start} from './core/engine.js'

const loading=document.getElementById('loading')
start(document.getElementById('game')).then(()=>loading.hidden=true).catch(error=>{
  console.error(error)
  loading.textContent='賣場載入失敗，請使用支援 WebGL 2 的瀏覽器重新載入。'
})
