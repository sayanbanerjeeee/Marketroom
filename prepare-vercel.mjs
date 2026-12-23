import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='deploy/marketroom/'
for(const name of ['public','api','lib'])mkdirSync(dir+name,{recursive:true})
const worker=readFileSync('sites/marketroom/dist/server/index.js','utf8')
const html=readFileSync('sites/marketroom/Marketroom.html','utf8')
const start=worker.indexOf('\nconst assets='),end=worker.indexOf('export default {async fetch')
assert.equal(JSON.parse(worker.slice('const html='.length,start)),html)
assert(start>0&&end>start)
assert(!worker.slice(start,end).includes('node:sqlite'))
copyFileSync('sites/marketroom/Marketroom.html',dir+'public/index.html')
writeFileSync(dir+'lib/routes.js',worker.slice(start,end)+'\nexport const routes=makeRoutes()\n')
for(const route of ['market','research','pulse','us-close']){
 const path='/api/'+route
 assert(worker.slice(start,end).includes("'"+path+"'"))
 writeFileSync(dir+'api/'+route+'.js',`import {routes} from '../lib/routes.js'
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 const url=new URL(req.url,'https://localhost')
 res.setHeader('X-Content-Type-Options','nosniff')
 return routes['${path}']({url:'/'+url.search},res)
}
`)
}
writeFileSync(dir+'package.json',JSON.stringify({private:true,type:'module',engines:{node:'24.x'}},null,2))
writeFileSync(dir+'vercel.json',JSON.stringify({framework:null,outputDirectory:'public',regions:['bom1'],headers:[{source:'/(.*)',headers:[{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Content-Type-Options',value:'nosniff'}]}]},null,2))
