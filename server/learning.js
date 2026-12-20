import {validRequest,validReply,demo} from '../src/ai/contract.js'
import {prompt} from './prompts.js'

export async function generate(data,{key,model='gpt-4.1-mini',send=fetch}){
  if(!validRequest(data))throw Error('Bad input')
  if(!key)return {mode:'demo',reply:demo(data)}
  const instructions=prompt(data)
  const properties=Object.fromEntries(Object.entries(instructions.expected).map(([field,v])=>
    [field,{type:'string',enum:Array.isArray(v)?v:[v]}]))
  const schema={type:'object',properties,required:Object.keys(properties),additionalProperties:false}
  const res=await send('https://api.openai.com/v1/responses',{
    method:'POST',signal:AbortSignal.timeout(8500),redirect:'error',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
    body:JSON.stringify({model,store:false,max_output_tokens:320,
      instructions:'依據角色與學習狀況生成一段引導對話。從 expected 各欄選取一項，輸出指定 JSON。',
      input:JSON.stringify(instructions),text:{format:{type:'json_schema',name:'learning',strict:true,schema}}})
  })
  if(!res.ok)throw Error('Service error')
  const body=await res.json()
  const value=body.output?.find(item=>item.type==='message')?.content?.find(item=>item.type==='output_text')?.text
  if(body.status!=='completed'||typeof value!=='string'||!value.trim()||value.length>1000)throw Error('Empty response')
  const reply=JSON.parse(value)
  if(!validReply(reply,data))throw Error('Bad output')
  return {mode:'live',reply}
}

// For the local classroom only. Do not expose a billable endpoint on a public site.
export function learningEndpoint(options){
  let remaining=24,resetAt=0
  return async(req,res,next)=>{
    if(req.url!=='/api/learning')return next()
    const finish=(status,body={})=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(body))
    }
    const host=req.headers.host
    if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||req.headers.origin!=='http://'+host||
      !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return finish(403)
    if(req.method!=='POST'||req.headers['content-type']!=='application/json')return finish(400)
    if(Date.now()>resetAt){remaining=24;resetAt=Date.now()+60000}
    if(remaining--<=0)return finish(429)
    let data
    try{
      let raw=''
      req.setEncoding('utf8')
      for await(const part of req){
        raw+=part
        if(raw.length>1024)return finish(413)
      }
      data=JSON.parse(raw)
      if(!validRequest(data))return finish(400)
    }catch{return finish(400)}
    try{finish(200,await generate(data,options))}
    catch{finish(502)}
  }
}
