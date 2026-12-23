import {storage as localStorage} from './account.js'
import './strategy.css'
import {assets,fmt} from './market.js'
import {online,fetchQuote} from './quotes.js'
import {filterPicker,equities} from './directory.js'
import {simulate,sample,presets,defaults} from './strategy-engine.js'
const percent=n=>n==null?'—':(n*100).toFixed(2)+'%'
const tone=n=>n<0?'down':'up'
const rupee=n=>'₹'+fmt(n)
const pretty=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const stat=(label,value,color='')=>`<div><small>${label}</small><strong class="${color}">${value}</strong></div>`
const choices=Object.keys(presets)

function plot(host,curve,mode,ref){
 const w=host.clientWidth,h=host.clientHeight
 if(!w||!h)return
 const specs=mode==='dd'?[['dd','#ff7785','Drawdown']]:[['pct','#46deb0','Strategy'],[ref,'#efba68',ref==='hold'?'Buy & hold':'NIFTY 50']]
 const grid=specs.flatMap(([key])=>curve.map(r=>r[key]).filter(x=>x!=null))
 let min=Math.min(0,...grid),max=Math.max(0,...grid)
 if(max===min){max=.01;min=-.01}
 const pad=(max-min)*.06
 min-=pad;max+=pad
 const right=w-(w<400?51:62),bot=h-30
 const x=i=>i*right/Math.max(1,curve.length-1)
 const y=n=>8+(bot-8)*(max-n)/(max-min)
 const path=key=>curve.map((r,i)=>r[key]==null?'':((i===0||curve[i-1][key]==null?'M':'L')+x(i).toFixed(2)+' '+y(r[key]).toFixed(2))).join('')
 let html=`<svg width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="labShade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${specs[0][1]}" stop-opacity=".23"/><stop offset="1" stop-color="${specs[0][1]}" stop-opacity="0"/></linearGradient></defs>`
 for(let j=0;j<=4;j++){
  const n=max-pad-(max-min-2*pad)*j/4
  html+=`<path stroke="#303239" stroke-dasharray="3 4" d="M0 ${y(n)} H${right}"/><text x="${w-2}" y="${y(n)+4}" text-anchor="end">${(n*100).toFixed(Math.abs(n)>=1?0:1)}%</text>`
 }
 const steps=w<500?2:5
 for(let j=0;j<=steps;j++){
  const i=Math.round((curve.length-1)*j/steps)
  html+=`<text x="${x(i)}" y="${h-4}" text-anchor="${j===0?'start':j===steps?'end':'middle'}">${pretty(curve[i].date).split(' ').slice(1).join(' ')}</text>`
 }
 html+=`<path d="M0 ${y(0)}H${right}" stroke="#697078"/><path d="${path(specs[0][0])} L${right} ${bot} L0 ${bot} Z" fill="url(#labShade)"/>`
 for(const [key,color] of specs.slice().reverse()){
  html+=`<path stroke="${color}" stroke-width="${key===specs[0][0]?2:1.4}" stroke-linejoin="round" fill="none" d="${path(key)}"/>`
  if(curve.at(-1)[key]!=null)html+=`<circle cx="${right}" cy="${y(curve.at(-1)[key])}" r="3" fill="${color}"/>`
 }
 host.innerHTML=html+'</svg><div hidden class="labHair"><output></output></div>'
 const hair=host.lastElementChild
 let i=curve.length-1
 const inspect=index=>{
  i=Math.max(0,Math.min(curve.length-1,index))
  hair.hidden=false;hair.style.left=x(i)+'px'
  hair.firstChild.style.left=(x(i)<w-178?7:-166)+'px'
  hair.firstChild.innerHTML='<b>'+pretty(curve[i].date)+'</b>'+specs.map(([key,color,label])=>`<span style="color:${color}">${label} ${percent(curve[i][key])}</span>`).join('')+rupee(curve[i].value)
 }
 host.onpointermove=e=>inspect(Math.round((e.clientX-host.getBoundingClientRect().left)*(curve.length-1)/right))
 host.onpointerleave=host.onblur=()=>hair.hidden=true
 host.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();inspect(i+(e.key==='ArrowLeft'?-1:1))}}
}

export function strategy(root,id=4){
 const $=q=>root.querySelector(q)
 const storageKey='strategy.presets.v1'
 let token=0,observer,disposed=false
 let saved=[]
 try{saved=JSON.parse(localStorage.getItem(storageKey)||'[]')}catch{}
 const field=(name,label,max,step=1,min=1)=>`<label><span>${label}</span><input type="number" name="${name}" min="${min}" max="${max}" step="${step}" value="${defaults[name]}" required></label>`
 root.innerHTML=`<div class="lab">
 <form class="panel labForm">
 <div class="between"><h2>Build a strategy</h2><button type="button" class="flat" data-save>Save</button></div>
 <div class="row" data-library><select aria-label="Saved strategies"></select><button type="button" data-delete>Delete</button></div>
 <label>Equity<input type="search" placeholder="Search stocks or ISIN" data-findstock><select aria-label="Choose equity" name="stock" required></select></label>
 <label>Trading rule<select name="rule">${choices.map(k=>`<option value="${k}">${presets[k].label}</option>`).join('')}</select></label>
 <div class="labInputs">${field('a','',250)}${field('b','',250)}</div>
 <small data-description></small>
 <label class="labToggle"><input type="checkbox" name="trend">Close above 100-day average</label>
 <label class="labToggle"><input type="checkbox" name="volume">Volume above 20-day average</label>
 <div class="labInputs">${field('stop','Stop loss (%)',99,.1,.1)}${field('take','Target (%)',500,.1,.1)}${field('capital','Capital (₹)',1e9)}<label>Period<select name="years">${[1,2,3,5].map(n=>`<option ${n===3?'selected':''} value="${n}">${n} year${n===1?'':'s'}</option>`).join('')}</select></label>${field('percent','Allocation (%)',100)}${field('fee','Costs / side (%)',10,.01,0)}</div>
 <button class="primary" type="submit">Run backtest →</button>
 <small data-note role="status"></small></form>
 <div class="labOut"></div></div>`
 const form=$('.labForm'),F=form.elements,output=$('.labOut'),note=$('[data-note]')
 const search=$('[data-findstock]'),lib=$('[data-library] select')
 function setStock(index){
  search.value=''
  filterPicker(search,F.stock,equities,assets[index]?.mark&&!assets[index].inactive?assets[index]:assets[4])
 }
 setStock(id)
 function describe(reset=false){
  const k=F.rule.value
  for(const [i,n] of ['a','b'].entries()){
   F[n].previousElementSibling.textContent=presets[k].inputs[i]
   F[n].max=k==='reversal'?100:250
   if(reset)F[n].value=presets[k][n]
  }
  $('[data-description]').textContent={trend:'Enter while the fast average is above the slow one. Exit when it falls below.',breakout:'Enter on a close above the prior channel high. Exit below the prior channel low.',reversal:'Enter below the first 14-day RSI threshold. Exit above the second.'}[k]
 }
 describe()
 F.rule.onchange=()=>describe(true)
 form.oninput=()=>{token++;note.textContent='Settings changed. Run again to update results.'}
 function library(){
  lib.replaceChildren(new Option('Saved rules ('+saved.length+')',''),...saved.map((c,i)=>new Option(c.name,i)))
  $('[data-library]').style.display=saved.length?'flex':'none'
  $('[data-delete]').disabled=true
 }
 library()
 lib.onchange=()=>{
  if(!lib.value)return
  const c=saved[+lib.value]
  setStock(c.stock)
  for(const [k,v] of Object.entries(c))if(k!=='name'&&k!=='stock'&&F[k]){
   if(typeof v==='boolean')F[k].checked=v;else F[k].value=v
  }
  describe()
  $('[data-delete]').disabled=false
  form.requestSubmit()
 }
 function values(){
  const c={rule:F.rule.value,trend:F.trend.checked,volume:F.volume.checked}
  for(const k of ['stock','a','b','stop','take','capital','percent','fee','years'])c[k]=+F[k].value
  return c
 }
 function persist(){
  try{localStorage.setItem(storageKey,JSON.stringify(saved));library();return true}catch{note.textContent='Browser storage unavailable.';return false}
 }
 $('[data-save]').onclick=()=>{
  if(!form.reportValidity())return
  const c=values()
  if(c.rule!=='breakout'&&c.a>=c.b){note.textContent='The first rule value must be smaller.';return}
  const name=prompt('Save as',assets[c.stock].symbol+' · '+presets[c.rule].label+' '+c.a+'/'+c.b)?.trim()
  if(!name)return
  saved.unshift({...c,name:name.slice(0,70)})
  if(persist())note.textContent='Saved to this workspace.'
 }
 $('[data-delete]').onclick=()=>{
  if(lib.value&&confirm('Delete this saved rule?')){saved.splice(+lib.value,1);persist()}
 }
 async function run(c){
  const current=++token
  observer?.disconnect()
  output.innerHTML='<section class="panel labBusy">Loading daily bars…</section>'
  note.textContent=''
  try{
   const [stock,nifty]=online?await Promise.all([fetchQuote(c.stock,6),fetchQuote(0,6)]):[{rows:sample(c.stock)},{rows:sample(0)}]
   if(disposed||current!==token){if(!disposed&&$('.labBusy'))$('.labBusy').textContent='Run with the updated settings.';return}
   if(!stock?.rows)throw Error('No daily price history. Choose another equity or retry.')
   const result=simulate(stock.rows,nifty?.rows||[],c)
   const {curve,final,position,trades}=result
   let ref=final.benchmark!=null?'benchmark':'hold',mode='pct'
   const asset=assets[c.stock]
   output.innerHTML=`
    <section class="panel labResults">
     <div class="between"><h2>${asset.symbol} · ${presets[c.rule].label} ${c.a}/${c.b}</h2>
      <div class="labModes"><button class="flat active" data-series="pct">Return</button><button class="flat" data-series="dd">Drawdown</button></div></div>
     <small>${online?(stock.stale?'Cached · ':'')+'Yahoo Finance':'Simulated history'} · ${pretty(curve[0].date)} to ${pretty(final.date)} · ${curve.length} sessions</small>
     <div class="labMetrics">${stat('Final equity',rupee(final.value))}${stat('Net return',percent(final.pct),tone(final.pct))}${stat('Annual growth',percent(result.cagr))}${stat('Max drawdown',percent(result.drawdown),'down')}</div>
     <div class="row labLegend"><span>Strategy</span><select aria-label="Benchmark"><option value="benchmark" ${final.benchmark==null?'disabled':''}>NIFTY 50</option><option value="hold">Buy & hold</option></select><b></b></div>
     <div class="labGraph" tabindex="0" aria-label="Move through the daily values with left or right arrows"></div>
     <div class="labMetrics labSub">${stat('Closed trades',trades.length)}${stat('Win rate',percent(result.win))}${stat('Sharpe',result.sharpe?.toFixed(2)??'—')}${stat('Est. costs',rupee(result.fees))}</div>
     <p data-explain></p>
    </section>
    <section class="panel labCompare"><h2>Compare rules</h2><small>Same stock, capital, filters, costs and exits. Other rules use their default lookbacks.</small><div class="labScroll"></div></section>
    <section class="panel labTrades"><div class="between"><h2>Trade log</h2><button data-csv ${!trades.length?'disabled':''}>Export CSV ↓</button></div>
    ${position?'<p>Open at end · '+position.qty+' shares at '+rupee(position.entry)+', marked to the last close.</p>':''}
    <div class="labScroll">${trades.length?`<table><thead><tr><th>Entry</th><th>Exit</th><th>Qty</th><th>Buy</th><th>Sell</th><th>Reason</th><th>Net P&L</th></tr></thead><tbody>${trades.slice().reverse().map(t=>`<tr><td>${t.date}</td><td>${t.closed}</td><td>${t.qty}</td><td>${fmt(t.entry)}</td><td>${fmt(t.exit)}</td><td>${t.reason}</td><td class="${tone(t.pnl)}">${rupee(t.pnl)}</td></tr>`).join('')}</tbody></table>`:'<p>No closed trades in this period.</p>'}</div></section>
    <details class="panel"><summary>Execution and limitations</summary><p>Long only. Signals use the close and fill at the next open with whole shares. Gaps fill at the open. If both barriers are touched on the same bar, the stop wins. A continuing entry condition may trigger a new order after an exit.</p>
    <p>${c.percent}% allocation · ${c.stop}% stop · ${c.take}% target · ${c.fee}% estimated cost on each side. Excludes dividends, taxes, market impact, circuits, SME lot restrictions and separate slippage. Corporate actions can distort returns. The final bar may still be forming. The price benchmarks use the same start date without fees. Sharpe uses 252 sessions and zero risk-free rate. Annual growth requires a full year.</p>
    <p>Only available dates are tested. ${result.warmup} initial sessions needed for indicators. Comparing many rules on one sample may overfit. Historical performance cannot predict future returns.</p></details>`
   const graph=$('.labGraph'),selector=$('.labLegend select')
   selector.value=ref
   function draw(){
    plot(graph,curve,mode,ref)
    $('.labLegend b').textContent=percent(final[ref])
    $('.labLegend').style.visibility=mode==='dd'?'hidden':'visible'
    const edge=(final.pct-final[ref])*100
    $('[data-explain]').textContent='The strategy finished '+Math.abs(edge).toFixed(2)+' percentage points '+(edge>=0?'above ':'below ')+selector.selectedOptions[0].textContent+' and held shares at '+percent(result.exposure)+' of closes.'+(trades.length<10?' Fewer than ten closed trades make the win rate especially uncertain.':'')
   }
   selector.onchange=()=>{ref=selector.value;draw()}
   const buttons=output.querySelectorAll('[data-series]')
   buttons.forEach(b=>b.onclick=()=>{mode=b.dataset.series;buttons.forEach(x=>x.classList.toggle('active',x===b));draw()})
   observer=new ResizeObserver(draw);observer.observe(graph);draw()
   const compare=choices.map(rule=>{
    const {a,b}=rule===c.rule?c:presets[rule]
    const alt={...c,a,b,rule}
    try{return {alt,result:rule===c.rule?result:simulate(stock.rows,[],alt)}}catch{return null}
   }).filter(Boolean)
   $('.labCompare .labScroll').innerHTML='<table><thead><tr><th>Rule</th><th>Return</th><th>Drawdown</th><th>Trades</th><th></th></tr></thead><tbody>'+compare.map(({alt,result:r},i)=>`<tr><td>${presets[alt.rule].label} ${alt.a}/${alt.b}</td><td class="${tone(r.final.pct)}">${percent(r.final.pct)}</td><td>${percent(r.drawdown)}</td><td>${r.trades.length}</td><td>${alt.rule===c.rule?'Selected':'<button class="flat" data-alt="'+i+'">Use rule ↗</button>'}</td></tr>`).join('')+'</tbody></table>'
   output.querySelectorAll('[data-alt]').forEach(b=>b.onclick=()=>{
    const alt=compare[+b.dataset.alt].alt
    F.rule.value=alt.rule;describe(true);form.requestSubmit();form.scrollIntoView({block:'start'})
   })
   $('[data-csv]').onclick=()=>{
    const csv=['Symbol,Entry date,Exit date,Quantity,Entry INR,Exit INR,Reason,Net INR',...trades.map(t=>[asset.symbol,t.date,t.closed,t.qty,t.entry.toFixed(2),t.exit.toFixed(2),t.reason,t.pnl.toFixed(2)].join(','))].join('\r\n')
    const anchor=document.createElement('a')
    anchor.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));anchor.download='Marketroom-'+asset.symbol+'-backtest.csv';anchor.click();setTimeout(()=>URL.revokeObjectURL(anchor.href),1000)
   }
  }catch(e){output.innerHTML='<section class="panel labBusy"></section>';$('.labBusy').textContent=e.message}
 }
 form.onsubmit=e=>{e.preventDefault();run(values())}
 run(values())
 return ()=>{disposed=true;observer?.disconnect()}
}
