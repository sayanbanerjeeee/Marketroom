import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs'
import {parse} from 'csv-parse/sync'
import {unzipSync} from 'fflate'
const day=new Date(Date.now()+19800000).toISOString().slice(0,10)
const old=existsSync('stocks.json')?JSON.parse(readFileSync('stocks.json')):null
if(old?.asOf===day&&process.argv.includes('--daily'))process.exit(0)
const base='https://nsearchives.nseindia.com/'
const urls={EQ:base+'content/equities/EQUITY_L.csv',SME:base+'emerge/corporates/content/SME_EQUITY_L.csv',dhan:'https://images.dhan.co/api-data/api-scrip-master-detailed.csv'}
async function download(url){
 const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(25000)})
 if(!r.ok)throw Error('HTTP '+r.status)
 return new Uint8Array(await r.arrayBuffer())
}
const csv=(b,columns=true)=>parse(Buffer.from(b),{columns,bom:true,trim:true,skip_empty_lines:true,relax_column_count:true})
async function close(exchange){
 for(let i=(new Date(Date.now()+19800000).getUTCHours()<17?1:0);i<11;i++){
  const d=new Date(Date.parse(day)-i*86400000)
  if([0,6].includes(d.getUTCDay()))continue
  const date=d.toISOString().slice(0,10),key=date.replaceAll('-','')
  const url=exchange==='NSE'?base+'content/cm/BhavCopy_NSE_CM_0_0_0_'+key+'_F_0000.csv.zip':'https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_'+key+'_F_0000.CSV'
  try{
   let data=await download(url)
   if(data[0]===80)data=Object.values(unzipSync(data))[0]
   if(data[0]===60)continue
   const rows=csv(data).filter(x=>x.TradDt===date&&x.ClsPric>0)
   if(rows.length>1200)return {date,rows}
  }catch{}
 }
 throw Error('No valid closing file for '+exchange)
}
async function sync(){
 const [eq,sme,dhan,nse,bse]=await Promise.all([...Object.values(urls).map(download),close('NSE'),close('BSE')])
 const list=new Map()
 const put=(venue,ticker,name,isin,group,code)=>{
  if(!ticker||!isin||/[<>"#/?%]/.test(ticker))throw Error('Invalid ticker '+ticker)
  const symbol=ticker+(venue==='BSE'?'.BO':'')
  const prev=list.get(symbol)
  list.set(symbol,{symbol,name:name.replace(/[<>]/g,'').replace(/\s+/g,' ').trim(),isin,group,code:code||prev?.code||'',venue})
 }
 const master=csv(dhan).filter(x=>x.SEGMENT==='E'&&['NSE','BSE'].includes(x.EXCH_ID))
 for(const x of master){
  if(x.INSTRUMENT_TYPE!=='ES'&&!(x.EXCH_ID==='BSE'&&x.SERIES==='Y')&&!(x.ISIN.startsWith('INE')&&['A','B','X','XT','M','MT','P','ZP','EQ'].includes(x.SERIES)&&x.INSTRUMENT_TYPE==='Other'))continue
  put(x.EXCH_ID,x.UNDERLYING_SYMBOL,x.SYMBOL_NAME,/^IN[A-Z0-9]{10}$/.test(x.ISIN)?x.ISIN:"Code "+x.SECURITY_ID,x.SERIES,x.SECURITY_ID)
 }
 for(const [data,col] of [[eq,6],[sme,5]])for(const row of csv(data,false).slice(1)){
  if(!row[0].endsWith('-RE'))put('NSE',row[0],row[1],row[col],row[2])
 }
 const known=new Set([...list.values()].filter(a=>a.venue==='BSE').map(a=>a.code))
 for(const x of bse.rows){
  if(known.has(x.FinInstrmId)||!['A','B','XT','X','T','Z','M','MT','MS','P','ZP','TS'].includes(x.SctySrs)||!x.ISIN.startsWith('INE')||x.FinInstrmTp!=='STK'||list.has(x.TckrSymb+'.BO'))continue
  put('BSE',x.TckrSymb,x.FinInstrmNm,x.ISIN,x.SctySrs,x.FinInstrmId)
  list.get(x.TckrSymb+'.BO').closeOnly=true
 }
 const values=[...list.values()]
 const shares=new Map(values.map(a=>[a.venue+a.isin,a]))
 for(const file of [nse,bse])for(const x of file.rows){
  const a=shares.get(x.Src+x.ISIN)
  if(!a||x.SctySrs!==a.group)continue
  a.close=+x.ClsPric;a.prev=+x.PrvsClsgPric||null;a.volume=+x.TtlTradgVol
 }
 const names=['RELIANCE','TCS','HDFCBANK','INFY','ICICIBANK','SBIN','ITC','WIPRO','BHARTIARTL','MARUTI','AXISBANK','LT']
 const order=old?.entries.map(a=>a.symbol)||names
 const existing=new Set(order)
 const entries=order.map((s,i)=>list.get(s)||{...old.entries[i],inactive:true}).concat(values.filter(a=>!existing.has(a.symbol)).sort((a,b)=>a.symbol.localeCompare(b.symbol)))
 const stats={asOf:day,dates:{NSE:nse.date,BSE:bse.date},NSE:values.filter(a=>a.venue==='NSE').length,BSE:values.filter(a=>a.venue==='BSE').length,unique:new Set(values.map(a=>a.isin)).size,priced:values.filter(a=>a.close).length}
 console.log(stats)
 if(stats.NSE<3000||stats.BSE<4500||stats.priced<6000||old&&stats.unique<old.unique*.93)throw Error('Incomplete download')
 writeFileSync('stocks.json.tmp',JSON.stringify({...stats,entries}))
 renameSync('stocks.json.tmp','stocks.json')
}
sync().catch(e=>{console.error('Keeping previous directory.',e.message);if(!old||!process.argv.includes('--daily'))process.exitCode=1})
