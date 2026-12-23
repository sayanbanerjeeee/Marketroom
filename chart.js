import {fmt,series} from './market.js'
export function spark(a){
 if(a.unavailable)return ""
 const v=a.rows?a.rows.map(r=>r[4]):series(a).filter((_,i)=>i%4===0),lo=Math.min(...v),hi=Math.max(...v)
 const points=v.map((x,i)=>i*111/Math.max(1,v.length-1)+','+(35-32*(x-lo)/(hi-lo||1))).join(' ')
 return `<svg class="spark ${a.change>0?'up':'down'}" viewBox="0 0 111 44" preserveAspectRatio="none"><defs><linearGradient id="s${a.id}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".24"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><polygon points="0,44 ${points} 111,44" fill="url(#s${a.id})"/><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`
}
export function draw(el,v,p,candle,layers,replaying=false,rows=null){
 const last=v.length-1
 const w=el.clientWidth,h=el.clientHeight-32,b=w-82
 const min=rows?Math.min(...rows.map(r=>r[3])):Math.min(...v),max=rows?Math.max(...rows.map(r=>r[2])):Math.max(...v),range=max-min||1
 const count=rows?v.length:296
 const vol=rows?Math.max(1,...rows.map(r=>r[5])):1
 const dates=rows?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',...(!p?{hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short'})}):null
 const x=i=>i*b/count,y=n=>h*((layers[2]?.80:.94)-(layers[2]?.71:.85)*(n-min)/range)
 const color=v.at(-1)>v[0]?'var(--green)':'var(--red)'
 const time=i=>{
 if(rows)return dates.format(rows[Math.min(last,Math.round(i))][0]*1000)
 const m=555+Math.round(i*375/296)
 return p?'Day '+(1+Math.round(i*[0,4,20,62,125,251][p]/296)):String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}
 const end=y(v.at(-1))
 let html=`<svg width="100%" height="100%"><defs><linearGradient id="shade" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".31"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs>`
 for(let i=0;i<=5;i++){
  const n=min+range*i/5,Y=y(n)
  html+=`<path d="M0 ${Y}H${b}" stroke="var(--border)" stroke-dasharray="3 4"/>`
  if(Math.abs(Y-end)>22)html+=`<text x="${w-5}" y="${Y+4}" text-anchor="end">${range<12?fmt(n):Math.round(n).toLocaleString('en-IN')}</text>`
 }
 const steps=Math.min(w<550?3:6,Math.max(1,last))
 for(let i=0;i<=steps;i++){
  let j=rows?Math.round(i*last/steps):p||i===steps||!i?Math.round(i*296/steps):(i*(steps===3?120:60)-15)*296/375
  if(i&&i<steps)html+=`<path stroke="var(--border)" opacity=".65" d="M${x(j)} 0V${h}"/>`
  html+=`<text x="${x(j)}" y="${h+22}" text-anchor="${!i?'start':i===steps?'end':'middle'}">${time(j)}</text>`
 }
 const points=v.map((n,i)=>x(rows?i+.5:i)+','+y(n)).join(' ')
 const group=rows?1:w<550&&!replaying?8:4
 for(let i=0;i<(rows?count:last);i+=group){
  const chunk=rows?rows[i].slice(1,5):v.slice(i,i+group+1),a=y(chunk[0]),z=y(chunk.at(-1)),X=x(i+group/2),C=a>z?'var(--green)':'var(--red)'
  const height=rows?rows[i][5]/vol*h*.15:5+Math.min(20,Math.abs(z-a)*.4)+13*(1+Math.cos(i*37.4+i*i*.12))*(.45+Math.abs(i-148)/200)
  if(layers[2])html+=`<path stroke="${C}" opacity=".48" stroke-width="${x(group)*.72}" d="M${X} ${h}v-${height}"/>`
  if(candle)html+=`<path stroke="${C}" d="M${X} ${y(Math.min(...chunk))}V${y(Math.max(...chunk))}"/><path stroke="${C}" stroke-width="${x(group)*.69}" d="M${X} ${a}V${a===z?z+.8:z}"/>`
 }
 if(!candle)html+=`<polygon points="0,${h} ${points} ${rows?x(last+.5):b},${h}" fill="url(#shade)"/><polyline fill="none" stroke="${color}" stroke-width="1.9" stroke-linejoin="round" points="${points}"/><circle cx="${rows?x(last+.5):b}" cy="${end}" r="4" fill="${color}"/>`
 for(const [index,n] of [9,20].entries()){
  if(!layers[index])continue
  const path=[]
  for(let i=n-1;i<v.length;i++){
   const avg=v.slice(i-n+1,i+1).reduce((sum,price)=>sum+price,0)/n
   path.push(x(rows?i+.5:i)+','+y(avg))
  }
  html+=`<polyline points="${path.join(' ')}" stroke="var(--ma${index})" opacity=".95" fill="none" stroke-width="1.55" stroke-linejoin="round"/>`
 }
 if(replaying){
  const X=x(last-2)
  html+=`<circle cx="${X}" cy="${end}" r="6" fill="${color}" opacity=".25"/><circle cx="${X}" cy="${end}" r="2.8" fill="${color}"/>`
 }
 el.innerHTML=html+`<path stroke="${color}" opacity=".65" stroke-dasharray="4 4" d="M0 ${end}H${b}"/><rect x="${b+4}" y="${end-11}" width="78" height="22" fill="${color}" rx="4"/><text x="${b+43}" text-anchor="middle" y="${end+4}" style="fill:#071114;font-weight:700">${fmt(v.at(-1))}</text></svg><aside hidden></aside>`
 const tip=el.lastChild
 let cursor=candle&&!rows?last-group:last
 function show(i){
 cursor=Math.min(candle&&!rows?last-group:last,Math.max(i,0))
 tip.hidden=false
 const start=rows?cursor:Math.min(last-group,Math.floor(cursor/group)*group)
 const chunk=rows?rows[start].slice(1,5):v.slice(start,start+group+1)
 const X=x(rows?cursor+.5:candle?start+group/2:cursor)
 tip.style.left=X+'px'
 const values=candle?['Open','High','Low','Close'].map((k,i)=>'<span>'+k+'<em>'+fmt([chunk[0],Math.max(...chunk),Math.min(...chunk),chunk.at(-1)][i])+'</em></span>').join(''):'<span>Price <em>'+fmt(v[cursor])+'</em></span>'
 tip.innerHTML=`<i style="left:${-X}px;top:${y(candle?chunk.at(-1):v[cursor])}px;width:${b}px"></i><b style="left:${X>w-166?'-158px':'9px'}">${rows?new Date(rows[cursor][0]*1000).toLocaleString('en-GB',{timeZone:'Asia/Kolkata',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):candle?time(start)+' – '+time(start+group):time(cursor)}${values}</b>`
 }
 el.onpointermove=e=>show(Math.round((e.clientX-el.getBoundingClientRect().left)*count/b-(rows?.5:0)))
 el.onpointerleave=el.onblur=()=>tip.hidden=true
 el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))show(cursor+(e.key==='ArrowLeft'?-1:1)*(candle?group:1))}
 return {width:b,height:h,x:i=>x(rows?i+.5:i),y,
  nearest:X=>Math.max(0,Math.min(last,Math.round(X*count/b-(rows?.5:0)))),
  price:Y=>min+range*((layers[2]?.80:.94)-Y/h)/(layers[2]?.71:.85)}
}
