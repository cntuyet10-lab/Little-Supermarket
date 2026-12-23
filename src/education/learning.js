import {Assistant} from '../ai/service.js'
import {exercises} from './tasks.js'
import {Progress} from './progress.js'

const el=id=>document.getElementById(id)
function node(tag,text,style){
  const n=document.createElement(tag)
  n.textContent=text
  if(style)n.className=style
  return n
}
const intentions={tutor:'給我提示',scenario:'顧客情境',advisor:'經營建議',feedback:'學習回饋'}
const demoLabel='示範模式 · 本機教材'
export class Learning {
  progress=new Progress()
  index=0
  constructor(hud){
    this.hud=hud
    this.assistant=new Assistant()
    el('onlineHelp').hidden=!(typeof __LEARNING_ONLINE__!=='undefined'&&__LEARNING_ONLINE__)
    el('allowHelp').onchange=e=>{
      this.assistant=new Assistant(e.target.checked)
      el('aiMode').textContent=e.target.checked?'連線模式 · 下次提問會傳送本題統計至 OpenAI':demoLabel
    }
    this.dialog=el('learning')
    el('learn').onclick=()=>this.show()
    el('exitLearn').onclick=()=>this.dialog.close()
    el('aiMode').textContent=demoLabel
    el('answerForm').onsubmit=e=>{e.preventDefault();this.answer()}
    el('nextTask').onclick=()=>this.choose((this.index+1)%this.tasks.length)
    el('lessonSelect').onchange=e=>this.choose(Number(e.target.value))
    for(const [kind,label] of Object.entries(intentions)){
      const button=node('button',label)
      button.onclick=()=>this.ask(kind)
      el('ask').append(button)
    }
    for(const button of this.dialog.querySelectorAll('[data-tab]')){
      button.onclick=()=>this.tab(button.dataset.tab)
    }
  }
  get open(){return this.dialog.open}
  show(){
    if(this.hud.paused)return
    this.hud.onPause()
    this.tasks=exercises(this.hud.cart,this.hud.checkout.pos.receipts.at(-1))
    el('lessonSelect').replaceChildren(...this.tasks.map((t,i)=>{
      const option=node('option',t.topic+'  ·  '+t.title)
      option.value=i
      return option
    }))
    this.tab('practice')
    this.choose(this.index)
    this.dialog.showModal()
  }
  tab(id){
    for(const button of this.dialog.querySelectorAll('[data-tab]')){
      const active=button.dataset.tab===id
      el(button.dataset.tab).hidden=!active
      button.setAttribute('aria-pressed',active)
    }
    this.report()
    if(id==='conversation')el('messages').scrollTop=el('messages').scrollHeight
  }
  choose(index){
    this.index=index
    const task=this.tasks[index]
    el('lessonSelect').value=index
    el('difficulty').textContent=task.level+'  ·  '+(index+1)+' / '+this.tasks.length
    el('question').textContent=task.question
    el('answer').value=''
    el('answer').disabled=el('check').disabled=false
    el('verdict').textContent=''
    el('guide').textContent=''
    this.report()
  }
  answer(){
    const task=this.tasks[this.index]
    const value=el('answer').value.trim()
    if(el('check').disabled)return
    if(!/^\d{1,6}$/.test(value)){
      el('verdict').textContent='請輸入整數。'
      return
    }
    const correct=Number(value)===task.answer
    this.progress.answer(task.id,correct)
    el('verdict').textContent=correct?'答對了！ '+task.formula+' → '+task.answer:'再試一次，或按「給我提示」。'
    el('answer').disabled=el('check').disabled=correct
    this.report()
  }
  recordChange(due,received,correct){
    this.progress.answer('change',correct)
    this.message('收銀練習','實收 '+received+' 元，應付 '+due+' 元。'+(correct?'找零正確！':'再核對一次找零。'))
  }
  report(){
    const r=this.progress.report
    el('mastery').value=r.completed
    el('mastery').max=this.progress.records.length
    el('completed').textContent='已完成 '+r.completed+' / '+this.progress.records.length+' 種練習'
    el('summary').textContent='作答 '+r.attempts+' 次　答對 '+r.correct+'　答錯 '+r.incorrect+'　提示 '+r.hints
    el('reportRows').replaceChildren(...this.progress.records.map(row=>{
      const item=node('div','')
      item.append(node('b',(row.completed?'✓ ':'')+row.title),node('small',row.topic+' · '+row.level),
        node('span','答對 '+row.correct+'　答錯 '+row.incorrect+'　提示 '+row.hints))
      return item
    }))
  }
  message(title,text){
    const holder=el('messages')
    const entry=node('div','')
    entry.append(node('small',title),node('div',text))
    holder.append(entry)
    while(holder.childElementCount>40)holder.firstElementChild.remove()
    holder.scrollTop=holder.scrollHeight
  }
  async ask(kind){
    const task=this.tasks[this.index]
    const row=this.progress.row(task.id)
    const request={kind,task:task.id,topic:task.topic,attempts:Math.min(9999,row.attempts),
      incorrect:Math.min(9999,row.incorrect),hints:Math.min(9999,row.hints)}
    this.message('我 · '+task.title,intentions[kind])
    el('guide').textContent='正在整理提示…'
    el('ask').disabled=true
    try{
      const {mode,reply}=await this.assistant.ask(request)
      const source=mode==='live'?'ChatGPT 引導':mode==='demo'?demoLabel:'連線或回覆異常 · 已改用本機示範'
      const detail={
        tutor:task.hint,
        scenario:task.question,
        advisor:task.id==='stock'||task.id==='restock'?'補貨時先扣掉已預訂的數量，再核對空間和預算。':'先比較總支出，再看看這項選擇能否滿足實際需要。',
        feedback:'本題試了 '+row.attempts+' 次，答對 '+row.correct+' 次。'+(row.incorrect?task.hint:row.completed?'試試下一題。':'可以先自己列式。')
      }[kind]
      if(kind==='tutor')this.progress.hint(task.id)
      const text=reply.opening+detail+reply.question
      this.message(source+' · '+task.title,text)
      if(task===this.tasks[this.index])el('guide').textContent=source+'　'+text
      this.report()
    }finally{el('ask').disabled=false}
  }
}
