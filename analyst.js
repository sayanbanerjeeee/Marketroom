import {comparison} from './forecast-comparison.js'
import {completed} from './opening-engine.js'
import './analyst.css'
import {assets,fmt,series} from './market.js'
import {filterPicker,equities} from './directory.js'
import {fetchQuote,online} from './quotes.js'

const signed=n=>(n>=0?'+':'')+fmt(n)
const day=t=>new Date(t*1000).toLocaleDateString('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'})
const iso=t=>new Date((t+19800)*1000).toISOString().slice(0,10)
const average=arr=>arr.reduce((s,n)=>s+n,0)/arr.length
const names=['Trend baseline','1-day move','5-day move','20-day move','60-day move','20-day volatility']

// Ridge regression on log returns. The intercept is unpenalised.
// Feature units are fixed ahead of time. No scaling on test data.
export function model(prices,horizon){
 const z=prices.map(Math.log),last=z.length-1
 const size=names.length
 const moments=Array.from({length:size},(_,i)=>Array.from({length:size+1},(_,j)=>i===j&&i?200:0))
 const features=i=>{
  const moves=[1,5,20,60].map(n=>(z[i]-z[i-n])/(.02*Math.sqrt(n)))
  let squared=0
  for(let t=i;t>i-20;t--)squared+=(z[t]-z[t-1])**2
  return [1,...moves,Math.sqrt(Math.max(0,squared/20-((z[i]-z[i-20])/20)**2))/.02-1]
 }
 let next=60
 function fit(origin){
  while(next+horizon<=origin){
   const x=features(next),target=z[next+horizon]-z[next]
   for(let j=0;j<size;j++){
    for(let k=0;k<size;k++)moments[j][k]+=x[j]*x[k]
    moments[j][size]+=x[j]*target
   }
   next++
  }
  const a=moments.map(row=>row.slice())
  for(let j=0;j<size;j++){
   const pivot=a[j][j]
   for(let k=j;k<=size;k++)a[j][k]/=pivot
   for(let i=0;i<size;i++){
    if(i===j)continue
    const factor=a[i][j]
    for(let k=j;k<=size;k++)a[i][k]-=factor*a[j][k]
   }
  }
  return features(origin).map((v,i)=>a[i][size]*v)
 }
 if(last<180+11*horizon)return null
 const tests=[]
 // Test windows do not overlap. Each fit includes only fully observed outcomes.
 for(let origin=last-Math.min(100,Math.floor((last-180)/horizon)-1)*horizon;origin<last;origin+=horizon){
  const pred=fit(origin).reduce((s,v)=>s+v,0)
  const actual=z[origin+horizon]-z[origin]
  tests.push({origin,pred,actual,error:actual-pred})
 }
 const contributions=fit(last)
 const forecast=contributions.reduce((s,v)=>s+v,0)
 const value=prices[last]*Math.exp(forecast)
 const residual=tests.map(a=>Math.abs(a.error)).sort((a,b)=>a-b)
 const radius=residual[Math.ceil(.8*tests.length)-1]
 const mae=average(tests.map(a=>Math.abs(Math.exp(a.actual)-Math.exp(a.pred))))*100
 const flat=average(tests.map(a=>Math.abs(Math.expm1(a.actual))))*100
 const accuracy=average(tests.map(a=>Math.sign(a.actual)===Math.sign(a.pred)?100:0))
 if(![value,radius,mae,flat,value*Math.exp(radius)].every(Number.isFinite))return null
 return {forecast,contributions,value,mae,flat,tests,accuracy,radius,low:value*Math.exp(-radius),high:value*Math.exp(radius)}
}

function graph(el,rows,m,h,sim){
 const w=el.clientWidth,height=el.clientHeight,bottom=height-32,end=w-74,split=end*.7
 const history=rows.slice(w<480?-44:-90),v=history.map(r=>r[4])
 const min=Math.min(...v,m.low),max=Math.max(...v,m.high),span=max-min||1
 const y=n=>bottom*(.92-.83*(n-min)/span)
 const x=i=>split*i/(v.length-1)
 const trace=v.map((n,i)=>x(i)+','+y(n)).join(' ')
 const bands=[1,.5].map((k,j)=>{
  const points=s=>Array.from({length:41},(_,i)=>{
   const r=i/40
   return (split+r*(end-split))+','+y(v.at(-1)*Math.exp(r*m.forecast+s*k*m.radius*Math.sqrt(r)))
  })
  return `<polygon points="${points(1).concat(points(-1).reverse()).join(' ')}" fill="var(--accent)" opacity="${j?.14:.1}"/>
  <polyline points="${points(1).join(' ')}" fill="none" stroke="var(--accent)" opacity=".35"/>
  <polyline points="${points(-1).join(' ')}" fill="none" stroke="var(--accent)" opacity=".35"/>`
 }).join('')
 let axes=''
 for(let i=0;i<=4;i++){
  const val=min+span*i/4,pos=y(val)
  axes+=`<path d="M0 ${pos} H${end}" stroke="#303137" stroke-dasharray="3 5"/>`
  if(Math.abs(pos-y(m.value))>24)axes+=`<text x="${w-4}" y="${pos+4}" text-anchor="end">${fmt(val)}</text>`
 }
 const count=w<500?2:4
 for(let i=0;i<=count;i++){
  const idx=Math.round((v.length-1)*i/count)
  axes+=`<text x="${x(idx)}" y="${height-7}" text-anchor="${i?'middle':'start'}">${i===count?'Latest':sim?'Bar '+(rows.length-v.length+idx+1):day(history[idx][0]).slice(0,-5)}</text>`
 }
 el.innerHTML=`<svg width="100%" height="100%" role="img" aria-label="Price history with ${h}-session estimate ${fmt(m.value)}">
 <defs><linearGradient id="analystFill" x2="0" y2="1"><stop stop-color="var(--green)" stop-opacity=".24"/><stop offset="1" stop-color="var(--green)" stop-opacity="0"/></linearGradient></defs>
 ${axes}
 <path d="M${split} 4V${bottom}" stroke="#9798a3" stroke-dasharray="3 4"/>
 <polygon points="0,${bottom} ${trace} ${split},${bottom}" fill="url(#analystFill)"/>
 <polyline points="${trace}" fill="none" stroke="var(--green)" stroke-linejoin="round" stroke-width="2"/>
 <g class="an-band">${bands}
 <path d="M${split} ${y(v.at(-1))} L${end} ${y(m.value)}" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 4"/>
 <circle cx="${end}" cy="${y(m.value)}" r="4" fill="var(--accent)"/>
 <rect x="${end+4}" y="${y(m.value)-12}" width="70" height="24" rx="4" fill="var(--accent)"/>
 <text x="${end+39}" y="${y(m.value)+4}" text-anchor="middle" style="fill:#17130e;font-weight:700">${fmt(m.value)}</text></g>
 <circle cx="${split}" cy="${y(v.at(-1))}" r="4" stroke="var(--panel)" fill="var(--green)"/>
 <text x="${end}" y="${height-7}" text-anchor="middle">+${h} sessions</text></svg><div class="an-tip" hidden></div>`
 const tip=el.lastChild
 function inspect(i){
  const px=x(i)
  tip.hidden=false
  tip.style.left=px+'px'
  tip.innerHTML='<b style="left:'+(px>w-160?-140:6)+'px">'+(sim?'Bar '+(rows.length-v.length+i+1):day(history[i][0]))+'<br>'+fmt(v[i])+'</b>'
 }
 let cursor=v.length-1
 el.onpointermove=e=>inspect(cursor=Math.round(Math.max(0,Math.min(1,(e.clientX-el.getBoundingClientRect().left)/split))*(v.length-1)))
 el.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key))inspect(cursor=Math.max(0,Math.min(v.length-1,cursor+(e.key==='ArrowLeft'?-1:1))))}
 el.onpointerleave=el.onblur=()=>tip.hidden=true
}

async function headlines(symbol,el){
 try{
  if(!online)throw Error()
  const url='/api/research?kind=news&symbol='+encodeURIComponent(symbol)
  let res=await fetch(url)
  if(location.host==='127.0.0.1:5187'&&!res.headers.get('content-type')?.includes('application/json'))res=await fetch('http://127.0.0.1:5190'+url)
  const xml=(await res.json()).data
  const items=Array.from(new DOMParser().parseFromString(xml,'application/xml').querySelectorAll('item')).slice(0,12)
  if(!items.length)throw Error()
  const count=[0,0,0]
  const list=document.createElement('div')
  for(const item of items){
   const title=item.querySelector('title')?.textContent||''
   const pos=title.match(/\b(growth|rise[sn]?|gains?|profit|surge[sd]?|rall(y|ies)|beats?|upgrades?|record high)\b/gi)||[]
   const neg=title.match(/\b(falls?|drops?|loss(es)?|miss(es)?|cuts?|declines?|slump[sd]?|downgrades?|probe|record low)\b/gi)||[]
   const index=1+Math.sign(pos.length-neg.length)
   count[index]++
   const href=new URL(item.querySelector('link').textContent)
   if(href.origin!=='https://news.google.com')continue
   const a=document.createElement('a')
   a.textContent=title;a.href=href.href;a.rel='noopener noreferrer';a.target='_blank'
   a.className=['negative','neutral','positive'][index]
   list.append(a)
  }
  el.innerHTML=`<div class="an-meter">${[2,1,0].map(i=>`<i style="flex:${count[i]}"></i>`).join('')}</div><div class="between"><span class="up">${count[2]} positive</span><span class="muted">${count[1]} neutral</span><span class="down">${count[0]} negative</span></div>`
  el.append(list)
 }catch{el.textContent=online?'No headlines available right now.':'Headlines need a network connection.'}
}

export function analyst(root,id=4){
 const asset=assets[id]||assets[4],sim=!online
 let ended=false,observer,h=5,current
 root.innerHTML=`<div class="an">
 <div class="between an-top">
 <div><h2>${asset.symbol} <span>${asset.venue||asset.name}</span></h2><small>${asset.mark?asset.name:'Index'} · <a href="#markets/${asset.id}">View chart ↗</a> · <a href="#opening/${asset.id}">Opening Lab</a></small></div>
 <div class="row"><input type="search" aria-label="Find a stock" placeholder="Search symbol, name or ISIN"><select aria-label="Choose a stock"></select></div>
 </div>
 <div class="an-body"><p>Loading daily history…</p></div></div>`
 const find=s=>root.querySelector(s),sel=find('.an-top select'),input=find('.an-top input')
 filterPicker(input,sel,[...assets.slice(0,4),...equities],asset)
 input.addEventListener('input',()=>{if(sel.value)sel.insertBefore(new Option('Choose a match…','',true,true),sel.firstChild)})
 sel.onchange=()=>{if(sel.value)location.hash='analyst/'+sel.value}
 input.onkeydown=e=>{if(e.key==='Enter'){const item=Array.from(sel.options).find(o=>o.value);if(item)location.hash='analyst/'+item.value}}
 async function load(){
  const q=sim?null:await fetchQuote(asset.id,6)
  if(ended)return
  
  const rows=sim?series(asset,5).map((n,i)=>[i,0,0,0,n]):completed(q?.rows||[])
  const body=find('.an-body')
  if(rows.length<192){
   body.innerHTML='<section class="panel"><h2>History unavailable</h2><p>This model needs at least 192 completed daily bars. Try another listing or retry the feed.</p><button>Retry</button></section>'
   body.querySelector('button').onclick=load;return
  }
  const v=rows.map(row=>row[4]),last=v.at(-1),unit=asset.mark?'₹':''
  const price=n=>unit+fmt(n)
  const metric=(name,val,cls='')=>`<div><small>${name}</small><strong class="${cls}">${val}</strong></div>`
  body.innerHTML=`
  <section class="panel an-main">
   <div class="between"><h2>Price outlook</h2><div class="row an-switch">${[1,5,20].map(n=>`<button data-h="${n}" class="flat" ${v.length<181+11*n?'disabled':''}>${n}D</button>`).join('')}</div></div>
   <div class="an-metrics"></div><div class="an-chart" tabindex="0" aria-label="Use arrow keys to explore price history"></div>
   <div class="an-foot">${sim?'Simulated prices · Offline example':(q.stale?'Cached · ':'')+'Yahoo Finance · '+v.length+' bars through '+day(rows.at(-1)[0])}</div>
   <details><summary>How to read this estimate</summary><p>A ridge regression fitted in this browser estimates the log return after the selected number of sessions. The shaded range ends at the estimate plus or minus the historical 80th percentile of absolute log errors. The expanding shape illustrates uncertainty between endpoints. It does not guarantee 80% coverage.</p><p>Walk-forward tests fit using only outcomes known at each starting close. Each prediction covers a separate period. Error measures the average absolute difference in returns, in percentage points. The baseline assumes no change. Missing dates, corporate actions and thin trading can distort results. This model uses prices only.</p></details>
  </section>
  <section class="panel an-report"></section><section class="panel modelComparison"></section>
  <section class="panel an-what"><h2>What if I invested?</h2>
   <div class="row"><label>Amount (₹)<input type="number" min="1" max="1000000000" value="100000" step="1"></label>
    <label>${sim?'Starting bar':'From date'}<input class="an-date" ${sim?'type="number" min="1" max="'+v.length+'" value="1"':'type="date" min="'+iso(rows[0][0])+'" max="'+iso(rows.at(-1)[0])+'" value="'+iso(rows[0][0])+'"'}></label></div>
   <div class="an-return" aria-live="polite"></div>
  </section>
  <section class="panel an-news"><h2>Headline tone</h2><p>Google News India · Past week. Keyword counts can miss context or unrelated mentions.</p><div>Checking headlines…</div></section>
  <section class="panel an-ask"><h2>Ask about ${asset.symbol}</h2><p>Local data lookup · Choose a question or type a topic.</p><div class="row">${['Forecast','Risk','Accuracy','Trend'].map(t=>'<button>'+t+'</button>').join('')}</div>
   <form class="row"><input required aria-label="Ask a question" placeholder="What is the downside risk?"><button class="primary">Ask</button></form><p role="status"></p>
  </section>`
  const chart=find('.an-chart')
  function update(n){
   h=n
   current=model(v,h)
   if(!current){find('.an-report').textContent='Insufficient usable history.';return}
   const m=current
   comparison(find('.modelComparison'),asset,rows,h,m,sim)
   find('.an-switch').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.h)===h))
   find('.an-metrics').innerHTML=metric('Last close',price(last),'up')+metric('Estimate · '+h+'D',price(m.value),'an-gold')+metric('Error range',price(m.low)+' – '+price(m.high))
   graph(chart,rows,m,h,sim)
   const better=m.mae<m.flat,scale=Math.max(m.mae,m.flat,.00001)
   const line=(k,num,color)=>`<div class="between"><span>${k}</span><b>${fmt(num)} pp</b></div><div class="an-line"><i style="width:${num/scale*100}%;background:${color}"></i></div>`
   const high=Math.max(.00001,...m.contributions.map(Math.abs))
   find('.an-report').innerHTML=`<h2>Walk-forward test</h2><p>${m.tests.length} forecasts · ${fmt(m.accuracy)}% direction accuracy</p>
    ${line('Model error',m.mae,'var(--accent)')}${line('No-change error',m.flat,'#a6abb7')}
    <p>${Math.abs(m.mae-m.flat)<.005?'Errors were similar.':better?'The model had lower error.':'The no-change baseline had lower error.'} Past performance can change.</p>
    <h2>What moved the estimate?</h2><p>Contributions to predicted log return</p>
    ${m.contributions.map((x,i)=>`<div class="an-driver"><span>${names[i]}</span><i><b style="width:${Math.abs(x)/high*50}%;${x>=0?'left:50%;background:var(--green)':'right:50%;background:var(--red)'}"></b></i><span>${signed(x*100)}%</span></div>`).join('')}
    <button class="flat" data-export>Export test results ↓</button>`
   find('[data-export]').onclick=()=>{
    const csv=['Origin,End,Predicted return %,Actual return %',...m.tests.map(t=>[sim?t.origin+1:iso(rows[t.origin][0]),sim?t.origin+h+1:iso(rows[t.origin+h][0]),Math.expm1(t.pred)*100,Math.expm1(t.actual)*100].join(','))].join('\n')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=asset.symbol+'-'+h+'D-forecast.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
   }
   find('.an-ask [role=status]').textContent=''
  }
  function what(){
   const amount=find('.an-what input'),date=find('.an-date'),out=find('.an-return')
   if(!amount.value||!date.value||!amount.checkValidity()||!date.checkValidity()){out.textContent='Check the amount and start date.';return}
   const i=sim?Number(date.value)-1:rows.findIndex(r=>iso(r[0])>=date.value)
   const total=amount.valueAsNumber*last/v[i]
   out.innerHTML=metric('End value','₹'+fmt(total))+'<b class="'+(total>=amount.value?'up':'down')+'">'+signed((last/v[i]-1)*100)+'%</b><p>From '+(sim?'bar '+(i+1):day(rows[i][0]))+' at '+price(v[i])+'. Price return with fractional exposure, excluding dividends, fees and tax.</p>'
  }
  function ask(topic){
   const m=current
   find('.an-ask [role=status]').textContent=
    /risk|range|downside|loss/i.test(topic)?'The lower edge is '+price(m.low)+' ('+signed((m.low/last-1)*100)+'%). Larger losses remain possible.':
    /accuracy|error|trust|test/i.test(topic)?'Model error averaged '+fmt(m.mae)+' percentage points versus '+fmt(m.flat)+' for no change, over '+m.tests.length+' tests.':
    /trend|momentum|average/i.test(topic)?'The latest close was '+price(last)+'. Its 20-session average was '+price(average(v.slice(-20)))+', with a 20-session move of '+signed((last/v.at(-21)-1)*100)+'%.':
    /forecast|price|outlook|predict/i.test(topic)?'The '+h+'-session estimate is '+price(m.value)+' ('+signed(Math.expm1(m.forecast)*100)+'%). This is an experimental projection.':'I can look up forecast, risk, accuracy or trend for this selection.'
  }
  find('.an-ask form').onsubmit=e=>{e.preventDefault();ask(find('.an-ask input').value)}
  find('.an-ask .row').querySelectorAll('button').forEach(b=>b.onclick=()=>ask(b.textContent))
  find('.an-switch').querySelectorAll('button').forEach(b=>b.onclick=()=>update(Number(b.dataset.h)))
  find('.an-what').oninput=what
  what();update(v.length>=236?5:1)
  observer=new ResizeObserver(()=>{if(current)graph(chart,rows,current,h,sim)})
  observer.observe(chart)
  headlines(asset.symbol,find('.an-news div'))
 }
 load()
 return ()=>{ended=true;observer?.disconnect()}
}
