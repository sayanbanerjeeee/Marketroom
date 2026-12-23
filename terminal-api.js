import {series} from './market.js'
import {DatabaseSync} from 'node:sqlite'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {mkdirSync} from 'node:fs'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
const derive=promisify(scrypt)
const digest=s=>createHash('sha256').update(s).digest('hex')
const day=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
const endpoint='https://www.nseindia.com/api/'
const store=new Map()
async function nse(path,ttl=30000){
 const prior=store.get(path)
 if(prior&&Date.now()-prior.at<ttl)return prior.promise
 const promise=fetch(endpoint+path,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(9000)}).then(r=>r.json())
 store.set(path,{promise,at:Date.now()})
 try{return await promise}catch(e){store.delete(path);throw e}
}
export function terminal(server){
 server.middlewares.use('/api/pulse',async(req,res)=>{
  res.setHeader('Content-Type','application/json')
  try{
   const params=new URL(req.url,'http://localhost').searchParams
   if(params.has('chain')){
    const sym=params.get('chain')
    if(!['NIFTY','BANKNIFTY','FINNIFTY'].includes(sym))throw Error()
    const {expiryDates}=await nse('option-chain-contract-info?symbol='+sym,3600000)
    const expiry=expiryDates.includes(params.get('expiry'))?params.get('expiry'):expiryDates[0]
    const {records:r}=await nse('option-chain-v3?type=Indices&symbol='+sym+'&expiry='+encodeURIComponent(expiry))
    const side=o=>o?[o.lastPrice,o.openInterest,o.impliedVolatility,o.totalTradedVolume,o.changeinOpenInterest]:[]
    res.end(JSON.stringify({dates:expiryDates,expiry,time:r.timestamp,spot:r.underlyingValue,rows:r.data.map(d=>[d.strikePrice,side(d.CE),side(d.PE)])}));return
   }
   const [indices,flows]=await Promise.all([nse('allIndices'),nse('fiidiiTradeReact',300000).catch(()=>[])])
   const sectors=indices.data.filter(x=>x.key.includes('SECTOR')||['NIFTY BANK','NIFTY 50','INDIA VIX'].includes(x.index))
   res.end(JSON.stringify({time:indices.timestamp,sectors,flows}))
  }catch{res.statusCode=503;res.end('{}')}
 })
 const dir=process.env.MARKETROOM_DIR||join(process.env.LOCALAPPDATA||homedir(),'.marketroom')
 mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(join(dir,'users.sqlite'))
 server.httpServer?.once('close',()=>db.close())
 db.exec(`CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY,salt TEXT,hash TEXT,data TEXT DEFAULT '{}',rev INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS games (name TEXT,day TEXT,round INTEGER,points INTEGER,PRIMARY KEY(name,day,round));`)
 const sessions=new Map(),attempts=[]
 const leaders=()=>db.prepare('SELECT name, sum(points) AS points,count(*) AS played FROM games WHERE day=? GROUP BY name ORDER BY points DESC,played DESC LIMIT 25').all(day())
 server.middlewares.use('/api/account',async(req,res)=>{
  res.setHeader('Content-Type','application/json')
  res.setHeader('Cache-Control','no-store')
  const send=(obj,status=200)=>{res.statusCode=status;res.end(JSON.stringify(obj))}
  const fail=(error,code=400)=>send({error},code)
  if(req.method!=='POST'||req.headers['content-type']!=='application/json'||!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin))return fail('Use this app on its own server.',403)
  try{
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>2000000)return fail('Workspace too large.')}
   const {action,name,password,data,rev,choice,round,owner}=JSON.parse(body)
   const token=req.headers.cookie?.match(/(?:^|; )mr_session=([a-f0-9]+)/)?.[1]
   const session=sessions.get(token)
   const user=session&&session.expires>Date.now()?session.name:null
   const profile=n=>{const x=db.prepare('SELECT name,data,rev FROM users WHERE name=?').get(n);return {...x,data:JSON.parse(x.data)}}
   if(action==='session')return send(user?profile(user):{name:null})
   if(action==='logout'){
    sessions.delete(token);res.setHeader('Set-Cookie','mr_session=; Path=/api/account; HttpOnly; SameSite=Strict; Max-Age=0')
    return send({ok:true})
   }
   if(['register','login'].includes(action)){
    while(attempts[0]<Date.now()-60000)attempts.shift()
    if(attempts.length>=12)return fail('Wait a minute before trying again.',429)
    attempts.push(Date.now())
    if(typeof name!=='string'||!/^[a-zA-Z0-9_-]{3,24}$/.test(name)||typeof password!=='string'||password.length<12||password.length>128)return fail('Use a 3–24 character handle and a 12–128 character password.')
    const prior=db.prepare('SELECT salt,hash FROM users WHERE name=?').get(name)
    const salt=prior?.salt||randomBytes(16).toString('hex')
    const hash=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864})
    if(action==='register'){
     if(prior)return fail('That handle is taken.')
     db.prepare('INSERT INTO users(name,salt,hash) VALUES(?,?,?)').run(name,salt,hash.toString('hex'))
    }else if(!prior||!timingSafeEqual(Buffer.from(prior.hash,'hex'),hash))return fail('Incorrect handle or password.',401)
    sessions.delete(token)
    const sid=randomBytes(32).toString('hex')
    sessions.set(sid,{name,expires:Date.now()+43200000})
    res.setHeader('Set-Cookie','mr_session='+sid+'; HttpOnly; SameSite=Strict; Path=/api/account; Max-Age=43200'+(req.headers.origin.startsWith('https:')?'; Secure':''))
    return send(profile(name))
   }
   if(!user||owner!==user)return fail('Sign in again to continue.',401)
   if(action==='save'){
    if(!data||typeof data!=='object'||Array.isArray(data)||!Object.values(data).every(v=>typeof v==='string'))return fail('Invalid workspace.')
    const r=db.prepare('UPDATE users SET data=?,rev=rev+1 WHERE name=? AND rev=?').run(JSON.stringify(data),user,rev)
    return r.changes?send({rev:rev+1}):fail('Workspace changed in another tab. Reload before editing.',409)
   }
   if(action==='game'){
    const date=day()
    const history=db.prepare('SELECT points FROM games WHERE name=? AND day=? ORDER BY round').all(user,date)
    const chart=i=>series({id:parseInt(digest('marketroom:'+date+':'+i).slice(0,6),16),price:101,change:1});const answer=i=>Number(chart(i)[126]>chart(i)[120])
    if(round===history.length&&round<5&&[0,1].includes(choice)){
     const points=answer(round)===choice?100:0
     db.prepare('INSERT INTO games VALUES(?,?,?,?)').run(user,date,round,points);history.push({points})
    }
    return send({date,history,leaders:leaders(),bars:chart(history.length).slice(0,121)})
   }
   fail('Unknown request')
  }catch{fail('Could not process request.')}
 })
}

