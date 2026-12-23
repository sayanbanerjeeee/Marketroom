import {assets} from './market.js'
const stored=new Map()
const day=ms=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'2-digit',month:'2-digit',year:'numeric'}).format(ms).replaceAll('/','-')
async function load(symbol,kind){
 const now=Date.now(),ns='https://www.nseindia.com/api/'
 const bse=symbol.endsWith('.BO'),stock=encodeURIComponent(bse?symbol:symbol+'.NS'),key=encodeURIComponent(symbol)
 const urls={
  announcements:ns+'corporate-announcements?index=equities&symbol='+key+'&from_date='+day(now-90*86400000)+'&to_date='+day(now),
  insiders:ns+'corporates-pit?index=equities&symbol='+key,
  deals:ns+'snapshot-capital-market-largedeal',
  earnings:'https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/'+stock+'?symbol='+stock+'&type=quarterlyOperatingRevenue,quarterlyNetIncome,quarterlyDilutedEPS&period1='+Math.floor(now/1000-86400*730)+'&period2='+Math.ceil(now/1000),
  news:'https://news.google.com/rss/search?q='+key+(bse?'+BSE':'+NSE')+'+when:7d&hl=en-IN&gl=IN&ceid=IN:en'
 }
 const r=await fetch(urls[kind],{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error('Provider unavailable')
 if(kind==='news'){
  const xml=await r.text()
  if(!xml.includes('<rss'))throw Error('Missing feed')
  return xml
 }
 const d=await r.json()
 if(kind==='announcements')return d.filter(a=>a.symbol===symbol).slice(0,20).map(a=>[a.an_dt,a.desc,a.attchmntText,a.attchmntFile])
 if(kind==='insiders')return d.data.filter(a=>a.symbol===symbol).slice(0,20).map(a=>[a.date,a.acqName,a.personCategory,a.acqMode,a.acqtoDt,a.secAcq,a.secType,a.xbrl])
 if(kind==='deals')return Object.entries(d).filter(([k,v])=>Array.isArray(v)&&/BULK|BLOCK/.test(k)).flatMap(([k,list])=>list.map(a=>[a.date,k.includes('BULK')?'Bulk':'Block',a.symbol,a.clientName,a.buySell,a.qty,a.watp]))
 const byDate={}
 for(const row of d.timeseries.result){
  const key=row.meta.type[0]
  for(const item of row[key]||[]){
   if(!['INR','USD'].includes(item?.currencyCode)||item.periodType!=='3M'||!Number.isFinite(item.reportedValue?.raw))continue
   const period=byDate[item.asOfDate]??={}
   if(period.currency&&period.currency!==item.currencyCode)continue
   period.currency=item.currencyCode;period[key]=item.reportedValue.raw
  }
 }
 return Object.entries(byDate).sort(([a],[b])=>b.localeCompare(a)).slice(0,8)
}
export function research(server){
 server.middlewares.use('/api/research',async(req,res)=>{
  const params=new URL(req.url,'http://localhost').searchParams
  const kind=params.get('kind'),symbol=params.get('symbol')
  if(!['earnings','announcements','insiders','deals','news'].includes(kind)||!assets.slice(4).some(a=>a.symbol===symbol)){res.writeHead(400);res.end();return}
  const key=kind==='deals'?kind:kind+symbol
  let entry=stored.get(key)
  if(!entry||Date.now()-entry.time>300000){
   entry={time:Date.now(),promise:load(symbol,kind)}
   if(stored.size>=500)stored.delete(stored.keys().next().value)
   stored.set(key,entry)
  }
  res.setHeader('Content-Type','application/json')
  try{res.end(JSON.stringify({data:await entry.promise,at:entry.time}))}
  catch{stored.delete(key);res.statusCode=503;res.end('{}')}
 })
}
