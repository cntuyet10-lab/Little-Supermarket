import {products,setPrice} from './products.js'
import {Cart} from './cart.js'
import {guestAt,guestOrder,guests,cashierProgress,awardCashier} from './cashier.js'
import {drawList,progress,listReward} from './shopping-list.js'

export const goods=Object.values(products)
export const managerGoal=6,managerProfit=50,managerPrize=120
export const stampGoal=3,stampPrize=25
export const events=['社區採買日','親子野餐日','貨運塞車','限時搶購日']
export const zones=['蔬果入口','零食走道','冷藏區']
export const rates=[80,90,100,110,120]
export const upgrades={
  lights:['暖光招牌',160,1],kiosk:['自助分流機',340,2],
  cold:['冷鏈保鮮',400,2],warehouse:['擴建備貨倉',450,2],
  outlet:['加開特賣區',600,3],brand:['品牌旗艦店',1200,4]
}
export const staff={clerk:['支援收銀員',95],packer:['理貨員',75]}
export const periods=['全日','早班 6–12','午班 12–17','晚班 17–24']
export const fresh=p=>['乳品','蛋品','蔬果','烘焙'].includes(p.category)
const dayBook=()=>({revenue:0,cost:0,purchases:0,fees:0,wages:0,waste:0,served:0,lost:0,units:0,
  bonus:0,upkeep:0,restocked:0,combo:0,best:0,claimed:false})
export const profit=d=>d.revenue-d.cost-d.fees-d.wages-d.waste-d.upkeep
const byProduct=fn=>Object.fromEntries(goods.map(p=>[p.id,fn(p)]))
const limit=(n,min,max)=>Math.max(min,Math.min(max,n))
export function initialBusiness(){
  return {
    cash:3000,today:dayBook(),reports:[],tick:0,nextArrival:2,serial:0,people:[],
    deliveries:[],orders:0,misplaced:null,clean:100,autoCount:0,jam:false,cardRetry:false,
    team:{clerk:-1,packer:-1},assets:Object.fromEntries(Object.keys(upgrades).map(k=>[k,false])),
    zone:0,clearance:false,challenge:false,broken:0,chain:0,
    rates:byProduct(()=>100),reserve:byProduct(()=>0),
    lots:byProduct(p=>[[fresh(p)?2:8,p.stock]])
  }
}

export class Business {
  constructor(cart,pos,clock,notify=()=>{}){
    Object.assign(this,{cart,pos,clock,notify})
    this.mode='cashier'
    this.s=initialBusiness()
    this.minute=Math.floor(clock.minutes)
    pos.onSale=sale=>this.record(sale)
    pos.onMistake=()=>{
      this.s.today.combo=0
      this.s.today.run=0
    }
  }
  get cashierTask(){return cashierProgress(this.s.today,this.pos.receipts)}
  get stock(){return this.cart.stock}
  get day(){return this.s.reports.length}
  get shopping(){
    return progress(this.s.today.list,this.pos.receipts)
  }
  openShopping(){
    if(this.mode==='cashier')return
    const s=this.s
    if(this.mode==='shopper'&&!s.today.list){
      const list=drawList(this.cart,s.reports.at(-1)?.list,this.pos.receipts.length)
      if(list)s.today.list=list
    }
    if(s.today.opened)return
    s.today.opened=true
    // Spread initial shoppers through the aisles with staggered times to pick.
    const target=this.peak?7:5
    while(s.people.length<target&&this.arrive(true)){}
    s.nextArrival=s.tick+(this.peak?4:6)
  }
  availableForGuests(p,list=this.shopping){
    const keep=list?.status==='active'&&list.ids.includes(p.id)&&!list.bought.has(p.id)&&!this.cart.items.has(p)
    return Math.max(0,this.stock.left(p)-Number(!!keep))
  }
  get event(){return events[this.day%events.length]}
  get peak(){return [11,12,17,18,19].includes(this.clock.hour)}
  get level(){return 1+Number(this.pos.stats.transactions>=3)+Number(this.day>=2&&this.pos.stats.transactions>=7)+Number(this.day>=4&&this.pos.stats.transactions>=15)}
  get waiting(){return this.s.people.filter(g=>g.phase==='wait')}
  get guestLane(){
    if(this.service)return this.service.lane
    if(this.mode==='manager')return this.working('clerk')?2:1
    if(this.pos.lane)return this.pos.lane===2?1:2
    const first=this.s.people.find(g=>g.phase!=='pick')
    return (first?.serial??0)%2+1
  }
  get stamps(){return this.stampsToday()}
  stampsToday(before=null){
    // Today's paid receipts are the source of truth, including after a reload.
    const ids=new Set()
    const count=this.s.today.served
    if(count)for(const sale of this.pos.receipts.slice(-count)){
      if(sale===before)break
      if(sale.role==='shopper'&&sale.due>0)for(const line of sale.lines)ids.add(line.id)
    }
    return ids
  }
  get satisfaction(){
    const s=this.s,d=s.today
    return limit(Math.round(65+s.clean*.3+(s.assets.lights?5:0)-d.lost*4-(s.jam?8:0)),0,100)
  }
  get target(){return this.s.challenge?8:3}
  get goal(){return this.s.today.served>=this.target&&(!this.s.challenge||!this.s.today.lost)}
  get low(){return goods.filter(p=>this.stock.left(p)<=2)}
  get needsHelp(){
    return this.s.cash<24&&!this.s.deliveries.length&&!this.cart.count&&!this.s.people.some(g=>g.phase!=='pick')&&
      goods.every(p=>!this.stock.left(p)&&!this.s.reserve[p.id])
  }
  rescue(){
    if(!this.needsHelp)return
    this.s.cash+=120
    this.s.today.bonus+=120
    this.order({water:6})
    return '已用緊急補助訂購 6 瓶礦泉水'
  }
  held(p){
    return (this.cart.items.get(p)??0)+(this.pos.pendingGuest?.items.get(p)??0)+
      this.s.people.reduce((n,g)=>n+(g.id===p.id&&g.phase!=='pick'?g.qty:0),0)
  }
  free(p){return p.stock-this.stock.left(p)-this.held(p)}
  pending(p){return this.s.deliveries.reduce((n,d)=>n+(d.items[p.id]??0),0)}
  capacity(p){return this.free(p)+(this.s.assets.warehouse?p.stock:0)-this.pending(p)-this.s.reserve[p.id]}
  price(p){
    const rate=this.s.clearance&&this.expiring(p)?Math.min(70,this.s.rates[p.id]):this.s.rates[p.id]
    return Math.round(p.base*rate/100)
  }
  reprice(){
    for(const p of goods)if(!this.held(p))setPrice(p,this.price(p))
  }
  expiring(p){return this.s.lots[p.id][0]?.[0]<=this.day+1}
  rate(p,step){
    if(this.held(p))return '顧客或玩家已取貨，結帳後可調價'
    const i=rates.indexOf(this.s.rates[p.id])+step
    if(rates[i])this.s.rates[p.id]=rates[i]
    this.reprice()
  }
  spend(amount,field){
    if(this.s.cash<amount)return false
    this.s.cash-=amount
    if(field)this.s.today[field]+=amount
    return true
  }
  order(items){
    const lines=Object.entries(items)
    if(!lines.length)return '請先選擇商品'
    let cost=0
    for(const [id,n] of lines){
      const p=products[id]
      if(!Object.hasOwn(products,id)||!Number.isInteger(n)||n<1||n>this.capacity(p))return '超出可收貨數量'
      cost+=p.cost*n
    }
    const s=this.s,fee=this.clock.hour<11?8:15
    if(!this.spend(cost+fee))return '店舖資金不足'
    s.today.purchases+=cost
    s.today.fees+=fee
    const delayed=++s.orders%3===0||this.event==='貨運塞車'
    s.deliveries.push({items:{...items},at:s.tick+(delayed?18:6),delayed})
    return delayed?'配送延誤，可加價急送':'已下單，6 分鐘後到貨'
  }
  receive(delivery,rush=false){
    const s=this.s,index=s.deliveries.indexOf(delivery)
    if(index===-1)return
    if(rush&&!this.spend(20,'fees'))return '急送需要 NT$20'
    s.deliveries.splice(index,1)
    for(const [id,n] of Object.entries(delivery.items)){
      const p=products[id]
      const life=fresh(p)?(s.assets.cold?5:2):8
      s.lots[id].push([this.day+life,n])
      s.reserve[id]+=n
      this.restock(p)
    }
    return '貨物已送達並上架'
  }
  restock(p){
    const n=Math.min(this.free(p),this.s.reserve[p.id])
    if(n>0){
      this.stock.restore(p,n)
      this.s.reserve[p.id]-=n
      this.s.today.restocked+=n
    }
  }
  consume(p,n){
    const lots=this.s.lots[p.id]
    while(n>0&&lots.length){
      const amount=Math.min(n,lots[0][1])
      n-=amount
      lots[0][1]-=amount
      if(!lots[0][1])lots.shift()
    }
  }
  record(sale){
    const s=this.s,d=s.today
    d.served++
    if(sale.role==='shopper'){
      const list=this.shopping
      if(list?.last===sale.id&&list.status==='won')this.cart.balance+=listReward
    }
    if(sale.role==='shopper'&&sale.due>0){
      const previous=this.stampsToday(sale)
      if(previous.size<stampGoal&&this.stamps.size>=stampGoal){
        this.cart.balance+=stampPrize
        this.prizeSale=sale.id
      }
    }
    d.revenue+=sale.due
    d.units+=sale.count
    s.cash+=sale.due
    for(const line of sale.lines){
      const p=products[line.id]
      this.consume(p,line.qty)
      d.cost+=p.cost*line.qty
    }
    s.clean=Math.max(0,s.clean-7)
    if(sale.role==='cashier'){
      this.tillAward=awardCashier(d,this.pos.receipts,sale)
      this.cart.balance+=this.tillAward.service+this.tillAward.streak
      d.best=Math.max(d.best,++d.combo)
      if(d.combo%3===0){s.cash+=25;d.bonus+=25}
    }
    if(this.mode==='manager'&&sale.role!=='shopper'){
      d.managed=(d.managed??0)+1
      if(d.managed>=managerGoal&&profit(d)>=managerProfit&&!d.managerWon){
        d.managerWon=true
        this.cart.balance+=managerPrize
        this.managerSale=sale.id
        this.notify('店長挑戰成功！錢包 +NT$'+managerPrize)
      }
    }
    if(d.served%5===0&&!s.misplaced)s.misplaced=sale.lines[0].id
    if(d.served%7===0){
      const list=this.shopping
      const p=goods.find(p=>p.type==='bottle'&&this.availableForGuests(p,list))
      if(p){
        this.stock.reserve(p)
        this.consume(p,1)
        d.waste+=p.cost
        s.broken++
        this.onBreak?.(p)
        this.notify(p.name+' 破損，報廢 1 件')
      }
    }
    if(this.goal&&!d.claimed){
      d.claimed=true
      const prize=s.challenge?220:75
      d.bonus+=prize
      s.cash+=prize
      this.notify('達成今日任務，店舖獎金 +NT$'+prize)
    }
  }
  invest(id){
    const [name,cost,level]=upgrades[id]
    if(this.s.assets[id]||this.level<level)return '尚未解鎖'
    if(!this.spend(cost,'upkeep'))return '店舖資金不足'
    this.s.assets[id]=true
    return name+' 已啟用'
  }
  canSchedule(period){
    return period>=0&&this.clock.hour<[24,12,17,24][period]
  }
  hire(id,period){
    if(!Object.hasOwn(staff,id)||!Number.isInteger(period)||!periods[period])return '請選擇有效班別'
    if(!this.canSchedule(period))return '這個班別已結束'
    if(this.canSchedule(this.s.team[id]))return '已有排班'
    const [name,base]=staff[id],pay=period?base:base*2
    if(!this.spend(pay,'wages'))return '店舖資金不足'
    this.s.team[id]=period
    return name+' 已排班'
  }
  working(id){
    const period=this.s.team[id],h=this.clock.hour
    return period===0||period===(h<6?-2:h<12?1:h<17?2:3)
  }
  nextIdentity(start){
    const occupied=new Set(this.s.people.map(g=>guestAt(g.serial).name))
    const last=this.pos.receipts.findLast(s=>s.role==='cashier')?.guest
    occupied.add(this.pos.pendingGuest?.guest?.name)
    for(let i=0;i<guests.length;i++){
      const guest=guestAt(start+i)
      if(!occupied.has(guest.name)&&guest.name!==last)return start+i
    }
    return start
  }
  customer(){
    const first=this.waiting.find(g=>g!==this.service?.guest)
    const queued=first&&this.takeGuest(first)
    if(queued)return queued
    const list=this.shopping
    const order=guestOrder(this.stock,this.pos.served,p=>this.availableForGuests(p,list))
    if(order)order.guest=guestAt(this.nextIdentity(this.pos.served))
    return order
  }
  arrive(opening=false){
    const s=this.s
    if(s.people.length>=8)return false
    const list=this.shopping
    s.serial=this.nextIdentity(Math.max(s.serial,this.pos.served))
    const serial=s.serial++
    const hurry=serial%3===1,bulk=this.event==='限時搶購日'||serial%3===2
    const pool=[]
    for(const p of goods){
      if(!this.availableForGuests(p,list)||s.misplaced===p.id)continue
      const focus=[p.type==='fruit',p.category==='零食',p.category==='乳品'][s.zone]
      const hot=this.clock.weather>=3?['coffee','noodles','tea']:['ice','water','juice']
      const weight=2+(focus?3:0)+(hot.includes(p.id)?5:0)+(s.assets.outlet&&['jam','oil'].includes(p.id)?6:0)
        +(this.event==='親子野餐日'&&['bread','apple'].includes(p.id)?6:0)
        +Math.round(10*(1-p.price/p.base))
      for(let i=0;i<Math.max(1,weight);i++)pool.push(p.id)
    }
    if(!pool.length){if(!opening)s.today.lost++;return false}
    const id=pool[(serial*47+this.day*23+11)%pool.length]
    const browsing=this.mode!=='cashier'
    const delay=browsing?2+Math.min(6,s.people.length)*(this.peak?3:5):4
    const lastPick=s.people.filter(g=>g.phase==='pick').at(-1)
    const at=Math.max(s.tick+delay,browsing&&lastPick?lastPick.at+3:0)
    s.people.push({serial,id,qty:bulk?2:1,kind:hurry?'趕時間':bulk?'搶購':'一般',
      phase:'pick',at})
    return true
  }
  release(g){
    if(g.phase!=='pick')this.stock.restore(products[g.id],g.qty)
    this.s.people.splice(this.s.people.indexOf(g),1)
  }
  takeGuest(g=this.waiting[0]){
    if(!g||g.phase!=='wait'||!this.s.people.includes(g))return
    this.s.people.splice(this.s.people.indexOf(g),1)
    const guest=new Cart(1000,this.stock)
    guest.items.set(products[g.id],g.qty)
    guest.guest=guestAt(g.serial)
    return guest
  }
  serveQueue(dt,arrived){
    const guest=this.s.people.find(g=>g.phase==='wait')
    if(this.mode==='cashier'||!guest){
      this.service=null
      return false
    }
    if(this.mode==='manager'&&!this.working('clerk')&&!this.service)return false
    if(!arrived&&!this.service)return false
    // Keep the reservation on the guest while scanning. Reloading restarts the
    // animation without charging, removing the goods or creating another cart.
    this.service??={guest,lane:this.guestLane,elapsed:0,duration:2+guest.qty*1.3}
    const task=this.service
    task.elapsed+=dt*(this.mode==='shopper'&&this.working('clerk')?1.6:1)
    if(task.elapsed<task.duration)return false
    this.service=null
    const paid=this.pos.assist(this.takeGuest(task.guest),'staff',this.clock.date,task.lane)
    if(paid)this.onDeparture?.(task)
    return true
  }
  step(){
    const s=this.s
    s.tick++
    for(const d of [...s.deliveries])if(d.at<=s.tick)this.notify(this.receive(d))
    for(const g of [...s.people]){
      if(g.at>s.tick)continue
      const p=products[g.id]
      if(g.phase==='pick'&&this.availableForGuests(p)&&s.misplaced!==p.id){
        g.qty=Math.min(g.qty,this.availableForGuests(p))
        for(let i=0;i<g.qty;i++)this.stock.reserve(p)
        g.phase='walk'
        g.at=s.tick+(this.mode!=='cashier'?2:4)
      }else if(g.phase==='walk'){
        g.phase='wait'
        g.at=s.tick+(g.kind==='趕時間'?6:13)+Math.floor(this.satisfaction/25)
        if(this.mode==='cashier')this.notify(guestAt(g.serial).name+' 到櫃台了')
      }else if(g.phase==='wait'&&(this.mode==='shopper'||this.service?.guest===g)){
        continue
      }else{
        this.release(g)
        s.today.lost++
        s.today.combo=0
        this.notify('一位顧客離開了')
      }
    }
    if(s.tick>=s.nextArrival){
      const browsing=this.mode!=='cashier'
      const capacity=(this.peak?7:5)+Number(s.assets.brand)
      if(!browsing||s.people.length<capacity)this.arrive()
      const interval=browsing?(this.peak?3:5):(this.peak?5:10)
      s.nextArrival=s.tick+Math.max(2,interval-(s.assets.brand?1:0)+(s.clean<35?1:0))
    }
    if(this.working('packer')&&s.tick%6===0){
      for(const p of goods)this.restock(p)
      const items={}
      for(const p of this.low)if(this.capacity(p)>0)items[p.id]=Math.min(this.capacity(p),3)
      if(Object.keys(items).length)this.notify('理貨員 · '+this.order(items))
    }
    if(!this.waiting.length)return
    if(this.mode==='shopper')return
    const clerk=this.mode==='cashier'&&this.working('clerk')&&s.tick%2===0
    const guest=this.waiting.find(g=>g!==this.service?.guest)
    if(!guest)return
    if(clerk||(s.assets.kiosk&&!s.jam&&s.tick%3===0)){
      if(!clerk&&++s.autoCount%4===0){
        s.jam=true
        this.notify('自助機卡住，請到店務排除')
      }else if(this.pos.assist(this.takeGuest(guest),clerk?'staff':'kiosk',this.clock.date)){
        this.onDeparture?.({guest})
      }
    }
  }
  update(){
    const now=Math.floor(this.clock.minutes)
    if(this.minute===now&&!(this.clock.day>this.day&&!this.pos.active))return false
    // Time presets are cosmetic. They may not generate hours of unattended trade.
    if(now===this.minute+1)this.step()
    this.minute=now
    if(this.clock.day>this.day&&!this.pos.active)this.closeDay()
    this.reprice()
    return true
  }
  discardExpired(d=this.s.today){
    const s=this.s
    for(const p of goods){
      const lots=s.lots[p.id]
      let n=lots.filter(([expiry])=>expiry<=this.day).reduce((sum,[,q])=>sum+q,0)
      // A held unit is protected until checkout or return.
      n=Math.min(Math.max(0,n-this.held(p)),this.stock.left(p)+s.reserve[p.id])
      if(!n)continue
      const stored=Math.min(s.reserve[p.id],n)
      s.reserve[p.id]-=stored
      for(let j=stored;j<n;j++)this.stock.reserve(p)
      this.consume(p,n)
      d.waste+=p.cost*n
    }
  }
  closeDay(){
    this.service=null
    const s=this.s,d=s.today
    for(const g of [...s.people]){
      this.release(g)
      if(this.mode!=='shopper')d.lost++
    }
    s.reports.push(d)
    this.discardExpired(d)
    s.today=dayBook()
    s.team={clerk:-1,packer:-1}
    s.nextArrival=s.tick+2
    s.clearance=false
    s.clean=100
    s.chain=d.claimed?s.chain+1:0
    this.clock.minutes=this.day*1440+540
    this.minute=this.clock.minutes
    this.reprice()
    this.openShopping()
    this.notify('日結完成 · 第 '+(this.day+1)+' 天開店')
    return d
  }
}
