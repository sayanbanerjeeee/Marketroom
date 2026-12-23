import {fmt} from './market.js'
import {storage} from './account.js'
export function riskText(t,price){
 if(t.model||(!t.stop&&!t.target))return ''
 const risk=t.stop?(t.entry-t.stop)*t.qty+t.fees:null
 const profit=price?(price-t.entry)*t.qty-t.fees:null
 const details=[]
 if(t.stop)details.push('Stop ₹'+fmt(t.stop),'Risk ₹'+fmt(risk))
 if(t.target)details.push('Target ₹'+fmt(t.target))
 if(risk&&profit!=null)details.push(fmt(profit/risk)+'R')
 if(t.status==='Open'&&price){
  if(t.stop&&price<=t.stop)details.push('Mark at or below stop')
  if(t.target&&price>=t.target)details.push('Mark at or above target')
 }
 return '<small class="jLimits">'+details.join(' · ')+'</small>'
}
export function validateLevels(form){
 const f=form.elements
 const entry=+f.entry.value,stop=+f.stop.value,target=+f.target.value,qty=+f.qty.value,fees=+f.fees.value
 f.stop.setCustomValidity(stop&&entry&&stop>=entry?'Stop must be below entry for a long trade.':'')
 f.target.setCustomValidity(target&&entry&&target<=entry?'Target must be above entry for a long trade.':'')
 const risk=(entry-stop)*qty+fees,profit=(target-entry)*qty-fees
 const summary=form.querySelector('output')
 summary.textContent=stop&&target&&entry&&qty&&stop<entry&&target>entry?'Loss at stop ₹'+fmt(risk)+' · Net at target ₹'+fmt(profit)+' · Reward / risk '+fmt(profit/risk)+'R':'Optional levels for a long trade. Estimates include fees and assume fills at the specified price.'
 f.watch.disabled=!!f.exit.value||(!stop&&!target)
}
export function syncJournalAlerts(id,t){
 const alerts=JSON.parse(storage.getItem('desk.alerts')||'[]')
 const kept=alerts.filter(a=>a.journal!==id)
 if(t?.watch&&!t.exit){
  for(const [type,level] of [['At or below',t.stop],['At or above',t.target]]){
   if(!level)continue
   const existing=alerts.find(a=>a.journal===id&&a.id===t.asset&&a.type===type&&a.level===level)
   kept.push(existing||{journal:id,id:t.asset,type,level,created:Date.now()/1000})
  }
 }
 if(JSON.stringify(alerts)!==JSON.stringify(kept))storage.setItem('desk.alerts',JSON.stringify(kept))
}
