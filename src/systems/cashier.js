import {Cart} from './cart.js'
import {products} from './products.js'

export const wage=15
export const penalty=2*wage
export const serviceGoal=10,serviceBonus=100,streakGoal=3,streakBonus=30

export function cashierProgress(day,sales){
  const count=sales.slice(sales.length-day.served).filter(s=>s.role==='cashier').length
  return {count,run:day.run??0,tips:day.tips??0}
}

export function awardCashier(day,sales,sale){
  const {count,run}=cashierProgress(day,sales)
  day.run=sale.firstTry?run+1:0
  const service=count===serviceGoal?serviceBonus:0
  const streak=day.run&&day.run%streakGoal===0?streakBonus:0
  day.tips=(day.tips??0)+service+streak
  return {id:sale.id,service,streak}
}
export const guests=[
  {name:'阿樂',look:'cap',color:0x3264b8,shirt:0x2ab497,hair:0x48291c},
  {name:'小桃',look:'rabbit',color:0xf66e93,shirt:0xe85c73,hair:0x87402c},
  {name:'小森',look:'glasses',color:0x148f76,shirt:0x118a80,hair:0x2e1f21},
  {name:'可可',look:'bear',color:0xd88838,shirt:0x338ab9,hair:0x583327},
  {name:'小葵',look:'flower',color:0x9454b9,shirt:0xfb9f38,hair:0x482531},
  {name:'米米',look:'panda',color:0xfaf4df,shirt:0x39476a,hair:0x292439},
  {name:'布丁',look:'sprout',color:0xfbd242,shirt:0x36a675,hair:0x6c3924},
  {name:'小晴',look:'bow',color:0x9363cf,shirt:0xff9fbd,hair:0x372a4b},
  {name:'阿澄',look:'cat',color:0xf4893d,shirt:0x459ccf,hair:0xa54527},
  {name:'樂樂',look:'phones',color:0x3e497b,shirt:0xaf78de,hair:0x382b23}
]
export const guestAt=index=>guests[index%guests.length]

const orders=[
  ['milk','milk','bread'],
  ['greenApple','banana','water'],
  ['tea','chips','tea','eggs'],
  ['rice','oil','greens']
]

// A guest owns a separate wallet and reserves from the same shelves.
export function guestOrder(stock,index,available=p=>stock.left(p)){
  const cart=new Cart(500,stock)
  for(const id of orders[index%orders.length])if(available(products[id]))cart.add(products[id])
  if(!cart.count){
    const fallback=Object.values(products).find(p=>available(p)>0)
    if(!fallback)return null
    cart.add(fallback)
  }
  return cart
}

export function tenderFor(total){
  return Math.ceil((total+1)/100)*100
}

export function checkChange(total,tender,answer){
  return Number.isSafeInteger(answer)&&answer>=0&&answer===tender-total
}
