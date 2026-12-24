import {settle} from './opening-engine.js'
export function sensitivity(box,r,cfg){
 const panel=document.createElement('section')
 panel.className='panel sensitivity'
 const factors=[.5,.75,1,1.25,1.5]
 const sizes=(v,cap)=>[...new Set(factors.map(x=>Math.max(.01,Math.min(cap,Math.round(x*v*100)/100))))]
 const stops=sizes(cfg.stop,50),targets=sizes(cfg.target,100)
 let table='<table><thead><tr><th>Stop / Target</th>'+targets.map(t=>'<th>'+t+'%</th>').join('')+'</tr></thead><tbody>'
 for(const stop of stops){
 table+='<tr><th>'+stop+'%</th>'
 for(const target of targets){
 let total=0,count=0
 const test={...cfg,stop,target}
 for(const x of r.samples){
 const result=settle(x.outcome,test)
 if(result.ret!=null){total+=result.ret;count++}
 }
 const avg=count?total/count:0
 table+='<td class="'+(avg>0?'up':avg<0?'down':'')+(cfg.stop===stop&&cfg.target===target?' base':'')+'" style="--level:'+Math.min(48,Math.abs(avg)*80+6)+'%">'+(count?avg.toFixed(2)+'%':'—')+'</td>'
 }
 table+='</tr>'
 }
 panel.innerHTML='<h2>Stop and target sensitivity</h2><p>Mean return per fill after costs across the same '+r.samples.length.toLocaleString('en-IN')+' draws. Rows vary the stop and columns vary the target. Your current rule is outlined.</p><div class="scanScroll">'+table+'</tbody></table></div><p>Comparing many rules on the same history can overstate the best result. The grid is exploratory and does not change the decision.</p>'
 box.append(panel)
}
