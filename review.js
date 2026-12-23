import {exerciseOutcome} from './opening-exercise.js'
import {completed,day,settle} from './opening-engine.js'
import {fmt,assets} from './market.js'
import {online,fetchQuote,eachInstrument} from './quotes.js'
import snapshot from './opening-snapshot.json' with {type:'json'}
import {storage} from './account.js'
const pct=n=>n==null?'—':n.toFixed(2)+'%'
export function reviewPlan(plan,bars){
 const i=bars.findIndex(x=>day(x[0])===plan.date)
 if(i<0||i===bars.length-1)return null
 const prev=bars[i][4],[stamp,open,high,low,close]=bars[i+1]
 if(plan.close&&Math.abs(plan.close/prev-1)>.005)return {invalid:true}
 const gap=100*(open/prev-1),forecast=100*(plan.entry/prev-1)
 const d={gap,low:100*(low/open-1),high:100*(high/open-1),end:100*(close/open-1)}
 const trade=settle(d,plan.cfg)
 const filled=plan.decision!=='Wait'&&trade.ret!=null
 return {late:!plan.savedAt||plan.savedAt>=stamp*1000,exercise:plan.exercise?exerciseOutcome(open,gap,d,plan.cfg):null,date:day(stamp),open,gap,forecast,error:Math.abs(gap-forecast),baseline:Math.abs(gap),filled,ret:filled?trade.ret:null,reason:plan.decision==='Wait'?'Wait':trade.reason}
}
export async function resolvePlans(list,box){
 const plans=list.filter(t=>t.model)
 if(!plans.length){box.dataset.run=String(+(box.dataset.run||0)+1);box.innerHTML='';return}
 box.innerHTML='<p>Checking saved opening estimates…</p>'
 const run=String(+(box.dataset.run||0)+1);box.dataset.run=run
 const ids=new Set(plans.map(t=>t.asset))
 const outcomes=[]
 const active=()=>box.isConnected&&box.dataset.run===run
 let processed=0
 await eachInstrument(ids,active,async id=>{
 if(!box.isConnected||box.dataset.run!==run)return
 const q=online?await fetchQuote(id,6):null
 const bars=completed(q?.rows||snapshot[id]||[])
 for(const plan of plans.filter(x=>x.asset===id)){
  const actual=reviewPlan(plan,bars)
  outcomes.push({actual,plan,cached:!q||q.stale})
 }
 if(active())box.firstElementChild.textContent='Checking saved opening estimates… '+(++processed)+' / '+ids.size
 })
 outcomes.sort((a,b)=>b.plan.date.localeCompare(a.plan.date)||a.plan.asset-b.plan.asset)
 if(!box.isConnected||box.dataset.run!==run)return
 const completedPlans=outcomes.filter(x=>x.actual&&!x.actual.invalid&&!x.actual.late&&!x.plan.replay)
 const mean=key=>completedPlans.length?(completedPlans.reduce((s,x)=>s+x.actual[key],0)/completedPlans.length).toFixed(2)+' pp':'—'
 box.innerHTML='<section class="panel planReview"><div class="between"><h2>Forecast review</h2><a href="#opening">Opening Lab</a></div><p>Saved estimates compared with the next completed open. Only forecasts saved before the opening timestamp count toward the averages. Replays are excluded.</p><div class="pulseStats"><div><small>Scored forecasts</small><strong>'+completedPlans.length+'</strong></div><div><small>Mean absolute error</small><strong>'+mean('error')+'</strong></div><div><small>Unchanged open error</small><strong>'+mean('baseline')+'</strong></div></div><div class="scanScroll"><table><thead><tr><th>Stock</th><th>Based on</th><th>Session</th><th>Estimate</th><th>Open</th><th>Error</th><th>Model outcome</th><th>Practice long</th><th>Overnight estimate</th></tr></thead><tbody>'+outcomes.map(({actual:a,plan:x,cached})=>'<tr><td>'+assets[x.asset].symbol+(x.replay?' · Replay':a?.late?' · Unscored':'')+'</td><td>'+x.date+'</td>'+(!a?'<td colspan="7">Awaiting next close or missing data</td>':a.invalid?'<td colspan="7">Reference price changed</td>':'<td>'+a.date+(cached?' · cached':'')+'</td><td>₹'+fmt(x.entry)+'</td><td>₹'+fmt(a.open)+'</td><td>'+a.error.toFixed(2)+' pp</td><td>'+a.reason+(a.filled?' · '+pct(a.ret):'')+'</td><td>'+(a.exercise?a.exercise.reason+' · '+a.exercise.shares+' units · ₹'+fmt(a.exercise.net):'—')+'</td><td>'+(x.overnight?'₹'+fmt(x.overnight):'—')+'</td>')+'</tr>').join('')+'</tbody></table></div></section>'
}
export function paperSummary(box){
 const state=JSON.parse(storage.getItem('paper-trades-v1')||'null')
 if(!state?.trades?.length)return
 const trades=state.trades,closed=trades.filter(r=>!r.buy)
 const total=closed.reduce((s,r)=>s+r.gain,0)/100,held=Object.values(state.book).filter(r=>r.qty>0).length
 box.innerHTML='<details class="panel paperHistory"><summary>Paper simulator · '+trades.length+' orders · ₹'+fmt(total)+' realised</summary><div class="between"><p>'+held+' positions · Simulated prices · Separate from journal totals</p><a href="#practice">Paper trading</a></div><div class="scanScroll"><table><thead><tr><th>Stock</th><th>Step</th><th>Order</th><th>Units</th><th>Price</th><th>Realised</th></tr></thead><tbody>'+trades.map(t=>'<tr><td>'+String(t.symbol).replaceAll('<','&lt;')+'</td><td>'+Number(t.step)+'</td><td>'+(t.buy?'Buy':'Sell')+'</td><td>'+Number(t.qty)+'</td><td>₹'+fmt(t.price/100)+'</td><td>'+(t.buy?'—':'₹'+fmt(t.gain/100))+'</td></tr>').join('')+'</tbody></table></div></details>'
}
