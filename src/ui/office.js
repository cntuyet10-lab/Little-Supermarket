import {goods,profit,upgrades,staff,periods,zones} from '../systems/business.js'
import {products,money} from '../systems/products.js'
import {guestAt} from '../systems/cashier.js'
import {thumbnail} from './cart-view.js'

const el=id=>document.getElementById(id)
function node(tag,text='',style=''){
  const e=document.createElement(tag)
  e.textContent=text
  e.className=style
  return e
}
function action(label,fn,disabled=false){
  const b=node('button',label)
  b.disabled=disabled
  b.onclick=fn
  return b
}
function row(title,text,...buttons){
  const wrap=node('div','','officeRow'),group=node('div')
  group.append(node('b',title),node('small',text))
  wrap.append(group,...buttons)
  return wrap
}
const labels=['今日','進貨調價','排班擴建','日結']
const benefits={
  lights:'入口照明與滿意度 +5',kiosk:'每 3 分鐘分流一人，卡機可修復',
  cold:'新進生鮮保鮮 5 天',warehouse:'額外備貨空間，容量加倍',
  outlet:'開放 2 號台旁果醬、食用油專區',brand:'吸引更多來客'
}
export class Office {
  constructor(hud,business){
    this.hud=hud
    this.biz=business
    this.dialog=el('office')
    this.content=el('officeContent')
    this.tab=0
    this.draft={}
    this.filter='全部'
    this.shift=0
    this.dialog.querySelector('.close').onclick=()=>this.dialog.close()
    el('manage').onclick=()=>this.show()
    this.tabs=labels.map((t,i)=>action(t,()=>{
      this.confirm=false
      this.tab=i
      this.render()
    }))
    this.dialog.querySelector('nav').append(...this.tabs)
  }
  get open(){return this.dialog.open}
  show(onBreak=false,tab=0){
    if(this.hud.paused&&!onBreak)return
    this.hud.onPause()
    this.confirm=false
    this.draft={}
    this.tab=tab
    this.render()
    this.dialog.showModal()
  }
  commit(message){
    const top=this.content.scrollTop
    this.hud.sync()
    this.hud.refresh()
    this.render(message)
    this.content.scrollTop=top
  }
  render(note=''){
    const b=this.biz,s=b.s
    this.tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(i===this.tab)))
    el('officeTop').textContent='Lv.'+b.level+'　店舖資金 '+money(s.cash)+'　·　第 '+(b.day+1)+' 天 '+b.clock.time
    this.content.replaceChildren()
    this.content.scrollTop=0
    el('officeNote').textContent=note
    const renderTab=[this.overview,this.inventory,this.team,this.report][this.tab]
    renderTab.call(this,b,s)
  }
  overview(b,s){
    const d=s.today,c=this.content
    const kpis=node('div','','kpis')
    for(const [label,value] of [['營收',money(d.revenue)],['淨利',money(profit(d))],['滿意度',b.satisfaction+'%']]){
      const cell=node('div',label)
      cell.append(node('strong',value))
      kpis.append(cell)
    }
    c.append(kpis,row(b.event+' · '+(b.peak?'尖峰時段':'一般時段'),
      '排隊 '+b.waiting.length+' 人 · 流失 '+d.lost+' 人 · 即將缺貨 '+b.low.length+' 種'))
    const task=row(d.claimed?'店舖任務完成':'店舖任務',
      '服務 '+d.served+' / '+b.target+' 人'+(s.challenge?'，零流失':'')+' · 獎金 '+money(s.challenge?220:75)+' · 連續 '+s.chain+' 天')
    const meter=node('progress')
    meter.max=b.target
    meter.value=d.served
    task.firstChild.append(meter)
    c.append(task)
    if(!d.served&&!d.lost)c.append(row('挑戰規則','開店後第一筆交易前可選',
      action(s.challenge?'切回一般':'零流失挑戰',()=>{s.challenge=!s.challenge;this.commit()})))
    if(b.needsHelp)c.append(row('貨架已空','申請一次緊急補貨，恢復營業',action('申請補助',()=>this.commit(b.rescue()))))
    if(s.jam)c.append(row('自助機卡住','暫停自動服務',action('排除卡機',()=>{s.jam=false;this.commit('機台恢復運作')})))
    if(s.misplaced)c.append(row(products[s.misplaced].name+' 放錯架','顧客找不到這件商品',action('歸位',()=>{s.misplaced=null;this.commit('商品已放回正確貨架')})))
    c.append(row('清潔度 '+s.clean+'%','環境整潔可以增加顧客耐心',
      action('清掃',()=>{s.clean=100;this.commit('賣場煥然一新')},s.clean===100)))
    c.append(node('h3','賣場顧客 · '+s.people.length+' 人'))
    if(b.mode==='shopper')c.append(node('p','店員自動服務其他顧客，你只需要結自己的帳。'))
    for(const g of s.people){
      const phase={pick:'挑選中',walk:'前往櫃台',wait:b.mode==='shopper'?
        (g===b.service?.guest?'店員結帳中':'等待店員'):'排隊中，還能等 '+(g.at-s.tick)+' 分鐘'}[g.phase]
      c.append(row(guestAt(g.serial).name+' · '+g.kind,products[g.id].name+' × '+g.qty+' · '+phase))
    }
    if(!this.hud.menu.open)c.append(action('設計賣場佈局',()=>{this.dialog.close();this.hud.designer.show()}))
  }
  inventory(b,s){
    const c=this.content
    for(const d of s.deliveries){
      const list=Object.entries(d.items).map(([id,q])=>products[id].name+' × '+q)
      c.append(row((d.delayed?'延遲配送':'配送中')+' · '+(d.at-s.tick)+' 分鐘後到貨',list.join('、'),
        action('急送 $20',()=>this.commit(b.receive(d,true)))))
    }
    c.append(row('即期出清','剩 1 天的商品 7 折，已取貨的商品暫不調價',
      action(s.clearance?'停止促銷':'開啟促銷',()=>{s.clearance=!s.clearance;b.reprice();this.commit()})))
    const tools=node('div','','supply')
    const select=node('select')
    select.setAttribute('aria-label','篩選商品')
    for(const name of ['全部','可進貨','低庫存','即期',...new Set(goods.map(p=>p.category))])select.append(new Option(name,name))
    select.value=this.filter
    select.onchange=()=>{this.filter=select.value;this.render()}
    const fee=b.clock.hour<11?8:15
    const cost=Object.entries(this.draft).reduce((sum,[id,q])=>sum+products[id].cost*q,0)
    tools.append(select,action('批次下單 '+money(cost+fee),()=>{
      const before=s.orders,msg=b.order(this.draft)
      if(s.orders>before)this.draft={}
      this.commit(msg)
    },!cost))
    c.append(tools,node('small','每批運費 '+money(fee)+' · 到貨自動上架。進貨上限扣除購物車與在途數量。'))
    const candidates=goods.filter(p=>this.filter==='全部'||p.category===this.filter||
      this.filter==='可進貨'&&b.capacity(p)>0||this.filter==='低庫存'&&b.stock.left(p)<=2||this.filter==='即期'&&b.expiring(p))
    candidates.sort((a,p)=>b.capacity(p)-b.capacity(a))
    if(!candidates.length)c.append(node('p','目前沒有符合條件的商品。'))
    for(const p of candidates){
      const id=p.id,n=this.draft[id]??0,cap=b.capacity(p)
      const details='架上 '+b.stock.left(p)+' / '+p.stock+' · 備貨 '+s.reserve[id]+' · 進價 $'+p.cost+
        (b.expiring(p)?' · 即期':'')
      const line=row(p.name+'　$'+p.price,details)
      line.prepend(thumbnail(p))
      const controls=node('div','','skuControls')
      const counter=(name,delta,fn,disabled)=>{
        const btn=action(delta<0?'−':'+',fn,disabled)
        btn.setAttribute('aria-label',p.name+name+(delta<0?'減少':'增加'))
        return btn
      }
      const draft=delta=>{
        if(n+delta)this.draft[id]=n+delta
        else delete this.draft[id]
        const top=c.scrollTop
        this.render()
        c.scrollTop=top
      }
      controls.append(counter('售價',-1,()=>this.commit(b.rate(p,-1)),s.rates[id]===80),
        node('span',s.rates[id]+'%'),counter('售價',1,()=>this.commit(b.rate(p,1)),s.rates[id]===120),
        counter('進貨',-1,()=>draft(-1),!n),node('span','進 '+n),counter('進貨',1,()=>draft(1),n>=cap))
      if(s.reserve[id]&&b.free(p))line.append(action('補貨',()=>{b.restock(p);this.commit()}))
      line.append(controls)
      c.append(line)
    }
  }
  team(b,s){
    const c=this.content,select=node('select')
    if(!b.canSchedule(this.shift))this.shift=0
    periods.forEach((name,i)=>{
      const opt=new Option(name,String(i))
      opt.disabled=!b.canSchedule(i)
      select.append(opt)
    })
    select.value=String(this.shift)
    select.setAttribute('aria-label','選擇班別')
    select.onchange=()=>{this.shift=Number(select.value);this.render()}
    c.append(node('h3','今日排班'),node('p',b.mode==='manager'?
      '店長負責一號台，僱用收銀員後二號台會自動服務排隊顧客。薪資從店舖資金支付。':
      '購物模式已有兩位常駐店員。支援收銀員只負責加速裝袋，切換店長後會接管二號台。'),select)
    for(const [id,[name,pay]] of Object.entries(staff)){
      const current=s.team[id],hired=b.canSchedule(current)
      c.append(row(name,id==='packer'?'每 6 分鐘補貨，低庫存自動下單':b.mode==='manager'?'二號台自動結帳，不占個人任務名額':'店員服務其他顧客速度 ×1.6',
        action(hired?periods[current]+(b.working(id)?' · 值班中':' · 待上班'):'僱用 $'+pay*(this.shift?1:2),()=>this.commit(b.hire(id,this.shift)),hired)))
    }
    c.append(node('h3','推薦招牌位置'))
    const layout=node('div','','supply')
    zones.forEach((z,i)=>layout.append(action(z,()=>{s.zone=i;this.commit('已調整商品曝光位置')},s.zone===i)))
    c.append(layout,node('h3','店舖升級'),node('small','Lv.2 完成 3 筆交易 · Lv.3 第 3 天起累計 7 筆 · Lv.4 第 5 天起累計 15 筆'))
    for(const [id,[name,cost,level]] of Object.entries(upgrades)){
      c.append(row(name,benefits[id],action(s.assets[id]?'已啟用':b.level<level?'Lv.'+level:'升級 $'+cost,()=>this.commit(b.invest(id)),s.assets[id]||b.level<level)))
    }
  }
  report(b,s){
    const c=this.content
    const sheet=(d,day)=>{
      const wrap=node('details')
      wrap.open=d===s.today||day===b.day
      wrap.append(node('summary','第 '+day+' 天 · '+d.served+' 人 · 淨利 '+money(profit(d))))
      for(const [label,value] of [['營收',d.revenue],['已售商品成本',d.cost],['進貨支出（入庫）',d.purchases],['運費',d.fees],
        ['薪資',d.wages],['報廢損失',d.waste],['升級支出',d.upkeep],['額外獎金',d.bonus]]){
        wrap.append(row(label,money(value)))
      }
      wrap.append(node('p','售出 '+d.units+' 件 · 流失 '+d.lost+' 人 · 最佳連擊 '+d.best+' 次 · 補貨 '+d.restocked+' 件'))
      if(d.managed)wrap.append(row('店長當班服務 '+d.managed+' 人',d.managerWon?'獎勵已入錢包':'挑戰未達標'))
      if(d.tips)wrap.append(row('個人收銀任務獎金',money(d.tips)+'（已入錢包）'))
      return wrap
    }
    c.append(node('p','日結將送走未結帳顧客、清除過期庫存，並跳到隔天上午 9 點。淨利按已售成本計算，獎金另計。'))
    if(this.confirm)c.append(action('返回',()=>{this.confirm=false;this.render()}))
    c.append(action(this.confirm?'確認日結並開店':'結束今天',()=>{
      if(!this.confirm){this.confirm=true;this.render();return}
      b.closeDay()
      this.confirm=false
      this.draft={}
      this.commit('已日結，昨日報表已保存')
    }),sheet(s.today,b.day+1))
    for(let i=b.day-1;i>=0;i--)c.append(sheet(s.reports[i],i+1))
  }
}
