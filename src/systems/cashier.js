import {Cart} from './cart.js'
import {products} from './products.js'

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
