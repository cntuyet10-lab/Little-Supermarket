import {money} from '../systems/products.js'
import {thumbnail,CartView} from './cart-view.js'
import {stampGoal,stampPrize} from '../systems/business.js'
import {clerks} from '../world/clerk.js'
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
  get paused(){return this.kitchen?.open||this.designer?.open||this.cloud?.open||this.office?.open||this.menu?.open||this.forecast?.open||this.panel.open||this.checkout?.open||this.learning?.open}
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
    const lane=this.interaction.counter?.userData.checkout
    const clerk=clerks[lane]?.name
    const busy=atTill&&this.business?.service?.lane===lane
    const queued=atTill&&this.checkout?.waitingFor===this.interaction.counter
    const key=[product?.id,lane,busy,queued,left,options.length].join('/')
    if (key===this.last) return
    this.last=key
    el('near').hidden=!product&&!atTill
    el('preview').replaceChildren()
    if(product)el('preview').append(thumbnail(product))
    el('action').textContent=product?product.name:'收銀員 '+clerk+' · 0'+lane
    el('remaining').textContent=product?product.category+' · '+(left?'庫存 '+left+' 件':'已售完'):
      queued?'下一位是你，請稍候':busy?'正在服務其他顧客':this.cart.count+' 件商品'
    el('amount').textContent=money(product?product.price:this.cart.total)
    el('pick').setAttribute('aria-label',atTill?'收銀台，按 E 前往結帳':product?
      product.name+'，'+money(product.price)+'，庫存 '+left+' 件，'+(left?'按 E 加入購物車':'已售完'):'')
    el('verb').textContent=atTill?(queued?'排隊中':busy?'排隊結帳':'請店員結帳'):left?'加入購物車':'已售完'
    el('pick').classList.toggle('empty',!!product&&!left)
    el('pick').title=atTill?'按 E 前往結帳':left?'按 E 加入購物車':'已售完'
    const b=this.business
    if(b?.mode==='manager'&&(atTill||product)){
      let label='親自收銀',cost=0
      if(atTill){
        el('action').textContent='一號收銀台'
        el('remaining').textContent='排隊 '+b.waiting.length+' 人'
      }else if(b.s.misplaced===product.id)label='商品歸位'
      else if(b.s.reserve[product.id]&&b.free(product))label='上架補貨'
      else if(b.capacity(product)>0){
        const n=Math.min(3,b.capacity(product))
        cost=n*product.cost+(b.clock.hour<11?8:15)
        label='進貨 '+n+' 件'
      }else label=b.pending(product)?'查看配送':'檢查庫存'
      el('amount').textContent=cost?'含運 '+money(cost):''
      el('verb').textContent=label
      el('pick').classList.remove('empty')
      el('pick').title='按 E '+label
      el('pick').setAttribute('aria-label',(product?.name??'收銀台')+' '+label)
    }
    el('prev').hidden=el('next').hidden=options.length<2
  }
  stampCard(){
    const paid=this.business.stamps
    const pending=[...this.cart.items.keys()].filter(p=>!paid.has(p.id))
    const count=Math.min(paid.size,stampGoal)
    const complete=count===stampGoal
    el('stampTitle').textContent='今日集章　'+count+' / '+stampGoal
    el('stampHint').textContent=complete?'已集滿，明天再來！':
      '實付買滿 '+stampGoal+' 種，獎勵 '+money(stampPrize)+(pending.length?' · 待結 '+pending.length+' 種':'')
    const marks=Array.from({length:stampGoal},(_,i)=>{
      const mark=document.createElement('span')
      const next=pending[i-count]
      mark.className=i<count?'earned':next?'pending':''
      mark.textContent=i<count?'★':next?'☆':i+1
      if(next)mark.title=next.name
      return mark
    })
    el('stamps').replaceChildren(...marks)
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
    this.list?.render()
    this.manager?.render()
    if(this.business)this.stampCard()
    this.save?.()
    if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el('count').animate([{transform:'scale(1)'},{transform:'scale(1.45)'},{transform:'scale(1)'}],{duration:340})
    }
    const ready=this.interaction.atTill && cart.count
    el('pay').hidden=!ready
    el('continue').hidden=!!ready
    el('hint').textContent=ready?'店員掃描後，可選擇折扣和付款方式。':cart.count?'靠近任一收銀台，按 E 請店員結帳。':'面向貨架，按 E 加入商品。'
  }
}
