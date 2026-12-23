import {catalog,equip} from '../systems/boutique.js'
import {money} from '../systems/products.js'

const el=id=>document.getElementById(id)

export function boutique(hud,menu,portrait,icons,back){
  const b=hud.business
  let selected
  const cards=catalog.map(item=>{
    const button=document.createElement('button')
    button.innerHTML=icons[item.key](item.index)
    const title=document.createElement('b'),label=document.createElement('small')
    title.textContent=item.name
    button.append(title,label)
    button.onclick=()=>{selected=item;render()}
    el(item.key+'Rack').append(button)
    return {item,button,label}
  })
  function render(message){
    const look=menu.look
    const balance=b.cart.balance
    const owned=item=>b.s.owned?.includes(item.id)
    const wearing=item=>look[item.key]===item.index
    el('styleBalance').textContent='錢包 '+money(balance)
    for(const {item,button,label} of cards){
      button.setAttribute('aria-pressed',String(item===selected))
      label.textContent=wearing(item)?'✓ 穿戴中':owned(item)?'已擁有':money(item.price)
      label.className=owned(item)?'unlocked':''
    }
    const {key,index,name,price}=selected
    portrait.apply({...look,[key]:index})
    const buy=el('buyStyle')
    buy.disabled=wearing(selected)||!owned(selected)&&price>balance
    buy.textContent=wearing(selected)?'已穿戴 '+name:owned(selected)?'換上 '+name:'購買並穿戴　'+money(price)
    el('tryHint').textContent=message||(wearing(selected)?'這款造型已穿戴，可以繼續試穿其他款式。':
      owned(selected)?'試穿 '+name+' · 隨時可免費換穿':
      price>balance?'還差 '+money(price-balance)+'，去收銀台賺取獎金吧！':
      '試穿 '+name+' · 購買後餘額 '+money(balance-price))
  }
  el('buyStyle').onclick=()=>{
    if(el('buyStyle').disabled)return
    const error=equip(b,menu.look,selected.id,hud.save)
    if(!error){hud.chime('paid');hud.refresh()}
    render(error||'已換上 '+selected.name+'！造型已保存。')
  }
  el('leaveShop').onclick=()=>{
    el('boutique').hidden=true
    portrait.apply(menu.look)
    back()
  }
  return ()=>{
    el('dressTitle').textContent='造型商店'
    el('boutique').hidden=false
    el('welcome').scrollTop=0
    selected=catalog.find(item=>!b.s.owned?.includes(item.id))??catalog[0]
    render()
  }
}
