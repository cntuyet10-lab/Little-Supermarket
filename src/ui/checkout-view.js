import {money} from '../systems/products.js'
import {Checkout,methods,offers} from '../systems/checkout.js'
import {thumbnail} from './cart-view.js'

const el=id=>document.getElementById(id)
const two=n=>String(n).padStart(2,'0')
function node(tag,text,style=''){
  const n=document.createElement(tag)
  n.textContent=text
  n.className=style
  return n
}
function pair(label,value,style=''){
  const row=node('div','','spread '+style)
  row.append(node('span',label),node('b',value))
  return row
}
function choose(buttons,key,value){
  buttons.forEach(button=>button.setAttribute('aria-pressed',button.dataset[key]===value))
}

export class CheckoutView {
  constructor(hud,register,getGameDate) {
    this.hud=hud
    this.register=register
    this.getGameDate=getGameDate
    this.pos=new Checkout(hud.cart)
    this.dialog=el('pos')
    this.discounts=[...this.dialog.querySelectorAll('[data-offer]')]
    this.methods=[...this.dialog.querySelectorAll('[data-method]')]
    this.discounts.forEach(b=>b.onclick=()=>this.discount(b.dataset.offer))
    this.methods.forEach(b=>b.onclick=()=>this.payment(b.dataset.method))
    el('couponForm').onsubmit=e=>{
      e.preventDefault()
      if(!this.pos.select('coupon',el('coupon').value)){
        this.error('優惠碼無效，請輸入 LITTLE30。')
        return
      }
      this.discount('coupon',true)
    }
    el('cash').oninput=()=>{this.error();this.hint()}
    el('exact').onclick=()=>this.cash(this.pos.totals.due)
    el('hundred').onclick=()=>this.cash((this.amount()||0)+100)
    el('settle').onclick=()=>this.settle()
    el('cancelSale').onclick=el('endSale').onclick=()=>this.close()
    this.dialog.oncancel=e=>{e.preventDefault();this.close()}
    el('sales').ontoggle=()=>this.history()
  }
  get open(){return this.dialog.open}
  start(){
    const {hud,pos}=this
    const counter=hud.interaction.counter
    if(this.open||!counter)return
    const lane=counter.userData.checkout
    if(!pos.start(lane))return hud.toast('購物車是空的，請先挑選商品')
    hud.onPause()
    if(hud.panel.open)hud.panel.close()
    hud.unlockAudio()
    el('toast').hidden=true
    el('receipt').hidden=true
    el('posBox').hidden=el('scanCard').hidden=false
    el('settle').disabled=true
    el('settle').textContent='掃描中…'
    el('saleDiscount').hidden=el('tender').hidden=el('couponForm').hidden=true
    el('coupon').value=el('cash').value=''
    el('lane').textContent=two(lane)+' 號台'
    el('saleLines').replaceChildren()
    this.rows=pos.lines.map(line=>{
      const row=node('div','','sale-row')
      const product=line.product
      const detail=node('div','')
      detail.append(node('b',product.name),node('small',money(product.price)+' × '+line.qty))
      const units=node('span','','scan-qty')
      const subtotal=node('strong','')
      row.append(thumbnail(product),detail,units,subtotal)
      el('saleLines').append(row)
      return {row,units,subtotal,line}
    })
    this.error()
    this.dialog.showModal()
    this.register.begin(counter)
    this.renderScan()
    this.beginUnit()
  }
  beginUnit(){
    this.elapsed=0
    this.beeped=false
    const p=this.pos.next
    this.register.load(p)
    el('scanLabel').textContent='正在掃描'
    el('scannedName').textContent=p.name
    el('scannedPrice').textContent=money(p.price)
    el('scannedImage').replaceChildren(thumbnail(p))
    const row=this.rows.find(r=>r.line.product===p).row
    row.scrollIntoView({block:'nearest'})
    row.classList.add('reading')
  }
  update(dt){
    const {pos,register}=this
    if(!pos.active||!el('tender').hidden)return
    this.elapsed+=dt
    const duration=pos.count>12?.34:pos.count>5?.56:.92
    const progress=Math.min(this.elapsed/duration,1)
    register.move(progress)
    if(!this.beeped&&progress>=.5){
      this.beeped=true
      const p=pos.scan()
      this.hud.chime('scan')
      register.scanned(p,pos.totals.original)
      el('scanLabel').textContent='已掃描 '+pos.scanned+' / '+pos.count
      this.renderScan()
    }
    if(progress<1)return
    this.rows.forEach(({row})=>row.classList.remove('reading'))
    if(!pos.ready)return this.beginUnit()
    el('saleDiscount').hidden=el('tender').hidden=false
    el('scanStage').textContent='掃描完成'
    el('scanLabel').textContent='已完成掃描'
    el('scannedName').textContent=pos.lines.length+' 種商品 · '+pos.count+' 件'
    el('scannedImage').replaceChildren(node('span','✓','bagged'))
    el('settle').disabled=false
    el('saleLines').scrollTop=0
    choose(this.discounts,'offer','none')
    this.payment('cash')
  }
  renderScan(){
    const pos=this.pos
    el('scanProgress').max=pos.count
    el('scanProgress').value=pos.scanned
    el('scanStage').textContent='商品掃描中'
    el('progressText').textContent=pos.scanned+' / '+pos.count+' 件'
    for(const {row,line,units,subtotal} of this.rows){
      const done=line.scanned===line.qty
      row.classList.toggle('done',done)
      units.textContent=done?'✓':line.scanned+' / '+line.qty
      subtotal.textContent=line.scanned?money(line.product.price*line.scanned):'—'
    }
    this.showTotals()
  }
  showTotals(){
    const {original,discount,due,offer}=this.pos.totals
    el('grossLabel').textContent=this.pos.ready?'商品原價':'已掃描金額'
    el('gross').textContent=money(original)
    el('savingsLabel').textContent=offer==='none'?'折扣金額':offers[offer].label
    el('savings').textContent=(discount?'− ':'')+money(discount)
    el('due').textContent=money(due)
    if(!el('tender').hidden){
      this.register.finish(due)
      el('scannedPrice').textContent=money(due)
      el('settle').textContent=({cash:'確認收款',card:'確認刷卡',digital:'確認行動支付'})[this.method]+'　'+money(due)
      this.hint()
    }
  }
  discount(offer,applied=false){
    if(!this.pos.ready)return
    this.error()
    const entering=offer==='coupon'&&!applied
    // Pending codes cannot be charged as a different discount.
    if(!applied)this.pos.select(entering?'none':offer)
    el('couponForm').hidden=!entering
    el('settle').disabled=entering
    choose(this.discounts,'offer',offer)
    this.showTotals()
    if(entering)el('coupon').focus()
  }
  payment(method){
    this.error()
    this.method=method
    choose(this.methods,'method',method)
    el('cashRow').hidden=method!=='cash'
    el('available').textContent='錢包 '+money(this.hud.cart.balance)
    this.showTotals()
  }
  cash(value){
    el('cash').value=String(value)
    this.error()
    this.hint()
  }
  amount(){
    const value=el('cash').value.trim()
    return /^\d{1,7}$/.test(value)?Number(value):NaN
  }
  hint(){
    const due=this.pos.totals.due
    const amount=this.amount()
    const delta=amount-due
    el('payHint').textContent=this.method!=='cash'
      ? '模擬'+methods[this.method]+'，確認後從遊戲錢包扣款。'
      : Number.isNaN(amount)?'請輸入現金金額或選擇「剛好」。'
      : amount>this.hud.cart.balance?'超過錢包餘額'
      : delta<0?'還差 '+money(-delta):'找零 '+money(delta)
  }
  error(message=''){
    el('posError').textContent=message
    el('posError').hidden=!message
    if(message)el('posError').scrollIntoView({block:'nearest'})
  }
  settle(){
    if(el('settle').disabled||!this.pos.ready)return
    const result=this.pos.pay(this.method,this.amount(),this.getGameDate())
    if(result.error)return this.error(result.error)
    el('settle').disabled=true
    this.register.paid(result.sale.due)
    this.hud.refresh(true)
    this.hud.chime('paid')
    this.receipt(result.sale)
    this.history()
  }
  receipt(sale){
    el('posBox').hidden=el('scanCard').hidden=true
    el('receipt').hidden=false
    const paper=el('paper')
    const {transactions,revenue,items}=this.pos.stats
    paper.replaceChildren(
      node('h2',sale.store),node('small','交易編號 '+sale.id),
      node('small',sale.date+'　遊戲時間 '+sale.time+'　'+two(sale.lane)+' 號台'),
      node('hr','')
    )
    for(const line of sale.lines){
      const row=pair(line.name,money(line.subtotal))
      row.firstChild.append(node('small',money(line.unit)+' × '+line.qty))
      paper.append(row)
    }
    paper.append(node('hr',''),pair('原價 · '+sale.count+' 件',money(sale.original)),
      pair(offers[sale.offer].label,(sale.discount?'− ':'')+money(sale.discount),'saving'),
      pair('實付金額',money(sale.due),'due'),pair('付款方式',methods[sale.method]))
    if(sale.method==='cash')paper.append(pair('收到現金',money(sale.paid)),pair('找零',money(sale.change)))
    paper.append(node('hr',''),node('div','','barcode'),node('small','本次營業  '+transactions+' 筆  ·  '+items+' 件  ·  '+money(revenue)))
    paper.scrollTop=0
    this.dialog.setAttribute('aria-labelledby','receiptTitle')
    el('endSale').focus()
  }
  history(){
    const {transactions,revenue,items}=this.pos.stats
    el('history').replaceChildren(pair('共 '+transactions+' 筆 · '+items+' 件',money(revenue)),
      ...this.pos.receipts.reverse().map(s=>pair(s.time+'　'+methods[s.method]+' · '+s.count+' 件',money(s.due))))
  }
  close(){
    const cancelled=this.pos.active
    this.pos.cancel()
    this.dialog.close()
    this.dialog.setAttribute('aria-labelledby','posTitle')
    this.register.end()
    if(cancelled)this.hud.toast('已取消結帳，商品仍在購物車內')
  }
}
