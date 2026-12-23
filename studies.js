import {fmt} from './market.js'
import {storage} from './account.js'

const sum=a=>a.reduce((x,y)=>x+y,0)
const mean=a=>sum(a)/a.length
function ema(a,n){
 if(a.length<n)return []
 const out=[mean(a.slice(0,n))]
 for(const price of a.slice(n))out.push(out.at(-1)+2*(price-out.at(-1))/(n+1))
 return out
}
export function studies(v,rows){
 const last=v.at(-1),window=v.slice(-20),mid=mean(window)
 const dev=Math.sqrt(mean(window.map(x=>(x-mid)**2)))
 const out=[]
 function add(name,value,suffix=''){
  out.push([name,Number.isFinite(value)?fmt(value)+suffix:'—'])
 }
 const sizes=[5,9,12,20,26,50,100,200]
 sizes.forEach(n=>add('SMA '+n,v.length>=n?mean(v.slice(-n)):null))
 sizes.forEach(n=>add('EMA '+n,ema(v,n).at(-1)))
 const slow=ema(v,26),fast=ema(v,12)
 const macd=slow.map((s,i)=>fast[i+14]-s),sig=ema(macd,9).at(-1)
 add('MACD 12/26',macd.at(-1))
 add('Signal 9',sig)
 add('Histogram',macd.at(-1)-sig)
 for(const n of [5,10,20,60])add('Change '+n,(last/v.at(-n-1)-1)*100,'%')
 add('Band high',mid+2*dev)
 add('Band low',mid-2*dev)
 add('Band width',400*dev/mid,'%')
 add('Z-score 20',(last-mid)/dev)
 for(const n of [20,50]){
  const part=v.slice(-n)
  add('Close high '+n,v.length>=n?Math.max(...part):null)
  add('Close low '+n,v.length>=n?Math.min(...part):null)
 }
 if(rows){
  const recent=rows.slice(-14),high=Math.max(...recent.map(r=>r[2])),low=Math.min(...recent.map(r=>r[3]))
  add('Fast %K 14',100*(last-low)/(high-low))
  add('Williams %R 14',100*(last-high)/(high-low))
  add('Mean TR 14',mean(recent.map((r,i)=>Math.max(r[2],v.at(i-15))-Math.min(r[3],v.at(i-15)))))
  const a=rows.slice(-20)
  add('VWAP 20',sum(a.map(r=>r[5]*(r[2]+r[3]+r[4])/3))/sum(a.map(r=>r[5])))
 }
 return '<div class="studyGrid">'+out.map(([name,value])=>'<div><small>'+name+'</small><b>'+value+'</b></div>').join('')+'</div><p>Periods count bars on this chart. Bands use two population standard deviations over 20 closes. A dash means insufficient data or an undefined value.</p>'
}
export function annotate(el,key,rows,geometry,bar){
 const {x,y,price,nearest,width,height}=geometry
 const svg=el.querySelector('svg')
 const group=document.createElementNS(svg.namespaceURI,'g')
 svg.append(group)
 const times=rows?.map(r=>r[0])
 const locate=t=>times?times.indexOf(t):t
 const records=JSON.parse(storage.getItem(key)||'[]')
 let mode='',start
 function paint(){
  group.replaceChildren()
  const stroke=(x1,y1,x2,y2)=>{
   const line=document.createElementNS(svg.namespaceURI,'line')
   for(const [name,value] of Object.entries({x1,y1,x2,y2,stroke:'#ffd286','stroke-width':1.8,'stroke-dasharray':x1===0?'6 4':'none'}))line.setAttribute(name,value)
   group.append(line)
  }
  for(const [a,b] of records){
   const Y=y(a.value)
   if(!b){
    if(Y<0||Y>height)continue
    stroke(0,Y,width,Y)
    const label=document.createElementNS(svg.namespaceURI,'text')
    label.textContent=fmt(a.value)
    label.style.fill='#ffd286'
    label.setAttribute('x',6);label.setAttribute('y',Math.max(13,Y-5));group.append(label)
   }else if(locate(a.t)>=0&&locate(b.t)>=0)stroke(x(locate(a.t)),Y,x(locate(b.t)),y(b.value))
  }
  if(start)stroke(x(locate(start.t))-4,y(start.value),x(locate(start.t))+4,y(start.value))
  bar.lastElementChild.disabled=!records.length
 }
 function set(tool=''){
  mode=tool;start=null
  bar.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.mode))
  el.style.cursor=mode?'crosshair':''
  bar.firstElementChild.textContent=mode?'Tap chart to mark':'Draw'
  paint()
 }
 const save=()=>{storage.setItem(key,JSON.stringify(records.slice(-50)));set()}
 bar.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  if(btn.dataset.mode)set(btn.dataset.mode===mode?'':btn.dataset.mode)
  else{records.pop();save()}
 }
 el.onclick=e=>{
  if(!mode)return
  const rect=el.getBoundingClientRect(),X=e.clientX-rect.left,Y=e.clientY-rect.top
  if(X>width||Y>height)return
  const i=nearest(X),point={t:times?times[i]:i,value:price(Y)}
  if(mode==='level')records.push([point])
  else if(!start){start=point;bar.firstElementChild.textContent='Tap end point';paint();return}
  else records.push([start,point])
  save()
 }
 set()
}
