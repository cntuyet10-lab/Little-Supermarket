import {products} from './products.js'

export const listReward=50
export const listSize=3

// Draw only from stock a shopper can actually put into one basket at today's prices.
// A tight budget can always be met with the regular NT$20 discount.
export function drawList(cart,previous,start,random=Math.random){
  const choices=Object.values(products).filter(p=>cart.stock.left(p)||cart.items.has(p))
  if(choices.length<listSize)return null
  for(let i=choices.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[choices[i],choices[j]]=[choices[j],choices[i]]
  }
  choices.sort((a,b)=>Number(!!previous?.ids.includes(a.id))-Number(!!previous?.ids.includes(b.id)))
  const selected=[]
  let total=0
  for(let i=0;i<choices.length&&selected.length<listSize;i++){
    const p=choices[i]
    const left=listSize-selected.length-1
    const cheapest=choices.slice(i+1).map(x=>x.price).sort((a,b)=>a-b).slice(0,left)
    if(cheapest.length<left||total+p.price+cheapest.reduce((a,b)=>a+b,0)>cart.balance)continue
    selected.push(p.id)
    total+=p.price
  }
  if(selected.length!==listSize)return null
  const margin=Math.floor(random()*9)*5-15
  let budget=Math.min(total+margin,cart.balance)
  if(budget===previous?.budget)budget+=budget>=total?-5:5
  return {ids:selected,budget:Math.max(1,budget),start}
}

// Replay only receipts made since this list appeared. Crossing the budget or
// buying the last item ends the mission, even if further orders follow.
export function progress(list,sales){
  if(!list)return null
  const bought=new Set()
  let spent=0
  for(const sale of sales.slice(list.start)){
    if(sale.role!=='shopper')continue
    spent+=sale.due
    for(const line of sale.lines)if(list.ids.includes(line.id))bought.add(line.id)
    if(spent>list.budget)return {...list,bought,spent,status:'over',last:sale.id}
    if(bought.size===list.ids.length)return {...list,bought,spent,status:'won',last:sale.id}
  }
  return {...list,bought,spent,status:'active'}
}

export function forecast(list,cart,due=cart.total){
  if(list?.status!=='active')return ''
  const missing=list.ids.filter(id=>!list.bought.has(id)&&!cart.items.has(products[id]))
  const rest=list.budget-list.spent-due
  if(rest<0)return '這筆付款會超出預算 NT$'+(-rest)+'，任務將失敗'
  if(!missing.length)return '清單已備齊，付款後獲得 NT$'+listReward
  return '付款後剩 NT$'+rest+'，還缺 '+missing.length+' 種清單商品'
}
