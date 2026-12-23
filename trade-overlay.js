import {storage} from './account.js'
import {fmt} from './market.js'
export function openLevels(id){
 const rows=JSON.parse(storage.getItem('journal.v1')||'[]').filter(t=>t.asset===id&&t.status==='Open')
 if(!rows.length)return null
 const qty=rows.reduce((n,r)=>n+r.qty,0),entry=rows.reduce((n,r)=>n+r.entry*r.qty,0)/qty
 return {entry,qty,stop:rows.length===1?rows[0].stop:null,target:rows.length===1?rows[0].target:null,rows}
}
export function levelLegend(id,price){
 const levels=openLevels(id)
 if(!levels)return ''
 const {entry,qty,stop,target,rows}=levels
 const profit=price?(price-entry)*qty-rows.reduce((n,r)=>n+r.fees,0):null
 return '<div class="tradeLegend"><a href="#journal">Journal · '+qty+' units · ₹'+fmt(entry)+' avg</a>'+(profit==null?'':'<b class="'+(profit<0?'down':'up')+'">₹'+fmt(profit)+' net</b>')+(stop?'<span>Stop ₹'+fmt(stop)+'</span>':'')+(target?'<span>Target ₹'+fmt(target)+'</span>':'')+'<small>All books · levels inside the visible range</small></div>'
}
export function renderLevels(el,id,geometry){
 const levels=openLevels(id)
 if(!levels)return
 const svg=el.querySelector('svg')
 const ns=svg.namespaceURI
 for(const [label,price,color] of [['Average',levels.entry,'#a8a2ff'],['Stop',levels.stop,'#ff687b'],['Target',levels.target,'#39d6a7']]){
  if(!price)continue
  const y=geometry.y(price)
  if(y<0||y>geometry.height)continue
  const path=document.createElementNS(ns,'path')
  path.setAttribute('d','M0 '+y+'H'+geometry.width)
  path.setAttribute('stroke',color);path.setAttribute('stroke-width','1.4');path.setAttribute('stroke-dasharray','8 4')
  const text=document.createElementNS(ns,'text')
  text.setAttribute('x',Math.max(10,geometry.width-100));text.setAttribute('y',Math.max(11,y-5))
  text.style.fill=color;text.style.stroke='#0c0d11';text.style.strokeWidth='3px';text.style.paintOrder='stroke'
  text.textContent=label+' '+fmt(price)
  svg.append(path,text)
 }
}
