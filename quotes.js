import intraday from './intraday.json' with {type:'json'}
import snapshot from './opening-snapshot.json' with {type:'json'}
import {assets,fmt} from './market.js'
export const online=location.protocol!=='file:'
const quotes=new Map(),pending=new Map()
export const quote=(id,p=0)=>quotes.get(id+'-'+p)
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit'})
const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short'})
export const stamp=q=>q?date.format(q.at*1000)+' · '+clock.format(q.at*1000)+' IST':'Waiting for quote'
export const lag=q=>!q?'Unavailable':q.snapshot?'Snapshot':q.stale?'Cached':Date.now()/1000-q.at>1800?'Last quote':Date.now()/1000-q.at>100?'Delayed':'Updating'
export const pct=q=>(q.change>=0?'+':'')+fmt(q.change*100/(q.price-q.change))+'%'
export function instrument(a){
 if(!online)return a
 const q=quote(a.id)
 return q?{...a,...q}:{...a,unavailable:true,price:0,change:0}
}

export async function fetchQuote(id,p=0){
 const key=id+'-'+p
 if(pending.has(key))return pending.get(key)
 const cached=quote(id,p)
 if(p===6&&cached&&!cached.stale&&Date.now()-cached.fetchedAt<30000)return cached
 const run=async()=>{
  const last=quote(id,p)
  try{
   const url='/api/market?id='+id+'&p='+p
   let r=await fetch(url,{signal:AbortSignal.timeout(18000)})
   if(!r.headers.get('content-type')?.includes('application/json')&&location.host==='127.0.0.1:5187'){
    r=await fetch('http://127.0.0.1:5190'+url,{signal:AbortSignal.timeout(18000)})
   }
   if(!r.ok)throw Error('Unavailable')
   const q=await r.json()
   if(q?.id!==id||!q.rows?.length)throw Error('Missing chart')
   q.fetchedAt=Date.now()
   if(quotes.size>=180&&!quotes.has(key))quotes.delete(quotes.keys().next().value)
   quotes.set(key,q)
   return q
  }catch{
   if(!last&&!p&&intraday[id]){
    const cached=intraday[id]
    quotes.set(key,cached)
    return cached
   }
   if(!last&&p>=3&&p<=6&&snapshot[id]){
    const rows=snapshot[id].slice(-[0,0,21,63,125,250,1300][p])
    const [at,,, ,price]=rows.at(-1)
    const sample={id,p,at,price,change:price-rows[0][1],rows,stale:true,snapshot:true}
    quotes.set(key,sample)
    return sample
   }
   if(last)last.stale=true
   return last
  }finally{pending.delete(key)}
 }
 const task=run();pending.set(key,task);return task
}
export function ticker(){
 return assets.slice(0,4).map(a=>{
  const q=quote(a.id)
  return `<a href="#markets/${a.id}"><b>${a.symbol}</b>${q?`<strong>${fmt(q.price)}</strong><span class="${q.change>=0?'up':'down'}">${pct(q)}</span><small>${lag(q)} · ${stamp(q)}</small>`:'<small>'+(online?'Awaiting quote':'Offline')+'</small>'}</a>`
 }).join('')
}


export async function eachInstrument(ids,alive,process){
 const queue=Array.from(ids)
 let cursor=0
 async function next(){
  while(cursor<queue.length&&alive()){
   const id=queue[cursor++]
   await process(id)
  }
 }
 await Promise.all(Array.from({length:Math.min(queue.length,4)},next))
}
