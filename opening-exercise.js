import {paired} from './paired.js'
import {fmt} from './market.js'
import {settle} from './opening-engine.js'
import {logPlan} from './journal.js'
import audit from './opening-audit.json' with {type:'json'}
const money=v=>'₹'+fmt(v)
const pct=v=>fmt(v)+'%'
const field=(label,n)=>'<div><small>'+label+'</small><strong>'+n+'</strong></div>'
export function exerciseOutcome(open,gap,day,cfg){
 const shares=Math.floor(Math.min(cfg.cash/(open*(1+cfg.cost/100)),cfg.cash*cfg.risk/(open*(cfg.stop+cfg.cost))))
 const valid=Math.abs(gap)<=cfg.limit&&shares>0
 const result=day?settle(day,cfg):null
 return {valid,shares:valid?shares:0,reason:!valid?(shares?'Gap filter':'Zero quantity'):result?.reason||'Within gap limit',net:valid&&result?shares*open*result.ret/100:0,stop:open*(1-cfg.stop/100),target:open*(1+cfg.target/100)}
}
export function exercise(out,asset,r,cfg,offset,observed,gap){
 const host=document.createElement('section')
 host.className='panel paperExercise'
 host.innerHTML='<h2>Opening practice</h2><p>Try a hypothetical long at the next open, even if the model waits. This exercise has its own results and never changes your trading balance.</p><div class="between"><label for="whatGap">Test opening gap</label><b></b></div><input id="whatGap" type="range" min="-5" max="5" step=".05" value="0"><div class="between"><small>−5%</small><small>Unchanged</small><small>+5%</small></div><div class="gapResult"></div><p class="exerciseNote"></p><button>Track paper exercise</button>'
 out.querySelector('.opDecision').after(host)
 const input=host.querySelector('input')
 input.value=Math.max(-5,Math.min(5,gap??r.gaps[r.gaps.length/2]))
 const draw=()=>{
 const value=+input.value,open=r.anchor.close*(1+value/100)
 const details=exerciseOutcome(open,value,null,cfg)
 host.querySelector('b').textContent=pct(value)+' · '+money(open)
 const relevant=r.nearest.filter(x=>Math.abs(x.outcome.gap-value)<=.25).map(x=>settle(x.outcome,cfg)).filter(x=>x.ret!=null)
 const mean=relevant.length>=20?relevant.reduce((s,x)=>s+x.ret,0)/relevant.length:null
 host.querySelector('.gapResult').innerHTML='<div class="pulseStats">'+field(asset.id<4?'Index units':'Shares',details.shares)+field('Stop',details.valid?money(details.stop):'—')+field('Target',details.valid?money(details.target):'—')+field('Mean net',mean==null||!details.valid?'—':pct(mean))+'</div><p>'+details.reason+' · '+relevant.length+' historical fills within 0.25 percentage points of the test gap. At least 20 are needed to show a mean.</p>'
 }
 input.oninput=draw;draw()
 host.querySelector('.exerciseNote').textContent='The slider is for exploration. Tracking uses the reported opening price once the full session is available. Your saved gap limit, costs and risk budget apply.'+(offset||observed?' This is a replay.':'')
 host.querySelector('button').onclick=()=>logPlan(asset,r,cfg,!!offset||!!observed,true)
}
export function auditPanel(out){
 const box=document.createElement('section')
 box.className='panel auditOpening'
 const summary=audit.rows.at(-1)
 box.innerHTML='<h2>Historical audit</h2><p>Default rules · '+audit.first+' to '+audit.last+' · '+audit.dates+' trading dates</p><div class="pulseStats">'+field('Stock sessions',summary[1].toLocaleString('en-IN'))+field('Model error',summary[2]+' pp')+field('Unchanged error',summary[3]+' pp')+field('Filter fills',summary[7])+'</div><p>'+(+summary[2]>=+summary[3]?'The model did not beat an unchanged open on average.':'The model had a lower average absolute error.')+' The basket shares common market events. The tests use the 250 closest observations directly, before resampling.</p><details><summary>Results by stock</summary><div class="scanScroll"><table><thead><tr><th>Stock</th><th>Sessions</th><th>Model error</th><th>Flat error</th><th>Band coverage</th><th>Fills</th></tr></thead><tbody>'+audit.rows.slice(0,-1).map(a=>'<tr><td>'+a[0]+'</td><td>'+a[1]+'</td><td>'+a[2]+' pp</td><td>'+a[3]+' pp</td><td>'+a[5]+'</td><td>'+a[7]+'</td></tr>').join('')+'</tbody></table></div><p>Fills count first-stage signals inside the 1% gap limit, before the 60-session check. Coverage measures actual gaps within the 10th to 90th percentile band. This fixed audit is independent of your current controls.</p></details>'
 paired(box)
 out.append(box)
}
