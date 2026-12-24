import {levelLegend,renderLevels} from './trade-overlay.js'
import {opening} from './opening.js'
import {journal} from './journal.js'
import {Sunrise,NotebookPen} from 'lucide'
import {studies,annotate} from './studies.js'
import {strategy} from './strategy.js'
import {analyst} from './analyst.js'
import {wealth} from './wealth.js'
import {profile,user} from './account.js'
import {pulse,options,arena,historyLab} from './pulse.js'
import {ChartNoAxesCombined,ChartColumn,FlaskConical,BrainCircuit,Landmark,GraduationCap,Wallet,Trophy,Compass,Radio,Calculator,Layers,Rewind,Menu,ChartCandlestick as Candles} from 'lucide'
import {storage as localStorage} from './account.js'
import {search} from './directory.js'
import './home.css'
import {home} from './home.js'
import {online,quote,stamp,lag,instrument,ticker,fetchQuote,pct} from './quotes.js'
import {desk} from './desk.js'
let current='',dispose,loading=0,failed=false
import '@fontsource-variable/inter/index.css'
import './style.css'
import './polish.css'
import './terminal.css'
import {createElement,Search,Plus,ChevronDown,ArrowUpRight,ArrowDownRight,ChartCandlestick,ChartSpline,Maximize2,Minimize2,X,SlidersHorizontal,ArrowRight,Check,ArrowDownUp,Grid2x2,List,History} from 'lucide'
import {assets,directory,fmt,series,signals,periods,size} from './market.js'
import {draw,spark} from './chart.js'
import {replay} from './replay.js'
import {practice} from './practice.js'
import {learn} from './learn.js'
const $=s=>document.querySelector(s), app=$('#app'), modal=$('dialog')
const icon=(i,n=18)=>createElement(i,{width:n,height:n,'stroke-width':1.8}).outerHTML
const pages=['markets','learn','calculator','practice','replay','desk','pulse','analyst','strategy','wealth','options','arena','history','opening','journal']
const titles=['Markets','Learn','Risk calculator','Paper trading','Replay','Trader desk','Market pulse','Intelligence','Strategy lab','Wealth','Options','Daily arena','Event replay','Opening Lab','Trade journal']
let id=0,p=0,candle=true,sort=0,tab=0,watch=JSON.parse(localStorage.getItem('watch1')||'[4,5,6,7,8,9]'),observer
let heat=localStorage.getItem('heat')==='yes'
const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches
function enter(el,delay=0){
 if(motion())el.animate([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:340,delay,easing:'cubic-bezier(.18,.74,.2,1)',fill:'backwards'})
}
const save=()=>localStorage.setItem('watch1',JSON.stringify(watch))
const glyph=[Candles,GraduationCap,Calculator,Wallet,Rewind,ChartColumn,Radio,BrainCircuit,FlaskConical,Landmark,Layers,Trophy,ChartNoAxesCombined,Sunrise,NotebookPen]
const sequence=[0,13,14,6,5,7,8,10,2,9,3,4,12,11,1]
const links=sequence.map(i=>`<a href="#${pages[i]}" title="${titles[i]}" aria-label="${titles[i]}" data-page="${i}">${icon(glyph[i],17)}<span>${titles[i]}</span></a>`).join('')
$('nav').innerHTML=links
const menu=document.createElement('button')
menu.id='toolsMenu';menu.className='flat';menu.innerHTML=icon(Menu,21);menu.setAttribute('aria-label','All tools')
$('#search').before(menu)
const clock=document.createElement('time')
clock.id='ist'
menu.before(clock)
const indiaTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
const tick=()=>clock.textContent=indiaTime.format(Date.now())+' IST'
tick();setInterval(tick,1000)
menu.innerHTML+= '<span>All tools</span><kbd>Ctrl K</kbd>'
menu.onclick=()=>{
 popup('All tools','<input type="search" aria-label="Search tools" placeholder="Find a tool…"><div class="alltools">'+links+'</div><small id="keyHint">↑ ↓ to select · Enter to open</small>')
 const field=modal.querySelector('input'),items=[...modal.querySelectorAll('a')]
 let shown=items,index=0
 function focus(){
  items.forEach(a=>a.classList.toggle('highlight',a===shown[index]))
  shown[index]?.scrollIntoView({block:'nearest'})
  $('#keyHint').textContent=shown.length?'↑ ↓ to select · Enter to open':'No matching tools'
 }
 field.oninput=()=>{
  shown=items.filter(a=>a.textContent.toLowerCase().includes(field.value.trim().toLowerCase()))
  items.forEach(a=>a.hidden=!shown.includes(a))
  index=0;focus()
 }
 field.onkeydown=e=>{
  if(e.key==='Enter')shown[index]?.click()
  if(shown.length&&['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   index=(index+shown.length+(e.key==='ArrowUp'?-1:1))%shown.length
   focus()
  }
 }
 field.focus();focus()
}
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
  e.preventDefault()
  if(!modal.open)menu.click()
  else if(modal.querySelector('.alltools'))modal.close()
 }
})
$('#profile').textContent=user?user[0].toUpperCase():'G'
$('#profile').title=user||'Guest · Sign in'
$('#search').innerHTML=icon(Search)+'<span>Search stocks</span><kbd>/</kbd>'
function popup(title,html){
 modal.innerHTML='<div class="between"><h2>'+title+'</h2><button aria-label="Close" class="flat" id="close">'+icon(X)+'</button></div>'+html
 $('#close').onclick=()=>modal.close()
 modal.showModal()
}

$('#profile').onclick=()=>profile(modal,popup,watch)
modal.onclick=e=>{if(e.target.closest('a'))modal.close()}
const marks=[
 '<path fill="#b38b40" d="M21 3C9 5 5 12 6 21c2 12 19 13 23 2 2-7-2-13-6-15 1 4-1 6-6 9-5 3-5 8-2 10-6-2-6-11 2-16 3-2 5-5 4-8Z"/><circle cx="20" cy="23" r="5" fill="#b38b40"/>',
 '<text x="4" y="23" font-size="19" font-weight="650" fill="#623998" letter-spacing="-1">tcs</text>',
 '<path fill="#ed2929" d="M6 6h22v22H6z"/><path fill="white" d="M10 10h14v14H10zM16 5h2v24h-2zM5 16h24v2H5z"/><path fill="#174997" d="M13 13h8v8h-8z"/>',
 '<text x="2" y="21" font-size="10" letter-spacing="-.7" fill="#0476ae">Infosys</text>',
 '<ellipse cx="17" cy="17" rx="8" ry="14" fill="#bd4120" transform="rotate(40 17 17)"/><path fill="#ff9d24" d="M6 23C5 13 17 4 24 6L12 22Z"/><text x="13" y="25" fill="white" font-size="23" font-style="italic">i</text>',
 '<circle r="12" cx="17" cy="17" fill="#00a3dc"/><circle r="3" cx="17" cy="17" fill="white"/><path stroke="white" stroke-width="2" d="M17 17V30"/>'
]
const badge=a=>a.mark?`<span class="badge" style="background:${marks[a.id-4]?'#fafafa':a.color}">${marks[a.id-4]?'<svg viewBox="0 0 34 34" width="100%">'+marks[a.id-4]+'</svg>':a.mark}</span>`:''
const layers=[true,true,true,localStorage.getItem('trade-levels')!=='off']
const averages=[9,20]
function analyse(v,s,a){
 const hi=a.rows?Math.max(...a.rows.map(r=>r[2])):Math.max(...v),lo=a.rows?Math.min(...a.rows.map(r=>r[3])):Math.min(...v),last=v.at(-1),d=a.rows?a.change:last-v[0]
 const block=(label,value)=>`<div>${label}<strong>${value}</strong></div>`
 const range=`<div class="range">Price range<strong>${fmt(lo)} <i style="--last:${100*(last-lo)/(hi-lo||1)}%"></i> ${fmt(hi)}</strong></div>`
 return [
 '<div class="stats">'+block('Open',fmt(a.rows?.[0][1]??v[0]))+block('High',fmt(hi))+block('Low',fmt(lo))+block('Change',(d>0?'+':'')+fmt(d))+range+'</div>',
 !s?'<p>At least 20 bars are needed for these signals.</p>':'<div class="stats">'+block('20-point SMA',fmt(s.avg))+block('RSI (14)',s.rsi.toFixed(1))+block('Recent low',fmt(s.low))+block('Recent high',fmt(s.high))+'</div><p>'+a.symbol+' is '+(last>s.avg?'above':'below')+' its 20-point average. A move above the last 40 samples’ high could signal strength. A break below their low could signal weakness. Either move can reverse.</p><a href="#learn/2">Learn to read a chart →</a>'+(tab===1?studies(v,a.rows):''),
 '<p>Choose a price that would invalidate your idea. Compare the possible loss at that stop with the gain at your target. Allow for fees and a worse exit if prices gap.</p><a href="#calculator">Calculate position size →</a>'
 ][tab]
}
function picker(edit=false){
 popup(edit?'Edit watchlist':'Find a market','<input type="search" aria-label="Search by symbol or name" placeholder="Company, symbol, ISIN or BSE code"><div class="between" style="margin:12px 0"><small id="found"></small><a href="#desk">Browse all shares ↗</a></div><div id="matches"></div>')
 const input=$('dialog input')
 input.focus()
 let limit=50
 function list(){
 const results=search(assets.filter(a=>!a.inactive&&(!edit||a.mark)),input.value)
 $('#found').textContent=results.length.toLocaleString('en-IN')+' matches'
 $('#matches').innerHTML=results.slice(0,limit).map(a=>`<button class="between flat" data-find="${a.id}"><span><b>${a.symbol}</b> · ${a.venue||a.name}<small>${a.mark?a.name:''}${a.venue==='BSE'?' · '+a.code:''}</small></span>${edit?icon(watch.includes(a.id)?Check:Plus):''}</button>`).join('')+(results.length>limit?'<button class="flat" data-more>More results ↓</button>':'')||'<p>No matching instruments. Try TCS.</p>'
 }
 input.oninput=()=>{limit=50;list()}
 input.onkeydown=e=>{if(e.key==='Enter')$('#matches button')?.click()}
 $('#matches').onclick=e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 if(btn.hasAttribute('data-more')){limit+=50;list();return}
 const i=+btn.dataset.find
 if(edit){watch=watch.includes(i)?watch.filter(j=>j!==i):[...watch,i];save();list();requestMarket()}
 else{modal.close();choose(i)}
 }
 list()
}
$('#search').onclick=()=>picker()
document.addEventListener('keydown',e=>{if(e.key==='/'&&!modal.open&&!e.target.matches('input,select')){e.preventDefault();picker()}})
function choose(i){if(location.hash==='#markets/'+i){id=i;p=0;requestMarket()}else location.hash='markets/'+i}
function change(a,d=a.change){
 const positive=d>=0
 return `<span class="delta ${positive?'up':'down'}">${icon(positive?ArrowUpRight:ArrowDownRight,16)}${positive?'+':''}${fmt(d)} (${fmt(Math.abs(d/(a.price-d)*100))}%)</span>`
}
function market(){
 const oldPlot=$('#plot'),oldView=oldPlot?.dataset.view
 const positions=new Map(Array.from(app.querySelectorAll('.stock'),b=>[b.dataset.id,b.getBoundingClientRect()]))
 const scroll=$('.stocks')?.scrollTop||0
 observer?.disconnect()
 const universe=assets.slice(0,4).map(instrument)
 for(const i of new Set([id,...watch]))universe[i]=instrument(assets[i])
 const live=online?quote(id,p):null
 const a=live?{...assets[id],...live}:universe[id]
 const v=online?live?.rows.map(r=>r[4])||[]:series(a,p)
 const s=v.length>=20?signals(v):null
 const unavailable=q=>`<button data-id="${q.id}" class="flat stock">${badge(q)}<span>${q.symbol}<small>${q.name}</small></span><span></span><span class="muted">${q.close?"₹"+fmt(q.close)+"<small>Close "+directory.dates[q.venue].slice(5)+"</small>":"Unavailable"}</span></button>`
 const idx=q=>`<button class="index ${q.id===id?'selected':''}" data-id="${q.id}" title="${online?stamp(q.at?q:null):'Simulated'}"><b>${q.symbol}${online&&q.at&&lag(q)!=='Updating'?'<span class="delay"> · '+lag(q)+'</span>':''}</b>${q.unavailable?'<strong>—</strong>':`<strong>${fmt(q.price)}</strong><span class="${q.change>=0?'up':'down'}">${pct(q)}</span>${spark(q)}`}</button>`
 const order=[...watch]
 if(sort) order.sort((i,j)=>sort===1?universe[i].symbol.localeCompare(universe[j].symbol):universe[j].change/universe[j].price-universe[i].change/universe[i].price)
 const tile=q=>{
  const pct=q.change/(q.price-q.change)*100
  return `<button data-id="${q.id}" class="stock tile ${pct>=0?'gain':'loss'} ${id===q.id?'picked':''}" style="--strength:${Math.min(48,12+Math.abs(pct)*22)}%"><b>${q.symbol}</b><strong>${pct>=0?'+':''}${fmt(pct)}%</strong><span>₹${fmt(q.price)}</span></button>`
 }
 const stock=q=>`<button class="flat stock ${q.id===id?'picked':''}" data-id="${q.id}">${badge(q)}<span>${q.symbol}<small>${q.name}</small></span>${spark(q)}<span>₹${fmt(q.price)}<small class="${q.change>0?'up':'down'}">${q.change>0?'+':''}${fmt(q.change/(q.price-q.change)*100)}%</small></span></button>`
 app.innerHTML=`<div class="indices">${universe.slice(0,4).map(idx).join('')}</div>
 ${layers[3]&&id>=4?levelLegend(id,live?.price):''}<div class="quickTools"><a href="#opening/${id}">Opening Lab</a><a href="#analyst/${id}">${icon(BrainCircuit,16)} Intelligence</a>${id>=4?`<a href="#strategy/${id}">${icon(FlaskConical,16)} Backtest</a><a href="#journal/${id}">Log trade</a>`:'<a href="#options">Options ↗</a>'}<a href="#desk/alerts/${a.symbol}">Set alert ↗</a><a href="#pulse">Sector map ↗</a></div>
 <div class="grid dashboard">
 <section class="panel chart">
 <div class="between topline"><div class="row"><button class="flat symbol" id="symbol">${a.symbol} ${icon(ChevronDown,17)}</button><span class="exchange">${a.venue||a.name}</span></div>
 <div class="row actions"><button class="flat replay-trigger" title="Market replay" aria-label="Market replay" id="replay">${icon(History,17)}<span>Replay</span></button><button class="flat" title="Chart indicators" id="layers">${icon(SlidersHorizontal,16)}<span>Indicators</span></button><button class="flat" title="Expand or restore chart" aria-label="Expand chart" id="expand">${icon(Maximize2)}</button></div></div>
  ${online&&!live?`<div class="empty-chart"><div>${failed?'Quote unavailable. '+(a.close?'Exchange close ₹'+fmt(a.close)+' · '+directory.dates[a.venue]:'No simulated prices shown.'):'Fetching '+a.symbol+'…'}<br><button id="retry">Refresh</button>${id<16?'<button id="dailyBackup">View 1Y daily chart</button>':''}</div></div>`:`<div class="quote row"><strong>${a.mark?'₹':''}${fmt(a.price)}</strong>${change(a,live?a.change:a.price-v[0])}${live?`<span class="feed-stamp">${lag(live)} · ${stamp(live)} · ${['1m','5m','1h','1d','1d','1d'][p]}</span>`:''}</div>
 <div class="between tools"><div class="periods row">${periods.map((x,i)=>`<button class="flat ${p===i?'active':''}" data-p="${i}">${x}</button>`).join('')}</div>
 <div class="row switch"><button class="flat ${!candle?'active':''}" title="Line chart" aria-label="Line chart" id="line">${icon(ChartSpline,17)}</button><button class="flat ${candle?'active':''}" title="Candlesticks" aria-label="Candlesticks" id="candles">${icon(ChartCandlestick,17)}</button></div></div>
 <div class="row legend">${averages.map((n,i)=>`<button aria-pressed="${layers[i]}" data-layer="${i}" class="flat"><i></i>SMA ${n} <b>${v.length<n?'—':fmt(v.slice(-n).reduce((a,b)=>a+b,0)/n)}</b></button>`).join('')}</div>
 <div id="plot" class="plot" data-view="${id}-${p}-${candle}" tabindex="0" aria-label="${a.symbol} prices. Use left and right arrows to inspect."></div>
 <div class="drawbar row"><small>Draw</small><button class="flat" data-mode="level">Level</button><button class="flat" data-mode="trend">Trend line</button><button class="flat">Undo</button></div>`}
 </section>
 <section class="panel watch"><div class="between"><h2>Watchlist <small>${watch.length}</small></h2><div class="row actions"><button class="flat" title="${heat?'Show list':'Show heatmap'}" id="heat" aria-label="Heatmap" aria-pressed="${heat}">${icon(heat?List:Grid2x2,17)}</button><button class="flat" title="Sort watchlist" aria-label="Sort watchlist" id="sort">${icon(ArrowDownUp,17)}</button><button class="flat" aria-label="Edit watchlist" title="Edit watchlist" id="add">${icon(Plus,20)}</button></div></div>
 <div class="stocks ${heat&&order.length?'heat':''}">${order.map(i=>universe[i].unavailable?unavailable(universe[i]):(heat?tile:stock)(universe[i])).join('')||'<p>Use + to add a stock.</p>'}</div>
 <button class="flat link" id="trade">Paper trade ${a.mark?a.symbol:'stocks'} ${icon(ArrowRight,17)}</button></section>
 <section class="panel analysis"><div class="row tabs">${['Overview','Technicals','Trade plan'].map((x,i)=>`<button class="flat" aria-pressed="${i===tab}" data-tab="${i}">${x}</button>`).join('')}</div><div id="detail">${v.length?analyse(v,s,a):''}</div></section>
 <section class="panel breadth"><h2>Watchlist breadth</h2><div class="meter">${order.map(i=>universe[i]).filter(q=>!q.unavailable&&q.change).sort((a,b)=>b.change-a.change).map(q=>`<i class="${q.change>0?'up':'down'}" title="${q.symbol}"></i>`).join('')}</div><div class="between"><span>${order.filter(i=>universe[i].change>0).length} advancing</span><span>${order.filter(i=>universe[i].change<0).length} declining</span></div></section></div>`
 $('#replay').onclick=()=>location.hash='replay/'+id
 $('#heat').onclick=()=>{heat=!heat;localStorage.setItem('heat',heat?'yes':'no');market()}
 const stocks=$('.stocks')
 stocks.scrollTop=scroll
 if(motion()){
  app.querySelectorAll('.stock').forEach((b,i)=>{
   const from=positions.get(b.dataset.id),to=b.getBoundingClientRect()
   if(!from||Math.abs(from.width-to.width)>2||Math.abs(from.height-to.height)>12)enter(b,Math.min(8,i)*36)
   else if(from.top!==to.top||from.left!==to.left)b.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px)`},{transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.7,.2,1)'})
  })
 }
 $('#sort').onclick=()=>{
 popup('Sort watchlist',['Added order','Symbol A to Z','Biggest gain first'].map((x,i)=>`<button class="flat option" data-sort="${i}">${x} ${sort===i?icon(Check):''}</button>`).join(''))
 modal.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{sort=+b.dataset.sort;modal.close();market()})
 }
 $('#layers').onclick=()=>{
 popup('Chart indicators','<p>Each simple moving average (SMA) follows the mean of the latest sampled prices. Volume is shown when supplied. Offline volume is illustrative.</p>'+['9-point SMA','20-point SMA','Volume','Journal levels'].map((x,i)=>`<label class="option">${x}<input type="checkbox" data-toggle="${i}" ${layers[i]?'checked':''}></label>`).join(''))
 modal.querySelectorAll('input').forEach(b=>b.onchange=()=>{layers[b.dataset.toggle]=b.checked;if(b.dataset.toggle==='3')localStorage.setItem('trade-levels',b.checked?'on':'off');market()})
 }
 app.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{const i=b.dataset.layer;layers[i]=!layers[i];market()})
 app.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=+b.dataset.tab;app.querySelectorAll('[data-tab]').forEach(t=>t.setAttribute('aria-pressed',t===b));$('#detail').innerHTML=v.length?analyse(v,s,a):'';enter($('#detail'))})
 $('#symbol').onclick=()=>picker()
 $('#add').onclick=()=>picker(true)
 $('#trade').onclick=()=>location.hash='practice/'+Math.max(0,id-4)
 app.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>choose(+b.dataset.id))
 const plot=$('#plot')
 if(!plot){
  $('#retry').onclick=()=>{p=0;requestMarket()}
  if($('#dailyBackup'))$('#dailyBackup').onclick=()=>{p=5;requestMarket()}
  $('#expand').onclick=()=>document.body.classList.toggle('expanded')
  return
 }
 if(oldView!==plot.dataset.view&&motion()){
  enter($('.quote'))
  plot.animate([{clipPath:'inset(0 95% 0 0)',opacity:.4},{clipPath:'inset(0 0 0 0)',opacity:1}],{duration:oldView?380:750,easing:'cubic-bezier(.23,.75,.24,1)'})
  if(!oldView)app.querySelectorAll('.index .spark').forEach((b,i)=>b.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:560,delay:i*65,fill:'backwards'}))
 }
 observer=new ResizeObserver(()=>{
  const geometry=draw(plot,v,p,candle,layers,false,live?.rows)
  if(plot.isConnected&&layers[3]&&id>=4)renderLevels(plot,id,geometry)
  if(plot.isConnected)annotate(plot,'draw.'+id+'.'+p,live?.rows,geometry,$('.drawbar'))
 });observer.observe(plot)
 $('#line').onclick=()=>{candle=false;market()}
 $('#candles').onclick=()=>{candle=true;market()}
 $('#expand').onclick=()=>{const chart=$('.chart'),from=chart.getBoundingClientRect()
 document.body.classList.toggle('expanded');updateIcon()
 const to=chart.getBoundingClientRect()
 if(motion())chart.animate([{transformOrigin:'top left',transform:`translate(${from.left-to.left}px,${from.top-to.top}px) scale(${from.width/to.width},${from.height/to.height})`},{transformOrigin:'top left',transform:'none'}],{duration:320,easing:'cubic-bezier(.19,.76,.22,1)'})}
 function updateIcon(){$('#expand').innerHTML=icon(document.body.classList.contains('expanded')?Minimize2:Maximize2)}
 updateIcon()
 app.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{p=+b.dataset.p;requestMarket()})
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&document.body.classList.contains('expanded'))$('#expand').click()})
function calculator(){
 const e=quote(Math.max(4,id))?.price||assets[Math.max(4,id)].price
 app.innerHTML=`<div class="grid"><section class="panel"><h2>Plan a long trade</h2><p>Enter your own prices or experiment with this example.</p><form class="fields">${['Capital (₹)','Risk budget (%)','Entry (₹)','Stop (₹)','Target (₹)','Round-trip costs (%)','Single-stock cap (%)'].map((k,i)=>`<label>${k}<input type="number" required min="${i===5?0:0.01}" step="0.01" max="${[1,5,6].includes(i)?100:1e10}" value="${[100000,1,e,(e*.98).toFixed(2),(e*1.05).toFixed(2),.25,20][i]}"></label>`).join('')}</form><p>Costs are an editable estimate based on entry value. The share count is limited by the single-stock cap and risk budget.</p></section><section class="panel"><h2>Position size</h2><div id="result" aria-live="polite"></div><p>A gap through your stop could increase the loss.</p><a href="#learn/3">How sizing works →</a></section></div>`
 const form=$('form')
 form.oninput=()=>{
 const args=Array.from(form.elements,x=>x.valueAsNumber),[,,e,s,t,f]=args
 const r=size(...args)
 $('#result').innerHTML=!form.checkValidity()||s>=e||t<=e+e*f/100?'<p class="down">Use positive values and percentages up to 100. Set the stop below entry and target above entry plus costs.</p>':`<h3>${r.qty} shares</h3><p>Loss at stop ₹${fmt(r.loss)}</p><p>Gain at target ₹${fmt(r.gain)}</p><p>Reward per ₹1 risked ₹${fmt(r.ratio)}</p>`
 };form.oninput()
}
function status(){
 const demo=$('#demo'),q=quote(current==='markets'?id:0,current==='markets'?p:0)
 const sim=!online||['practice','replay','arena'].includes(current)
 demo.innerHTML='<span></span>'+(sim?'Simulated':!['markets','home'].includes(current)?'Data info':q?lag(q):failed?'Unavailable':'Connecting')
 demo.classList.toggle('fresh',!sim&&lag(q)==='Updating')
}
$('#demo').onclick=()=>popup('Market data',online?`<p>Yahoo Finance · Prices in INR, times in IST. Intraday quotes refresh every 15 seconds while Markets is open. Longer charts refresh about once a minute.</p><p>Quotes may be delayed, particularly SENSEX. Last quotes can remain visible after trading hours. Paper trades use the displayed quote with virtual fills. Daily challenges and market replay use historical prices. Event replay uses historical closes.</p><p>Options, sectors and flows come from NSE. The stock directory and breadth use dated exchange snapshots. Check each timestamp.</p><a href="https://help.yahoo.com/kb/finance/article-exchanges-data-delays-sln2310.html" target="_blank" rel="noopener">Exchange delays ↗</a>`:'<p>Offline edition. All quotes are simulated. Use the local server for market data.</p>')
async function refresh(){
 if(!online||!['home','markets'].includes(current))return
 const turn=++loading,ids=[...new Set(current==='home'?[0,1,2,3]:[id,0,1,2,3,...watch])]
 await Promise.all([...ids.map(i=>fetchQuote(i)),...(current==='markets'&&p?[fetchQuote(id,p)]:[])])
 if(turn!==loading)return
 failed=!quote(current==='markets'?id:0,current==='markets'?p:0)
 status()
 if(current==='home')$('.ticker').innerHTML=ticker()
 if(current==='markets'&&!modal.open&&!$('.drawbar [aria-pressed=true]')){
  const focus=document.activeElement?.id,old=$('.quote strong')?.textContent
  market()
  if(focus)document.getElementById(focus)?.focus({preventScroll:true})
  const next=$('.quote strong')
  if(next&&old&&old!==next.textContent&&motion())next.animate([{color:'#ffc15b'},{color:'#f5f5f6'}],500)
 }
}
setInterval(()=>{if(!document.hidden)refresh()},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
function requestMarket(){
 failed=false
 market();status();refresh()
}
function route(){
 loading++;dispose?.();dispose=null
 if(modal.open)modal.close()
 observer?.disconnect();document.body.classList.remove('expanded')
 const [key,arg,extra]=location.hash.slice(1).split('/'),i=pages.indexOf(key)
 current=i<0?'home':key
 document.body.classList.toggle('markets',i===0)
 document.body.classList.toggle('home',i<0)
 document.body.classList.toggle('replaying',i===4)
 $('main>.heading h1').textContent=['Market overview','Learn to trade','Risk calculator','Paper trading','Replay','Trader desk','Market pulse','Intelligence','Strategy lab','Wealth','Options','Daily arena','Event replay','Opening Lab','Trade journal'][i]||''
 document.title=(titles[i]||'Indian markets')+' · Marketroom'
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('current',i===+a.dataset.page))
 $('nav .current')?.scrollIntoView({block:'nearest',inline:'nearest'})
 app.replaceChildren()
 const idx=n=>Number.isInteger(+arg)&&+arg>=0&&+arg<n?+arg:0
 if(i<0){dispose=home(app);refresh()}
 if(i===0){id=idx(assets.length);p=0;requestMarket()}
 if(i===1)learn(app,idx(4))
 if(i===2)calculator()
 if(i===3)practice(app,assets.slice(4),idx(assets.length-4),Number(extra))
 if(i===5)dispose=desk(app,[arg,extra].filter(Boolean).join('/'),watch)
 if(i===4){
  const chosen=idx(assets.length)
  app.innerHTML='<section class="panel studio"></section>'
  const container=app.firstChild
  replay(assets[chosen],container,(title,html)=>{
   container.innerHTML=`<div class="between"><h2>${title}</h2><a href="#markets/${chosen}">View market ↗</a></div>${html}`
  },icon)
  dispose=()=>container.dispatchEvent(new Event('close'))
 }
 status()
 if(i===6)dispose=pulse(app)
 if(i===7)dispose=analyst(app,arg==null?4:idx(assets.length))
 if(i===8)dispose=strategy(app,arg==null?4:idx(assets.length))
 if(i===9)dispose=wealth(app,arg)
 if(i===10)dispose=options(app)
 if(i===11)dispose=arena(app)
 if(i===12)dispose=historyLab(app)
 if(i===13)dispose=opening(app,arg==null?4:idx(assets.length))
 if(i===14)dispose=journal(app,arg)
 if(i>0)enter(app)
 window.scrollTo(0,0)
}
window.onhashchange=route
route()


