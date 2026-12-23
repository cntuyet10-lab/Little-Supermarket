import {products,setPrice} from './products.js'
import {methods,offers,quote} from './checkout.js'
import {goods,initialBusiness,rates} from './business.js'
import {dyes,hairNames,genders,outfits} from '../player/styles.js'
import {listSize} from './shopping-list.js'
import {recipes,pantry} from './kitchen.js'
import {validCloset} from './boutique.js'
import {guests,serviceGoal,serviceBonus,streakGoal,streakBonus} from './cashier.js'

export const saveKey='little-supermarket.slot.v1'
const backupKey=saveKey+'.previous'
const int=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max
const check=valid=>{if(!valid)throw Error('Invalid saved game')}
const sku=id=>typeof id==='string'&&Object.hasOwn(products,id)
const entries=record=>Object.entries(record)
function fields(record,allowed){
  check(record&&typeof record==='object'&&!Array.isArray(record))
  check(Object.keys(record).every(key=>allowed.includes(key)))
}
function validReceipt(s){
  fields(s,'firstTry store id guest reward lane role date time method original discount due offer paid change count lines'.split(' '))
  check(s.store==='Little Supermarket'&&typeof s.id==='string'&&Array.isArray(s.lines))
  check(s.guest===null||guests.some(g=>g.name===s.guest))
  check(typeof s.offer==='string'&&Object.hasOwn(offers,s.offer)&&typeof s.method==='string')
  check(typeof s.time==='string'&&/^\d{4,6}\/\d\d\/\d\d$/.test(s.date)&&int(s.reward))
  check(s.firstTry===undefined||s.role==='cashier'&&typeof s.firstTry==='boolean')
  check(/^LS-[0-9A-Z]+-\d+$/.test(s.id)&&['cashier','shopper','staff','kiosk'].includes(s.role))
  check(Object.hasOwn(methods,s.method)&&[1,2].includes(s.lane)&&/^\d{2}:\d{2}$/.test(s.time))
  check(typeof s.date==='string'&&s.lines.length>0&&int(s.paid)&&int(s.change)&&s.paid===s.due+s.change)
  let amount=0,count=0
  for(const l of s.lines){
    fields(l,['id','name','unit','qty','subtotal'])
    check(sku(l.id)&&l.name===products[l.id].name&&int(l.qty,products[l.id].stock)&&l.qty&&int(l.unit)&&l.unit>0&&l.subtotal===l.qty*l.unit)
    amount+=l.subtotal
    count+=l.qty
  }
  const q=quote(amount,s.offer)
  check(amount===s.original&&s.count===count&&s.due===q.due&&s.discount===q.discount)
}

export function validate(data){
  fields(data,'v savedAt mode revision look pose layout clock balance cart stock prices sales deductions book'.split(' '))
  const {look,cart,stock,clock,book,sales,pose}=data
  fields(look,['gender','hair','dye','outfit'])
  fields(clock,['start','minutes','mode'])
  for(const map of [stock,cart,data.prices,book.rates,book.reserve,book.lots])fields(map,Object.keys(products))
  if(data.layout!==undefined)check(Array.isArray(data.layout)&&data.layout.length===14&&data.layout.every(row=>
    Array.isArray(row)&&row.length===3&&row.every(Number.isFinite)&&Math.abs(row[0])<=10&&Math.abs(row[1])<=11&&Math.abs(row[2])<=360))
  if(data.savedAt!==undefined)check(int(data.savedAt,8640000000000000))
  check(data.mode===undefined||['shopper','cashier','manager'].includes(data.mode))
  check(data.v===1&&int(data.balance)&&int(data.deductions)&&typeof data.revision==='string')
  check(validCloset(book,look))
  for(const [key,choices] of Object.entries({gender:genders,hair:hairNames,dye:dyes,outfit:outfits}))
    check(int(look[key],choices.length-1))
  check(int(clock.start)&&Number.isFinite(new Date(clock.start).getTime())&&int(clock.mode,4))
  check(Number.isFinite(clock.minutes)&&clock.minutes>=0&&clock.minutes<1e8)
  check(Array.isArray(pose)&&pose.length===5&&pose.every(Number.isFinite)&&Math.abs(pose[0])<=10&&Math.abs(pose[1])<=11)
  check(Array.isArray(sales)&&new Set(sales.map(s=>s.id)).size===sales.length)
  sales.forEach(validReceipt)
  if(book.cooked!==undefined){
    check(book.cooked&&typeof book.cooked==='object'&&!Array.isArray(book.cooked))
    for(const [id,n] of entries(book.cooked))check(recipes.some(r=>r.id===id)&&int(n)&&n>0)
    for(const n of pantry(sales,book.cooked).values())check(int(n))
  }
  const shape=initialBusiness()
  fields(book,[...Object.keys(shape),'cooked','owned'])
  for(const key of ['assets','team'])fields(book[key],Object.keys(shape[key]))
  for(const [key,value] of entries(shape)){
    if(typeof value==='number')check(int(book[key]))
    if(typeof value==='boolean')check(typeof book[key]==='boolean')
    if(Array.isArray(value))check(Array.isArray(book[key]))
  }
  check(book.zone<=2&&book.clean<=100&&(!book.misplaced||sku(book.misplaced)))
  check(Math.abs(book.reports.length-Math.floor(clock.minutes/1440))<=1)
  for(const k of Object.keys(shape.assets))check(typeof book.assets[k]==='boolean')
  for(const k of Object.keys(shape.team))check([-1,0,1,2,3].includes(book.team[k]))
  const days=[...book.reports,book.today]
  for(const d of days)for(const k of Object.keys(shape.today))
    check(k==='claimed'?typeof d[k]==='boolean':int(d[k]))
  check(days.reduce((sum,d)=>sum+d.revenue,0)===sales.reduce((sum,s)=>sum+s.due,0))
  check(days.reduce((sum,d)=>sum+d.served,0)===sales.length)
  let offset=0
  for(const day of days){
    fields(day,[...Object.keys(shape.today),'delivered','managed','managerWon','run','tips','opened','list'])
    const served=sales.slice(offset,offset+day.served).filter(s=>s.role==='cashier').length
    if(day.delivered!==undefined)check(typeof day.delivered==='boolean')
    if(day.managed!==undefined)check(int(day.managed,day.served))
    if(day.managerWon!==undefined)check(typeof day.managerWon==='boolean')
    if(day.run!==undefined)check(int(day.run,served))
    if(day.tips!==undefined)check(int(day.tips,Math.floor(served/streakGoal)*streakBonus+(served>=serviceGoal?serviceBonus:0)))
    check(day.opened===undefined||typeof day.opened==='boolean')
    if(day.list!==undefined){
      fields(day.list,['ids','budget','start'])
      const {ids,budget,start}=day.list
      check(Array.isArray(ids)&&ids.length===listSize&&new Set(ids).size===listSize&&ids.every(sku))
      check(int(budget,2000)&&budget>0&&int(start,offset+day.served)&&start>=offset)
    }
    offset+=day.served
  }
  check(book.people.length<=8)
  for(const g of book.people){
    fields(g,['id','serial','qty','kind','at','phase'])
    check(sku(g.id)&&int(g.serial)&&int(g.qty,2)&&g.qty&&int(g.at)&&['pick','walk','wait'].includes(g.phase))
    check(['趕時間','搶購','一般'].includes(g.kind))
  }
  for(const d of book.deliveries){
    fields(d,['at','delayed','items'])
    fields(d.items,Object.keys(products))
    check(int(d.at)&&typeof d.delayed==='boolean')
    for(const [id,n] of entries(d.items))check(sku(id)&&int(n,24)&&n)
  }
  for(const [id,q] of entries(cart))check(sku(id)&&int(q)&&q)
  for(const p of goods){
    const id=p.id
    check(rates.includes(book.rates[id])&&int(stock[id],p.stock)&&int(book.reserve[id],p.stock))
    check(int(data.prices[id],p.base*2)&&data.prices[id]>0)
    const buyers=book.people.filter(g=>g.id===id&&g.phase!=='pick')
    const onHand=stock[id]+(cart[id]??0)+buyers.reduce((sum,g)=>sum+g.qty,0)
    check(onHand<=p.stock)
    const owned=onHand+book.reserve[id]
    check(owned+book.deliveries.reduce((sum,d)=>sum+(d.items[id]??0),0)<=p.stock*(book.assets.warehouse?2:1))
    let qty=0
    check(Array.isArray(book.lots[id])&&book.lots[id].every(l=>Array.isArray(l)&&l.length===2))
    for(const [expiry,n] of book.lots[id]){check(int(expiry)&&int(n)&&n);qty+=n}
    check(qty===owned)
  }
  return data
}

export function snapshot({business,look,pose,layout}){
  const {cart,pos,clock,s}=business
  return {
    v:1,savedAt:Date.now(),mode:business.mode,revision:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),
    look:{...look},pose,layout,clock:{start:clock.start.getTime(),minutes:clock.minutes,mode:clock.mode},
    balance:cart.balance,cart:Object.fromEntries([...cart.items].map(([p,q])=>[p.id,q])),
    stock:cart.stock.snapshot(pos.pendingGuest),prices:Object.fromEntries(goods.map(p=>[p.id,p.price])),
    sales:pos.receipts,deductions:pos.deductions,book:s
  }
}

export function restore(business,data){
  validate(data)
  const {cart,pos,clock}=business
  clock.start=new Date(data.clock.start)
  clock.minutes=data.clock.minutes
  clock.mode=data.clock.mode
  business.minute=Math.floor(clock.minutes)
  business.s=structuredClone(data.book)
  cart.balance=data.balance
  cart.items=new Map(entries(data.cart).map(([id,n])=>[products[id],n]))
  cart.stock.load(data.stock)
  for(const p of goods)setPrice(p,data.prices[p.id])
  pos.restore(data.sales,data.deductions)
}

// Never overwrite a different tab's newer game. Each slot write is a single setItem.
export class SaveSlot {
  constructor(getStore=()=>window.localStorage){
    try{
      this.store=getStore()
      this.raw=this.store.getItem(saveKey)
      this.saved=this.parse(this.raw)
      this.validPrimary=!!this.saved
      if(!this.saved&&this.raw!==null){
        this.saved=this.parse(this.store.getItem(backupKey))
        this.warning=this.saved?'主存檔異常，已找到上一次備份。':'無法讀取存檔，請確認後再開始新遊戲。'
      }
    }catch{this.warning='瀏覽器未開放本機儲存，本局無法存檔。'}
  }
  parse(raw){
    try{return raw?validate(JSON.parse(raw)):null}catch{return null}
  }
  write(data,replace=false){
    try{
      if(!this.store)throw Error()
      if(this.store.getItem(saveKey)!==this.raw)return '另一個分頁已存檔，本頁停止寫入。請重新整理。'
      const json=JSON.stringify(validate(data))
      if(!replace&&this.validPrimary){
        try{this.store.setItem(backupKey,this.raw)}catch{this.store.removeItem(backupKey)}
      }
      try{this.store.setItem(saveKey,json)}
      catch{this.store.removeItem(backupKey);this.store.setItem(saveKey,json)}
      this.validPrimary=true
      this.raw=json
      if(replace)this.store.removeItem(backupKey)
      return ''
    }catch{return '存檔失敗，請檢查瀏覽器儲存權限與空間。'}
  }
}
