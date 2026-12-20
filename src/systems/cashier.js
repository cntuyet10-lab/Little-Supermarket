import {Cart} from './cart.js'
import {products} from './products.js'

export const wage=15
export const penalty=2*wage
export const guests=[
  {name:'阿樂',look:'cap',color:0x3264b8,shirt:0x2ab497,hair:0x48291c},
  {name:'小桃',look:'rabbit',color:0xf66e93,shirt:0xe85c73,hair:0x87402c},
  {name:'小森',look:'glasses',color:0x148f76,shirt:0x118a80,hair:0x2e1f21},
  {name:'可可',look:'bear',color:0xd88838,shirt:0x338ab9,hair:0x583327},
  {name:'小葵',look:'flower',color:0x9454b9,shirt:0xfb9f38,hair:0x482531},
  {name:'米米',look:'panda',color:0xfaf4df,shirt:0x39476a,hair:0x292439}
]
export const guestAt=index=>guests[index%guests.length]

const orders=[
  ['milk','milk','bread'],
  ['greenApple','banana','water'],
  ['tea','chips','tea','eggs'],
  ['rice','oil','greens']
]

// A guest owns a separate wallet and reserves from the same shelves.
export function guestOrder(stock,index){
  const cart=new Cart(500,stock)
  for(const id of orders[index%orders.length])cart.add(products[id])
  if(!cart.count){
    const available=Object.values(products).find(p=>stock.left(p)>0)
    if(!available)return null
    cart.add(available)
  }
  return cart
}

export function tenderFor(total){
  return Math.ceil((total+1)/100)*100
}

export function checkChange(total,tender,answer){
  return Number.isSafeInteger(answer)&&answer>=0&&answer===tender-total
}
