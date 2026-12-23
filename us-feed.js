export async function loadUS(){
 const url='https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=5y'
 const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(8500)})
 if(!r.ok)throw Error('Index unavailable')
 const {timestamp,meta,indicators}=(await r.json()).chart.result[0]
 if(meta.symbol!=='^GSPC')throw Error('Unexpected symbol')
 const time=Date.now()
 const values=timestamp.map((t,i)=>{
  const date=new Date(t*1000).toISOString().slice(0,10)
  const ready=Date.parse(date+'T22:00:00Z')
  const raw=indicators.quote[0].close[i]
  const validLast=meta.regularMarketTime*1000>=ready-3600000&&meta.regularMarketTime*1000<ready+2*3600000
  const price=raw??(validLast?meta.regularMarketPrice:null)
  return ready<=time&&Number.isFinite(price)&&price>0?[date,price]:null
 }).filter(Boolean)
 if(values.length<300)throw Error('Incomplete US series')
 return {values,received:time}
}
let cache
export function globalIndex(server){
 server.middlewares.use('/api/us-close',async(req,res)=>{
 res.setHeader('Content-Type','application/json')
 try{
  if(!cache||Date.now()-cache.received>=300000)cache=await loadUS()
  res.end(JSON.stringify(cache))
 }catch{res.statusCode=503;res.end('{}')}
 })
}
