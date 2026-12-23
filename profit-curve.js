import {assets,fmt} from './market.js'
export function profitCurve(box,curve,closed){
 if(!closed.length)return
 const svg=box.querySelector('.jCurve')
 const net=curve.at(-1),lo=Math.min(...curve),hi=Math.max(...curve)
 const scale=n=>103-(n-lo)*90/(hi-lo||1)
 const points=curve.map((n,i)=>i*680/closed.length+','+scale(n)).join(' ')
 const color=net>=0?'var(--green)':'var(--red)'
 svg.setAttribute('tabindex','0')
 svg.setAttribute('preserveAspectRatio','none')
 svg.innerHTML='<defs><linearGradient id="pnlShade" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".28"/><stop offset="1" stop-color="'+color+'" stop-opacity=".02"/></linearGradient></defs><path d="M0 '+scale(0)+'H680" stroke="var(--muted)" stroke-dasharray="4 4" opacity=".5"/><polygon points="'+points+' 680,115 0,115" fill="url(#pnlShade)"/><polyline points="'+points+'" fill="none" stroke="'+color+'" vector-effect="non-scaling-stroke" stroke-width="2"/><path class="pCross" stroke="#eee" stroke-dasharray="3 3"/>'
 const caption=document.createElement('div')
 caption.className='between pnlCaption';svg.after(caption)
 let cursor=closed.length
 function show(i){
  cursor=Math.min(Math.max(i,1),closed.length)
  const row=closed[cursor-1],gain=curve[cursor]-curve[cursor-1]
  svg.querySelector('.pCross').setAttribute('d','M'+(680*cursor/closed.length)+' 0v115')
  caption.innerHTML='<span>'+row.end+' · '+assets[row.asset].symbol+'</span><span>Trade ₹'+fmt(gain)+'</span><b>Running ₹'+fmt(curve[cursor])+'</b>'
 }
 svg.onpointermove=e=>show(Math.round((e.clientX-svg.getBoundingClientRect().left)*closed.length/svg.clientWidth))
 svg.onpointerleave=()=>show(closed.length)
 svg.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(cursor+(e.key==='ArrowLeft'?-1:1))}}
 show(cursor)
}
