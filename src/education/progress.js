import {catalog} from './tasks.js'

export class Progress {
  records=Object.entries(catalog).map(([id,[topic,title,level]])=>({
    id,topic,title,level,completed:false,attempts:0,correct:0,incorrect:0,hints:0
  }))
  row(id){
    const row=this.records.find(r=>r.id===id)
    if(!row)throw RangeError('Unknown learning task')
    return row
  }
  answer(id,correct){
    const row=this.row(id)
    row.attempts++
    if(correct){row.completed=true;row.correct++}
    else row.incorrect++
  }
  hint(id){this.row(id).hints++}
  get report(){
    const sum=key=>this.records.reduce((s,r)=>s+Number(r[key]),0)
    return Object.fromEntries(['completed','attempts','correct','incorrect','hints'].map(key=>[key,sum(key)]))
  }
}
