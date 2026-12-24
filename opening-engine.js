export const day=t=>new Date((t+19800)*1000).toISOString().slice(0,10)
export const defaults={cash:100000,risk:0.5,stop:1,target:1.8,cost:.12,limit:1}
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
export function completed(rows,now=Date.now()){
 const cutoff=new Date(now+19800000-16*3600000).toISOString().slice(0,10)
 return [...new Map(rows.filter(r=>r.slice(1,5).every(n=>Number.isFinite(n)&&n>0)&&r[2]>=Math.max(r[1],r[4])&&r[3]<=Math.min(r[1],r[4])&&day(r[0])<=cutoff).map(r=>[day(r[0]),r])).values()].sort((a,b)=>a[0]-b[0])
}
// Features are measured at the previous close. Next-session outcomes are held separately.
export function observations(rows,id){
 const out=[]
 for(let i=20;i<rows.length;i++){
  const [t,o,h,l,c]=rows[i],next=rows[i+1]
  const v=rows.slice(i-20,i+1).map(r=>r[4])
  const changes=v.slice(1).map((n,j)=>Math.log(n/v[j]))
  const vol=Math.max(.002,Math.sqrt(mean(changes.map(x=>x*x))))
  const features=[changes[19]/vol,Math.log(c/v[15])/vol/Math.sqrt(5),Math.log(c/v[0])/vol/Math.sqrt(20),(c-l)/(h-l||1),Math.log(vol)]
  const outcome=next?{date:day(next[0]),gap:100*(next[1]/c-1),high:100*(next[2]/next[1]-1),low:100*(next[3]/next[1]-1),end:100*(next[4]/next[1]-1)}:null
  out.push({id,features,asof:day(t),close:c,outcome})
 }
 return out
}
export function settle(d,cfg){
 if(Math.abs(d.gap)>cfg.limit)return {reason:'Gap filter',ret:null}
 const exit=d.low<=-cfg.stop?[-cfg.stop,'Stop']:d.high>=cfg.target?[cfg.target,'Target']:[d.end,'Close']
 return {reason:exit[1],ret:exit[0]-cfg.cost}
}
function compare(anchor,history,includePoints=false){
 const candidates=[]
 for(const item of history){
  if(!item.outcome||item.outcome.date>anchor.asof)continue
  const f=item.features,a=anchor.features
  const distance=(a[0]-f[0])**2+(a[1]-f[1])**2+(a[2]-f[2])**2+2*(a[3]-f[3])**2+3*(a[4]-f[4])**2
  candidates.push({item,distance})
  if(candidates.length===10000)break
 }
 const comparisons=includePoints?candidates.map(c=>c.item):null
 const nearest=candidates.sort((a,b)=>a.distance-b.distance).slice(0,250).map(x=>x.item)
 return {nearest,count:candidates.length,comparisons}
}
function evaluate(samples,cfg){
 let pnl=0,wins=0,fills=0,stop=0,target=0
 const returns=[]
 for(const {outcome} of samples){
  const {ret,reason}=settle(outcome,cfg)
  if(ret==null)continue
  returns.push(ret);pnl+=ret;fills++;wins+=Number(ret>0);stop+=Number(reason==='Stop');target+=Number(reason==='Target')
 }
 return {fills,stop,target,returns,win:fills?wins/fills*100:0,avg:fills?pnl/fills:0}
}
export function simulateOpening(series,id,cfg=defaults,offset=0){
 const own=series[id],anchor=own?.at(-1-offset)
 if(!anchor||own.length<65+offset)throw Error('This instrument needs more completed daily bars. Try another stock.')
 const history=Object.values(series).flat().filter(x=>x.outcome).sort((a,b)=>b.outcome.date.localeCompare(a.outcome.date)||a.id-b.id)
 const {nearest,count,comparisons}=compare(anchor,history,true)
 if(count<10000)throw Error('Only '+count.toLocaleString('en-IN')+' eligible openings. A full run needs 10,000. Refresh data to try again.')
 let seed=Number(anchor.asof.replaceAll('-',''))+id*113
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const samples=Array.from({length:cfg.draws===1000?1000:10000},()=>nearest[Math.floor(random()*nearest.length)])
 const gaps=samples.map(s=>s.outcome.gap).sort((a,b)=>a-b)
 const result=evaluate(samples,cfg)
 const prior=own.slice(-61-offset,-1-offset)
 const checks=[]
 for(const row of prior){
  const match=compare(row,history)
  if(match.count<10000)continue
  const stats=evaluate(match.nearest,cfg),actual=settle(row.outcome,cfg)
  const eligible=stats.fills>=125&&stats.avg>.10&&stats.win>=50
  const priorGaps=match.nearest.map(x=>x.outcome.gap).sort((a,b)=>a-b)
  checks.push({date:row.outcome.date,eligible,actual:actual.ret,prediction:stats.avg,gap:row.outcome.gap,estimate:priorGaps[125],lo:priorGaps[25],hi:priorGaps[225]})
 }
 const taken=checks.filter(x=>x.eligible&&x.actual!=null)
 const past=taken.length?mean(taken.map(x=>x.actual)):null
 const entry=anchor.close*(1+gaps[gaps.length/2]/100)
 const qty=Math.floor(Math.min(cfg.cash/(entry*(1+cfg.cost/100)),cfg.cash*cfg.risk/(entry*(cfg.stop+cfg.cost))))
 const reasons=[]
 if(!qty)reasons.push('Risk budget is too small for one unit.')
 if(result.fills<samples.length/2)reasons.push('The gap filter skips over half the scenarios.')
 if(result.avg<=.10)reasons.push('Mean net return is at or below 0.10%.')
 if(result.win<50)reasons.push('Fewer than half the fills are profitable.')
 if(taken.length<10)reasons.push('Fewer than 10 comparable signals filled in the recent test.')
 else if(past<=0)reasons.push('Recent signals lost money on average after costs.')
 const sorted=result.returns.slice().sort((a,b)=>a-b)
 return {anchor,count,nearest,comparisons,gaps,...result,checks,past,taken,entry,qty,reasons,p05:sorted[Math.floor(sorted.length*.05)],samples}
}
