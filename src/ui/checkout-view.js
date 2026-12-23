import {tenderFor,guestAt,wage,penalty,serviceGoal,serviceBonus,streakGoal,streakBonus} from '../systems/cashier.js'
import {money} from '../systems/products.js'
import {Checkout,methods,offers} from '../systems/checkout.js'
import {thumbnail} from './cart-view.js'
import {stampGoal,stampPrize,managerPrize} from '../systems/business.js'
import {clerks} from '../world/clerk.js'
import {forecast,listReward} from '../systems/shopping-list.js'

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
    el('payRule').textContent='成交 +'+money(wage)+'　每次找錯 −'+money(penalty)+'（扣至 0 元）'
    el('change').oninput=()=>this.error()
    el('nextGuest').onclick=()=>{this.close(true);this.serve()}
    el('settle').onclick=()=>this.awaitingScan?this.scanNext():this.settle()
    el('cancelSale').onclick=el('endSale').onclick=()=>this.close()
    this.dialog.oncancel=e=>{e.preventDefault();this.close()}
    el('sales').ontoggle=()=>this.history()
  }
  get open(){return this.dialog.open}
  continueQueue(){
    const counter=this.waitingFor
    if(!counter)return
    if(this.hud.interaction.counter!==counter||!this.hud.cart.count)this.waitingFor=null
    else if(this.hud.business.service?.lane!==counter.userData.checkout){
      this.waitingFor=null
      this.start(counter)
    }
  }
  serve(){
    if(this.hud.paused||this.hud.business.mode!=='manager')return
    const counter=this.register.displays.keys().next().value
    const guest=this.hud.business.customer()
    if(!guest)return this.hud.menu.choose(false,'貨架已空，請先在店務中心補貨')
    this.start(counter,guest)
  }
  start(counter=this.hud.interaction.counter,guest=null){
    const {hud,pos}=this
    if(this.open||!counter)return
    const lane=counter.userData.checkout
    if(!guest&&hud.cart.count&&hud.business.service?.lane===lane){
      if(hud.panel.open)hud.panel.close()
      this.waitingFor=counter
      hud.last=null
      return hud.toast('下一位就是你！留在櫃檯旁，店員會接著幫你結帳')
    }
    if(!pos.start(lane,guest??hud.cart)){
      guest?.clear()
      return hud.toast('購物車是空的，請先挑選商品')
    }
    this.cashier=!!guest
    el('shiftInfo').hidden=!guest
    el('paySlip').hidden=true
    if(guest){
      const customer=guest.guest??guestAt(pos.served)
      this.register.shift.dress(customer)
      el('guestName').textContent='今日第 '+(hud.business.cashierTask.count+1)+' 位 · '+customer.name
      this.staffBalance()
    }
    this.awaitingScan=this.scanning=false
    this.clerk=clerks[lane].name
    el('posTitle').textContent=guest?'店長收銀':this.clerk+' 幫你結帳'
    el('greeting').hidden=!!guest
    el('greeting').classList.remove('warn')
    el('greeting').textContent='歡迎光臨！我來幫你掃描這 '+pos.count+' 件商品。'
    el('cancelSale').textContent=guest?'返回巡店':'取消結帳'
    el('endSale').textContent=guest?'返回巡店':'關閉收據，繼續購物'
    el('nextGuest').hidden=!guest
    el('cashierPay').hidden=true
    el('change').value=''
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
    this.register.begin(counter,this.cashier)
    hud.sync()
    hud.save()
    this.renderScan()
    this.beginUnit()
  }
  beginUnit(){
    this.elapsed=0
    this.beeped=false
    const p=this.pos.next
    this.register.load(p)
    this.awaitingScan=this.cashier
    this.scanning=!this.cashier
    if(this.cashier){
      el('scanStage').textContent='等待掃描'
      el('settle').disabled=false
      el('settle').textContent='E　掃描'+p.name
    }
    el('scanLabel').textContent=this.cashier?'下一件商品':this.clerk+' 正在掃描'
    el('scannedName').textContent=p.name
    el('scannedPrice').textContent=money(p.price)
    el('scannedImage').replaceChildren(thumbnail(p))
    const row=this.rows.find(r=>r.line.product===p).row
    row.scrollIntoView({block:'nearest'})
    row.classList.add('reading')
  }
  scanNext(){
    if(!this.open||!this.awaitingScan)return
    this.awaitingScan=false
    this.scanning=true
    el('scanStage').textContent=el('scanLabel').textContent='正在掃描'
    el('settle').disabled=true
    el('settle').textContent='掃描中…'
  }
  update(dt){
    const {pos,register}=this
    if(!pos.active||!this.scanning)return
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
    this.scanning=false
    el('scanStage').textContent='掃描完成'
    el('scanLabel').textContent='已完成掃描'
    el('scannedName').textContent=pos.lines.length+' 種商品 · '+pos.count+' 件'
    el('scannedImage').replaceChildren(node('span','✓','bagged'))
    el('settle').disabled=false
    el('saleLines').scrollTop=0
    if(this.cashier){
      const due=pos.totals.due
      this.received=tenderFor(due)
      el('received').textContent='顧客付了 '+money(this.received)+'，請算出找零。'
      el('scannedPrice').textContent=money(due)
      register.finish(due)
      el('cashierPay').hidden=false
      el('settle').textContent='交付找零並結帳'
      el('change').focus()
      return
    }
    el('saleDiscount').hidden=el('tender').hidden=false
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
      const list=this.hud.business.shopping
      const warning=forecast(list,this.hud.cart,due)
      el('greeting').textContent=warning||'已幫你裝袋囉！共 '+money(due)+'，請選擇付款方式。'
      el('greeting').classList.toggle('warn',list?.status==='active'&&list.spent+due>list.budget)
      el('settle').textContent=({cash:'支付現金',card:'確認刷卡',digital:'確認行動支付'})[this.method]+'　'+money(due)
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
  staffBalance(){
    el('staffBalance').textContent='我的錢包 '+money(this.hud.cart.balance)
    const b=this.hud.business,{count,run}=b.cashierTask
    const hit=count>=serviceGoal
    el('shiftCount').textContent=hit?'✓ 今日已達標':'今日服務 '+count+' / '+serviceGoal
    el('shiftGoal').textContent=hit?'已達 '+serviceGoal+' 人':'獎金 +'+money(serviceBonus)
    el('shiftBar').style.width=Math.min(100,100*count/serviceGoal)+'%'
    el('shiftRun').textContent='連續找對 '+run+' 筆'
    el('shiftPerk').textContent='每 '+streakGoal+' 筆 +'+money(streakBonus)
    el('runBar').style.width=100*(run%streakGoal||Number(run>0)*streakGoal)/streakGoal+'%'
    el('support').textContent=b.working('clerk')?'支援收銀員值班中 · 代結不列入個人任務':''
  }
  settle(){
    if(el('settle').disabled||!this.pos.ready)return
    const value=el('change').value.trim()
    if(this.cashier&&!/^\d+$/.test(value))return this.error('請輸入整數找零金額。')
    const due=this.pos.totals.due
    const shop=this.hud.business.s
    if(!this.cashier&&this.method==='card'&&this.pos.stats.transactions%4===3&&!shop.cardRetry){
      shop.cardRetry=true
      this.hud.save()
      return this.error('讀卡失敗，請重新確認刷卡或更換付款方式。尚未扣款。')
    }
    const result=this.cashier?this.pos.pay('cash',this.received,this.getGameDate(),Number(value))
      :this.pos.pay(this.method,this.amount(),this.getGameDate())
    if(this.cashier&&(result.sale||result.deduction!==undefined)){
      this.hud.learning?.recordChange(due,this.received,!!result.sale)
      this.staffBalance()
    }
    if(result.deduction!==undefined){
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        el('change').animate([{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:180})
        navigator.vibrate?.(45)
      }
      el('change').value=''
      el('change').focus()
      this.hud.refresh()
      const cost=result.deduction?'已扣 '+money(result.deduction):'錢包已空，未扣款'
      return this.error(cost+'。'+result.error)
    }
    if(result.error)return this.error(result.error)
    el('settle').disabled=true
    shop.cardRetry=false
    this.hud.sync()
    this.register.paid(result.sale.due)
    this.hud.refresh(true)
    const list=this.hud.business.shopping
    const bonus=list?.status==='won'&&list.last===result.sale.id
    this.hud.chime(bonus||(this.cashier&&shop.today.combo>=2)||this.hud.business.prizeSale===result.sale.id?'combo':'paid')
    this.receipt(result.sale)
    if(el('sales').open)this.history()
  }
  receipt(sale){
    el('posBox').hidden=el('scanCard').hidden=true
    el('receipt').hidden=false
    if(sale.reward){
      const {count,run}=this.hud.business.cashierTask
      const award=this.hud.business.tillAward
      el('paySlip').hidden=false
      const lines=['服務 '+sale.guest+' +'+money(sale.reward)+'　錢包 '+money(this.hud.cart.balance),
        '今日已服務 '+count+' 人 · '+(sale.firstTry?'連續找對 '+run+' 筆':'更正成功，連續紀錄歸零')]
      if(award?.id===sale.id){
        if(award.service)lines.push('★ 服務達標 +'+money(award.service))
        if(award.streak)lines.push('★ 連續找零獎金 +'+money(award.streak))
      }
      if(this.hud.business.managerSale===sale.id)lines.push('★ 店長挑戰 +'+money(managerPrize))
      el('paySlip').textContent=lines.join('\n')
    }else{
      const won=this.hud.business.prizeSale===sale.id
      const stamps=Math.min(stampGoal,this.hud.business.stamps.size)
      el('paySlip').hidden=false
      el('paySlip').textContent=this.clerk+'　'+(sale.change?'找你 '+money(sale.change)+'，請收好！':'謝謝光臨！')+
        (won?'\n集滿 '+stampGoal+' 章！錢包 +'+money(stampPrize):'\n今日集章 '+stamps+' / '+stampGoal)
      const list=this.hud.business.shopping
      if(list?.last===sale.id){
        el('paySlip').textContent+=list.status==='won'?'\n清單完成！錢包 +'+money(listReward):'\n已超出清單預算，明天再試！'
      }else if(list?.status==='active'){
        el('paySlip').textContent+='\n清單 '+list.bought.size+' / '+list.ids.length+' · 剩餘預算 '+money(list.budget-list.spent)
      }
      el('paySlip').textContent+='\n食材已放入「我的廚房」'
      if((won||list?.last===sale.id&&list.status==='won')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
        el('paySlip').animate([{transform:'scale(.85)'},{transform:'scale(1.04)'},{transform:'none'}],{duration:470})
      }
    }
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
    const book=this.hud.business.s
    const tips=[...book.reports,book.today].reduce((total,d)=>total+(d.tips??0),0)
    el('history').replaceChildren(pair('共 '+transactions+' 筆 · '+items+' 件',money(revenue)),
      ...(this.pos.served||this.pos.deductions?[pair('收銀獎勵 +'+money(this.pos.served*wage),'找錯扣款 −'+money(this.pos.deductions))]:[]),
      ...(tips?[pair('收銀任務與連續獎金','+'+money(tips))]:[]),
      ...this.pos.receipts.reverse().map(s=>{
        const detail=node('details','')
        const role=({cashier:'收銀',staff:'店員代結',kiosk:'分流',shopper:'購物'})[s.role]
        detail.append(node('summary',s.date+' '+s.time+' '+role+' · '+methods[s.method]+' · '+s.count+' 件　'+money(s.due)),
          node('small',s.id+(s.guest?' · '+s.guest:'')))
        for(const item of s.lines)detail.append(pair(item.name+' '+money(item.unit)+' × '+item.qty,money(item.subtotal)))
        detail.append(pair('折扣',money(s.discount)),pair('實付',money(s.due)))
        if(s.method==='cash')detail.append(pair('找零',money(s.change)))
        return detail
      }))
  }
  close(next=false){
    const cancelled=this.pos.active
    this.pos.cancel()
    this.dialog.close()
    this.dialog.setAttribute('aria-labelledby','posTitle')
    this.register.end()
    this.awaitingScan=this.scanning=false
    this.hud.sync()
    this.hud.refresh()
    if(cancelled&&this.cashier&&!next)this.hud.toast('顧客的商品已退回貨架')
    if(cancelled&&!this.cashier)this.hud.toast('已取消結帳，商品仍在購物車內')
  }
}
