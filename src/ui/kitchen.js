import {guestAt} from '../systems/cashier.js'
import {recipes,pantry,cook,firstDishPrize,special,deliveryPrize} from '../systems/kitchen.js'
import {money,products} from '../systems/products.js'
import {thumbnail} from './cart-view.js'

const el=id=>document.getElementById(id)
export class Kitchen{
  constructor(hud){
    this.hud=hud
    this.b=hud.business
    this.dialog=el('kitchen')
    this.dialog.querySelector('.close').onclick=()=>this.dialog.close()
    el('cookbook').onclick=()=>this.show()
    el('orderDish').onclick=()=>{this.selected=special(this.b.day);this.render()}
    this.cards=recipes.map(dish=>{
      const button=document.createElement('button')
      const icon=document.createElement('span')
      icon.textContent=dish.icon
      button.append(icon,dish.name)
      button.onclick=()=>{this.selected=dish;this.render()}
      el('dishGrid').append(button)
      return button
    })
    el('makeDish').onclick=()=>{
      const {error,prize,delivery}=cook(this.b,this.selected.id,hud.save)
      if(error){el('kitchenNote').textContent=error;return}
      hud.chime(prize||delivery?'combo':'paid')
      hud.refresh()
      this.render('完成 '+this.selected.name+'！'+(prize?'初次製作 +'+money(prize):'已記入圖鑑')+(delivery?' · 送餐 +'+money(delivery):''))
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        this.cards[recipes.indexOf(this.selected)].animate([{transform:'scale(1)'},{transform:'scale(1.14) rotate(-5deg)'},{transform:'none'}],{duration:440})
    }
  }
  get open(){return this.dialog.open}
  show(){
    if(this.hud.paused||this.b.mode!=='shopper')return
    this.hud.onPause()
    const stock=pantry(this.b.pos.receipts,this.b.s.cooked)
    const ready=r=>r.items.every(id=>stock.get(id))
    const order=special(this.b.day)
    this.selected=!this.b.s.today.delivered&&ready(order)?order:
      recipes.find(r=>ready(r)&&!this.b.s.cooked?.[r.id])??recipes.find(ready)??this.selected??
      recipes.find(r=>r.items.some(id=>stock.get(id)))??order
    this.render()
    this.dialog.showModal()
    this.dialog.scrollTop=0
  }
  render(note){
    const b=this.b,cooked=b.s.cooked??{},stock=pantry(b.pos.receipts,cooked)
    const dish=this.selected
    const order=special(b.day)
    const delivered=b.s.today.delivered
    const neighbor=guestAt(b.day+3).name
    el('orderDish').textContent=(delivered?'✓ 已送達':'鄰居點餐')+' · '+neighbor+' 的'+order.name+'　+'+money(deliveryPrize)
    el('orderDish').classList.toggle('done',!!delivered)
    el('makeDish').textContent=dish===order&&!delivered?'製作並送餐':'製作料理'
    el('recipeScore').textContent='圖鑑 '+Object.keys(cooked).length+' / '+recipes.length+'　每道首次完成 +'+money(firstDishPrize)+'　·　錢包 '+money(b.cart.balance)
    this.cards.forEach((card,i)=>{
      const r=recipes[i]
      card.setAttribute('aria-pressed',String(r===dish))
      card.dataset.mark=cooked[r.id]?'✓':r.items.every(id=>stock.get(id))?'★':''
    })
    el('recipeInfo').textContent=dish.icon+' '+dish.name+'　·　已製作 '+(cooked[dish.id]??0)+' 份'
    const tray=el('ingredientTray')
    tray.replaceChildren()
    const missing=[]
    for(const id of dish.items){
      const p=products[id],n=stock.get(id)??0,held=b.cart.items.has(p)
      const chip=document.createElement('div')
      if(!n&&!held)missing.push(p)
      chip.className=n?'have':''
      chip.append(thumbnail(p),p.name,n?' ✓ '+n:held?' 待結帳':' 缺 1')
      tray.append(chip)
    }
    const ready=dish.items.every(id=>stock.get(id)>0)
    el('makeDish').disabled=!ready
    const pin=el('pinDish'),p=missing.find(p=>b.stock.left(p))
    pin.hidden=!missing.length
    pin.disabled=!p
    pin.textContent=p?'尋找'+p.name:'食材待補貨'
    pin.onclick=()=>{
      this.dialog.close()
      this.hud.list.track(p,true)
      this.hud.list.render()
    }
    el('kitchenNote').textContent=note||(ready?'製作會從食品櫃扣掉以上食材各 1 件。':missing.length?'買齊食材並結帳後，就可以製作。':'請先將車內的食材結帳。')
    const items=[...stock].filter(([,n])=>n>0)
    el('pantryCount').textContent='食品櫃 · '+items.length+' 種食材'
    el('pantryList').textContent=items.map(([id,n])=>products[id].name+' × '+n).join('　')||'目前是空的，購物結帳後會自動放進來。'
  }
}
