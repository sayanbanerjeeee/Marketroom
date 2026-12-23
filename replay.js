import {fmt,series} from './market.js'
import {draw} from './chart.js'
import {Play,Pause,SkipForward,RotateCcw,TrendingUp,TrendingDown,Shuffle} from 'lucide'

const clock=i=>{
 const minute=555+Math.round(i*375/296)
 return String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
}

export function replay(asset,modal,popup,icon){
 popup('Market replay',`
 <div class="between replay-title">
   <div><strong>${asset.symbol}</strong><div class="muted">Simulated session · IST</div></div>
   <div class="replay-price"><strong></strong><div></div></div>
 </div>
 <div class="plot replay-plot" tabindex="0" aria-label="Replay price chart"></div>
 <div class="row transport">
  <button class="flat" data-rewind aria-label="Restart">${icon(RotateCcw)}</button>
  <button class="primary" data-play aria-label="Play"></button>
  <button class="flat" data-step aria-label="Next bar">${icon(SkipForward)}</button>
  <time></time>
  <input aria-label="Session position" type="range" min="40" max="296" step="4">
  <select aria-label="Playback speed">${[.5,1,2,4].map(n=>`<option value="${n}" ${n===1?'selected':''}>${n}×</option>`).join('')}</select>
 </div>
 <div class="between forecast">
  <div><h3>Where will the price be in six bars?</h3><div role="status"></div></div>
  <div class="row"><button class="up" data-call="1">${icon(TrendingUp)} Higher</button><button class="down" data-call="-1">${icon(TrendingDown)} Lower</button></div>
 </div>
 <div class="between session"><span></span><button class="flat" data-new>${icon(Shuffle,15)} New session</button></div>`)
 modal.classList.add('studio')
 const get=s=>modal.querySelector(s)
 const plot=get('.plot'),slider=get('input'),play=get('[data-play]'),speed=get('select'),status=get('[role=status]')
 let values,frame=104,seen=104,bet,timer,won=0,total=0
 const fresh=()=>{
  const start=asset.price-asset.change
  const change=start*(Math.random()-.5)*.035
  values=series({...asset,id:17+Math.floor(Math.random()*9999),price:start+change,change}).map(n=>Math.round(n*100)/100)
  frame=seen=104
  bet=null
  status.textContent='Make a call to play the next six bars.'
  pause()
  paint()
 }
 function paint(){
  const v=values.slice(0,frame+1),price=v.at(-1),delta=price-v[0]
  draw(plot,v,0,true,[true,false,true],true)
  const tag=get('.replay-price')
  tag.firstElementChild.textContent=(asset.mark?'₹':'')+fmt(price)
  tag.lastElementChild.className=delta>=0?'up':'down'
  tag.lastElementChild.textContent=(delta>=0?'+':'')+fmt(delta)+' ('+fmt(delta/v[0]*100)+'%)'
  get('time').textContent=clock(frame)
  slider.value=frame
  slider.style.setProperty('--played',(frame-40)/256*100+'%')
  get('.session span').textContent=won+' of '+total+' correct · This visit'
  get('[data-step]').disabled=frame===296||!!bet
  slider.disabled=get('[data-rewind]').disabled=get('[data-new]').disabled=!!bet
  modal.querySelectorAll('[data-call]').forEach(b=>b.disabled=!!bet||frame>272||frame<seen)
 }
 function pause(){
  clearInterval(timer);timer=null
  play.innerHTML=icon(Play)
  play.setAttribute('aria-label','Play')
 }
 function move(n){
  frame=n
  seen=Math.max(seen,n)
  if(bet&&frame===bet.end){
   const d=Number((values[n]-bet.price).toFixed(2))
   const hit=Math.sign(d)===bet.side
   if(d!==0){total++;won+=Number(hit)}
   status.textContent=(d===0?'Flat, no score':hit?'Correct':'Missed')+' · '+fmt(bet.price)+' → '+fmt(values[n])+' ('+(d>0?'+':'')+fmt(d)+')'
   bet=null;pause()
  }else if(bet)status.textContent=(bet.side===1?'Higher':'Lower')+' than '+fmt(bet.price)+' at '+clock(bet.end)
  else status.textContent=frame>272?'Start a new session for another prediction.':frame<seen?'Return to '+clock(seen)+' to predict unseen bars.':'Make a call to play the next six bars.'
  if(frame===296)pause()
  paint()
 }
 function start(){
  pause()
  if(frame===296)move(40)
  play.innerHTML=icon(Pause);play.setAttribute('aria-label','Pause')
  timer=setInterval(()=>move(frame+4),400/Number(speed.value))
 }
 play.onclick=()=>timer?pause():start()
 speed.onchange=()=>{if(timer)start()}
 slider.oninput=()=>{pause();move(Number(slider.value))}
 get('[data-rewind]').onclick=()=>{pause();move(40)}
 get('[data-step]').onclick=()=>{pause();move(frame+4)}
 get('[data-new]').onclick=fresh
 modal.querySelectorAll('[data-call]').forEach(b=>b.onclick=()=>{
  bet={side:Number(b.dataset.call),price:values[frame],end:frame+24}
  move(frame);start()
 })
 fresh()
 const resize=new ResizeObserver(paint)
 resize.observe(plot)
 const hide=()=>{if(document.hidden)pause()}
 document.addEventListener('visibilitychange',hide)
 modal.addEventListener('close',()=>{
  pause();resize.disconnect();document.removeEventListener('visibilitychange',hide);modal.classList.remove('studio')
 },{once:true})
}
