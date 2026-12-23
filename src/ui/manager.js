import {managerGoal,managerPrize,managerProfit,profit} from '../systems/business.js'
import {serviceGoal} from '../systems/cashier.js'
import {money} from '../systems/products.js'

const el=id=>document.getElementById(id)

export class Manager {
  constructor(hud){
    this.hud=hud
    this.b=hud.business
    this.speed=1
    el('managerTitle').onclick=()=>{
      el('managerBody').hidden=!el('managerBody').hidden
      el('managerTitle').setAttribute('aria-expanded',String(!el('managerBody').hidden))
    }
    el('schedule').onclick=()=>hud.office.show(false,2)
    el('rushTime').onclick=()=>{
      this.speed=this.speed===1?3:1
      this.render()
    }
    el('rescueTill').onclick=()=>this.help()
  }
  get guest(){return this.b.waiting.find(g=>g!==this.b.service?.guest)}
  help(){
    if(this.b.mode!=='manager'||this.hud.paused)return
    this.hud.checkout.serve()
  }
  pick(){
    const {product:p,atTill}=this.hud.interaction
    if(atTill)return this.help()
    if(!p)return this.hud.toast('靠近貨架按 E 補貨，按 M 管理店務')
    const b=this.b
    let note
    if(b.s.misplaced===p.id){
      b.s.misplaced=null
      note=p.name+' 已歸位'
    }else if(b.s.reserve[p.id]&&b.free(p)){
      b.restock(p)
      note=p.name+' 已上架'
    }else if(b.capacity(p)>0){
      note=b.order({[p.id]:Math.min(3,b.capacity(p))})
    }else return this.hud.office.show(false,1)
    this.hud.sync()
    this.hud.refresh()
    this.hud.toast(note)
  }
  render(){
    const b=this.b,s=b.s,d=s.today
    const active=b.mode==='manager'
    el('manager').hidden=!active
    el('cart').hidden=active
    el('cookbook').hidden=active
    el('shortcut').textContent=active?'排班':'購物車'
    if(!active){this.speed=1;el('money').parentElement.title='錢包餘額';return}
    el('money').textContent='店舖 '+money(s.cash)
    el('money').parentElement.title='店舖資金'
    el('managerTitle').textContent='第 '+(b.day+1)+' 天 · 店長挑戰'
    el('managerGoal').textContent='服務 '+(d.managed??0)+(d.managerWon?'':' / '+managerGoal)+' 人　淨利 '+money(profit(d))
    el('managerPrize').textContent=d.managerWon?'✓ 已入錢包 +'+money(managerPrize):'服務 '+managerGoal+' 人且淨利達 '+money(managerProfit)+'，獎勵 '+money(managerPrize)
    el('managerPrize').classList.toggle('won',!!d.managerWon)
    el('teamState').textContent='收銀 '+(b.working('clerk')?'值班中':'缺人')+' · 理貨 '+(b.working('packer')?'值班中':'未上班')
    el('managerQueue').textContent='排隊 '+b.waiting.length+' 人 · 流失 '+d.lost+' 人'+(s.jam?' · 自助機卡住':'')
    const task=b.cashierTask
    el('personal').textContent='親自收銀 '+task.count+(task.count>=serviceGoal?' 人 ✓':' / '+serviceGoal)+' · 連續找對 '+task.run+' 筆'
    el('rescueTill').textContent=this.guest?'支援排隊顧客':'我來收銀'
    el('rushTime').textContent=this.speed===1?'加速 ×3':'恢復 ×1'
    el('rushTime').setAttribute('aria-pressed',String(this.speed===3))
  }
}
