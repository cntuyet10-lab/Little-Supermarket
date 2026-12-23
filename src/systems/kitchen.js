export const firstDishPrize=35,deliveryPrize=45
export const recipes=[
  ['shake','香蕉牛奶','🥛','banana milk'],
  ['fruit','雙色蘋果沙拉','🥗','greenApple apple plain'],
  ['soda','夏日水果冰','🍧','melon peach ice'],
  ['tea','香橙檸檬茶','🍹','orange lemon tea'],
  ['sandwich','起司蛋堡','🥯','bread cheese eggs'],
  ['toast','草莓厚片','🍞','toast jam straw'],
  ['latte','可可豆乳拿鐵','☕','coffee soy chocolate'],
  ['noodle','青菜香菇麵','🍜','noodles greens water'],
  ['rice','黃金蛋炒飯','🍚','rice eggs oil'],
  ['oat','蜂蜜脆穀杯','🥣','oat cocoa yogurt'],
  ['picnic','野餐分享盤','🧺','chips cola puffs'],
  ['dessert','午茶點心盒','🍪','berry mint juice']
].map(([id,name,icon,items])=>({id,name,icon,items:items.split(' ')}))

export const special=day=>recipes[day%recipes.length]

// Purchased units are immutable. Store only how many portions consumed them.
export function pantry(sales,cooked={}){
  const stock=new Map()
  const add=(id,n)=>stock.set(id,(stock.get(id)??0)+n)
  for(const sale of sales)if(sale.role==='shopper'){
    for(const line of sale.lines)add(line.id,line.qty)
  }
  for(const dish of recipes)if(cooked[dish.id]){
    for(const id of dish.items)add(id,-cooked[dish.id])
  }
  return stock
}
export function cook(b,id,save){
  const dish=recipes.find(r=>r.id===id)
  if(!dish||b.mode!=='shopper')return {error:'請先選擇購物顧客'}
  const cooked=b.s.cooked??{}
  const stock=pantry(b.pos.receipts,cooked)
  if(dish.items.some(item=>!stock.get(item)))return {error:'請先買齊食材並結帳'}
  const prize=cooked[id]?0:firstDishPrize
  const today=b.s.today
  const delivery=!today.delivered&&special(b.day)===dish?deliveryPrize:0
  if(delivery)today.delivered=true
  b.s.cooked={...cooked,[id]:(cooked[id]??0)+1}
  b.cart.balance+=prize+delivery
  const error=save()
  if(error){
    b.s.cooked=cooked
    b.cart.balance-=prize+delivery
    if(delivery)delete today.delivered
    return {error}
  }
  return {prize,delivery}
}
