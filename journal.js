import {profitCurve} from './profit-curve.js'
import {riskText,validateLevels,syncJournalAlerts} from './journal-risk.js'
import {importer} from './journal-import.js'
import {backupControls} from './journal-backup.js'
import {performance} from './performance.js'
import {resolvePlans,paperSummary} from './review.js'
import {storage} from './account.js'
import {assets,fmt} from './market.js'
import {filterPicker,equities} from './directory.js'
import {day} from './opening-engine.js'
import {fetchQuote,online,stamp,eachInstrument} from './quotes.js'
export const today=()=>day(Date.now()/1000)
const key='journal.v1'
const read=()=>JSON.parse(storage.getItem(key)||'[]')
const save=list=>storage.setItem(key,JSON.stringify(list))
const safe=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const money=n=>(n<0?'−':'')+'₹'+fmt(Math.abs(n))
const sign=n=>n<0?'down':n>0?'up':'muted'
const pnl=(r,price=r.exit)=>(price-r.entry)*r.qty-r.fees
export function download(name,rows){
 const csv=rows.map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@-]/,a=>typeof x==='string'?"'"+a:a).replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
export function logPlan(asset,r,cfg,replay,exercise=false){
 return saveForecasts([{asset,r,cfg,replay,exercise}])
}
export function saveForecasts(items){
 const list=read()
 for(const {asset,r,cfg,replay,exercise=false} of items){
 const ref=asset.symbol+'-'+r.anchor.asof+'-'+JSON.stringify(cfg)
 const existing=list.find(x=>x.ref===ref)
 if(existing){
 if(exercise)existing.exercise=true
 if(r.overnight&&!existing.overnight&&!replay)existing.overnight=r.overnight
 }
 if(!existing){
 list.unshift({id:crypto.randomUUID(),ref,asset:asset.id,date:r.anchor.asof,model:true,savedAt:Date.now(),exercise,overnight:r.overnight,status:'Plan',decision:r.reasons.length?'Wait':'Conditional long',close:r.anchor.close,entry:r.entry,qty:r.qty,fees:cfg.cost*r.qty*r.entry/100,cfg,expected:r.avg,win:r.win,notes:r.reasons.join(' '),replay})
 }
 }
 if(list.length>2500||JSON.stringify(list).length>1350000){
 alert('This save would exceed the journal limit. Back up and free space before saving more forecasts.');return
 }
 save(list)
 location.hash='journal/plans'
}
export function journal(root,arg){
 let book='All',filter=arg==='plans'?'Plan':'All',search='',editing=null
 const quotes=new Map()
 root.innerHTML='<div class="jTop between"><p>Paper positions and recorded trades · INR</p><div class="row"><button id="exportJ">Export CSV</button><button class="primary" id="addJ">Add trade</button></div></div><div id="entryForm"></div><div id="jMetrics"></div><section class="panel" id="jExtra"></section><div id="paperReview"></div><div id="planReview"></div><section class="panel"><div class="between jTop"><div class="row" id="jTabs"></div><select aria-label="Journal book" id="jBook"><option value="All">All books</option><option>Paper</option><option>Manual</option><option>Simulation</option></select><input type="search" aria-label="Filter journal" placeholder="Filter by stock or note"></div><div id="jRecords"></div></section>'
 const get=s=>root.querySelector(s)
 const records=get('#jRecords')
 const inBook=()=>read().filter(t=>book==='All'||book===(t.model?'Simulation':t.kind))
 const visible=()=>inBook().filter(x=>(filter==='All'||filter===x.status)&&(assets[x.asset].symbol+' '+x.notes).toLowerCase().includes(search))
 function paint(){
 if(!records.isConnected)return
 const all=inBook(),closed=all.filter(r=>r.status==='Closed').reverse().sort((a,b)=>a.end.localeCompare(b.end)),open=all.filter(r=>r.status==='Open')
 const wins=closed.filter(r=>pnl(r)>0)
 let net=0,peak=0,dd=0
 const curve=[0,...closed.map(r=>{net+=pnl(r);peak=Math.max(peak,net);dd=Math.max(dd,peak-net);return net})]
 const min=Math.min(...curve),max=Math.max(...curve)
 const points=curve.map((n,i)=>i*680/(closed.length||1)+','+(104-(n-min)*93/(max-min||1))).join(' ')
 const metric=(l,v,c='')=>'<div><small>'+l+'</small><strong class="'+c+'">'+v+'</strong></div>'
 get('#jMetrics').innerHTML='<div class="panel"><div class="pulseStats">'+metric('Realised P&L',money(net),sign(net))+metric('Win rate',closed.length?(100*wins.length/closed.length).toFixed(1)+'%':'—')+metric('Max drawdown',money(dd))+metric('Open trades',open.length)+metric('Closed trades',closed.length)+'</div>'+(closed.length?'<svg viewBox="0 0 680 115" class="jCurve" aria-label="Cumulative realised profit"><polyline fill="none" stroke="var(--green)" stroke-width="2" points="'+points+'"/></svg>':'<p>Close your first trade to see cumulative profit and drawdown. Saved simulations stay separate from executed trades.</p>')+'</div>'
 profitCurve(get('#jMetrics'),curve,closed)
 performance(get('#jExtra'),closed,open,quotes)
 get('#jTabs').innerHTML=['All','Plan','Open','Closed'].map(t=>'<button class="flat" aria-pressed="'+(filter===t)+'">'+t+'</button>').join('')
 records.innerHTML=visible().map(x=>{
 const a=assets[x.asset],q=quotes.get(x.asset),price=x.status==='Closed'?x.exit:q?.price
 const result=x.status==='Plan'||!price?null:pnl(x,price)
 return '<article class="tradeRow"><div><a href="#markets/'+x.asset+'">'+safe(a.symbol)+'</a><small>'+x.date+(x.end?' to '+x.end:'')+' · '+(x.model?(x.exercise?'Paper exercise':'Simulation'):x.kind)+'</small></div><div><b>'+x.status+(x.decision?' · '+x.decision:'')+'</b><small>'+x.qty+' × '+money(x.entry)+(x.model?' estimated':'')+'</small></div><div>'+(result==null?'<b>'+(x.model?x.expected.toFixed(2)+'% mean':'Price unavailable')+'</b>':'<b class="'+sign(result)+'">'+money(result)+'</b>')+'<small>'+(x.model?(x.cfg?.draws===1000?'1,000':'10,000')+' scenarios · '+x.win.toFixed(1)+'% profitable fills':x.exit?'Exit '+money(x.exit):q?(q.stale?'Cached ':'Mark ')+money(price)+' · '+stamp(q):'No mark')+'</small></div><div class="row">'+(x.model?'<a href="#opening/'+x.asset+'">Simulate</a>':'<button data-edit="'+x.id+'">'+(x.exit?'Edit':'Edit / close')+'</button>')+'<button data-delete="'+x.id+'" aria-label="Remove '+safe(a.symbol)+'">×</button></div>'+riskText(x,price)+(x.notes?'<p>'+safe(x.notes)+'</p>':'')+'</article>'
 }).join('')||'<div class="jEmpty"><h2>No matching entries</h2><p>Log a trade manually or save an opening simulation.</p><a href="#opening">Explore Opening Lab</a></div>'
 }
 function editor(x={}){
 editing=x.id
 const area=get('#entryForm')
 area.innerHTML=`<form class="panel jForm"><h2>${editing?'Update trade':'Record a long trade'}</h2><label>Search<input type="search" placeholder="Symbol or ISIN"></label><label>Stock<select name="asset" required></select></label><label>Book<select name="kind"><option>Paper</option><option>Manual</option></select></label><label>Entry date<input type="date" required name="date" max="${today()}" value="${x.date||today()}"></label>
 ${[['qty','Quantity',1],['entry','Entry ₹',''],['fees','Total fees ₹',0],['stop','Stop ₹ (optional)',''],['target','Target ₹ (optional)',''],['exit','Exit ₹ (to close)','']].map(([n,l,d])=>'<label>'+l+'<input name="'+n+'" type="number" '+(['exit','stop','target'].includes(n)?'':'required')+' step="'+(n==='qty'?1:'.01')+'" min="'+(n==='qty'?1:n==='fees'?0:'.01')+'" max="100000000" value="'+(x[n]??d)+'"></label>').join('')}
 <label>Exit date<input name="end" type="date" max="${today()}" value="${x.end||today()}"></label><label>Notes<input name="notes" maxlength="300" value="${safe(x.notes)}"></label><output></output><label class="watchJournal"><input type="checkbox" name="watch" ${x.watch?'checked':''}>Watch levels while Marketroom is open and visible</label><div class="row"><button class="primary">Save trade</button><button type="button">Cancel</button></div></form>`
 const form=area.firstChild,F=form.elements
 filterPicker(form.querySelector('input'),F.asset,equities,assets[x.asset??4])
 F.kind.value=x.kind||'Paper'
 form.querySelector('[type=button]').onclick=()=>area.replaceChildren()
 const validate=()=>{validateLevels(form);F.end.required=!!F.exit.value;F.end.min=F.exit.value?F.date.value:''}
 form.oninput=validate;validate()
 form.onsubmit=e=>{
 e.preventDefault()
 const row={id:editing||crypto.randomUUID(),kind:F.kind.value,asset:+F.asset.value,qty:+F.qty.value,entry:+F.entry.value,date:F.date.value,fees:+F.fees.value,exit:+F.exit.value||null,end:F.exit.value?F.end.value:null,notes:F.notes.value,stop:+F.stop.value||null,target:+F.target.value||null,watch:F.watch.checked&&!F.watch.disabled,status:F.exit.value?'Closed':'Open'}
 const list=read();save(editing?list.map(r=>r.id===editing?row:r):[row,...list]);syncJournalAlerts(row.id,row);area.replaceChildren();filter='All';book='All';get('#jBook').value='All';search='';get('#jBook').nextElementSibling.value='';paint();refresh()
 }
 area.scrollIntoView({block:'center'})
 }
 get('#jBook').onchange=e=>{book=e.target.value;filter='All';paint()}
 get('#addJ').onclick=()=>editor()
 get('#jTabs').onclick=e=>{if(e.target.matches('button')){filter=e.target.textContent;paint()}}
 get('#jBook').nextElementSibling.oninput=e=>{search=e.target.value.trim().toLowerCase();paint()}
 records.onclick=e=>{
 const {edit,delete:id}=e.target.dataset
 if(edit)editor(read().find(x=>x.id===edit))
 if(id&&confirm('Remove this journal record?')){save(read().filter(x=>x.id!==id));syncJournalAlerts(id);get('#entryForm').replaceChildren();paint();resolvePlans(read(),get('#planReview'))}
 }
 get('#exportJ').onclick=()=>download('marketroom-journal',[['Symbol','Status','Book','Date','Quantity','Entry','Fees','Exit date','Exit','Net P&L','Notes','Stop','Target','Settings'],...visible().map(r=>[assets[r.asset].symbol,r.status,r.kind||r.decision,r.date,r.qty,r.entry,r.fees,r.end,r.exit,r.exit?pnl(r):'',r.notes,r.stop,r.target,r.cfg?JSON.stringify(r.cfg):''])])
 let activeRun=0
 async function refresh(){
 if(!online||document.hidden)return
 const run=++activeRun
 const ids=new Set(read().filter(x=>x.status==='Open').map(x=>x.asset))
 if(!ids.size)return
 await eachInstrument(ids,()=>records.isConnected&&run===activeRun,async id=>{
  const q=await fetchQuote(id)
  if(q&&run===activeRun)quotes.set(id,q)
 })
 if(run===activeRun)paint()
 }
 const resetView=()=>{filter='All';book='All';search='';get('#jBook').value='All';get('#jBook').nextElementSibling.value='';paint();resolvePlans(read(),get('#planReview'));refresh()}
 importer(root,read,save,resetView)
 backupControls(root,read,save,resetView)
 paint();if(Number.isInteger(+arg)&&+arg>=4&&assets[+arg]&&!assets[+arg].inactive)editor({asset:+arg});paperSummary(get('#paperReview'));resolvePlans(read(),get('#planReview'));refresh();const timer=setInterval(refresh,60000);return ()=>clearInterval(timer)
}
