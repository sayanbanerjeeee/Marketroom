import {assets,directory,fmt} from './market.js'
export const equities=assets.slice(4).filter(a=>!a.inactive)
const group=new Map()
for(const a of equities){
 if(!group.has(a.isin))group.set(a.isin,[])
 group.get(a.isin).push(a)
}
const venues=a=>group.get(a.isin)||[a]
const normal=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'')
const text=assets.map(a=>[a.symbol,a.name,a.isin||'',a.venue==='BSE'?a.code:''].map(normal))
export function matches(a,query){
 const q=normal(query)
 return !q||text[a.id].some(s=>s.includes(q))
}
export function search(pool,query){
 const q=normal(query)
 if(!q)return pool
 const priority=a=>text[a.id].includes(q)?0:text[a.id][0].startsWith(q)?1:2
 return pool.filter(a=>matches(a,q)).sort((a,b)=>priority(a)-priority(b))
}
export function filterPicker(input,select,list,selected){
 function show(){
  const rows=search(list,input.value).slice(0,75)
  if(!input.value&&selected&&!rows.includes(selected))rows.unshift(selected)
  select.replaceChildren(...rows.map(a=>new Option(a.symbol+' · '+a.name,a.id,false,a===selected)))
  if(!rows.length)select.add(new Option('No matching securities',''))
 }
 show();input.oninput=show
}
export function directoryView(panel,state,watch,detail){
 const get=s=>panel.querySelector(s)
 let page=0,dispose
 const n=n=>n.toLocaleString('en-IN')
 const size=30
 const details=(pool)=>{
  panel.innerHTML='<button class="flat" id="backList">← All shares</button><section id="deep"></section>'
  get('#backList').onclick=()=>{dispose?.();mount()}
  dispose=detail(get('#deep'),pool)
 }
 let fields={}
 function mount(){
 panel.innerHTML=`<div class="between directory-head"><div><h2>Indian equities</h2><p>${n(directory.unique)} securities · ${n(directory.NSE)} NSE and ${n(directory.BSE)} BSE records · Directory ${directory.asOf}</p></div><button id="inspect">Analyse this page ↗</button></div>
 <div class="filters catalogue"><label>Find a stock<input id="findStock" type="search" placeholder="Company, symbol, ISIN or BSE code"></label>
 <label>Universe<select id="scope"><option>All shares</option><option>NSE</option><option>BSE</option><option>SME</option><option>Watchlist</option><option>Paper holdings</option></select></label>
 <label>Daily move<select id="move"><option>All moves</option><option>Gainers</option><option>Losers</option><option>No close</option></select></label>
 <label>Max close (₹)<input id="ceiling" type="number" min="0" placeholder="No limit"></label>
 <label>Rank by<select id="rank"><option>Volume ↓</option><option>Symbol A–Z</option><option>Change ↓</option><option>Change ↑</option><option>Close ↑</option><option>Close ↓</option></select></label></div>
 <div class="between paging"><span id="summary"></span><div class="row"><button id="prev" aria-label="Previous page">←</button><span id="page"></span><button id="next" aria-label="Next page">→</button></div></div>
 <div id="directory-list" class="table-wrap"></div>
 <p>Exchange closing files · NSE ${directory.dates.NSE} · BSE ${directory.dates.BSE}. Missing prices are shown as —. All shares combines matching ISINs and prefers NSE when priced. Choose an exchange to see each listing. Select a chart for current quotes, or analyse this page for RSI and profit growth.</p>`
 for(const el of panel.querySelectorAll('.catalogue input,.catalogue select'))if(el.id in fields)el.value=fields[el.id]
 function render(){
  const q=get('#findStock').value.trim(),scope=get('#scope').value,move=get('#move').selectedIndex,rank=get('#rank').selectedIndex,max=get('#ceiling').value
  const seen=new Set(),single=['All shares','SME'].includes(scope)
  let rows=equities.filter(a=>scope==='All shares'||a.venue===scope||scope==='SME'&&a.sme||scope==='Watchlist'&&watch.includes(a.id)||scope==='Paper holdings'&&state.book[a.symbol]?.qty)
  if(single)rows.sort((a,b)=>Number(!a.close)-Number(!b.close)||(a.venue==='BSE')-(b.venue==='BSE'))
  rows=search(rows,q).filter(a=>{
   if(single&&seen.has(a.isin))return false
   seen.add(a.isin)
   return (!max||a.close&&a.close<=+max)&&[true,a.prev&&a.close>a.prev,a.prev&&a.close<a.prev,!a.close][move]
  })
  const exact=a=>text[a.id].includes(normal(q))?0:text[a.id][0].startsWith(normal(q))?1:2
  rows.sort((a,b)=>{
   if(q){const delta=exact(a)-exact(b);if(delta)return delta}
   if(rank===1)return a.symbol.localeCompare(b.symbol)
   const val=x=>[x.volume,0,x.daily,x.daily,x.close,x.close][rank]
   const x=val(a),y=val(b)
   return x==null?(y==null?0:1):y==null?-1:[3,4].includes(rank)?x-y:y-x
  })
  const pages=Math.max(1,Math.ceil(rows.length/size))
  page=Math.max(0,Math.min(page,pages-1))
  const shown=rows.slice(page*size,(page+1)*size)
  get('#inspect').disabled=!shown.length
  get('#inspect').onclick=()=>details(shown)
  get('#summary').textContent=n(rows.length)+' matches · '+n(rows.filter(x=>x.close).length)+' priced'
  get('#page').textContent=(page+1)+' / '+pages
  get('#prev').disabled=!page;get('#next').disabled=page+1===pages
  get('#directory-list').innerHTML=shown.length?`<table><thead><tr><th>Company</th><th>Exchange</th><th>Close</th><th>Day</th><th>Volume</th><th>Research</th></tr></thead><tbody>${shown.map(a=>`<tr>
  <td><a href="#markets/${a.id}">${a.symbol}</a><small>${a.name}</small></td>
  <td>${(single?venues(a):[a]).map(v=>`<a class="venue" href="#markets/${v.id}" title="${v.venue} · ${v.code}">${v.venue}</a>`).join(' ')}<small>${a.isin} ${a.sme?'· SME':''}${a.closeOnly?' · Close file only':''}</small></td>
  <td>${a.close?'₹'+fmt(a.close):'—'}<small>${a.venue}${a.venue==='BSE'?' '+a.code:''}</small></td>
  <td>${a.daily==null?'—':`<span class="${a.daily>=0?'up':'down'}">${a.daily>=0?'+':''}${fmt(a.daily)}%</span>`}</td>
  <td>${a.volume==null?'—':n(a.volume)}</td>
  <td><a href="#desk/company/${a.symbol}">Company</a> · <a href="#desk/alerts/${a.symbol}">Alert</a></td></tr>`).join('')}</tbody></table>`:'<p>No matches. Check the symbol or clear the filters.</p>'
  get('#directory-list').scrollTop=0
 }
 get('.catalogue').oninput=e=>{fields[e.target.id]=e.target.value;page=0;render()}
 get('#prev').onclick=()=>{page--;render()}
 get('#next').onclick=()=>{page++;render()}
 render()
 }
 mount()
 return ()=>dispose?.()
}
