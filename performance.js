import {assets,fmt} from './market.js'
const money=n=>(n<0?'−':'')+'₹'+fmt(Math.abs(n))
const sign=n=>n>0?'up':n<0?'down':''
const net=r=>r.qty*(r.exit-r.entry)-r.fees
const sum=list=>list.reduce((a,b)=>a+b,0)
export function performance(box,closed,open,quotes){
 const groups=new Map(),months=new Map(),dates=new Map()
 const gains=closed.map(net),gross=sum(gains.filter(n=>n>0)),loss=-sum(gains.filter(n=>n<0))
 for(const t of closed){
  const month=t.end.slice(0,7)
  for(const [map,k] of [[groups,assets[t.asset].symbol],[months,month],[dates,t.end]]){
   const group=map.get(k)||{net:0,fees:0,count:0,wins:0}
   group.net+=net(t);group.fees+=t.fees;group.count++;group.wins+=Number(net(t)>0)
   map.set(k,group)
  }
 }
 const val=(name,text,c='')=>'<div><small>'+name+'</small><strong class="'+c+'">'+text+'</strong></div>'
 const priced=open.filter(t=>quotes.has(t.asset))
 const marks=sum(priced.map(r=>(quotes.get(r.asset).price-r.entry)*r.qty-r.fees))
 const deployed=sum(open.map(r=>r.qty*r.entry))
 const fees=sum(closed.map(t=>t.fees))
 const active=open.length?'<div class="pulseStats">'+val('Open capital',money(deployed))+val('Marked P&L',priced.length?money(marks):'—',sign(marks))+val('Priced positions',priced.length+' / '+open.length)+val('Closed costs',money(fees))+'</div>':''
 if(!closed.length){box.innerHTML=active;return}
 const sorted=[...groups].sort((a,b)=>b[1].net-a[1].net)
 const order=[...months].reverse()
 const table=list=>'<div class="scanScroll"><table><thead><tr><th>Group</th><th>Trades</th><th>Wins</th><th>Fees</th><th>Net P&L</th></tr></thead><tbody>'+list.map(([name,g])=>'<tr><td>'+name+'</td><td>'+g.count+'</td><td>'+g.wins+'</td><td>'+money(g.fees)+'</td><td class="'+sign(g.net)+'">'+money(g.net)+'</td></tr>').join('')+'</tbody></table></div>'
 const expanded=box.querySelector('details')?.open
 const activeMonth=box.querySelector('select')?.value
 box.innerHTML=active+'<details class="jStats" '+(expanded?'open':'')+'><summary>Performance by day, stock and month</summary><div class="pulseStats">'+val('Profit factor',loss?(gross/loss).toFixed(2):'No losses')+val('Average trade',money(sum(gains)/gains.length))+val('Best trade',money(Math.max(...gains)))+val('Worst trade',money(Math.min(...gains)))+'</div><div class="between"><h3>Realised P&L calendar</h3><select aria-label="Choose month"></select></div><div class="jCalendar"></div><h3>Stocks</h3>'+table(sorted)+'<h3>Months</h3>'+table(order)+'</details>'
 const sel=box.querySelector('select')
 sel.replaceChildren(...order.map(([m])=>new Option(m,m,false,m===activeMonth)))
 const render=()=>{
 const [year,month]=sel.value.split('-').map(Number),first=(new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7
 const days=new Date(Date.UTC(year,month,0)).getUTCDate()
 const slots=Array.from({length:days},(_,i)=>{
 const date=sel.value+'-'+String(i+1).padStart(2,'0'),value=dates.get(date)
 return '<div class="'+(value?sign(value.net):'')+'" '+(i?'':'style="grid-column-start:'+(1+first)+'"')+'><small>'+(i+1)+'</small>'+(value?'<b title="'+money(value.net)+'">'+money(value.net)+'</b>':'')+'</div>'
 })
 box.querySelector('.jCalendar').innerHTML=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>'<small>'+x+'</small>').join('')+slots.join('')
 }
 sel.onchange=render;render()
}
