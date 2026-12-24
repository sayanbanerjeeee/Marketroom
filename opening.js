import {overnightCard} from './overnight.js'
import {linePanel} from './opening-lines.js'
import {exercise,auditPanel} from './opening-exercise.js'
import {sensitivity} from './sensitivity.js'
import {comparePanel,calibration} from './scanner.js'
import './opening.css'
import snapshot from './opening-snapshot.json' with {type:'json'}
import {assets,fmt} from './market.js'
import {filterPicker,equities} from './directory.js'
import {online,fetchQuote} from './quotes.js'
import {day,completed,observations,simulateOpening,settle,defaults} from './opening-engine.js'
import {logPlan,download} from './journal.js'
const pct=n=>n==null?'—':(n>0?'+':'')+n.toFixed(2)+'%'
const rupee=n=>'₹'+fmt(n)
const tile=(name,text,cls='')=>'<div><small>'+name+'</small><strong class="'+cls+'">'+text+'</strong></div>'
function breakdown(r){
 const parts=[['Stop',r.stop,'var(--red)'],['Close',r.fills-r.stop-r.target,'#9d94f5'],['Target',r.target,'var(--green)'],['Skipped',r.samples.length-r.fills,'#666d7a']]
 return '<div class="exitMix"><div>'+parts.map(([l,n,c])=>'<i title="'+l+' '+n+'" style="background:'+c+';width:'+n*100/r.samples.length+'%"></i>').join('')+'</div><div>'+parts.map(([l,n,c])=>'<small><i style="background:'+c+'"></i>'+l+' '+n.toLocaleString('en-IN')+'</small>').join('')+'</div></div>'
}
export function opening(root,id){
 const asset=assets[id]||assets[4]
 root.innerHTML=`<div class="between jTop"><div class="row opSearch"><input type="search" aria-label="Find an instrument" placeholder="Symbol, name, ISIN"><select aria-label="Instrument"></select></div><div class="row"><a href="#journal">Trade journal</a><button id="opRefresh">Refresh data</button></div></div>
 <div class="opLayout"><div id="simOutput" aria-live="polite"></div>
 <div class="opSide"><button type="button" class="ruleToggle between" aria-expanded="false">Edit session rules <span>+</span></button><form class="panel opConfig"><h2>Session rules</h2><label>Simulations<select name="draws"><option value="1000">1,000</option><option value="10000">10,000</option></select></label><label>Forecast<select name="offset"><option value="0">Next session</option>${[1,2,5,10,20,40,60].map(i=>'<option value="'+i+'">Replay · '+i+' session'+(i===1?'':'s')+' back</option>').join('')}</select></label>
 ${[['cash','Paper capital ₹',1,1e9],['risk','Risk budget %',.01,100],['stop','Stop %',.01,50],['target','Target %',.01,100],['cost','Round trip cost %',0,20],['limit','Max absolute gap %',.01,50]].map(([key,label,min,max])=>'<label>'+label+'<input type="number" required step=".01" min="'+min+'" max="'+max+'" name="'+key+'" value="'+defaults[key]+'"></label>').join('')}
 <button class="primary" disabled>Run 1,000 scenarios</button><small>Long only. Skip gaps outside your limit. Exit at the first stop or target, otherwise at the close. A tie counts as a stop.</small></form></div></div>`
 const get=s=>root.querySelector(s),input=get('.opSearch input'),select=get('.opSearch select'),out=get('#simOutput'),form=get('.opConfig')
 const toggle=get('.ruleToggle')
 function editRules(on){
  toggle.setAttribute('aria-expanded',String(on))
  toggle.innerHTML=on?'Session rules <span>−</span>':'Edit session rules <span>+</span>'
 }
 toggle.onclick=()=>editRules(toggle.getAttribute('aria-expanded')!=='true')
 filterPicker(input,select,[...assets.slice(0,4),...equities],asset)
 input.addEventListener('input',()=>{if(select.value)select.insertBefore(new Option('Choose a match…','',true,true),select.firstChild)})
 input.onkeydown=e=>{if(e.key==='Enter'){const match=Array.from(select.options).find(o=>o.value);if(match)location.hash='opening/'+match.value}}
 select.onchange=()=>{if(select.value!=='')location.hash='opening/'+select.value}
 let stockRows,series,offline,turn=0,currentBar,stopChart
 const prior=JSON.parse(sessionStorage.getItem('opRules')||'{}')
 for(const k of Object.keys(defaults))if(Number.isFinite(prior[k]))form.elements[k].value=prior[k]
 if(prior.offset!=null)form.elements.offset.value=String(prior.offset)
 if(prior.draws===10000)form.elements.draws.value='10000'
 const label=()=>form.querySelector('button').textContent='Run '+Number(form.elements.draws.value).toLocaleString('en-IN')+' scenarios'
 label()
 async function load(){
 stopChart?.();const run=++turn;get('.scanner')?.remove();get('.opSide .calibration')?.remove()
 form.querySelector('button').disabled=true
 out.innerHTML='<section class="panel loadingOp"><h2>Comparing historical openings…</h2><progress max="13" value="0"></progress><p>Loading completed sessions across 12 NSE stocks and your instrument.</p></section>'
 const ids=[...new Set([id,...Array.from({length:12},(_,i)=>i+4)])]
 const built={},fallback=[];let latest,selectedRows
 const progress=get('progress');progress.max=ids.length
 await Promise.all(ids.map(async i=>{
 const q=online?await fetchQuote(i,6):null
 if(!q||q.stale)fallback.push(i)
 if(i===id&&q&&!q.stale)latest=q.rows.at(-1)
 const bars=completed(q?.rows||snapshot[i]||[])
 if(i===id)selectedRows=bars
 if(bars.length)built[i]=observations(bars,i)
 progress.value++
 }))
 if(!out.isConnected||run!==turn)return
 stockRows=selectedRows;series=built;offline=fallback;currentBar=latest
 form.querySelector('button').disabled=false
 calculate()
 }
 function calculate(){
 if(!form.checkValidity()){editRules(true);form.reportValidity();out.innerHTML='<p>Check your session rules before simulating.</p>';return}
 stopChart?.()
 const cfg=Object.fromEntries(Object.keys(defaults).map(k=>[k,+form.elements[k].value])),offset=+form.elements.offset.value
 cfg.draws=+form.elements.draws.value
 sessionStorage.setItem('opRules',JSON.stringify({...cfg,offset}))
 let r
 try{r=simulateOpening(series,id,cfg,offset)}catch(e){out.innerHTML='<div class="panel"><h2>Simulation unavailable</h2><p></p><a href="#opening/4">Open RELIANCE</a></div>';out.querySelector('p').textContent=e.message;return}
 const {gaps,anchor}=r
 const snapshotUsed=offline.length>0
 const up=gaps.filter(n=>n>0).length*100/gaps.length
 const stale=Date.now()-Date.parse(anchor.asof+'T16:00:00+05:30')>4*86400000
 if((snapshotUsed||stale)&&!offset)r.reasons.unshift('Cached or dated history. Refresh before considering a new setup.')
 const observed=!offset&&currentBar&&day(currentBar[0])>anchor.asof&&day(currentBar[0])===day(Date.now()/1000)
 const actualGap=observed?100*(currentBar[1]/anchor.close-1):null
 if(observed&&Math.abs(actualGap)>cfg.limit)r.reasons.unshift('The observed opening gap exceeded the limit.')
 const pass=!r.reasons.length
 get('.scanner')?.remove()
 get('.calibration')?.remove()
 comparePanel(get('.opLayout'),series,cfg,offset,id,offline)
 calibration(get('.opSide'),r.checks)
 out.innerHTML=`<section class="panel opHero">
 <div class="between"><h2>${asset.symbol} · ${offset?'Historical replay':observed?'Today’s opening review':'Next open'}</h2><a href="#markets/${id}">Chart</a></div>
 <p>Based on ${anchor.asof} close · ${rupee(anchor.close)} · ${snapshotUsed?'Cached / snapshot data':'Yahoo Finance'}</p>
 <div class="opHeroNum">${rupee(r.entry)} <span>${pct(gaps[gaps.length/2])}</span></div>
 <div class="between"><small>Median simulated open</small><small>${cfg.draws.toLocaleString("en-IN")} scenarios</small></div>
 <div class="pathPanel"></div>
 ${observed?'<div class="observed"><b>Reported open '+rupee(currentBar[1])+' · '+pct(actualGap)+'</b><p>Observed on '+day(currentBar[0])+'. The session has already opened. The estimate uses the previous close.</p></div>':''}
 <div class="pulseStats">${tile('10th percentile',rupee(anchor.close*(1+gaps[gaps.length/10]/100)))+tile('90th percentile',rupee(anchor.close*(1+gaps[9*gaps.length/10]/100)))+tile('Above prior close',up.toFixed(1)+'%')}</div>
 </section>
 <section class="panel opDecision"><div class="between"><h2>${pass?(observed?'Paper review':'Conditional paper long'):'Wait'}</h2><button id="savePlan">Save to journal</button></div>
 <p>${pass?'Only model an entry if the absolute opening gap is within '+cfg.limit+'%. Recalculate quantity at the actual open.':r.reasons.join(' ')}</p>
 <div class="pulseStats">${tile('Filled scenarios',r.fills.toLocaleString('en-IN'))+tile('Profitable fills',r.fills?r.win.toFixed(1)+'%':'—')+tile('Mean net return',r.fills?pct(r.avg):'—',r.avg>0?'up':'down')+tile('5th percentile',pct(r.p05))}</div>
 ${breakdown(r)}<details><summary>Paper sizing at the median open</summary><div class="pulseStats">${tile(id<4?'Index units':'Shares',r.qty)+tile('Stop',rupee(r.entry*(1-cfg.stop/100)))+tile('Target',rupee(r.entry*(1+cfg.target/100)))+tile('Modelled loss',rupee(r.qty*r.entry*(cfg.stop+cfg.cost)/100))}</div><small>Illustrative only. Index units are hypothetical. Stops can slip. No order is placed.</small></details>
 ${offset?'<div id="revealBox"><button class="primary">Reveal next session</button></div>':''}</section>
 <section class="panel opWalk"><div class="between"><h2>Walk-forward check</h2><button class="flat" id="exportSim">Export scenarios</button></div>
 <p>${r.checks.length} prior sessions tested individually with only earlier data. ${r.taken.length} qualifying fills. Mean net return ${pct(r.past)}.</p>
 <div class="testStrip">${r.checks.map(c=>'<i class="'+(!c.eligible||c.actual==null?'':c.actual>0?'gain':'loss')+'" title="'+c.date+' · '+(!c.eligible?'Wait':c.actual==null?'Gap filter':pct(c.actual))+'"></i>').join('')}</div>
 <small>Oldest to newest · Green profit · Red loss · Grey skipped</small>
 <details><summary>How the simulation works</summary><p>Compare the most recent 10,000 stock sessions for RELIANCE, TCS, HDFCBANK, INFY, ICICIBANK, SBIN, ITC, WIPRO, BHARTIARTL, MARUTI, AXISBANK and LT, plus your selection. These openings share market dates. They are correlated and the fixed basket can introduce selection bias.</p>
 <p>Match 1, 5 and 20 bar momentum adjusted for volatility, the close within the daily range and 20 bar volatility. Sample 250 nearest observations with replacement ${cfg.draws.toLocaleString("en-IN")} times using a repeatable seed. Each draw preserves the opening gap and daily high, low and close relative to the open. Each path follows that stock’s subsequent sessions, drawing another match at the history cutoff. The first 100 paths are shown. Percentiles use every path. Paper decisions use only the first session.</p>
 <p>The paper rule requires at least half the scenarios filled, 50% profitable fills and mean return above 0.10% after costs. The recent check requires 10 qualifying fills and positive average net return. These thresholds are experimental. Past observations cannot predict news or guarantee future outcomes.</p>
 <p>Daily bars are included after 16:00 IST. During trading the forecast refers to the session following the displayed close. Check for stale prices and corporate actions.</p></details>
 <details><summary>Closest historical matches</summary>${r.nearest.slice(0,10).map(x=>'<p>'+assets[x.id].symbol+' · '+x.outcome.date+' · Gap '+pct(x.outcome.gap)+' · Open to close '+pct(x.outcome.end)+'</p>').join('')}</details></section>`
 stopChart=linePanel(get('.pathPanel'),r,stockRows.slice(0,stockRows.length-offset))
 exercise(out,asset,r,cfg,offset,observed,actualGap)
 overnightCard(out,series[id],offset,asset,r)
 sensitivity(out,r,cfg)
 auditPanel(out)
 const card=get('.opSide .calibration')
 if(card){const mobile=card.cloneNode(true);mobile.classList.add('opMobileCard');out.append(mobile)}
 get('#savePlan').onclick=()=>logPlan(asset,r,cfg,!!offset||!!observed)
 get('#exportSim').onclick=()=>download('opening-'+asset.symbol+'-'+anchor.asof,[['Source','Date','Gap %','Open to close %','Exit rule','Net %'],...r.samples.map(x=>{const d=x.outcome,s=settle(d,cfg);return [assets[x.id].symbol,d.date,d.gap,d.end,s.reason,s.ret]})])
 if(offset)get('#revealBox button').onclick=()=>{
 const d=anchor.outcome,s=settle(d,cfg)
 get('#revealBox').innerHTML='<h3>'+d.date+' · Actual open '+rupee(anchor.close*(1+d.gap/100))+'</h3><p>Gap '+pct(d.gap)+' · Open to close '+pct(d.end)+' · '+(pass?s.reason+' '+pct(s.ret):'Wait · No trade')+'</p>'
 }
 }
 form.oninput=()=>{label();stopChart?.();get('.scanner')?.remove();get('.opSide .calibration')?.remove();if(series)out.innerHTML='<div class="panel"><h2>Rules changed</h2><p>Run the simulation to update the forecast and sizing.</p></div>'}
 form.onsubmit=e=>{e.preventDefault();calculate();editRules(false)}
 get('#opRefresh').onclick=load;load()
 const refresh=()=>{if(!document.hidden&&!get('.scanResult table')&&get('.opHero')&&!get('.netView:not([hidden])')&&form.elements.offset.value==='0'&&!form.contains(document.activeElement)&&!root.querySelector('details[open]')&&!get('.scanner button:disabled'))load()}
 const timer=setInterval(refresh,300000)
 return ()=>{turn++;stopChart?.();clearInterval(timer)}
}
