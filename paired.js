import evidence from './paired-audit.json' with {type:'json'}
import {download} from './journal.js'
const fixed=n=>n.toFixed(3)
const delta=n=>(n>0?'+':'')+fixed(n)
const tile=(name,n)=>'<div><small>'+name+'</small><strong>'+fixed(n)+' pp</strong></div>'
export function paired(box){
 const detail=document.createElement('details')
 detail.className='pairedAudit'
 detail.innerHTML='<summary>Compare both models on identical dates</summary><div class="between"><select aria-label="Audit stock"></select><button>Export monthly data</button></div><div class="pairedBody"></div>'
 box.append(detail)
 const sel=detail.querySelector('select'),body=detail.querySelector('.pairedBody')
 sel.replaceChildren(...Object.keys(evidence).map(k=>new Option(k,k)))
 function paint(){
 const r=evidence[sel.value]
 const improved=r.flat-r.overnight
 const scale=Math.max(...r.months.map(m=>Math.abs(m.flat-m.overnight)),.001)
 body.innerHTML='<p>'+r.n.toLocaleString('en-IN')+' matched stock sessions · '+r.dates+' dates · '+r.first+' through '+r.last+'</p><div class="pulseStats">'+tile('Unchanged error',r.flat)+tile('Historical matches',r.nearest)+tile('Overnight error',r.overnight)+'</div><h3>Monthly improvement over unchanged</h3><p>Positive bars favour the overnight estimate. Negative bars favour an unchanged open. Values are in percentage points.</p><div class="pairedBars">'+r.months.map(m=>{
 const value=m.flat-m.overnight
 return '<button class="flat '+(value>0?'up':'down')+'" aria-label="'+m.month+' '+delta(value)+' percentage points"><i style="height:'+Math.abs(value)*47/scale+'%;'+(value>0?'bottom':'top')+':50%"></i></button>'
 }).join('')+'</div><div class="between"><small>'+r.months[0].month+'</small><small>Zero at centre</small><small>'+r.months.at(-1).month+'</small></div><p class="pairedHover" role="status"></p><p>Overnight improvement averaged '+delta(improved)+' pp. The middle 90% of 10,000 resamples ran from '+delta(r.lo)+' to '+delta(r.hi)+' pp. '+(r.lo<=0&&r.hi>=0?'This range crosses zero, so the direction is uncertain.':'The result is historical and can change.')+'</p><small>Every test uses the same observed Indian opening price. The US close arrives later and provides additional information. The resampling uses five-day blocks and keeps stocks from the same market day together. These errors do not measure profit.</small>'
 const buttons=body.querySelectorAll('button')
 function inspect(i){
  const m=r.months[i]
  body.querySelector('.pairedHover').textContent=m.month+' · '+m.n+' tests · Overnight improvement '+delta(m.flat-m.overnight)+' pp'
  buttons.forEach((b,j)=>b.classList.toggle('inspected',i===j))
 }
 buttons.forEach((b,i)=>b.onpointerenter=b.onfocus=b.onclick=()=>inspect(i))
 inspect(r.months.length-1)
 detail.querySelector('button').onclick=()=>download('overnight-comparison',[['Group','Month','Sessions','Unchanged MAE pp','Historical MAE pp','Overnight MAE pp'],...r.months.map(m=>[sel.value,m.month,m.n,m.flat,m.nearest,m.overnight])])
 }
 sel.onchange=paint;paint()
}
