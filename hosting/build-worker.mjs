import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync,existsSync,rmSync} from 'node:fs'
import {assets} from './market.js'
const src=f=>read(f,'utf8')
const html=src('Marketroom.html')
const feed=src('feed.js').split('const codes=')[1]
const research=src('research-feed.js').split('const stored=')[1]
const terminal=src('terminal-api.js').split('const endpoint=')[1].split(' const dir=')[0]
const symbols=assets.map(({symbol,venue,sme})=>({symbol,venue,sme}))
const worker=`const html=${JSON.stringify(html)}
const assets=${JSON.stringify(symbols)}
function makeRoutes(){
const routes={}
{
${src('us-feed.js').replaceAll('export ','').replace('function globalIndex','function registerUS')}
routes.us=registerUS
}
const globalIndex=routes.us
delete routes.us
const server={middlewares:{use:(path,fn)=>routes[path]=fn}}
const codes=${feed.replace('export function install','function install')}
const stored=${research.replace('export function research','function research')}
const endpoint=${terminal.replace('export function terminal','function terminal')}
}
install(server)
return routes
}
export default {async fetch(request,env,ctx){
 const url=new URL(request.url)
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405})
 if(url.pathname==='/'||url.pathname==='/index.html')return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
 const routes=makeRoutes()
 if(!Object.hasOwn(routes,url.pathname))return new Response('Not found',{status:404})
 try{
  let result
  const headers=new Headers()
  const res={statusCode:200,setHeader(k,v){headers.set(k,v)},writeHead(s,h){this.statusCode=s;for(const [k,v] of Object.entries(h||{}))headers.set(k,v)},end(data){result=new Response(data,{status:this.statusCode,headers})}}
  await routes[url.pathname]({url:'/'+url.search},res)
  return result||new Response(null,{status:503})
 }catch{return Response.json({error:'Feed unavailable'},{status:503})}
}}`
rmSync('dist',{recursive:true})
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
write('dist/server/index.js',worker)
console.log('Worker built',worker.length)
