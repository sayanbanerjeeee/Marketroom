import {storage as localStorage} from './account.js'
import './wealth.css'
import {account,nav,limits} from './trader-core.js'
import {assets} from './market.js'
const round=n=>'₹'+Math.round(n).toLocaleString('en-IN')
const compact=n=>n>=1e7?'₹'+ +(n/1e7).toFixed(2)+'Cr':n>=1e5?'₹'+ +(n/1e5).toFixed(2)+'L':round(n)
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const load=(key,def=[])=>JSON.parse(localStorage.getItem('wealth.'+key)||'null')??def
const save=(key,data)=>localStorage.setItem('wealth.'+key,JSON.stringify(data))
const sum=arr=>arr.reduce((s,n)=>s+n,0)
const funds=()=>sum(load('funds').map(f=>f.units*f.nav))
const metric=(label,value,cls='')=>`<div class="wm-val">${label}<strong class="${cls}">${value}</strong></div>`
const item=(label,value)=>`<div class="between wm-item"><span>${label}</span><strong>${value}</strong></div>`
const fields=entries=>entries.map(([label,value,min=0,max=1e10,step='any'])=>`<label>${label}<input type="number" min="${min}" max="${max}" step="${step}" required value="${value}"></label>`).join('')
function cashflow(year,initial,sip,r){
 const monthly=Math.log1p(r/100)/12
 return initial*Math.exp(12*year*monthly)+sip*(monthly?Math.expm1(12*year*monthly)/Math.expm1(monthly):year*12)
}
function paths([initial,sip,years,r,vol,target]){
 let seed=3711
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const values=Array(500).fill(initial),out=[]
 for(let t=0;t<=years;t++){
  const sorted=values.slice().sort((a,b)=>a-b)
  out.push([sorted[49],sorted[249],sorted[449],initial+t*sip*12])
  if(t===years)break
  for(let j=0;j<values.length;j++)for(let m=0;m<12;m++){
   const normal=Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand())
   values[j]=values[j]*Math.exp(Math.log1p(r/100)/12+normal*vol/100/Math.sqrt(12))+sip
  }
 }
 return {out,success:Math.round(values.filter(x=>x>=target).length/5)}
}
function plan(root){
 const preset=load('plan',[200000,15000,15,10,16,6000000])
 root.innerHTML=`<div class="wm-grid">
 <section class="panel wm-fan"><div class="between"><h2>Goal projection</h2><button data-view>Fixed return</button></div>
 <div id="wm-figure"></div><div class="wm-scale" tabindex="0" role="slider" aria-label="View projection year" aria-valuemin="0"></div><div id="wm-detail"></div>
 </section><form class="panel wm-fields"><h2>Monthly SIP</h2>${fields(['Starting balance (₹)','Monthly contribution (₹)','Time horizon (years)','Annual growth (%)','Annual volatility (%)','Target amount (₹)'].map((x,i)=>[x,preset[i],[0,0,1,-30,0,1][i],[1e10,1e8,40,40,60,1e12][i],i===2?1:'any']))}<button class="primary">Save scenario</button><span role="status"></span></form></div>
 <details class="panel wm-note"><summary>How the projection works</summary><p>The fixed path uses a constant compounded annual rate with deposits at each month’s end. Monte Carlo simulates 500 paths with independent monthly log returns, using annual growth as the median compound rate and annual volatility as the standard deviation of yearly log returns. The shaded band spans the 10th to 90th percentiles. A fixed seed keeps comparisons repeatable. The goal is measured at the final month.</p><p>Model assumptions are editable examples. Returns can fall outside this range. Figures exclude fees, taxes and inflation.</p></details>`
 const find=s=>root.querySelector(s),form=find('form'),chart=find('.wm-scale')
 const inputs=Array.from(form.querySelectorAll('input'))
 const read=()=>inputs.map(x=>x.valueAsNumber)
 let fixed=false
 function recalc(){
  if(!form.checkValidity()){find('[role=status]').textContent='Check your inputs to update the chart.';return}
  find('[role=status]').textContent=''
  const [a,b,t,r,v,g]=read()
  inputs[4].readOnly=fixed
  const {out,success}=paths([a,b,t,r,fixed?0:v,g])
  const end=out[t][1],top=Math.max(1,...out.flat())*1.08
  const required=Math.max(0,Math.ceil((g-cashflow(t,a,0,r))/cashflow(t,0,1,r)))
  find('#wm-figure').innerHTML=`<div class="wm-projection"><div>${fixed?'Final balance':'Median final balance'}<strong>${round(end)}</strong></div><div>${fixed?'Goal progress':'Paths reaching goal'}<strong class="up">${fixed?Math.round(end/g*100):success}%</strong></div></div><div class="wm-key"><span>${fixed?'Projected':'Median'}</span><span>Contributed</span>${fixed?'':'<span>10–90% range</span>'}</div>`
  const X=i=>1000*i/t,Y=n=>300-295*n/top
  const line=k=>out.map((p,i)=>X(i)+','+Y(p[k]))
  chart.innerHTML=`<svg viewBox="0 0 1000 300" preserveAspectRatio="none"><defs><linearGradient id="wBand" x2="0" y2="1"><stop stop-color="#38d7a7" stop-opacity=".38"/><stop offset="1" stop-color="#38d7a7" stop-opacity=".05"/></linearGradient></defs>
  <polygon points="${[...line(2),...line(0).reverse()].join(' ')}" fill="url(#wBand)"/>
  <polyline points="${line(3).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="6 6" vector-effect="non-scaling-stroke"/>
  <polyline points="${line(1).join(' ')}" fill="none" stroke="var(--green)" stroke-width="2.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
  ${[0,.25,.5,.75,1].map(n=>`<small style="bottom:${n*100}%">${compact(top*n)}</small>`).join('')}
  ${Array.from({length:Math.min(4,t)+1},(_,i)=>Math.round(t*i/Math.min(4,t))).map(i=>`<span style="left:${i/t*100}%">Y${i}</span>`).join('')}<i><b></b></i>`
  let cursor=t
  const inspect=i=>{
   cursor=Math.min(t,Math.max(0,i))
   const [low,mid,high,cost]=out[cursor]
   chart.setAttribute('aria-valuenow',cursor);chart.setAttribute('aria-valuemax',t)
   chart.querySelector('i').style.left=cursor/t*100+'%'
   chart.querySelector('b').style.top=Y(mid)/3+'%'
   find('#wm-detail').innerHTML=`<div class="wm-metrics">${metric('Year '+cursor,round(mid),'up')}${metric('Contributed',round(cost))}${fixed?metric('Growth',round(mid-cost)):metric('10th percentile',round(low))+metric('90th percentile',round(high))}</div><p>To reach ${round(g)} in ${t} years at a fixed ${r}% annual return, the monthly SIP would be <strong>${round(required)}</strong>.</p>`
  }
  inspect(t)
  chart.onpointermove=e=>inspect(Math.round((e.clientX-chart.getBoundingClientRect().left)*t/chart.clientWidth))
  chart.onpointerleave=()=>inspect(t)
  chart.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))inspect(cursor+(e.key==='ArrowRight'?1:-1))}
 }
 find('[data-view]').onclick=e=>{if(!form.reportValidity())return;fixed=!fixed;e.currentTarget.textContent=fixed?'Monte Carlo':'Fixed return';recalc()}
 form.oninput=recalc
 form.onsubmit=e=>{e.preventDefault();save('plan',read());find('[role=status]').textContent='Saved to this workspace.'}
 recalc()
}
function worth(root){
 const data=load('balance',[0,0,0,0])
 root.innerHTML=`<div class="wm-grid"><section class="panel" id="wm-worth"></section><form class="panel wm-fields"><h2>Balance sheet</h2>${fields(['Cash and deposits (₹)','Shares and other investments (₹)','Property and other assets (₹)','Outstanding debt (₹)'].map((x,i)=>[x,data[i]]))}<button class="primary">Save balances</button><span role="status"></span></form></div>`
 const form=root.querySelector('form'),read=()=>[...form.querySelectorAll('input')].map(x=>x.valueAsNumber)
 form.oninput=()=>{
  if(!form.checkValidity())return
  const [cash,shares,property,debt]=read(),fund=funds(),gross=cash+shares+property+fund
  root.querySelector('[role=status]').textContent=''
  root.querySelector('#wm-worth').innerHTML=`<h2>Personal net worth</h2><div class="wm-total">${round(gross-debt)}</div>
  ${item('Assets',round(gross))}${item('<a href="#wealth/funds">Tracked funds included ↗</a>',round(fund))}${item('Debt',round(debt))}
  <p>Exclude tracked funds from manual entries to avoid counting them twice. Fund balances use last saved NAVs. Paper trades are excluded.</p>`
 }
 form.onsubmit=e=>{e.preventDefault();save('balance',read());root.querySelector('[role=status]').textContent='Saved to this workspace.'}
 form.oninput()
}
function paper(root){
 const state=account([]),total=nav(state),group=new Map(),lookup=new Map(assets.slice(4).map(a=>[a.symbol,a]))
 for(const [s,p] of Object.entries(state.book)){
  if(!p.qty)continue
  const key=lookup.get(s)?.isin||s,entry=group.get(key)||{names:[],weight:0}
  entry.names.push(s);entry.weight+=100*p.price*p.qty/total;group.set(key,entry)
 }
 const rows=[...group.values()].sort((a,b)=>b.weight-a.weight)
 const cap=limits().cap,top=sum(rows.slice(0,3).map(x=>x.weight)),excess=rows.filter(x=>x.weight>cap)
 const sales=state.trades.filter(x=>!x.buy)
 const wins=sales.filter(x=>x.gain>0).length
 let peak=0,dd=0
 for(const x of state.history||[]){peak=Math.max(x,peak);dd=Math.max(dd,(peak-x)/peak)}
 const quick=sales.filter(x=>state.trades.some(y=>y.symbol===x.symbol&&x.step===y.step&&y.buy)).length
 root.innerHTML=`<div class="wm-grid"><section class="panel"><h2>Portfolio X-ray</h2><p>Paper trades · Combined by ISIN across exchanges</p>
 <div class="wm-metrics">${metric('Value',round(total/100))}${metric('Cash',round(state.cash/100))}${metric('Top three',top.toFixed(1)+'%')}${metric('Above cap',excess.length)}</div>
 ${rows.map(x=>`<div class="wm-holding">${item(safe(x.names.join(' + ')),x.weight.toFixed(2)+'%')}<div style="width:${x.weight}%;background:var(--${x.weight>cap?'red':'green'})"></div></div>`).join('')||'<p>Your paper account holds cash only. Practise a purchase to see your allocation.</p>'}
 <p>Position cap · ${cap}%</p><a href="#desk/plan">Review rebalancing ↗</a></section>
 <section class="panel"><h2>Trading review</h2>${item('Sales',sales.length)}${item('Profitable sales',wins)}${item('Realised gain',round(sum(sales.map(x=>x.gain))/100))}${item('Same-step buy and sell pairs',quick)}${item('Drawdown · recent history',(dd*100).toFixed(2)+'%')}
 <p>${quick?'You bought and sold the same stock within one or more price steps. Check whether your plan changed before the market moved.':'Keep a record of your entry reason and exit rules before advancing prices.'}</p><a href="#practice">Paper trading ↗</a></section></div>`
}
function tracker(root,dividend=false){
 const key=dividend?'income':'funds'
 const list=load(key)
 root.innerHTML=`<div class="wm-grid"><div class="panel"><h2>${dividend?'Dividend income':'Mutual funds'}</h2><div id="entries"></div></div>
 <form class="panel wm-fields"><h2>${dividend?'Record dividend':'Add a holding'}</h2>
 <label>${dividend?'Stock':'Scheme name or code'}<input required maxlength="120" name="title"></label>
 ${dividend?'<label>Payment date<input type="date" required name="date"></label>':'<button type="button" id="lookup">Search MFAPI</button><select aria-label="Scheme" hidden></select>'}
 ${fields([[dividend?'Shares':'Units',1,.00001],[dividend?'Dividend per share (₹)':'NAV (₹)',1,.00001]])}
 <small role="status">${dividend?'Record gross payouts before taxes.':'Search to load a dated NAV or enter it manually.'}</small>
 <button class="primary">Add entry</button></form></div>`
 const get=s=>root.querySelector(s),form=get('form'),name=form.elements.title,inputs=form.querySelectorAll('input[type=number]'),status=get('[role=status]')
 let source='Manual'
 const clear=()=>{source='Manual';if(!dividend)status.textContent='Manual NAV'}
 name.oninput=inputs[1].oninput=clear
 if(!dividend){
 const sel=get('select')
 const request=async path=>{
  const r=await fetch('https://api.mfapi.in/mf/'+path,{signal:AbortSignal.timeout(8000)})
  if(!r.ok)throw Error()
  return r.json()
 }
 sel.onchange=async()=>{
  if(!sel.value)return
  try{
   const code=sel.value
   const d=await request(code+'/latest')
   if(sel.value!==code)return
   name.value=d.meta.scheme_name;inputs[1].value=d.data[0].nav
   source='MFAPI · '+d.data[0].date;status.textContent=source
  }catch{status.textContent='NAV unavailable. Enter it manually.'}
 }
 get('#lookup').onclick=async()=>{
  if(!name.reportValidity())return
  try{
   const q=name.value.trim()
   const list=/^\d+$/.test(q)?[{schemeName:q,schemeCode:q}]:await request('search?q='+encodeURIComponent(q))
   sel.replaceChildren(...list.slice(0,100).map(x=>new Option(x.schemeName,x.schemeCode)))
   sel.hidden=!sel.length
   if(sel.length)sel.onchange();else status.textContent='No matching schemes.'
  }catch{status.textContent='Search unavailable. Enter a manual NAV.'}
 }
 }
 function display(){
 get('#entries').innerHTML='<div class="wm-total">'+round(sum(list.map(x=>x.units*x.nav)))+'</div>'+list.map((x,i)=>`<div class="between wm-item"><span>${safe(x.name)}<small>${safe(x.source)} · ${x.units} × ₹${x.nav}</small></span><strong>${round(x.units*x.nav)}</strong><button data-remove="${i}" aria-label="Remove entry">×</button></div>`).join('')+(list.length?'':'<p>No entries yet.</p>')
 get('#entries').querySelectorAll('button').forEach(b=>b.onclick=()=>{list.splice(+b.dataset.remove,1);save(key,list);display()})
 }
 form.onsubmit=e=>{e.preventDefault();list.unshift({name:name.value,source:dividend?form.elements.date.value:source,units:inputs[0].valueAsNumber,nav:inputs[1].valueAsNumber});save(key,list);form.reset();clear();display()}
 display()
}
export function wealth(root,arg){
 const views={plan:['SIP & goals',plan],balance:['Net worth',worth],funds:['Mutual funds',tracker],income:['Dividends',r=>tracker(r,true)],portfolio:['Portfolio X-ray',paper]}
 const tab=Object.hasOwn(views,arg)?arg:'plan'
 root.innerHTML='<div class="desk-nav">'+Object.entries(views).map(([k,[t]])=>'<a href="#wealth/'+k+'" class="'+(k===tab?'chosen':'')+'">'+t+'</a>').join('')+'</div><div id="wm"></div>'
 views[tab][1](root.querySelector('#wm'))
}

