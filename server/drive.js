import {readFile,writeFile,mkdir,rename,lstat,unlink} from 'node:fs/promises'
import {join,dirname,basename} from 'node:path'
import {randomUUID} from 'node:crypto'
import {validate} from '../src/systems/save.js'

const LIMIT=4*1024*1024
const defaultRoot=process.env.OneDriveConsumer||process.env.OneDrive||
  (basename(dirname(process.cwd()))==='OneDrive'?dirname(process.cwd()):null)

// One opt-in save slot per OS account. Never accept filesystem paths from a client.
export function driveEndpoint(root=defaultRoot){
  const folder=root&&join(root,'Little Supermarket Saves')
  const file=root&&join(folder,'supermarket.json')
  let tail=Promise.resolve()
  async function read(){
    try{
      const dir=await lstat(folder)
      if(!dir.isDirectory()||dir.isSymbolicLink())throw Error()
      const info=await lstat(file)
      if(!info.isFile()||info.isSymbolicLink()||info.size>LIMIT)throw Error()
      return validate(JSON.parse(await readFile(file,'utf8')))
    }catch(err){
      if(err.code==='ENOENT')return null
      throw err
    }
  }
  return async(req,res,next)=>{
    if(req.url!=='/api/drive')return next()
    const send=(code,data={})=>{
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(data))
    }
    const host=req.headers.host
    if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||req.headers.origin!=='http://'+host||
      !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return send(403)
    if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(400)
    if(!folder)return send(503)
    let body
    try{
      const parts=[]
      let length=0
      for await(const chunk of req){
        length+=chunk.length
        if(length>LIMIT)return send(413)
        parts.push(chunk)
      }
      body=JSON.parse(Buffer.concat(parts).toString('utf8'))
      if(body.action==='write')validate(body.data)
      else if(body.action!=='read')return send(400)
    }catch{return send(400)}
    // Serialize revision checks with writes from other tabs of this server.
    tail=tail.then(async()=>{
      const current=await read()
      if(body.action==='read')return send(200,{data:current})
      if((current?.revision??null)!==body.previous)return send(409)
      await mkdir(folder,{recursive:true})
      const tmp=join(folder,randomUUID()+'.tmp')
      try{
        await writeFile(tmp,JSON.stringify(body.data),{flag:'wx',mode:0o600})
        await rename(tmp,file)
      }finally{await unlink(tmp).catch(()=>{})}
      send(200,{revision:body.data.revision})
    }).catch(()=>send(500))
    await tail
  }
}
