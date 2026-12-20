import {validRequest,validReply,demo} from './contract.js'

export class Assistant {
  cache=new Map()
  constructor(remote=false,send=globalThis.fetch){
    this.remote=remote
    this.send=send
  }
  async ask(data){
    if(!validRequest(data))throw Error('Invalid context')
    if(!this.remote)return {mode:'demo',reply:demo(data)}
    // Repeated requests for the same hint before another attempt reuse the reply.
    const key=JSON.stringify(data.kind==='tutor'?{...data,hints:0}:data)
    if(!this.cache.has(key)){
      if(this.cache.size>=48)this.cache.delete(this.cache.keys().next().value)
      this.cache.set(key,this.request(data).catch(()=>{
        this.cache.delete(key)
        return {mode:'unavailable',reply:demo(data)}
      }))
    }
    return this.cache.get(key)
  }
  async request(data){
    const res=await this.send('/api/learning',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),signal:AbortSignal.timeout(11000)})
    if(!res.ok)throw Error('Service unavailable')
    const {mode,reply}=await res.json()
    if(!['demo','live'].includes(mode)||!validReply(reply,data))throw Error('Invalid response')
    return {mode,reply}
  }
}
