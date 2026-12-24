import {estimate,trajectories,labels,definitions} from './neural.js'
import {download} from './journal.js'
import {fmt} from './market.js'

const money=n=>'₹'+fmt(n)
const pct=n=>(n>0?'+':'')+n.toFixed(2)+'%'
function diagram(box,m){
 const points=[],edges=[]
 const node=(x,y,name,detail)=>points.push({x,y,name,detail})-1
 labels.forEach((s,i)=>node(88,68+i*47,s,definitions[i]+' · scaled input '+m.inputs[i].toFixed(3)))
 node(88,21,'B1','Hidden layer bias · constant 1')
 m.hidden.forEach((v,i)=>node(254,36+i*23,'H'+(i+1),'Hidden unit '+(i+1)+' · tanh activation '+v.toFixed(3)))
 node(254,13,'B2','Output bias · constant 1')
 node(400,209,'Open','Next open estimate · '+money(m.price)+' ('+pct(m.gap)+')')
 for(let j=0;j<15;j++){
  for(let k=0;k<8;k++)edges.push([k,j+8,m.weights[j*8+k]])
  edges.push([j+8,24,m.weights[120+j]])
 }
 edges.push([23,24,m.weights[135]])
 box.innerHTML='<svg viewBox="0 0 490 378" aria-label="Trained weights from seven inputs to fifteen neurons and one output">'+edges.map(([a,b,w])=>'<line x1="'+points[a].x+'" y1="'+points[a].y+'" x2="'+points[b].x+'" y2="'+points[b].y+'" stroke="'+(w>=0?'#49dfb5':'#ff7282')+'" stroke-width="'+(.4+Math.abs(w)*5)+'"/>').join('')+
 points.map(({x,y,name,detail},i)=>'<g tabindex="0" role="button" aria-label="'+detail+'" transform="translate('+x+' '+y+')"><circle r="'+(i===24?13:10)+'"/><text x="'+(i<8?-16:i===24?20:0)+'" text-anchor="'+(i<8?'end':i===24?'start':'middle')+'" y="4">'+name+'</text></g>').join('')+'</svg><small></small>'
 const lines=box.querySelectorAll('line'),nodes=box.querySelectorAll('g')
 function show(i){
  lines.forEach((line,j)=>line.style.opacity=i==null?.4:edges[j][0]===i||edges[j][1]===i?1:.06)
  nodes.forEach((n,k)=>n.classList.toggle('on',k===i))
  box.lastChild.textContent=points[i]?.detail||'Select a node · Green weights are positive, red negative. Thicker lines carry larger weights.'
 }
 nodes.forEach((n,i)=>{n.onclick=n.onfocus=n.onpointerenter=()=>show(i);n.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();show(i)}}})
 box.onpointerleave=()=>show()
 show()
}

export function linePanel(host,r,bars){
 const paths=trajectories(r),m=estimate(bars)
 const stats=paths[0].map((_,i)=>{
  const a=paths.map(p=>p[i]).sort((a,b)=>a-b)
  return [.1,.5,.9].map(q=>a[Math.floor(q*a.length)])
 })
 const $=s=>host.querySelector(s)
 host.innerHTML=`<div class="lineTabs row"><button aria-pressed="true">Price paths</button><button aria-pressed="false" ${m?'':'disabled'}>Neural network</button></div>
 <div class="pathView"><div class="pathRead"></div>
 <canvas tabindex="0" role="slider" aria-label="Simulated opening prices by session" aria-valuemin="0" aria-valuemax="10"></canvas>
 <div class="between"><small>10 sessions · P10 to P90 shaded</small><button class="flat">Paths CSV</button></div></div>
 <div class="netView" hidden></div>
 ${m?`<div class="netSummary"><div class="between"><span>Neural open</span><strong>${money(m.price)} · ${pct(m.gap)}</strong></div><details><summary>60-session test · ${m.mae< m.base?'Beat':'Did not beat'} prior close</summary>
 <p>Mean absolute gap error in percentage points · Network ${m.mae.toFixed(3)} vs unchanged close ${m.base.toFixed(3)}. Trained on ${m.n-60} sessions, then tested on the following 60 using each prior day’s inputs.</p><p>Refit on ${m.n} examples for this estimate. Seven scaled inputs feed 15 tanh neurons and a linear output. Missing volume counts as zero. The network estimates the first open separately from historical paths and paper rules.</p><button>Test results CSV</button></details></div>`:'<p>Neural estimates need 201 completed sessions.</p>'}`
 const canvas=$('canvas'),ctx=canvas.getContext('2d'),tabs=host.querySelectorAll('.lineTabs button')
 if(m){
  diagram($('.netView'),m)
  $('.netSummary button').onclick=()=>download('neural-'+r.anchor.asof,[['Date','Previous close','Estimated open','Actual open','Estimated gap %','Actual gap %'],...m.checks.map(d=>[d.date,d.close,d.close*(1+d.pred/100),d.actual,d.pred,d.y])])
 }
 $('.pathView button').onclick=()=>download('paths-'+r.anchor.asof,[['Path','Close',...Array.from({length:10},(_,i)=>'Open '+(i+1))],...paths.map((p,i)=>[i+1,...p])])
 tabs.forEach((b,i)=>b.onclick=()=>{
  tabs.forEach(t=>t.setAttribute('aria-pressed',String(t===b)))
  $('.netView').hidden=!i;$('.pathView').hidden=!!i
  if(!i)draw()
 })
 let cursor=1
 const traces=paths.slice(0,100)
 const values=traces.flat().concat(stats.flat(),m?[m.price]:[])
 const lo=Math.min(...values),hi=Math.max(...values),span=hi-lo||1
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio)
  if(!w)return
  canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr)
  const x=i=>8+i*(w-75)/10,y=v=>14+(hi-v)/span*(h-49)
  function line(p,color,width){
   ctx.beginPath();p.forEach((v,i)=>ctx.lineTo(x(i),y(v)))
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
  }
  ctx.font='11px system-ui';ctx.fillStyle='#a4acba'
  for(let i=0;i<=4;i++){
   const v=lo+span*i/4
   line(Array(11).fill(v),'#ffffff16',1)
   ctx.fillText(v.toLocaleString('en-IN',{maximumFractionDigits:2}),w-62,y(v)+4)
  }
  ctx.textAlign='center'
  for(let i=0;i<=10;i+=w<420?2:1)ctx.fillText(i?'+'+i:'T',x(i),h-6)
  ctx.beginPath()
  stats.forEach((p,i)=>ctx.lineTo(x(i),y(p[2])))
  stats.slice().reverse().forEach((p,i)=>ctx.lineTo(x(10-i),y(p[0])))
  ctx.fillStyle='#38d7a71a';ctx.fill()
  traces.forEach(p=>line(p,'#86e7d21b',.8))
  for(const k of [0,2])line(stats.map(p=>p[k]),'#49dcb3',1.4)
  line(stats.map(p=>p[1]),'#ffc15b',2.3)
  ctx.beginPath();ctx.setLineDash([3,4]);ctx.moveTo(x(cursor),4);ctx.lineTo(x(cursor),h-23);ctx.strokeStyle='#ffffff77';ctx.stroke()
  function dot(i,v,c){ctx.beginPath();ctx.arc(x(i),y(v),4,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
  stats[cursor].forEach((v,k)=>dot(cursor,v,k===1?'#ffc15b':'#49dcb3'))
  if(m)dot(1,m.price,'#beabff')
  const read=[cursor?'Open +'+cursor:'Close',...stats[cursor].map((n,k)=>['P10 ','Median ','P90 '][k]+money(n))]
  $('.pathRead').innerHTML=read.map(s=>'<span>'+s+'</span>').join('')
  canvas.setAttribute('aria-valuenow',cursor);canvas.setAttribute('aria-valuetext',read.join(', '))
 }
 const set=n=>{cursor=Math.max(0,Math.min(10,n));draw()}
 canvas.onpointermove=canvas.onpointerdown=e=>set(Math.round((e.offsetX-8)*10/(canvas.clientWidth-75)))
 canvas.onkeydown=e=>{const n={Home:0,End:10,ArrowLeft:cursor-1,ArrowRight:cursor+1}[e.key];if(n!=null){e.preventDefault();set(n)}}
 const observer=new ResizeObserver(draw);observer.observe(canvas);draw()
 return ()=>observer.disconnect()
}
