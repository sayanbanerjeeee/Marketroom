import {storage as localStorage} from './account.js'
import {directoryView,equities,filterPicker} from './directory.js'
import './desk.css'
import {assets,fmt,signals} from './market.js'
import {instrument,fetchQuote,online,pct,stamp,lag} from './quotes.js'
import {limits,account,nav,parseWeights,balance,fifo} from './trader-core.js'
import {spark} from './chart.js'
const stocks=assets.slice(4),symbols=stocks.map(a=>a.symbol)
const money=n=>'₹'+fmt(n/100)
const escape=s=>String(s??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const options=(list,value)=>list.map(x=>`<option ${x===value?'selected':''}>${x}</option>`).join('')
const symbolSelect=()=>'<div class="lookup"><input type="search" aria-label="Find instrument" placeholder="Search company or symbol"><select aria-label="Security" data-symbol></select></div>'
const table=(labels,rows)=>`<div class="table-wrap"><table><thead><tr>${labels.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`
const readAlerts=()=>JSON.parse(localStorage.getItem('desk.alerts')||'[]')
const saveAlerts=items=>localStorage.setItem('desk.alerts',JSON.stringify(items))
let checking=false
export async function checkAlerts(){
 if(!online||document.hidden||checking)return
 const ids=[...new Set(readAlerts().filter(x=>!x.hit).map(x=>x.id))]
 if(!ids.length)return
 checking=true
 try{
 const data=await Promise.all(ids.map(id=>fetchQuote(id)))
 const items=readAlerts(),hits=[]
 for(const item of items){
  const q=data.find(x=>x?.id===item.id)
  if(item.hit||!q||q.stale||Date.now()/1000-q.at>1200||q.at<item.created-1200)continue
  const exceeded=item.type==='At or above'?q.price>=item.level:item.type==='At or below'?q.price<=item.level:Math.abs(q.change*100/(q.price-q.change))>=item.level
  if(exceeded){item.hit={at:q.at,price:q.price};hits.push(assets[item.id].symbol)}
 }
 if(hits.length){
  saveAlerts(items)
  document.querySelector('.notice')?.remove()
  const toast=document.createElement('a')
  toast.className='notice';toast.href='#desk/alerts';toast.textContent='Price alert · '+hits.join(', ')+' ↗'
  document.body.append(toast);toast.onclick=()=>toast.remove();setTimeout(()=>toast.remove(),12000)
 }
 document.dispatchEvent(new Event('desk-alerts'))
 }finally{checking=false}
}
setInterval(checkAlerts,15000)
document.addEventListener('visibilitychange',checkAlerts)
checkAlerts()

export function desk(root,arg,watch){
 const pages={screen:'Screener',company:'Company',deals:'Large deals',alerts:'Alerts',plan:'Rebalance',lots:'Cost lots'}
 const [requested,key]=arg.split('/'),page=pages[requested]?requested:'screen'
 const selected=symbols.includes(key)?key:'RELIANCE'
 root.innerHTML=`<div class="desk"><div class="desk-nav">${Object.entries(pages).map(([k,title])=>`<a class="${k===page?'chosen':''}" href="#desk/${k}">${title}</a>`).join('')}</div><section class="panel desk-content"></section></div>`
 const panel=root.querySelector('.desk-content'),get=s=>panel.querySelector(s)
 const state=account(stocks)
 const banner=(title,detail,actions='')=>`<div class="between desk-head"><div><h2>${title}</h2><p>${detail}</p></div>${actions}</div>`
 if(page==='screen')return directoryView(panel,state,watch,(section,subset)=>screen(section,subset))
 function screen(panel,stocks){
 const get=s=>panel.querySelector(s)
 const results=new Map()
 async function fundamentals(){
  await Promise.all(Array.from({length:3},async(_,worker)=>{
   for(let i=worker;i<stocks.length&&panel.isConnected;i+=3){const a=stocks[i]
   try{
    const {data}=await source(a.symbol,'earnings')
    const [date,x]=data[0]||[],[prior,y]=data[1]||[]
    const days=(Date.parse(date)-Date.parse(prior))/86400000
    const n=x?.quarterlyNetIncome,prev=y?.quarterlyNetIncome
    const comparable=days>=80&&days<=100&&x?.currency===y?.currency&&Number.isFinite(n)&&prev>0
    results.set(a.id,{date,growth:comparable?(n/prev-1)*100:null})
   }catch{}}
  }))
  if(panel.isConnected)show()
 }
 panel.innerHTML=banner('Page analysis','Compare this selection using intraday prices, RSI and quarterly results.','<button id="scan">Refresh</button>')+`
 <div class="filters"><label>Universe<select id="scope">${options(['All stocks','Watchlist','Paper holdings'])}</select></label><label>Daily move<select id="move">${options(['Any direction','Gainers','Losers'])}</select></label><label>Max price (₹)<input id="maxprice" type="number" min="0" placeholder="No limit"></label><label>RSI (14)<select id="rsi">${options(['All values','Below 30','30 to 70','Above 70'])}</select></label><label>Net profit QoQ<select id="profit">${options(['Any result','Increased','Decreased'])}</select></label><label>Rank by<select id="rank">${options(['Change ↓','Change ↑','Price ↑','RSI ↓','Profit growth ↓'])}</select></label></div>
 <div id="summary" class="muted"></div><div id="grid"></div><p>Profit growth compares the latest available quarter with the preceding quarter. Missing comparisons and nonpositive prior profits are excluded. Check the period shown for each stock.</p>`
 function show(){
 const list=stocks.filter(a=>get('#scope').selectedIndex===1?watch.includes(a.id):get('#scope').selectedIndex===2?state.book[a.symbol].qty:true)
 const valid=list.map(instrument).filter(a=>!a.unavailable&&a.rows).map(a=>({...a,...results.get(a.id),rsi:a.rows.length>14?signals(a.rows.map(r=>r[4])).rsi:null,move:a.change/(a.price-a.change)}))
 const idx=get('#rank').selectedIndex,dir=get('#move').selectedIndex,level=get('#rsi').selectedIndex,profit=get('#profit').selectedIndex
 const matches=valid.filter(a=>(!profit||(a.growth!=null&&(profit===1?a.growth>0:a.growth<0)))&&(!dir||(dir===1?a.change>0:a.change<0))&&(!get('#maxprice').value||a.price<=+get('#maxprice').value)&&(!level||a.rsi!=null&&[false,a.rsi<30,a.rsi>=30&&a.rsi<=70,a.rsi>70][level]))
 matches.sort((a,b)=>[b.move-a.move,a.move-b.move,a.price-b.price,(b.rsi??-1)-(a.rsi??-1),(b.growth??-Infinity)-(a.growth??-Infinity)][idx])
 get('#summary').textContent=matches.length+' of '+list.length+' match · '+(list.length-valid.length)+' unavailable · Yahoo Finance · IST'
 get('#grid').innerHTML=matches.length?table(['Company','Intraday','Last price','Day','RSI','Profit QoQ','Quote time',''],matches.map(a=>[
 `<a href="#desk/company/${a.symbol}">${a.symbol}</a><small>${a.name}</small>`,spark(a),'₹'+fmt(a.price),`<span class="${a.change>=0?'up':'down'}">${pct(a)}</span>`,a.rsi?.toFixed(1)??'—',(a.growth==null?'—':fmt(a.growth)+'%')+'<small>'+escape(a.date)+'</small>',stamp(a).replace(' IST','')+'<small>'+lag(a)+'</small>',`<a href="#markets/${a.id}">Chart ↗</a> · <a href="#desk/alerts/${a.symbol}">Alert</a>`
 ])):'<p>No matches. Try a wider filter or refresh quotes.</p>'
 }
 async function scan(){
 if(!online){get('#summary').textContent='Market data needs the local server.';return}
 if(document.hidden||get('#scan').disabled)return
 get('#scan').disabled=true;get('#scan').textContent='Updating…'
 await Promise.all(stocks.map(a=>fetchQuote(a.id)))
 if(panel.isConnected){show();get('#scan').disabled=false;get('#scan').textContent='Refresh'}
 }
 get('.filters').oninput=show;get('#scan').onclick=()=>{scan();fundamentals()};scan();if(online)fundamentals()
 const timer=setInterval(scan,30000)
 return ()=>clearInterval(timer)
 }
 if(page==='company'||page==='deals')return research(panel,selected,page,banner)
 if(page==='alerts'){
 panel.innerHTML=banner('Price alerts','One notification per rule while this site is open and visible. Checks every 15 seconds. Quotes over 20 minutes old are ignored.')+`
 <form class="filters"><label>Instrument${symbolSelect(key,true)}</label><label>Condition<select id="condition">${options(['At or above','At or below','Absolute day move %'])}</select></label><label>Threshold<input type="number" step=".01" min=".01" required placeholder="Price or %"></label><button class="primary" ${online?'':'disabled'}>Create alert</button></form>
 <p id="ref"></p><div id="rules"></div>`
 const choice=get('[data-symbol]')
 filterPicker(get('.lookup input'),choice,assets,assets.find(a=>a.symbol===key)||assets[4])
 async function ref(){
  if(!online){get('#ref').textContent='Alerts need the local server.';return}
  if(!choice.value)return
  const id=+choice.value
  const q=await fetchQuote(id)
  if(+choice.value===id)get('#ref').textContent=q?'Last quote · '+fmt(q.price)+' · '+stamp(q)+' · '+lag(q):'Quote unavailable'
 }
 const render=()=>{
 const items=readAlerts()
 get('#rules').innerHTML=items.length?table(['Instrument','Condition','Status',''],items.map((a,i)=>[assets[a.id].symbol,escape(a.type)+' '+fmt(a.level),a.hit?'<span class="up">Triggered at '+fmt(a.hit.price)+'</span><small>'+stamp(a.hit)+'</small>':'Watching',`${a.hit?'<button data-rearm="'+i+'">Rearm</button> ':''}<button data-remove="${i}">Remove</button>`])):'<p>No price alerts yet.</p>'
 }
 get('form').onsubmit=e=>{
  e.preventDefault()
  if(!choice.value)return
  const next={id:+choice.value,type:get('#condition').value,level:get('[type=number]').valueAsNumber,created:Date.now()/1000}
  const items=readAlerts()
  if(!items.some(x=>x.id===next.id&&x.type===next.type&&x.level===next.level))saveAlerts([...items,next])
  render();checkAlerts()
 }
 get('#rules').onclick=e=>{
  const items=readAlerts(),d=e.target.dataset
  if(d.remove!=null)items.splice(+d.remove,1)
  else if(d.rearm!=null){delete items[d.rearm].hit;items[d.rearm].created=Date.now()/1000}
  else return
  saveAlerts(items);render();checkAlerts()
 }
 choice.onchange=ref;get('.lookup input').addEventListener('input',()=>{get('#ref').textContent='Select an instrument or create an alert.'});ref();render()
 document.addEventListener('desk-alerts',render)
 return ()=>document.removeEventListener('desk-alerts',render)
 }
 if(page==='plan')return planner(panel,state,watch,banner)
 if(page==='lots'){
 const {open,sales}=fifo(state)
 const gain=n=>`<span class="${n>=0?'up':'down'}">${money(n)}</span>`
 panel.innerHTML=banner('FIFO cost lots','Oldest paper purchases are matched first. The portfolio page uses average cost, so individual gains may differ. No taxes or fees are calculated.','<a href="#practice">Paper trading ↗</a>')+
 '<h3>Open purchases</h3>'+(open.length?table(['Stock','Purchase step','Shares','Entry','Open gain'],open.map(a=>[escape(a.symbol),a.step,a.qty,money(a.price),gain(a.gain)])):'<p>No open purchases.</p>')+
 '<h3>Matched sales · '+gain(sales.reduce((n,a)=>n+a.gain,0))+'</h3>'+(sales.length?table(['Stock','Purchase step','Sale step','Shares','Realised gain'],sales.map(a=>[escape(a.symbol),a.bought,a.sold,a.qty,gain(a.gain)])):'<p>No paper sales yet.</p>')
 }
}
async function source(symbol,kind){
 const path='/api/research?symbol='+symbol+'&kind='+kind
 let r=await fetch(path)
 if(!r.headers.get('content-type')?.includes('application/json')&&location.host==='127.0.0.1:5187')r=await fetch('http://127.0.0.1:5190'+path)
 if(!r.ok)throw Error('Research unavailable')
 return r.json()
}
function link(url,label){
 try{
  const u=new URL(url)
  if(u.protocol==='https:'&&['nsearchives.nseindia.in','nsearchives.nseindia.com','news.google.com','archives.nseindia.com'].includes(u.hostname))return `<a target="_blank" rel="noopener noreferrer" href="${escape(u.href)}">${escape(label)} ↗</a>`
 }catch{}
 return escape(label)
}
function research(panel,symbol,page,banner){
 const deals=page==='deals',get=s=>panel.querySelector(s)
 panel.innerHTML=deals?banner('NSE bulk & block deals','Public transaction disclosures across the exchange. A disclosed trade does not show the investor’s full position.','<input aria-label="Filter deals" placeholder="Client or symbol">'):
 banner('Company research','Review dated filings alongside reported financials. Source coverage varies.',symbolSelect(symbol))+
 '<div class="row research-nav">'+['Earnings','Announcements','Insiders','News'].map((t,i)=>`<button data-kind="${t.toLowerCase()}" class="flat">${t}</button>`).join('')+'</div>'
 panel.insertAdjacentHTML('beforeend','<p id="asof"></p><div id="data"></div>')
 if(!online){get('#asof').textContent='Research needs the local server.';return}
 if(!deals){
  const choice=get('[data-symbol]')
  filterPicker(get('.lookup input'),choice,equities,stocks.find(a=>a.symbol===symbol))
  choice.onchange=e=>{if(e.target.value)location.hash='desk/company/'+assets[+e.target.value].symbol}
  get('.lookup input').addEventListener('input',()=>{choice.insertBefore(new Option('Choose a match…','',true,true),choice.firstChild)})
  if(symbol.endsWith('.BO')){
   for(const k of ['insiders','announcements'])get('[data-kind='+k+']').remove()
   get('.desk-head p').textContent='BSE · Earnings and news where available. NSE filings are on the NSE listing.'
  }
 }
 let current='',turn=0
 async function load(kind){
  const token=++turn
  current=kind
  panel.querySelectorAll('[data-kind]').forEach(b=>b.classList.toggle('active',b.dataset.kind===kind))
  get('#asof').textContent='Checking source…'
  get('#data').replaceChildren()
  try{
   const {data,at}=await source(symbol,kind)
   if(token!==turn||!panel.isConnected)return
   const result=get('#data')
   get('#asof').textContent=({earnings:'Yahoo Finance · Amounts in ₹ crore or USD million as reported',news:'Google News India · Search matches from the last seven days',insiders:'NSE · Published disclosures may be historical. Check both dates.',announcements:'NSE · Last 90 days',deals:'NSE · Latest available snapshot'})[kind]+' · Retrieved '+stamp({at:at/1000})
   if(kind==='earnings'){
    const val=(n,currency)=>n==null?'—':fmt(n/(currency==='USD'?1e6:1e7))
    result.innerHTML=table(['Quarter ended','Units','Operating revenue','Net income','Income / operating revenue'],data.map(([date,x])=>{
     const {quarterlyOperatingRevenue:r,quarterlyNetIncome:n,currency}=x
     return [escape(date),currency==='USD'?'USD million':'₹ crore',val(r,currency),val(n,currency),r&&n!=null?fmt(n/r*100)+'%':'—']
    }))+'<p>Missing figures are marked —. Verify results in the company’s exchange filings.</p>'
   }
   if(kind==='announcements')result.innerHTML=data.map(([dt,title,body,url])=>`<article><small>${escape(dt)} IST</small><h3>${link(url,title)}</h3><p>${escape(body)}</p></article>`).join('')
   if(kind==='insiders')result.innerHTML=table(['Filed (IST)','Reporting party','Mode','Trade end','Securities'],data.map(([dt,name,category,mode,end,qty,type,url])=>[link(url,dt),escape(name)+'<small>'+escape(category)+'</small>',escape(mode),escape(end),escape(qty)+'<small>'+escape(type)+'</small>']))
   if(kind==='news'){
    const items=Array.from(new DOMParser().parseFromString(data,'application/xml').querySelectorAll('item')).slice(0,18)
    result.innerHTML=items.map(item=>{
     const text=k=>item.querySelector(k)?.textContent
     return '<article><small>'+escape(text('pubDate'))+'</small><h3>'+link(text('link'),text('title'))+'</h3></article>'
    }).join('')||'<p>No matching headlines.</p>'
   }
   if(kind==='deals'){
    const filter=()=>{
     const list=data.filter(row=>row.join(' ').toLowerCase().includes(get('input').value.trim().toLowerCase()))
     result.innerHTML=table(['Date','Deal','Symbol','Client','Side','Shares','Price ₹'],list.map(row=>row.map(escape)))+'<p>'+list.length+' records</p>'
    }
    get('input').oninput=filter;filter()
   }
   if(!data.length)result.innerHTML='<p>No records returned for this selection.</p>'
  }catch{
   if(token!==turn)return
   get('#asof').textContent='Source unavailable. No results could be verified.'
   get('#data').innerHTML='<button>Retry</button>'
   get('#data button').onclick=()=>load(kind)
  }
 }
 panel.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>load(b.dataset.kind))
 load(deals?'deals':'earnings')
 const timer=setInterval(()=>{if(!document.hidden)load(current)},300000)
 return ()=>clearInterval(timer)
}

function planner(panel,state,watch,banner){
 const get=s=>panel.querySelector(s),rules=limits(),preset=(watch.length?watch:[4,5,6,7]).map(i=>assets[i].symbol+',1').join('\n')
 panel.innerHTML=banner('Portfolio rebalance','Use relative weights from a fund disclosure or start with equal weights. All values use your simulated account.',`<strong>${money(nav(state))}</strong>`)+`
 <form class="planner">
 <div><label>Target basket · symbol, weight<textarea rows="7" required spellcheck="false"></textarea></label>
 <div class="row imports"><button type="button" id="equal">Equal watchlist</button><label class="file">Import CSV<input type="file" accept=".csv,text/csv"></label></div></div>
 <div><div class="filters plan-rules">${[['buffer','Cash reserve (%)'],['cap','Position cap (%)'],['band','Drift band (pp)'],['max','Max order (₹)']].map(([key,title])=>`<label>${title}<input name="${key}" type="number" step="0.01" min="${key==='cap'||key==='max'?.01:0}" max="${key==='max'?1e9:100}" value="${rules[key]}" required></label>`).join('')}</div>
 <label>Block new buys<input name="blocked" placeholder="Comma-separated symbols"></label>
 <button class="primary">Save limits & calculate</button></div>
 </form>
 <p>Saved limits apply to all paper orders. Stocks outside the basket stay untouched. Whole shares only. The drift band uses percentage points.</p>
 <div id="plan" aria-live="polite"></div>`
 const form=get('form'),out=get('#plan'),field=get('textarea')
 field.value=localStorage.getItem('desk.basket')||preset
 form.elements.blocked.value=rules.blocked.join(', ')
 const dirty=()=>out.textContent='Save to refresh the proposal.'
 form.oninput=dirty
 get('#equal').onclick=()=>{field.value=preset;dirty()}
 get('[type=file]').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  if(file.size>100000){out.textContent='Choose a CSV smaller than 100 KB.';return}
  field.value=await file.text();dirty()
 }
 function calculate(save){
 try{
  const weights=parseWeights(field.value,symbols),r=Object.fromEntries(['buffer','cap','band','max'].map(k=>[k,form.elements[k].valueAsNumber]))
  r.blocked=form.elements.blocked.value.toUpperCase().split(',').map(s=>s.trim()).filter(Boolean)
  if(r.blocked.some(s=>!symbols.includes(s)))throw Error('Check blocked symbols against the screener.')
  const {rows,remaining,total,reserve,frozen}=balance(state,weights,r)
  if(save){
   localStorage.setItem('desk.rules',JSON.stringify(r));localStorage.setItem('desk.basket',field.value)
  }
  out.innerHTML='<h3>'+(save?'Limits saved · ':'')+'Projected cash '+money(remaining)+' · Reserve '+money(reserve)+'</h3>'+
  (frozen.length?'<p>Unchanged holdings · '+frozen.join(', ')+'</p>':'')+
  (r.blocked.length?'<p>Blocked · '+r.blocked.join(', ')+'</p>':'')+
  table(['Stock','Paper price','Current','Target','Difference','Paper proposal'],rows.map(row=>{
   const {symbol,price,current,target,drift,delta,reason}=row
   const label=(delta>0?'Buy ':'Sell ')+Math.abs(delta)
   return [symbol,money(price),fmt(current/total*100)+'%',fmt(target/total*100)+'%',fmt(drift)+' pp',reason?'<span class="down">'+reason+'</span>':!delta?'Hold':`<a href="#practice/${symbols.indexOf(symbol)}/${delta}">${label} · Review ↗</a>`]
  }))+'<p>Review sells first. Recalculate after each fill. Only proposals passing the checks are included in projected cash.</p>'
 }catch(e){out.textContent=e.message}
 }
 form.onsubmit=e=>{e.preventDefault();calculate(true)}
 calculate(false)
}

