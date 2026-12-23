import {money,products} from '../systems/products.js'
import {listReward,forecast} from '../systems/shopping-list.js'
import {Guide} from '../world/guide.js'
import {thumbnail} from './cart-view.js'

const el=id=>document.getElementById(id)
export class ListView{
  constructor(hud,traffic,scene){
    this.hud=hud
    this.guide=new Guide(scene,traffic)
    this.toggle=()=>{
      const expanded=el('listBody').hidden
      el('listBody').hidden=!expanded
      el('listToggle').setAttribute('aria-expanded',String(expanded))
    }
    el('listToggle').onclick=this.toggle
    if(matchMedia('(max-width:720px),(max-height:530px)').matches)this.toggle()
  }
  track(product,recipe=false){
    this.recipe=recipe
    this.guide.track(product)
    el('directions').hidden=true
    const interaction=this.hud.interaction
    interaction.preferred=product
    if(product)interaction.row=-1
  }
  render(){
    const {business:b,cart}=this.hud
    const list=b.shopping
    el('daily').hidden=b.mode!=='shopper'
    const tracked=this.guide.product
    if(tracked&&(cart.items.has(tracked)||b.mode!=='shopper'||(!this.recipe&&
      (list?.status!=='active'||!list.ids.includes(tracked.id)||list.bought.has(tracked.id)))))this.track(null)
    const signature=JSON.stringify([b.mode,b.day,list?.ids,list?.status,list?.spent,list?.budget,
      list?.ids.map(id=>[products[id].price,list.bought.has(id),cart.items.has(products[id])]),cart.total,this.guide.product?.id])
    if(signature===this.last)return
    this.last=signature
    const active=list?.status==='active'
    el('cartBudget').hidden=!active
    el('listGoods').replaceChildren()
    el('listCount').textContent=list?list.bought.size+' / '+list.ids.length:'—'
    el('listPrize').textContent='完成獎勵  +'+money(listReward)
    el('daily').dataset.status=list?.status??'pending'
    if(!list){
      el('listBudget').textContent='正在準備今日清單'
      el('listTip').textContent='可負擔的商品不足 3 種，請補貨或先收銀賺錢。'
      return
    }
    const left=list.budget-list.spent
    el('listBudget').textContent='預算 '+money(list.budget)+'　已花 '+money(list.spent)
    el('cartBudget').textContent='清單剩餘 '+money(left)+' · '+forecast(list,cart)+'（折扣前）'
    const missing=list.ids.filter(id=>!list.bought.has(id)&&!cart.items.has(products[id]))
    for(const id of list.ids){
      const p=products[id],bought=list.bought.has(id),inCart=cart.items.has(p)
      const canTrack=active&&!bought&&!inCart
      const row=document.createElement(canTrack?'button':'div')
      const name=document.createElement('b'),status=document.createElement('span')
      row.className='taskItem'+(bought?' checked':inCart?' packed':'')
      name.textContent=p.name
      status.textContent=bought?'✓ 已買':inCart?'在車內':money(p.price)
      if(canTrack){
        const on=p===this.guide.product
        row.setAttribute('aria-pressed',String(on))
        row.setAttribute('aria-label',(on?'停止尋找':'尋找')+p.name)
        row.title=on?'停止指引':'顯示找貨路線'
        row.onclick=()=>{
          this.track(on?null:p)
          this.render()
          if(!on&&matchMedia('(max-width:720px)').matches)this.toggle()
        }
      }
      row.append(thumbnail(p),name,status)
      el('listGoods').append(row)
    }
    const total=cart.total+missing.reduce((n,id)=>n+products[id].price,0)
    const tip=el('listTip')
    tip.classList.toggle('warn',active&&total>left)
    if(list.status==='won'){
      tip.textContent='購物成功！省下 '+money(left)
      el('listPrize').textContent='已入帳  +'+money(listReward)
    }else if(list.status==='over'){
      tip.textContent='超出預算 '+money(-left)+'，明天再挑戰！'
      el('listPrize').textContent='今日挑戰結束'
    }else{
      tip.textContent=total>left?'還差 '+money(total-left)+'，試試折扣或移除額外商品':
        missing.length?'各買 1 件 · 點商品找路':'已備齊 · 請到櫃檯結帳'
    }
  }
  navigate(position,yaw,time){
    const elGuide=el('directions')
    const info=this.guide.update(position,yaw,time)
    elGuide.hidden=!info
    if(!info)return
    elGuide.firstElementChild.style.transform='rotate('+info.angle+'rad)'
    const label=this.guide.product.name+' · '+(info.distance?info.distance+' m':'面向貨架')
    if(label!==this.label)elGuide.lastElementChild.textContent=this.label=label
  }
}
