import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const dir=resolve(dirname(fileURLToPath(import.meta.url)),'../dist')
await readFile(resolve(dir,'index.html'))
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'}
const responseHeaders={
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"frame-ancestors 'none'",
  'X-Frame-Options':'DENY',
}
const app=createServer(async(req,res)=>{
  for(const [name,value] of Object.entries(responseHeaders))res.setHeader(name,value)
  if(req.headers.host!=='127.0.0.1:4173'||!['GET','HEAD'].includes(req.method)){
    res.writeHead(403).end()
    return
  }
  const path=req.url.split('?')[0]
  const file=path==='/'?'index.html':path.slice(1)
  const mime=types[extname(file)]
  if(!mime||! /^(assets\/)?[a-zA-Z0-9_.-]+$/.test(file)){
    res.writeHead(404).end()
    return
  }
  try{
    const bytes=await readFile(resolve(dir,file))
    res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-cache','Content-Length':bytes.length})
    res.end(bytes)
  }catch{res.writeHead(404).end()}
})
app.listen(4173,'127.0.0.1',()=>console.log('vOS running at http://127.0.0.1:4173/'))
