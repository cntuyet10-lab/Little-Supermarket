import {money} from '../systems/products.js'
import {packArt} from '../world/packaging.js'

const el=id=>document.getElementById(id)
function make(tag,style,text=''){
  const node=document.createElement(tag)
  node.className=style
  node.textContent=text
  return node
}
export function thumbnail(p){
  const frame=make('span','thumb')
  frame.style.backgroundColor=p.color+'21'
  frame.setAttribute('aria-hidden','true')
  const symbols={apple:'🍎',orange:'🍊',greenApple:'🍏',lemon:'🍋',peach:'🍑',melon:'🍉',banana:'🍌',greens:'🥬',eggs:'🥚',bread:'🥖',toast:'🍞'}
  if(symbols[p.id]) frame.textContent=symbols[p.id]
  else {
    const canvas=make('canvas','mini')
    canvas.width=80
    canvas.height=105
    canvas.getContext('2d').drawImage(packArt(p).map.image,0,0,80,105)
    frame.append(canvas)
  }
  return frame
}

export class CartView {
  constructor(cart,onChange){
    this.cart=cart
    this.onChange=onChange
    this.rows=new Map()
  }
  createRow(p){
    const row=make('div','row')
    const detail=make('div','detail')
    const name=make('b','',p.name),stock=make('small','')
    detail.append(name,stock)
    const qty=make('div','qty')
    const minus=make('button','','−'),plus=make('button','','+')
    const units=make('span','units')
    minus.setAttribute('aria-label','減少'+p.name)
    plus.setAttribute('aria-label','增加'+p.name)
    minus.onclick=()=>{this.cart.remove(p);this.onChange()}
    plus.onclick=()=>{
      if(!this.cart.add(p)) el('hint').textContent=p.name+' · '+this.cart.issue(p)
      else this.onChange()
    }
    qty.append(minus,units,plus)
    const subtotal=make('strong','subtotal')
    row.append(thumbnail(p),detail,qty,subtotal)
    el('items').append(row)
    return {row,stock,subtotal,units,plus}
  }
  render(){
    for(const [p,entry] of this.rows){
      if(!this.cart.items.has(p)){
        entry.row.remove()
        this.rows.delete(p)
      }
    }
    for(const [p,q] of this.cart.items){
      if(!this.rows.has(p))this.rows.set(p,this.createRow(p))
      const {units,stock,subtotal,plus}=this.rows.get(p)
      const left=this.cart.stock.left(p)
      units.textContent=q
      stock.textContent=money(p.price)+' / 件 · '+(left?'剩 '+left:'售完')
      subtotal.textContent=money(p.price*q)
      plus.disabled=!!this.cart.issue(p)
      plus.title=this.cart.issue(p)||'增加一件'
    }
  }
}
