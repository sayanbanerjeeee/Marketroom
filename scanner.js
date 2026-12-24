import {assets,fmt} from './market.js'
import {storage} from './account.js'
import {online,fetchQuote} from './quotes.js'
import snapshot from './opening-snapshot.json' with {type:'json'}
import {simulateOpening,completed,observations} from './opening-engine.js'
import {download,saveForecasts} from './journal.js'
const pct=n=>n==null?'—':n.toFixed(2)+'%'
export function comparePanel(box,series,cfg,offset,id,offline){
 const host=document.createElement('section')
 host.className='panel scanner'
 host.innerHTML=`<div class="between"><h2>Opening comparison</h2><div class="row scanActions"><select aria-label="Comparison list"><option value="base">NSE basket</option><option value="watch">Watchlist</option><option value="positions">Open trades</option><option value="custom">Custom symbols</option></select><select aria-label="Comparison page" hidden></select><button>Scan 12 stocks</button><button class="flat" hidden>Cancel</button></div></div><label class="symbolBatch" hidden>Symbols or ISINs, separated by commas or spaces<input type="text" maxlength="1500" placeholder="TCS, INFY, AXISBANK"></label><p class="scanHelp"></p><div class="scanResult"></div>`
 box.append(host)
 const result=host.querySelector('.scanResult'),btn=host.querySelector('button')
 const [source,page]=host.querySelectorAll('select')
 const custom=host.querySelector('input'),cancel=host.querySelector('button.flat'),help=host.querySelector('.scanHelp')
 const ids=new Map()
 for(const x of assets.slice(4).filter(a=>!a.inactive)){
  ids.set(x.symbol.toUpperCase(),x.id)
  if(x.isin&&!ids.has(x.isin))ids.set(x.isin,x.id)
 }
 let run=0,chosen=[]
 function pick(reset=true){
  run++
  cancel.hidden=true
  source.disabled=false
  custom.disabled=false
  page.disabled=false
  result.replaceChildren()
  const mode=source.value
  custom.parentNode.hidden=mode!=='custom'
  const keys=custom.value.toUpperCase().split(/[\s,]+/).filter(Boolean).map(k=>k.replace(/^NSE:/,'').replace(/\.NS$/,''))
  const missing=mode==='custom'?keys.filter(k=>!ids.has(k)):[]
  const all=mode==='watch'?JSON.parse(storage.getItem('watch1')||'[4,5,6,7,8,9]'):mode==='positions'?JSON.parse(storage.getItem('journal.v1')||'[]').filter(x=>x.status==='Open').map(x=>x.asset):mode==='custom'?keys.map(k=>ids.get(k)):Array.from({length:12},(_,j)=>j+4)
  const valid=[...new Set(all.filter(i=>i>=4&&assets[i]&&!assets[i].inactive))]
  page.hidden=valid.length<=20
  if(reset)page.replaceChildren(...Array.from({length:Math.ceil(valid.length/20)},(_,j)=>new Option('Rows '+(j*20+1)+'–'+Math.min(valid.length,j*20+20),j)))
  chosen=valid.slice(+page.value*20,+page.value*20+20)
  btn.disabled=!chosen.length||!!missing.length
  btn.textContent=chosen.length?'Scan '+chosen.length+(chosen.length===1?' stock':' stocks'):'Scan'
  help.textContent=missing.length?'Unknown symbols: '+missing.join(', '):!chosen.length?'No securities selected. Add a stock to this list or choose another list.':'Compare '+valid.length+' distinct securities using your session rules. Each test uses the fixed historical basket plus the selected symbol. Up to 20 stocks per page.'
  btn.onclick=scan
 }
 source.onchange=custom.oninput=()=>pick()
 page.onchange=()=>pick(false)
 cancel.onclick=()=>pick(false)
 pick()
 async function scan(){
 const task=++run
 btn.disabled=true
 cancel.hidden=false
 source.disabled=page.disabled=custom.disabled=true
 const rows=[],plans=[]
 const pool=Object.fromEntries(Object.entries(series).filter(([key])=>+key>=4&&+key<16))
 for(const [j,i] of chosen.entries()){
 if(!host.isConnected||task!==run)return
 btn.textContent='Scanning '+(j+1)+' / '+chosen.length
 await new Promise(resolve=>setTimeout(resolve,20))
 try{
 const q=series[i]||!online?null:await fetchQuote(i,6)
 if(!host.isConnected||task!==run)return
 const profiles=series[i]||observations(completed(q?.rows||snapshot[i]||[]),i)
 const cached=series[i]?offline.includes(i):!q||q.stale
 const r=simulateOpening({...pool,[i]:profiles},i,cfg,offset)
 const reasons=r.reasons.slice()
 if(!offset&&(cached||offline.some(j=>j>=4&&j<16)||Date.now()-Date.parse(r.anchor.asof+'T16:00:00+05:30')>4*86400000))reasons.unshift('Cached or dated data.')
 plans.push({asset:assets[i],r:{anchor:r.anchor,entry:r.entry,qty:r.qty,avg:r.avg,win:r.win,reasons},cfg,replay:!!offset||cached})
 rows.push({i,symbol:assets[i].symbol,asof:r.anchor.asof,gap:r.gaps[r.gaps.length/2],win:r.fills?r.win:null,avg:r.fills?r.avg:null,checks:r.taken.length,prior:r.past,decision:reasons.length?'Wait':'Paper long',reasons:reasons.join(' ')})
 }catch{rows.push({i,symbol:assets[i].symbol,decision:'Unavailable',reasons:'Insufficient completed history.'})}
 }
 if(task!==run||!host.isConnected)return
 cancel.hidden=true;source.disabled=custom.disabled=page.disabled=false
 rows.sort((a,b)=>Number(b.decision==='Paper long')-Number(a.decision==='Paper long')||((b.avg??-Infinity)-(a.avg??-Infinity)))
 const count=rows.filter(x=>x.decision==='Paper long').length
 const cols=['Stock','As of','Median gap','Win rate','Mean net','Test fills','Test mean','Decision']
 result.innerHTML='<h3>'+count+' of '+rows.length+' qualify for paper review</h3><div class="scanScroll"><table><thead><tr>'+cols.map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map((x,j)=>'<tr class="'+(id===x.i?'scanCurrent':'')+'"><td><a href="#opening/'+x.i+'">'+x.symbol+'</a></td><td>'+(x.asof||'—')+'</td><td>'+pct(x.gap)+'</td><td>'+pct(x.win)+'</td><td class="'+(x.avg>0?'up':x.avg<0?'down':'')+'">'+pct(x.avg)+'</td><td>'+(x.checks??'—')+'</td><td>'+pct(x.prior)+'</td><td><button class="flat" data-index="'+j+'">'+x.decision+'</button></td></tr>').join('')+'</tbody></table></div><p>Select a decision for details. Open a symbol to inspect its simulation.</p>'
 result.onclick=e=>{const x=rows[e.target.dataset.index];if(x)result.querySelector('p').textContent=x.symbol+' · '+(x.reasons||'Passed the model filters. Check the opening gap and position size before recording a paper trade.')}
 if(plans.length){
  const record=document.createElement('button')
  record.className='primary'
  record.textContent='Save '+plans.length+' estimates to journal'
  record.onclick=()=>saveForecasts(plans)
  result.append(record)
 }
 btn.textContent='Export scan';btn.disabled=false
 btn.onclick=()=>download('marketroom-scan',[[...cols,'Reason'],...rows.map(x=>[x.symbol,x.asof,x.gap,x.win,x.avg,x.checks,x.prior,x.decision,x.reasons])])
 }
}
export function calibration(box,checks){
 const n=checks.length
 if(!n)return
 const model=checks.reduce((s,c)=>s+Math.abs(c.gap-c.estimate),0)/n
 const base=checks.reduce((s,c)=>s+Math.abs(c.gap),0)/n
 const covered=checks.filter(c=>c.gap>=c.lo&&c.gap<=c.hi).length
 const correct=checks.filter(c=>Math.sign(c.gap)===Math.sign(c.estimate)).length
 const host=document.createElement('section');host.className='panel calibration'
 const metric=(l,v)=>'<div><small>'+l+'</small><strong>'+v+'</strong></div>'
 host.innerHTML='<h2>Forecast scorecard</h2><p>Median opening gap versus an unchanged open over '+n+' sessions. Smaller absolute errors are better.</p><div class="pulseStats">'+metric('Model error',fmt(model)+' pp')+metric('Unchanged error',fmt(base)+' pp')+metric('Direction match',pct(100*correct/n))+metric('80% band coverage',pct(100*covered/n))+'</div><p>'+(model<base?'The model had a smaller average error.':model>base?'An unchanged open had a smaller average error.':'The average errors were equal.')+' These results use the closest historical observations before each session, without resampling.</p><details><summary>Inspect the last '+n+' sessions</summary><div class="scanScroll"><table><thead><tr><th>Date</th><th>Median gap</th><th>Actual gap</th><th>Absolute error</th><th>Paper return</th></tr></thead><tbody>'+checks.slice().reverse().map(c=>'<tr><td>'+c.date+'</td><td>'+pct(c.estimate)+'</td><td>'+pct(c.gap)+'</td><td>'+fmt(Math.abs(c.gap-c.estimate))+' pp</td><td>'+(c.eligible?pct(c.actual):'Wait')+'</td></tr>').join('')+'</tbody></table></div></details>'
 box.append(host)
}
