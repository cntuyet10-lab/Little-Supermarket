import {money} from '../systems/products.js'
import {thumbnail,CartView} from './cart-view.js'
import notices from '../../THIRD_PARTY_NOTICES.txt?raw'
const el=id=>document.getElementById(id)
export class HUD {
  constructor(cart,interaction,camera,onPick,onPause,onContents) {
    this.cart=cart
    this.onContents=onContents
    this.view=new CartView(cart,()=>this.refresh(true))
    el('licenses').textContent=notices
    el('continue').onclick=()=>this.panel.close()
    el('clear').onclick=()=>{cart.clear();this.refresh(true)}
    this.interaction=interaction
    this.panel=el('panel')
    this.onPause=onPause
    el('cart').onclick=()=>this.open('cart')
    el('settings').onclick=()=>this.open('settings')
    el('sensitivity').oninput=e=>camera.sensitivity=Number(e.target.value)
    el('tips').onchange=e=>el('help').hidden=!e.target.checked
    el('resume').onclick=this.panel.querySelector('.close').onclick=()=>this.panel.close()
    this.panel.oncancel=e=>{ e.preventDefault(); this.panel.close() }
    el('pick').onclick=onPick
    el('prev').onclick=()=>{interaction.cycle(-1);this.prompt()}
    el('next').onclick=()=>{interaction.cycle(1);this.prompt()}
    el('pay').onclick=()=>this.checkout.start()
    this.refresh()
  }
  get paused(){return this.designer?.open||this.cloud?.open||this.office?.open||this.menu?.open||this.forecast?.open||this.panel.open||this.checkout?.open||this.learning?.open}
  unlockAudio(){
    if(!el('sound').checked||!window.AudioContext)return
    try{
      this.audio??=new AudioContext()
      if(this.audio.state==='suspended')this.audio.resume().catch(()=>{})
    }catch{ /* Play remains available on devices without audio. */ }
  }
  chime(kind='add'){
    this.unlockAudio()
    const ctx=this.audio
    if(!el('sound').checked||!ctx)return
    const notes=kind==='combo'?[659,830,988,1319,1568]:kind==='paid'?[523,659,784,1047]:kind==='scan'?[1320]:[659,988]
    notes.forEach((hz,i)=>{
      const g=ctx.createGain(),o=ctx.createOscillator(),t=ctx.currentTime+i*.077
      o.frequency.value=hz
      g.gain.setValueAtTime(.0001,t)
      g.gain.exponentialRampToValueAtTime(.11,t+.008)
      g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='scan'?.092:.205))
      o.connect(g).connect(ctx.destination)
      o.start(t)
      o.stop(t+.22)
    })
  }
  toast(s){
    el('toast').textContent=s
    el('toast').hidden=false
    clearTimeout(this.timer)
    this.timer=setTimeout(()=>el('toast').hidden=true,1450)
  }
  prompt() {
    const {product,atTill,options}=this.interaction
    const left=product?this.cart.stock.left(product):0
    const key=[product?.id,atTill,left,options.length].join('/')
    if (key===this.last) return
    this.last=key
    el('near').hidden=!product&&!atTill
    el('preview').replaceChildren()
    if(product)el('preview').append(thumbnail(product))
    el('action').textContent=product?product.name:'收銀台 0'+(this.interaction.counter?.userData.checkout??'')
    el('remaining').textContent=product?product.category+' · '+(left?'庫存 '+left+' 件':'已售完'):this.cart.count+' 件商品'
    el('amount').textContent=money(product?product.price:this.cart.total)
    el('pick').setAttribute('aria-label',atTill?'收銀台，按 E 前往結帳':product?
      product.name+'，'+money(product.price)+'，庫存 '+left+' 件，'+(left?'按 E 加入購物車':'已售完'):'')
    el('verb').textContent=atTill?'前往結帳':left?'加入購物車':'已售完'
    el('pick').classList.toggle('empty',!!product&&!left)
    el('pick').title=atTill?'按 E 前往結帳':left?'按 E 加入購物車':'已售完'
    el('prev').hidden=el('next').hidden=options.length<2
  }
  open(mode) {
    this.onPause()
    if(mode==='settings'&&el('sales').open)this.checkout.history()
    this.mode=mode
    this.panel.classList.toggle('drawer',mode!=='settings')
    el('pieces').hidden=mode==='settings'
    el('options').hidden=mode!=='settings'
    el('basket').hidden=mode==='settings'
    this.panel.querySelector('h1').textContent={settings:'遊戲設定',cart:'購物車'}[mode]
    this.refresh()
    this.panel.showModal()
  }
  refresh(changed=false) {
    if(changed&&this.business){
      this.business.discardExpired()
      this.business.reprice()
      this.sync()
    }
    const cart=this.cart
    this.last=null
    this.prompt()
    if(changed)this.onContents()
    el('count').textContent=cart.count
    el('liveTotal').hidden=!cart.count
    el('liveTotal').textContent=money(cart.total)
    el('cart').setAttribute('aria-label','購物車，'+cart.count+' 件，總額 '+money(cart.total))
    el('money').textContent=money(cart.balance)
    el('pieces').textContent=cart.count+' 件'
    el('types').textContent=cart.items.size+' 種商品'
    el('clear').hidden=!cart.count
    el('total').textContent=money(cart.total)
    this.view.render()
    this.save?.()
    if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el('count').animate([{transform:'scale(1)'},{transform:'scale(1.45)'},{transform:'scale(1)'}],{duration:340})
    }
    const ready=this.interaction.atTill && cart.count
    el('pay').hidden=!ready
    el('continue').hidden=!!ready
    el('hint').textContent=ready?'開始掃描後可選擇折扣和付款方式。':cart.count?'到側邊走道的收銀台按 E 結帳。':'面向貨架，按 E 加入商品。'
  }
}
