import {globalIndex} from './us-feed.js'
import {terminal} from './terminal-api.js'
import {research} from './research-feed.js'
import {assets} from './market.js'
const codes=assets.map((a,i)=>['^NSEI','^BSESN','^NSEBANK','^CNXIT'][i]||(a.venue==='BSE'?a.symbol:a.symbol+(a.sme?'-SM':'')+'.NS'))
const ranges=['1d','5d','1mo','3mo','6mo','1y','5y','10y'], intervals=['1m','5m','1h','1d','1d','1d','1d','1d']
const cache=new Map(),running=new Map()
let busy=0
const queue=[]
async function pull(id,p){
 if(busy>=5)await new Promise(resolve=>queue.push(resolve))
 busy++
 try{
 const url='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(codes[id])+'?interval='+intervals[p]+'&range='+ranges[p]
 const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(7500)})
 if(!r.ok)throw Error('Quote source '+r.status)
 const {meta,timestamp,indicators}= (await r.json()).chart.result[0]
 const q=indicators.quote[0]
 const rows=timestamp.map((t,i)=>[t,q.open[i],q.high[i],q.low[i],q.close[i],q.volume[i]]).filter(row=>row.slice(1,5).every(n=>Number.isFinite(n)&&n>0))
 const at=meta.regularMarketTime,price=meta.regularMarketPrice,base=p?rows[0]?.[1]:meta.previousClose||meta.chartPreviousClose
 if(!rows.length||!Number.isFinite(price)||!Number.isFinite(at)||!base)throw Error('Incomplete response')
 const end=rows.at(-1)
 if(at>=end[0]&&Math.floor((at+19800)/86400)===Math.floor((end[0]+19800)/86400)){end[4]=price;end[2]=Math.max(end[2],price);end[3]=Math.min(end[3],price)}
 return {id,p,at,price,change:price-base,rows,received:Date.now()}
 }finally{busy--;queue.shift()?.()}
}
async function get(id,p){
 const k=id+'-'+p,old=cache.get(k)
 if(old&&Date.now()-old.received<(p>=6?300000:p?45000:11500))return old
 if(!running.has(k))running.set(k,pull(id,p).then(data=>{if(cache.size>=300)cache.delete(cache.keys().next().value);cache.set(k,data);return data})
 .catch(e=>{console.warn(codes[id],e.message);return old?{...old,stale:true}:null}).finally(()=>running.delete(k)))
 return running.get(k)
}
export function install(server){globalIndex(server);research(server);terminal(server)
 server.middlewares.use('/api/market',async(req,res)=>{
  const params=new URL(req.url,'http://localhost').searchParams
  const id=Number(params.get('id')),p=Number(params.get('p'))
  if(!Number.isInteger(id)||!codes[id]||!Number.isInteger(p)||!ranges[p]){res.writeHead(400);res.end();return}
  const data=await get(id,p)
  res.writeHead(data?200:503,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
 })
}



