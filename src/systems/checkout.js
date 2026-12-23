import {wage,penalty,guestAt,checkChange,tenderFor} from './cashier.js'

export const methods=Object.freeze({cash:'現金',card:'信用卡',digital:'行動支付'})
export const offers=Object.freeze({
  none:{label:'無折扣',amount:()=>0},
  percent:{label:'全單 9 折',amount:total=>Math.round(total/10)},
  fixed:{label:'折抵 NT$20',amount:()=>20},
  coupon:{label:'優惠券 LITTLE30',amount:()=>30}
})

export function quote(total,offer='none'){
  if(!Number.isSafeInteger(total)||total<0||!Object.hasOwn(offers,offer)) throw RangeError('Invalid quote')
  const discount=Math.min(total,offers[offer].amount(total))
  return {original:total,discount,due:total-discount,offer}
}

function timestamp(date){
  const pad=value=>String(value).padStart(2,'0')
  return {
    date:[date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('/'),
    time:pad(date.getHours())+':'+pad(date.getMinutes())
  }
}

// The basket owns stock reservations. A checkout takes a read-only snapshot
// for scanning, and verifies it against the same live cart before settlement.
export class Checkout {
  #sales=[]
  #session=null
  #served=0
  #deductions=0
  get served(){return this.#served}
  get deductions(){return this.#deductions}
  constructor(cart) {
    this.cart=cart
    this.prefix=Date.now().toString(36).toUpperCase()
  }
  get pendingGuest(){
    const customer=this.#session?.customer
    return customer!==this.cart?customer:null
  }
  restore(sales,deductions){
    this.#sales=sales.slice()
    this.#served=sales.filter(s=>s.role==='cashier').length
    this.#deductions=deductions
  }
  // Staff and kiosks use the same scan, payment and receipt pipeline.
  assist(customer,role,date,lane=2){
    if(![1,2].includes(lane))return false
    if(this.active){
      // The other register shares the ledger but has its own scanner.
      const second=new Checkout(this.cart)
      second.#sales=this.#sales
      second.onSale=this.onSale
      return second.assist(customer,role,date,lane)
    }
    if(!['staff','kiosk'].includes(role)||!this.start(lane,customer))return false
    while(!this.ready)this.scan()
    this.#session.assist=role
    const result=this.pay('digital',null,date)
    if(!result.sale)this.cancel()
    return !!result.sale
  }
  get active(){return !!this.#session}
  get lane(){return this.#session?.lane}
  get stats(){
    return this.#sales.reduce((stats,sale)=>{
      stats.revenue+=sale.due
      stats.items+=sale.count
      stats.transactions++
      return stats
    },{revenue:0,items:0,transactions:0})
  }
  get receipts(){return this.#sales.slice()}
  start(lane,customer=this.cart) {
    if(this.active || !customer.count || ![1,2].includes(lane)) return false
    const lines=Array.from(customer.items,([product,qty])=>({
      product,qty,scanned:0,subtotal:product.price*qty
    }))
    this.#session={lane,customer,lines,count:customer.count,scanned:0,total:0,offer:'none'}
    return true
  }
  get lines(){return this.#session?.lines??[]}
  get count(){return this.#session?.count??0}
  get scanned(){return this.#session?.scanned??0}
  get next(){return this.lines.find(line=>line.scanned<line.qty)?.product}
  get ready(){return this.active && this.count===this.scanned}
  get totals(){return quote(this.#session?.total??0,this.#session?.offer)}
  scan(){
    const line=this.lines.find(row=>row.scanned<row.qty)
    if(!line)return null
    line.scanned++
    this.#session.scanned++
    this.#session.total+=line.product.price
    return line.product
  }
  select(offer,code=''){
    if(!this.ready||!Object.hasOwn(offers,offer))return false
    if(offer==='coupon'&&code.trim().toUpperCase()!=='LITTLE30')return false
    this.#session.offer=offer
    return true
  }
  cancel(){
    const guest=this.#session?.customer
    if(guest&&guest!==this.cart)guest.clear()
    this.#session=null
  }
  pay(method,tender,gameDate=new Date(),returned) {
    if(!this.ready)return {error:'請先完成商品掃描'}
    if(!Object.hasOwn(methods,method))return {error:'請選擇付款方式'}
    const {customer:cart,lane,lines,count}=this.#session
    const totals=this.totals
    if(cart.items.size!==lines.length||cart.total!==totals.original||
        lines.some(({product,qty})=>cart.items.get(product)!==qty)){
      return {error:'購物車內容已變更，請取消並重新結帳'}
    }
    if(method==='cash'){
      if(!Number.isSafeInteger(tender)||tender<0)return {error:'請輸入有效的整數金額'}
      if(tender<totals.due)return {error:'現金不足，請補足金額'}
      if(tender>cart.balance)return {error:'交付金額超過錢包餘額'}
    }
    const assist=this.#session.assist
    const staffed=cart!==this.cart&&!assist
    if(staffed){
      if(method!=='cash'||tender!==tenderFor(totals.due)||!Number.isSafeInteger(returned)||returned<0){
        return {error:'請輸入整數找零金額。'}
      }
      if(!checkChange(totals.due,tender,returned)){
        const deduction=Math.min(penalty,this.cart.balance)
        this.cart.balance-=deduction
        this.#deductions+=deduction
        this.#session.mistake=true
        this.onMistake?.()
        return {error:'找零有誤，請用收到的現金減去應付金額。',deduction}
      }
    }
    const paid=method==='cash'?tender:totals.due
    const sale=Object.freeze({
      ...(staffed?{firstTry:!this.#session.mistake}:{}),
      store:'Little Supermarket',id:'LS-'+this.prefix+'-'+String(this.#sales.length+1).padStart(4,'0'),
      guest:staffed||assist?(cart.guest??guestAt(this.served)).name:null,reward:staffed?wage:0,
      lane,role:assist??(staffed?'cashier':'shopper'),...timestamp(gameDate),method,...totals,paid,change:paid-totals.due,count,
      lines:Object.freeze(lines.map(({product,qty,subtotal})=>Object.freeze({
        id:product.id,name:product.name,unit:product.price,qty,subtotal
      })))
    })
    // Synchronous settlement. No event, audio, animation or promise runs between
    // consuming the reservation and retiring this session.
    if(!cart.checkout(sale.due))return {error:'付款失敗，請確認錢包餘額'}
    this.#session=null
    if(staffed){
      this.cart.balance+=sale.reward
      this.#served++
    }
    this.#sales.push(sale)
    this.onSale?.(sale)
    return {sale}
  }
}
