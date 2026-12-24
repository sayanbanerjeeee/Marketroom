import {challenge} from './challenge.js'
export function localChallenge(root){
 const date=new Date(Date.now()+19800000).toISOString().slice(0,10)
 const key='daily-closes-'+date,history=JSON.parse(localStorage.getItem(key)||'[]')
 function draw(){
 const round=history.length,result=history.reduce((s,x)=>s+x,0)
 const v=challenge(date,round).prices
 const last=round?challenge(date,round-1):null
 const resultText=last?'<p>'+(history.at(-1)?'Correct':'Missed')+' · '+last.symbol+' · '+last.from+' to '+last.to+' · ₹'+last.prices[120].toFixed(2)+' → ₹'+last.prices[126].toFixed(2)+'</p>':''
 const bars=v.slice(0,121),lo=Math.min(...bars),high=Math.max(...bars)
 root.innerHTML='<section class="panel"><h2>Daily challenge · '+date+'</h2><p>Historical NSE closes · Saved in this browser</p><h3>'+result+' XP · '+round+' / 5 played</h3>'+resultText+(round===5?'<p>Complete. New charts tomorrow at midnight IST.</p><a href="#replay">Practice replay</a>':'<svg viewBox="0 0 700 235" class="gamechart"><polyline points="'+bars.map((n,j)=>j*700/120+','+(214-190*(n-lo)/(high-lo||1))).join(' ')+'" fill="none" stroke="var(--accent)" stroke-width="3"/></svg><h3>Where will the next six bars finish?</h3><button class="primary">Higher</button> <button>Lower</button>')+'</section>'
 root.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{history.push(Number(v[126]>v[120])===1-i?100:0);localStorage.setItem(key,JSON.stringify(history));draw()})
 }
 draw()
}
