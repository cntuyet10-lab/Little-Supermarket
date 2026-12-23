import {validate} from '../systems/save.js'
import {money} from '../systems/products.js'

const el=id=>document.getElementById(id)
const linkKey='little-supermarket.drive'
const offline=location.protocol!=='http:'||!['localhost','127.0.0.1'].includes(location.hostname)
function description(data){
  if(!data)return '尚無進度'
  const updated=data.savedAt?new Date(data.savedAt).toLocaleString('zh-TW')+'\n':''
  return updated+'第 '+(data.book.reports.length+1)+' 天 · '+money(data.balance)+' · '+data.sales.length+' 筆交易'
}
async function request(body){
  const raw=JSON.stringify(body)
  const response=await fetch('/api/drive',{method:'POST',headers:{'Content-Type':'application/json'},
    body:raw,cache:'no-store',redirect:'error',keepalive:raw.length<18000,signal:AbortSignal.timeout(12000)})
  if(response.status===409)throw Error('另一份存檔已更新，已暫停同步。請先讀取並比對。')
  if(response.status===413)throw Error('存檔過大，請先匯出備份。')
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))
    throw Error('未連接本機 OneDrive 服務，請先匯出存檔。')
  return response.json()
}

export class Cloud {
  constructor(hud,slot,layout){
    this.hud=hud
    this.slot=slot
    this.layout=layout
    this.dialog=el('cloudDialog')
    this.message=el('driveMessage')
    this.connected=false
    this.pending=null
    this.busy=false
    if(!offline)try{
      const link=JSON.parse(localStorage.getItem(linkKey))
      if(slot.saved&&link?.local===slot.saved.revision){
        this.previous=link.remote
        this.inFlight=link.attempt
        this.recover=!!link.attempt
        this.connected=true
      }
    }catch{}
    if(offline){
      el('nativeDrive').hidden=true
      el('driveExplain').textContent='單檔版可用雲端檔案移轉進度。自動同步請使用專案的本機伺服器版。'
    }
    el('cloudStart').onclick=el('cloudSettings').onclick=()=>this.show()
    this.dialog.querySelector('.close').onclick=()=>this.dialog.close()
    el('readDrive').onclick=()=>this.run(async()=>{
      const {data}=await request({action:'read'})
      if(!data)throw Error('OneDrive 資料夾目前沒有進度。請先在原電腦啟用同步。')
      this.offer(data,true)
    })
    el('writeDrive').onclick=()=>this.run(async()=>{
      const {data}=await request({action:'read'})
      const write=async()=>{
        this.recover=false
        this.previous=data?.revision??null
        await this.upload(this.local)
        this.connected=true
        this.controls()
      }
      if(data&&data.revision!==this.previous&&data.revision!==this.local.revision){
        this.confirm('OneDrive 現有進度\n'+description(data)+'\n將以本機進度取代，無法復原。','確認覆蓋 OneDrive',write)
      }else await write()
    })
    el('driveNo').onclick=()=>this.controls()
    el('disconnect').onclick=()=>{
      this.stop()
      this.controls()
      this.message.textContent='已停止自動同步，原存檔仍保留。'
    }
    el('backupOut').onclick=()=>{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([JSON.stringify(this.local)],{type:'application/json'}))
      link.download='supermarket.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),5000)
    }
    el('backupIn').onclick=()=>el('backupFile').click()
    el('backupFile').onchange=()=>this.run(async()=>{
      const file=el('backupFile').files[0]
      el('backupFile').value=''
      if(!file)return
      if(file.size>4*1024*1024)throw Error('檔案超過 4 MB。')
      this.offer(JSON.parse(await file.text()),false)
    })
  }
  get open(){return this.dialog.open}
  get local(){return this.slot.parse(this.slot.raw)??this.slot.saved}
  show(){
    this.hud.onPause()
    this.controls()
    this.dialog.showModal()
  }
  controls(){
    el('driveConfirm').hidden=true
    el('nativeDrive').hidden=offline
    el('portable').hidden=false
    el('disconnect').hidden=!this.connected
    el('writeDrive').disabled=el('backupOut').disabled=!this.local
    this.message.textContent=(this.failure?this.failure+'\n':'')+(this.connected?'已連結 OneDrive 資料夾':'本機進度')+'\n'+description(this.local)
  }
  confirm(text,label,fn){
    this.message.textContent=text
    el('driveConfirm').hidden=false
    el('nativeDrive').hidden=el('portable').hidden=true
    el('driveOK').textContent=label
    el('driveOK').onclick=()=>this.run(fn)
  }
  offer(data,connect){
    validate(data)
    if(data.layout&&this.layout.check(data.layout))throw Error('無法載入這份佈局，原進度不變。')
    this.confirm((connect?'OneDrive':'匯入檔案')+'\n'+description(data)+'\n本機\n'+description(this.local)+
      '\n讀取將取代本機進度並返回選角。',connect?'讀取並啟用自動同步':'確認匯入',async()=>{
      const error=this.slot.write(data)
      if(error)throw Error(error)
      this.stop()
      if(connect)this.remember(data.revision)
      this.hud.save=()=>{}
      location.reload()
    })
  }
  async run(fn){
    if(this.busy)return
    this.busy=true
    this.dialog.inert=true
    try{await fn()}
    catch(e){
      this.controls()
      this.message.textContent=/[一-龥]/.test(e.message)?e.message:'操作未完成。請確認檔案格式或 OneDrive 服務。'
    }finally{
      this.dialog.inert=false
      this.busy=false
      this.flush()
    }
  }
  stop(){
    this.connected=false
    this.inFlight=null
    this.recover=false
    this.previous=null
    this.pending=null
    this.failure=''
    try{localStorage.removeItem(linkKey)}catch{}
  }
  remember(local,remote=local,attempt=null){
    try{localStorage.setItem(linkKey,JSON.stringify({local,remote,attempt}))}catch{}
  }
  async upload(data){
    // Closing a tab may interrupt an acknowledgement after the file was saved.
    if(this.recover){
      const current=(await request({action:'read'})).data?.revision
      if(current===this.inFlight)this.previous=current
      this.recover=false
    }
    this.inFlight=data.revision
    if(this.connected)this.remember(this.local.revision,this.previous,this.inFlight)
    const result=await request({action:'write',data,previous:this.previous})
    if(result.revision!==data.revision)throw Error('寫入未確認，請重試。')
    this.previous=result.revision
    this.inFlight=null
    this.remember(this.local.revision,result.revision)
    this.failure=''
    el('saveStatus').textContent='已寫入 OneDrive 資料夾 · 請等候 OneDrive 完成同步'
  }
  enqueue(raw){
    if(!this.connected)return
    this.pending=raw
    this.remember(JSON.parse(raw).revision,this.previous,this.inFlight)
    this.flush()
  }
  async flush(){
    if(this.busy||!this.connected||!this.pending)return
    this.busy=true
    const raw=this.pending
    this.pending=null
    try{await this.upload(JSON.parse(raw))}
    catch(e){
      this.stop()
      this.failure=e.message.includes('比對')?e.message:'自動同步暫停，進度已保留在本機。'
      this.hud.toast(this.failure)
      el('saveStatus').textContent=this.failure
      if(this.open)this.controls()
    }finally{
      this.busy=false
      if(this.pending)this.flush()
    }
  }
}
