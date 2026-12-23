import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {parse} from 'csv-parse/sync'
const data=f=>parse(readFileSync(f,'utf8')).slice(1)
const first=data('opening-audit.csv'),other=data('overnight-audit.csv')
const byKey=new Map(other.map(x=>[x[0]+'@'+x[3],x]))
const matched=[]
for(const row of first){
 const [name,date,prediction,gap]=row
 const peer=byKey.get(name+'@'+date)
 if(!peer)continue
 assert(Math.abs(+gap-Number(peer[5]))<.00001)
 assert(peer[1]<date)
 matched.push({name,date,gap:+gap,nearest:+prediction,overnight:+peer[4],flat:0})
}
const unique=arr=>[...new Set(arr)].sort()
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
const error=(data,key)=>mean(data.map(x=>Math.abs(x.gap-x[key])))
const group=rows=>{
 const byDate=new Map()
 for(const row of rows){
  if(!byDate.has(row.date))byDate.set(row.date,[])
  byDate.get(row.date).push(row)
 }
 const dates=[...byDate.keys()].sort(),n=dates.length
 const averageByDay=dates.map(d=>error(byDate.get(d),'flat')-error(byDate.get(d),'overnight'))
 let seed=98513
 const next=()=>((seed=seed*16807%2147483647)/2147483647)
 const deltas=[]
 for(let j=0;j<10000;j++){
  let total=0,index=0
  while(index<n){
   const start=Math.floor(next()*n)
   for(let k=0;k<5&&index<n;k++,index++)total+=averageByDay[(start+k)%n]
  }
  deltas.push(total/n)
 }
 deltas.sort((a,b)=>a-b)
 const metrics=rows=>({n:rows.length,flat:error(rows,'flat'),nearest:error(rows,'nearest'),overnight:error(rows,'overnight')})
 const months=unique(dates.map(s=>s.slice(0,7))).map(month=>({month,...metrics(rows.filter(t=>t.date.startsWith(month)))}))
 return {...metrics(rows),first:dates[0],last:dates.at(-1),dates:n,lo:deltas[500],hi:deltas[9499],months}
}
const report={'All stocks':group(matched)}
for(const s of unique(matched.map(x=>x.name)))report[s]=group(matched.filter(x=>x.name===s))
const summary=report['All stocks']
const fmt=n=>n.toFixed(3)
const improvement=summary.flat-summary.overnight
const text=`# Comparing forecasts on the same stock sessions

This retrospective audit matched **${summary.n.toLocaleString('en-IN')} stock sessions** across ${summary.dates} trading dates from ${summary.first} through ${summary.last}. It excludes unmatched sessions and the four indices. Each pair uses the same observed opening gap. The overnight approach has an information advantage because the corresponding US close arrives later.

| Stock | Sessions | Unchanged | Historical matches | Overnight | Overnight improvement |
| --- | ---: | ---: | ---: | ---: | ---: |
${Object.entries(report).map(([s,r])=>'| '+[s,r.n,fmt(r.flat),fmt(r.nearest),fmt(r.overnight),fmt(r.flat-r.overnight)].join(' | ')+' |').join('\n')}

## Reading the results

All errors are mean absolute differences in percentage points. Smaller is better. Improvement is the unchanged error minus overnight error. The aggregate improvement was ${fmt(improvement)} percentage points.

The central 90% of resampled differences ran from ${fmt(summary.lo)} to ${fmt(summary.hi)} percentage points. ${summary.lo<=0&&summary.hi>=0?'This interval includes zero. The direction of the difference is uncertain.':'The resamples favour one approach on this dataset. They do not prove future performance.'} This measures opening errors only. No profitability claim follows.

## Method

The model selection and exploration were retrospective. A session is eligible only when the two historical audits contain the same symbol and Indian opening date and agree on its realised gap. The nearest-observation estimate is the median from 250 neighbours in a 10,000-record comparison pool. The overnight estimate uses a linear fit on the 252 earlier matched US/India observations.

For uncertainty, each date receives the average improvement across that date's stock observations. The script samples blocks of five consecutive dates, wrapping at the end, until it has as many dates as the original series. All stocks on a date stay together. It repeats that procedure 10,000 times with a fixed seed. The 5th and 95th percentiles describe the resampled distribution. The underlying basket and market period are fixed and do not represent all future regimes.

[Paired data](paired-audit.csv) · [Opening Lab audit](OPENING-AUDIT.md) · [Overnight audit](OVERNIGHT-AUDIT.md)
`
writeFileSync('PAIRED-AUDIT.md',text)
writeFileSync('paired-audit.json',JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v))
writeFileSync('paired-audit.csv',['Symbol,Opening date,Actual gap %,Historical estimate %,Overnight estimate %',...matched.map(t=>[t.name,t.date,t.gap,t.nearest,t.overnight].join(','))].join('\n'))
console.log(summary.n,summary.dates,summary.flat,summary.nearest,summary.overnight,summary.lo,summary.hi)
