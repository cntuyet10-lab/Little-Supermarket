import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {driveEndpoint} from './drive.js'

const page=new URL('../Little-Supermarket.html',import.meta.url)
const drive=driveEndpoint()
const server=createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'none'; connect-src 'self' blob: data:")
  if(req.headers.host!=='127.0.0.1:5174')return res.writeHead(403).end()
  drive(req,res,async()=>{
    if(req.url==='/ready')return res.end('Little Supermarket')
    if(req.url!=='/'||req.method!=='GET')return res.writeHead(404).end()
    try{
      const html=await readFile(page)
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end(html)
    }catch{res.writeHead(500).end('Please restore Little-Supermarket.html')}
  })
})
server.listen(5174,'127.0.0.1',()=>console.log('Little Supermarket http://127.0.0.1:5174/'))
