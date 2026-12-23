import {fmt,assets,directory} from './market.js'
import {fetchQuote} from './quotes.js'
import {spark} from './chart.js'
import {user,api} from './account.js'
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const signed=n=>(n>0?'+':'')+fmt(Number(n))
const tone=n=>n<0?'down':'up'
const tag=(name,val,cls='')=>`<div><small>${name}</small><strong class="${cls}">${val}</strong></div>`
const online=location.protocol!=='file:'
async function source(path){
 if(!online)throw Error()
 const r=await fetch((location.port==='5187'?'http://127.0.0.1:5190':'')+'/api/pulse'+path)
 if(!r.ok)throw Error()
 return r.json()
}
export function pulse(root){
 root.innerHTML=`<div class="pulseGrid"><section class="panel pulseMap">
 <div class="between"><h2>Sector performance</h2><select aria-label="Performance period"><option value="percentChange">Today</option><option value="perChange30d">30 days</option><option value="perChange365d">1 year</option></select></div>
 <p id="pulseDate">Fetching NSE indices…</p><div id="sectors"></div><div id="sectorDetail"></div></section>
 <div class="pulseSide"><section class="panel" id="flows"></section><section class="panel" id="breadth"></section></div>
 <section class="panel movers"><div class="between"><h2>Most traded by value</h2><a href="#desk">All shares ↗</a></div><p>Close × daily volume · NSE · ${directory.dates.NSE}</p><div></div></section></div>`
 const get=s=>root.querySelector(s),box=get('.pulseGrid')
 const stocks=assets.filter(x=>x.venue==='NSE'&&x.daily!=null)
 const adv=stocks.filter(a=>a.daily>0).length,dec=stocks.filter(a=>a.daily<0).length
 get('#breadth').innerHTML=`<h2>Exchange breadth</h2><p>NSE closes · ${directory.dates.NSE}</p><div class="pulseStats">${tag('Advances',adv,'up')+tag('Declines',dec,'down')+tag('Flat',stocks.length-adv-dec)}</div><div class="pulseBar"><i style="flex:${adv}"></i><i style="flex:${stocks.length-adv-dec}"></i><i style="flex:${dec}"></i></div><a href="#desk">Screen the market ↗</a>`
 get('.movers>div:last-child').innerHTML=stocks.sort((a,b)=>b.close*b.volume-a.close*a.volume).slice(0,8).map(a=>`<a href="#markets/${a.id}"><b>${a.symbol}</b><small>₹${fmt(a.close*a.volume/1e7)} Cr</small><span class="${tone(a.daily)}">${signed(a.daily)}%</span></a>`).join('')
 let selected='',data
 function paint(){
 const key=get('select').value
 const list=data.sectors.filter(x=>x.key.includes('SECTOR')&&Number.isFinite(parseFloat(x[key]))).sort((a,b)=>b[key]-a[key])
 const names=list.map(x=>x.index.replace(/^NIFTY /,'').replace('FINANCIAL SERVICES','FINANCIAL').replace('CONSUMER DURABLES','DURABLES'))
 get('#sectors').innerHTML=list.map((x,i)=>`<button class="${tone(x[key])}" data-sector="${i}" style="--fill:${Math.min(70,15+Math.abs(x[key])*(key==='percentChange'?22:3))}%"><span>${safe(names[i])}</span><b>${signed(x[key])}%</b></button>`).join('')
 function active(i){
 const x=list[i]
 if(!x)return
 selected=x.index
 box.querySelectorAll('[data-sector]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.sector===i))
 get('#sectorDetail').innerHTML='<h3>'+safe(x.index)+'</h3><div class="pulseStats">'+tag('Last',fmt(x.last))+tag('Day high',fmt(x.high))+tag('Day low',fmt(x.low))+tag('Year high',fmt(x.yearHigh))+'</div>'
 }
 active(Math.max(0,list.findIndex(x=>x.index===selected)))
 get('#sectors').onclick=e=>{const b=e.target.closest('button');if(b)active(+b.dataset.sector)}
 get('select').onchange=()=>{selected='';paint()}
 }
 async function refresh(){
 try{
 const response=await source('')
 if(!box.isConnected)return
 data=response
 get('#pulseDate').textContent='NSE · '+data.time+' IST · Select a sector for details'
 get('#flows').innerHTML='<h2>Institutional flows</h2><p>NSE · ₹ crore · '+safe(data.flows?.[0]?.date||'Unavailable')+'</p>'+data.flows.map(x=>`<div class="flowLine"><div class="between"><b>${safe(x.category)}</b><strong class="${tone(x.netValue)}">${signed(x.netValue)}</strong></div><small>Buy ${fmt(+x.buyValue)} · Sell ${fmt(+x.sellValue)}</small></div>`).join('')
 paint()
 }catch{if(box.isConnected)get('#pulseDate').textContent=data?'Cached NSE data · '+data.time:'NSE feed unavailable. Closing data below remains available.'}
 }
 refresh();const t=setInterval(()=>{if(!document.hidden)refresh()},60000)
 return ()=>clearInterval(t)
}
function greeks(spot,k,days,iv,r,call){
 if(!(iv>0&&days>0&&spot>0&&k>0))return '—'
 const t=days/365,s=iv/100,sq=Math.sqrt(t),d=(Math.log(spot/k)+(r+s*s/2)*t)/(s*sq)
 const density=x=>Math.exp(-x*x/2)/Math.sqrt(2*Math.PI)
 const cdf=x=>{const a=1/(1+.2316419*Math.abs(x)),z=1-density(x)*a*(.31938153+a*(-.356563782+a*(1.781477937+a*(-1.821255978+1.330274429*a))));return x>=0?z:1-z}
 const sign=call?1:-1
 return [cdf(d)-(call?0:1),density(d)/(spot*s*sq),(-spot*density(d)*s/(2*sq)-sign*r*k*Math.exp(-r*t)*cdf(sign*(d-s*sq)))/365,spot*density(d)*sq/100].map((v,i)=>v.toFixed(i===1?5:3))
}
export function options(root){
 root.innerHTML=`<section class="panel chain"><div class="between"><div class="row"><select aria-label="Index"><option>NIFTY</option><option>BANKNIFTY</option><option>FINNIFTY</option></select><select aria-label="Expiry"></select></div><div class="row"><label>Rate % <input type="number" value="6" step=".25" min="0" max="100"></label><button>Refresh</button></div></div><p role="status">Loading NSE contracts…</p><div class="pulseStats"></div><div class="chainRows"></div><div id="greeks"></div><small>Click a strike to inspect model Greeks. Black–Scholes uses the quoted IV, editable annual rate and zero dividend yield. Theta is per day, vega per volatility point. Delayed data is possible.</small></section>`
 const box=root.firstChild,[sym,expiry]=box.querySelectorAll('select'),rate=box.querySelector('input'),status=box.querySelector('p'),grid=box.querySelector('.chainRows')
 let token=0,selectedStrike,lastTime,loading=false
 async function refresh(background=false){
 loading=true
 if(!background){
 selectedStrike=null
 rate.oninput=null
 status.textContent='Loading NSE contracts…';grid.innerHTML='';box.querySelector('#greeks').innerHTML='';box.querySelector('.pulseStats').innerHTML=''
 }
 const turn=++token
 try{
 const d=await source('?chain='+sym.value+'&expiry='+encodeURIComponent(expiry.value))
 if(turn!==token||!box.isConnected)return
 lastTime=d.time
 expiry.replaceChildren(...d.dates.map(v=>new Option(v,v,false,v===d.expiry)))
 const rows=d.rows.sort((a,b)=>a[0]-b[0]),spot=+d.spot,atm=rows.reduce((p,r)=>Math.abs(r[0]-spot)<Math.abs(p[0]-spot)?r:p)
 const sum=i=>rows.reduce((s,x)=>s+(+x[i][1]||0),0),ce=sum(1),pe=sum(2)
 const max=Math.max(...rows.map(x=>Math.max(x[1][1]||0,x[2][1]||0)),1)
 status.textContent='NSE · '+d.time+' IST · Open interest across all strikes · Refreshes every minute'
 box.querySelector('.pulseStats').innerHTML=tag('Spot',fmt(spot))+tag('Call OI',Math.round(ce).toLocaleString('en-IN'))+tag('Put OI',Math.round(pe).toLocaleString('en-IN'))+tag('Put / call ratio',ce?fmt(pe/ce):'—')
 const val=n=>Number.isFinite(n)?fmt(n):'—'
 grid.innerHTML='<table><thead><tr>'+['Call OI','IV %','Call LTP','Strike','Put LTP','IV %','Put OI'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([k,c,p],i)=>`<tr data-strike="${i}"><td style="--bar:${(c[1]||0)/max*100}%">${val(c[1])}</td><td>${val(c[2])}</td><td class="up">${val(c[0])}</td><td><button class="flat">${k}</button></td><td class="down">${val(p[0])}</td><td>${val(p[2])}</td><td style="--bar:${(p[1]||0)/max*100}%">${val(p[1])}</td></tr>`).join('')+'</tbody></table>'
 function choose(i){
 const [k,c,p]=rows[i];selectedStrike=k
 grid.querySelector('.at')?.classList.remove('at')
 const tr=grid.querySelector('[data-strike="'+i+'"]');tr.classList.add('at')
 const days=(Date.parse(d.expiry+' 15:30:00 GMT+0530')-Date.parse(d.time+' GMT+0530'))/86400000
 const show=(v,call)=>{const result=greeks(spot,k,days,v[2],+rate.value/100,call);return '<p><b>'+k+(call?' CE':' PE')+'</b> · '+(Array.isArray(result)?result.map((x,i)=>['Delta','Gamma','Theta','Vega'][i]+' '+x).join(' · '):'No usable IV or expiry')+'</p>'}
 box.querySelector('#greeks').innerHTML=rate.value&&rate.checkValidity()?show(c,true)+show(p,false):'<p>Enter a rate between 0 and 100.</p>'
 rate.oninput=()=>choose(i)
 }
 choose(rows.indexOf(rows.find(x=>x[0]===selectedStrike)||atm))
 if(!background){
 grid.scrollTop=grid.querySelector('.at').offsetTop-grid.clientHeight/2
 grid.scrollLeft=(grid.scrollWidth-grid.clientWidth)/2
 }
 grid.onclick=e=>{const tr=e.target.closest('[data-strike]');if(tr)choose(+tr.dataset.strike)}
 }catch{if(turn===token)status.textContent=background&&grid.children.length?'Refresh unavailable · Showing '+lastTime+' IST':'NSE chain unavailable. Try Refresh or select another index.'}
 finally{if(turn===token)loading=false}
 }
 sym.onchange=()=>{expiry.innerHTML='';refresh()};expiry.onchange=box.querySelector('button').onclick=()=>refresh();refresh()
 const timer=setInterval(()=>{if(!document.hidden&&!loading)refresh(!!grid.children.length)},60000)
 return ()=>clearInterval(timer)
}
export function arena(root){
 if(!user){root.innerHTML='<section class="panel"><h2>Five calls. One shared chart challenge.</h2><p>Sign in to compete with other profiles on this server. Your handle and daily points appear on the leaderboard when you play.</p><button class="primary">Open account</button> <a href="#replay">Practise as guest ↗</a></section>';root.querySelector('button').onclick=()=>document.querySelector('#profile').click();return}
 root.innerHTML='<div class="grid"><section class="panel"></section><section class="panel"></section></div>'
 const [game,board]=root.querySelectorAll('section')
 async function show(round,choice){
 try{
 const d=await api('game',{owner:user,round,choice})
 const i=d.history.length
 game.innerHTML=`<h2>${i===5?'Challenge complete':'Round '+(i+1)+' of 5'}</h2><p>${d.date} · Simulated session · 100 XP per correct call</p><div class="rounds">${Array.from({length:5},(_,j)=>'<b class="'+(j>=i?'':d.history[j].points?'up':'down')+'">'+(j>=i?'·':d.history[j].points?'✓':'×')+'</b>').join('')}</div>`+(i<5?`<svg viewBox="0 0 700 235" class="gamechart"><polyline points="${d.bars.map((n,j)=>j*700/(d.bars.length-1)+','+(214-190*(n-Math.min(...d.bars))/(Math.max(...d.bars)-Math.min(...d.bars)||1))).join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3"/></svg><h3>Where will the next six samples finish?</h3><div class="row"><button class="primary">Higher</button><button>Lower</button></div><p>Playing as ${user} · Scores are visible on this server.</p>`:'<div class="wm-total">'+d.history.reduce((n,h)=>n+h.points,0)+' XP</div><p>New charts tomorrow at midnight IST.</p><a href="#replay">Practise another session ↗</a>')
 game.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{game.querySelectorAll('button').forEach(x=>x.disabled=true);show(i,1-j)})
 board.innerHTML='<h2>Daily leaderboard</h2>'+d.leaders.map((l,j)=>`<div class="between wm-item"><span>${j+1}. ${safe(l.name)}</span><b>${l.points} XP · ${l.played}/5</b></div>`).join('')
 }catch{game.textContent='Sign in again to resume your daily challenge.'}
 }
 show()
}
export function historyLab(root){
 root.innerHTML=`<section class="panel vintage"><div class="between"><h2>NIFTY 50 · Event replay</h2><select aria-label="Historical event"></select></div><p>Daily closes around major events. Choose your exposure before revealing the next session. This exercise excludes costs, taxes and dividends.</p><div id="hist"></div></section>`
 const box=root.firstChild,sel=box.querySelector('select'),view=box.querySelector('#hist')
 const events=[['2020-03-23','March 2020 sell-off'],['2024-06-04','2024 election results'],['2024-07-23','Union Budget 2024'],['2025-02-07','RBI policy day'],['2025-04-07','April 2025 sell-off']]
 sel.replaceChildren(...events.map(([d,t])=>new Option(t,d)))
 async function load(){
 view.innerHTML='<p>Loading ten years of daily history…</p>'
 const q=online?await fetchQuote(0,7):null
 const date=t=>new Date((t+19800)*1000).toISOString().slice(0,10)
 const start=q?.rows.findIndex(r=>date(r[0])===sel.value)
 if(!(start>=30)){view.innerHTML='<p>Historical data unavailable for this event.</p>';return}
 const bars=q.rows.slice(start-30,start+21)
 let i=29,balance=100000
 const draw=()=>{
 const v=bars.slice(0,i+1).map(r=>r[4]),lo=Math.min(...v),hi=Math.max(...v)
 view.innerHTML='<div class="pulseStats">'+tag('Session',date(bars[i][0]))+tag('Index close',fmt(v.at(-1)))+tag('Your balance','₹'+fmt(balance))+tag('Always invested','₹'+fmt(100000*v.at(-1)/v[29]))+'</div><svg class="gamechart" viewBox="0 0 800 260"><path d="M480 0V260" stroke="#777" stroke-dasharray="4 4"/><polyline fill="none" stroke="var(--green)" stroke-width="3" points="'+v.map((n,j)=>j*16+','+(245-226*(n-lo)/(hi-lo||1))).join(' ')+'"/></svg><p>Event date · '+sel.value+' · Dashed line marks the event. Prices from Yahoo Finance.</p><div class="row">'+(i<bars.length-1?'<button class="primary">Invest for one session</button><button>Stay in cash</button>':'<b>Replay complete</b>')+'<button class="flat">Restart</button></div>'
 view.querySelectorAll('button').forEach((b,j)=>b.onclick=()=>{if(b.classList.contains('flat'))return load();if(!j)balance*=bars[i+1][4]/bars[i][4];i++;draw()})
 };draw()
 }
 sel.onchange=load;load()
}

