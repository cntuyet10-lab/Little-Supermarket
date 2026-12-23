import {hairNames,outfits} from '../player/styles.js'

export const catalog=[
  ...[90,120,150,180].map((price,i)=>({key:'hair',index:i+4,name:hairNames[i+4],price})),
  ...[150,180,210,240].map((price,i)=>({key:'outfit',index:i+4,name:outfits[i+4].name,price}))
].map(item=>({...item,id:item.key+'-'+item.index}))

export function validCloset(book,look){
  const owned=book.owned??[]
  return Array.isArray(owned)&&owned.length<=catalog.length&&new Set(owned).size===owned.length&&
    owned.every(id=>catalog.some(item=>item.id===id))&&
    catalog.every(item=>look[item.key]!==item.index||owned.includes(item.id))
}

// Try-on never touches the wallet or the saved appearance. Only this action equips a style.
export function equip(business,look,id,save){
  const item=catalog.find(item=>item.id===id)
  if(!item)return '找不到這款造型'
  const {cart,s}=business
  const owned=s.owned??[]
  const price=owned.includes(id)?0:item.price
  if(price>cart.balance)return '錢包餘額不足'
  const previous=look[item.key]
  look[item.key]=item.index
  cart.balance-=price
  if(price)s.owned=[...owned,id]
  const error=save()
  if(error){
    cart.balance+=price
    look[item.key]=previous
    s.owned=owned
    return error
  }
  return ''
}
