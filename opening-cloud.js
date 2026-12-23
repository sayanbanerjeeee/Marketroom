import {assets,fmt} from './market.js'
const signed=n=>(n>0?'+':'')+fmt(n)+'%'
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
const wrap=f=>Math.asinh(f/.7)
export function cloudPanel(host,run){
 const histogram=host.querySelector('.distribution'),axis=histogram.nextElementSibling
 const tabs=document.createElement('div');tabs.className='cloudTabs row'
 tabs.innerHTML='<button type="button" aria-pressed="true">Distribution</button><button type="button" aria-pressed="false">3D openings</button>'
 histogram.before(tabs)
 const cloud=document.createElement('div');cloud.className='openingCloud';cloud.hidden=true
 cloud.innerHTML='<div class="cloudStage"><canvas tabindex="0" aria-label="Historical openings. Drag to rotate, use left and right keys to inspect matches."></canvas><div class="cloudTip"></div></div><div class="between cloudTools"><span>Drag to orbit · Hover to inspect</span><div class="row"><button class="flat">Pause</button><button class="flat">Front</button><button class="flat">Reset</button></div></div><div class="cloudLegend"><span>10,000 sessions</span><span>250 matches</span><span class="up">Up day</span><span class="down">Down day</span></div><small>Horizontal gap, vertical open-to-close move, depth by recency. Both return axes compress extremes. Brighter points are the nearest historical matches.</small>'
 tabs.after(cloud)
 let stop
 const [bars,points]=tabs.children
 function set(enabled){
 bars.setAttribute('aria-pressed',!enabled);points.setAttribute('aria-pressed',enabled)
 histogram.hidden=axis.hidden=enabled;cloud.hidden=!enabled
 stop?.();stop=null
 if(enabled)stop=plotCloud(cloud,run)
 }
 bars.onclick=()=>set(false);points.onclick=()=>set(true)
 return ()=>stop?.()
}
function plotCloud(host,run){
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d'),tip=host.querySelector('.cloudTip')
 const [play,front,reset]=host.querySelectorAll('button')
 const selected=new Set(run.nearest)
 const radius=wrap(8)
 const points=run.comparisons.map((item,i)=>({
  item,match:selected.has(item),x:clamp(wrap(item.outcome.gap)/radius,-1,1),
  y:clamp(wrap(item.outcome.end)/radius,-1,1),z:1-2*i/(run.count-1),
  color:item.outcome.end>=0?'#45e5b7':'#ff7184',px:0,py:0,scale:1
 }))
 const matches=points.filter(p=>p.match)
 const layers=[points.filter(p=>!p.match&&p.item.outcome.end>=0),points.filter(p=>!p.match&&p.item.outcome.end<0),matches.filter(p=>p.item.outcome.end>=0),matches.filter(p=>p.item.outcome.end<0)]
 let w=0,h=0,yaw=-.55,pitch=.24,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,grab,hover=null,frame=0,last=0,index=-1,inView=true
 function draw(){
 const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
 const scale=Math.min(w*.39,h*.39)
 function project(x,y,z){
  const X=x*cy+z*sy,Z=z*cy-x*sy,Y=y*cp-Z*sp
  const d=4.6/(4.6-(Z*cp+y*sp))
  return [w*.5+X*scale*d,h*.48-Y*scale*d,d]
 }
 ctx.clearRect(0,0,w,h)
 ctx.strokeStyle='#303740';ctx.lineWidth=.75;ctx.beginPath()
 function line(a,b){ctx.moveTo(...project(...a));ctx.lineTo(...project(...b))}
 for(const n of [-6,-3,-1,0,1,3,6]){
  const s=wrap(n)/radius
  line([s,-.88,-1],[s,-.88,1]);line([-.88,-.88,s],[.88,-.88,s])
  line([s,-.88,-1],[s,.88,-1]);line([-.88,s,-1],[.88,s,-1])
 }
 ctx.stroke()
 ctx.beginPath();ctx.strokeStyle='#727780';ctx.setLineDash([3,5]);line([-.98,0,0],[.98,0,0]);line([0,-.98,0],[0,.98,0]);line([0,0,-1],[0,0,1]);ctx.stroke();ctx.setLineDash([])
 for(const [i,layer] of layers.entries()){
  ctx.globalAlpha=i>=2?.98:.23;ctx.fillStyle=i%2?'#ff7184':'#45e5b7'
  if(i>=2){ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=5}
  ctx.beginPath()
  for(const p of layer){
   const a=project(p.x,p.y,p.z);p.px=a[0];p.py=a[1];p.scale=a[2]
   const r=p.scale*(i>=2?2.25:.94)
   ctx.moveTo(p.px+r,p.py);ctx.arc(p.px,p.py,r,0,Math.PI*2)
  }
  ctx.fill();ctx.shadowBlur=0
 }
 ctx.globalAlpha=1
 ctx.font='12px Inter Variable, Arial';ctx.fillStyle='#c0c6ce'
 const label=(str,x,y,z)=>{const [u,v]=project(x,y,z);ctx.fillText(str,clamp(u-ctx.measureText(str).width/2,5,w-ctx.measureText(str).width-5),clamp(v,14,h-8))}
 label('+ Gap',1.14,0,0);label('− Gap',-1.14,0,0);label('+ Return',0,1.1,0);label('− Return',0,-1.1,0)
 if(hover){
  ctx.strokeStyle='#ffcc6e';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(hover.px,hover.py,7,0,Math.PI*2);ctx.stroke()
  ctx.fillStyle='#ffcc6e';ctx.beginPath();ctx.arc(hover.px,hover.py,2.4,0,Math.PI*2);ctx.fill()
 }
 }
 function size(){
 const d=Math.min(devicePixelRatio,2)
 w=canvas.clientWidth;h=canvas.clientHeight
 canvas.width=Math.round(d*w);canvas.height=Math.round(d*h)
 ctx.setTransform(d,0,0,d,0,0);draw()
 }
 function tick(now){
 if(!host.isConnected||!playing||!inView||document.hidden){frame=0;return}
 if(now-last>=40){
 yaw+=Math.min(80,now-last)*.00013;last=now;draw()
 }
 frame=requestAnimationFrame(tick)
 }
 function schedule(){
 play.textContent=playing?'Pause':'Rotate'
 if(!playing&&frame){cancelAnimationFrame(frame);frame=0}
 if(!frame&&playing&&inView&&!document.hidden)frame=requestAnimationFrame(tick)
 }
 const resize=new ResizeObserver(size);resize.observe(canvas)
 const visible=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;schedule()});visible.observe(canvas)
 document.addEventListener('visibilitychange',schedule)
 function inspect(p){
 hover=p
 if(!p){tip.textContent='';draw();return}
 const {outcome:d,id}=p.item
 tip.textContent=assets[id].symbol+' · '+d.date+' · Gap '+signed(d.gap)+' · Return '+signed(d.end)+(p.match?' · Match':'')
 draw()
 }
 function pause(){playing=false;schedule()}
 play.onclick=()=>{playing=!playing;inspect(null);schedule()}
 front.onclick=()=>{pause();yaw=pitch=0;inspect(null)}
 reset.onclick=()=>{yaw=-.55;pitch=.24;inspect(null)}
 canvas.onpointerdown=e=>{pause();canvas.setPointerCapture(e.pointerId);grab={x:e.clientX,y:e.clientY,yaw,pitch};inspect(null)}
 function nearest(e){
  const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top
  let best=null,d=144
  for(const p of points){
   const error=((p.px-x)**2+(p.py-y)**2)*(p.match?.25:1)
   if(error<d){d=error;best=p}
  }
  inspect(best)
 }
 canvas.onpointermove=e=>{
 if(grab){yaw=grab.yaw+(e.clientX-grab.x)*.009;pitch=clamp(grab.pitch+(e.clientY-grab.y)*.009,-1.24,1.24);draw()}
 else if(e.pointerType==='mouse'){pause();nearest(e)}
 }
 canvas.onpointerup=e=>{if(grab&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<4)nearest(e);grab=null}
 canvas.onpointercancel=()=>{grab=null}
 canvas.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return
 e.preventDefault();pause();index=(index+(e.key==='ArrowRight'?1:-1)+matches.length)%matches.length
 inspect(matches[index])
 }
 size();schedule()
 return ()=>{cancelAnimationFrame(frame);resize.disconnect();visible.disconnect();document.removeEventListener('visibilitychange',schedule)}
}
