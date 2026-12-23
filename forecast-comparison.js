import {fmt} from './market.js'
import {day} from './opening-engine.js'
import {storage} from './account.js'
import {download} from './journal.js'
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
const move=n=>100*Math.expm1(n)
const rate=n=>(n>0?'+':'')+fmt(n)+'%'
const key='forecast-log.v1'
const saved=()=>JSON.parse(storage.getItem(key)||'[]')
export function forecasts(prices,h,m){
 const z=prices.map(Math.log),last=z.length-1
 const features=z.map((p,i)=>i<60?null:[1,5,20,60].map(n=>(p-z[i-n])/Math.sqrt(n)))
 function analog(i){
  const distances=[]
  for(let j=60;j+h<=i;j++){
   let d=0
   for(let k=0;k<4;k++)d+=(features[j][k]-features[i][k])**2
   distances.push([d,z[j+h]-z[j]])
  }
  const outcomes=distances.sort((a,b)=>a[0]-b[0]).slice(0,30).map(x=>x[1]).sort((a,b)=>a-b)
  return (outcomes[14]+outcomes[15])/2
 }
 const models=[
  ['Unchanged',()=>0],
  ['60-session drift',i=>(z[i]-z[i-60])*h/60],
  ['Similar sessions',analog],
  ['Ridge regression',(i,regression)=>regression]
 ]
 return models.map(([name,predict])=>{
  const log=predict(last,m.forecast)
  const tests=m.tests.map(t=>{
   const forecast=predict(t.origin,t.pred)
   return {i:t.origin,estimate:move(forecast),actual:move(t.actual),error:Math.abs(move(t.actual)-move(forecast)),correct:Math.sign(t.actual)===Math.sign(forecast)}
  })
  const mae=mean(tests.map(t=>t.error)),accuracy=mean(tests.map(t=>Number(t.correct)))*100
  return {name,value:prices[last]*Math.exp(log),change:move(log),tests,mae,accuracy}
 }).sort((a,b)=>a.mae-b.mae)
}
export function comparison(box,asset,rows,h,m,sim){
 const v=rows.map(x=>x[4]),models=forecasts(v,h,m)
 const date=day(rows.at(-1)[0]),baseline=models.find(x=>x.name==='Unchanged')
 const title=sim?'Simulated example':asset.symbol+' · '+h+' sessions · '+date
 box.innerHTML='<div class="between"><h2>Forecast comparison</h2><button id="modelExport">Export comparisons</button></div><p>'+title+' · '+m.tests.length+' matched test windows. Ranked by average absolute error in percentage points.</p><div class="scanScroll"><table><thead><tr><th>Method</th><th>Estimate</th><th>Change</th><th>Direction match</th><th>Error</th><th>vs unchanged</th></tr></thead><tbody>'+models.map(x=>'<tr><td>'+x.name+'</td><td>'+fmt(x.value)+'</td><td class="'+(x.change>0?'up':x.change<0?'down':'')+'">'+rate(x.change)+'</td><td>'+(x===baseline?'—':fmt(x.accuracy)+'%')+'</td><td>'+fmt(x.mae)+' pp</td><td class="'+(x===baseline?'':x.mae<baseline.mae?'up':'down')+'">'+(x===baseline?'Baseline':fmt(Math.abs(x.mae-baseline.mae))+' pp '+(x.mae<baseline.mae?'lower':'higher'))+'</td></tr>').join('')+'</tbody></table></div><p>Drift extends the last 60 sessions’ average log return. Similar sessions uses the median outcome of the 30 closest earlier return patterns over 1, 5, 20 and 60 sessions. Every method sees only prices available at each origin. A past winner may underperform later.</p><div class="forecastArchive"></div>'
 box.querySelector('#modelExport').onclick=()=>download(asset.symbol+'-model-tests',[['Method','Start','End','Estimate %','Actual %','Absolute error pp'],...models.flatMap(x=>x.tests.map(t=>[x.name,sim?t.i:day(rows[t.i][0]),sim?t.i+h:day(rows[t.i+h][0]),t.estimate,t.actual,t.error]))])
 if(sim)return
 const archive=box.querySelector('.forecastArchive')
 const render=()=>{
 const history=saved().filter(r=>r.symbol===asset.symbol)
 const already=history.some(x=>x.date===date&&x.h===h)
 archive.innerHTML='<div class="between"><h3>Forward record</h3><button class="primary" '+(already?'disabled':'')+'>'+(already?'Estimates saved':'Save all four estimates')+'</button></div><small>Save a dated estimate and return after the forecast horizon. Results use the next available trading bars. The latest 200 sets are retained across instruments.</small>'+(history.length?'<div class="scanScroll"><table><thead><tr><th>Origin</th><th>Horizon</th><th>Realised close</th><th>Unchanged</th><th>Drift</th><th>Similar</th><th>Ridge</th></tr></thead><tbody>'+history.map(x=>{
 const start=rows.findIndex(r=>day(r[0])===x.date),end=start>=0?rows[start+x.h]:null
 const actual=end?end[4]:null
 return '<tr><td>'+x.date+'</td><td>'+x.h+'D</td><td>'+(actual?fmt(actual):'Pending')+'</td>'+['Unchanged','60-session drift','Similar sessions','Ridge regression'].map(name=>'<td>'+fmt(x.values[name])+(actual?'<small> · '+rate((x.values[name]/actual-1)*100)+'</small>':'')+'</td>').join('')+'</tr>'
 }).join('')+'</tbody></table></div><small>Percentages show estimates relative to the realised close.</small>':'')
 archive.querySelector('button').onclick=()=>{
 const latest=saved()
 if(!latest.some(x=>x.symbol===asset.symbol&&x.date===date&&x.h===h)){
 latest.unshift({symbol:asset.symbol,date,h,values:Object.fromEntries(models.map(x=>[x.name,x.value]))})
 storage.setItem(key,JSON.stringify(latest.slice(0,200)))
 }
 render()
 }
 }
 render()
}
