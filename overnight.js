import {overnight,stats} from './overnight-model.js'
import {fmt} from './market.js'
import {online} from './quotes.js'
import backup from './us-close.json' with {type:'json'}
import {download} from './journal.js'
const field=(name,value)=>'<div><small>'+name+'</small><strong>'+value+'</strong></div>'
const signed=n=>(n>0?'+':'')+fmt(n)+'%'
const estimate=n=>'₹'+fmt(n)
export async function overnightCard(out,own,offset,asset,r){
 const host=document.createElement('section')
 host.className='panel overnight'
 host.innerHTML='<h2>Overnight estimate</h2><p>Checking completed US closes…</p>'
 out.querySelector('.opDecision').after(host)
 let values=backup,cached=true
 if(online)try{
  const response=await fetch('/api/us-close',{signal:AbortSignal.timeout(10000)})
  const data=await response.json()
  if(response.ok&&data.values?.length){values=data.values;cached=false}
 }catch{}
 if(!host.isConnected)return
 const input=own.slice(0,own.length-offset)
 input[input.length-1]={...input.at(-1),outcome:null}
 const {tests,current}=overnight(input,values)
 const recent=tests.slice(-300),metrics=stats(recent)
 const day=r.anchor.asof,ready=Date.parse(day+'T22:00:00Z')
 const when=new Date(ready).toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short'})
 const headline=current?'S&P 500 '+signed(current.x)+' · '+day:Date.now()<ready?'Waiting for the '+day+' US session. Check after 03:30 IST on '+when+'.':'No matched US close for '+day+'. Holidays or feed delays can leave this estimate unavailable.'
 if(!metrics){host.innerHTML='<h2>Overnight estimate</h2><p>At least 252 aligned US and Indian observations are required before the first test.</p>';return}
 if(current)r.overnight=current.price
 const max=Math.max(metrics.error,metrics.baseline,.0001)
 const line=(l,mae,col)=>'<div class="between"><span>'+l+'</span><b>'+mae.toFixed(3)+' pp</b></div><div class="an-line"><i style="width:'+100*mae/max+'%;background:'+col+'"></i></div>'
 host.innerHTML='<div class="between"><h2>Overnight estimate</h2><button class="flat">Export tests</button></div><p>'+headline+(cached?' · Snapshot':' · Yahoo Finance')+'</p>'+(current?'<div class="pulseStats">'+field('Estimated open',estimate(current.price))+field('Estimated gap',signed(current.estimate))+field('US coefficient',fmt(current.beta))+'</div>':'')+'<p>'+metrics.n+' historical openings · '+fmt(metrics.direction)+'% direction match</p>'+line('Overnight error',metrics.error,'var(--accent)')+line('Unchanged error',metrics.baseline,'#a3a7b1')+'<p>'+(metrics.error>=metrics.baseline?'The overnight estimate did not improve on an unchanged open.':'The overnight estimate had lower average error in this sample.')+' This is an independent comparison. It does not change the trading rule.</p><details><summary>Test dates and data timing</summary><p>For each Indian close dated D, the model uses the S&P 500 daily return dated D only after 22:00 UTC, or 03:30 IST the next day. It fits a straight line using the previous 252 matched opening gaps and US returns. Missing matches are skipped. The error is the mean absolute gap difference in percentage points. Reported daily bars can be revised.</p><div class="scanScroll"><table><thead><tr><th>Indian open</th><th>US move</th><th>Estimated gap</th><th>Actual gap</th><th>Error</th></tr></thead><tbody>'+recent.slice(-20).reverse().map(t=>'<tr><td>'+t.date+'</td><td>'+signed(t.x)+'</td><td>'+signed(t.estimate)+'</td><td>'+signed(t.actual)+'</td><td>'+fmt(t.error)+' pp</td></tr>').join('')+'</tbody></table></div></details>'
 host.querySelector('button').onclick=()=>download(asset.symbol+'-overnight',[['Reference close','S&P 500 return %','Next Indian session','Predicted gap %','Actual gap %','Model error pp','Flat error pp'],...recent.map(t=>[t.asof,t.x,t.date,t.estimate,t.actual,t.error,t.base])])
}
